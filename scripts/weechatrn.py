import json
from collections import UserDict
import weechat  # pylint: disable=import-error


class Options(UserDict[str, str]):
    """Helper object for accessing configuration settings."""

    @property
    def push_tokens(self) -> list[str]:
        """Return comma separated push tokens as an array."""
        if script_options["push_tokens"]:
            return self.data["push_tokens"].split(",")
        return []

    @push_tokens.setter
    def push_tokens(self, tokens: list[str]):
        weechat.config_set_plugin("push_tokens", ",".join(tokens))

    @property
    def notify_current_buffer(self):
        """Return notify_current_buffer option as boolean."""
        return weechat.config_string_to_boolean(self.data["notify_current_buffer"])


script_options_default = {
    "push_tokens": (
        "",
        "Comma separated list of push tokens (appended to by /weechatrn <token>)",
    ),
    "notify_current_buffer": (
        "on",
        "Option to send notifications for the current buffer",
    ),
}
script_options = Options()


def weechatrn_cb(data: str, buffer: str, args: str) -> int:
    """
    Command to allow managing push tokens without the need to allow /set access
    to relay clients.
    """
    token = args.strip()
    tokens = script_options.push_tokens
    if token and token not in tokens:
        tokens.append(token)
        script_options.push_tokens = tokens
    return weechat.WEECHAT_RC_OK


def config_cb(data: str, option: str, value: str) -> int:
    """Reset script_options values on config change."""
    if option == "plugins.var.python.WeechatRN.push_tokens":
        script_options["push_tokens"] = value
    if option == "plugins.var.python.WeechatRN.notify_current_buffer":
        script_options["notify_current_buffer"] = value
    return weechat.WEECHAT_RC_OK


def priv_msg_cb(
    data: str,
    buffer: str,
    date: str,
    tags: str,
    displayed: int,
    highlight: int,
    prefix: str,
    message: str,
) -> int:
    """
    Only notify for PMs or highlights if message is not tagged with notify_none
    (ignores messages from ourselves). Optionally ignores notifications for the
    current buffer.
    """
    if "notify_none" in tags.split(","):
        return weechat.WEECHAT_RC_OK

    if not script_options.notify_current_buffer and weechat.current_buffer() == buffer:
        return weechat.WEECHAT_RC_OK

    version = weechat.info_get("version_number", "") or 0
    buffer_id = (
        weechat.hdata_longlong(weechat.hdata_get("buffer"), buffer, "id")
        if int(version) >= 0x04030000
        else buffer
    )
    line = line_data = line_id = None
    own_lines = weechat.hdata_pointer(weechat.hdata_get("buffer"), buffer, "own_lines")
    if own_lines:
        line = weechat.hdata_pointer(weechat.hdata_get("lines"), own_lines, "last_line")
    if line:
        line_data = weechat.hdata_pointer(weechat.hdata_get("line"), line, "data")
    if line_data:
        if int(version) >= 0x04040000:
            line_id_type = weechat.hdata_get_var_type_string(
                weechat.hdata_get("line_data"), "id"
            )
            line_id = (
                weechat.hdata_longlong(weechat.hdata_get("line_data"), line_data, "id")
                if line_id_type == "longlong"
                else weechat.hdata_integer(
                    weechat.hdata_get("line_data"), line_data, "id"
                )
            )
        else:
            line_id = line_data

    body = f"<{prefix}> {message}"
    is_pm = weechat.buffer_get_string(buffer, "localvar_type") == "private"
    if is_pm:
        send_push(
            f"Private message from {prefix}",
            body,
            {"bufferId": str(buffer_id), "lineId": line_id},
        )
    elif int(highlight):
        buffer_name = weechat.buffer_get_string(
            buffer, "short_name"
        ) or weechat.buffer_get_string(buffer, "name")
        send_push(
            f"Highlight in {buffer_name}",
            body,
            {"bufferId": str(buffer_id), "lineId": line_id},
        )

    return weechat.WEECHAT_RC_OK


def send_push(title: str, body: str, data: dict[str, object]) -> None:
    """
    Send push notification to Expo server. Message JSON encoded in the format:
    [{ "to": "EXPO_PUSH_TOKEN",
       "title": "Notification title",
       "body": "Notification body" }]
    """
    push_tokens = script_options.push_tokens
    if not push_tokens:
        return

    post_body: list[dict[str, object]] = []
    for token in push_tokens:
        post_body.append(
            {
                "to": token,
                "title": title,
                "body": body,
                "data": data,
                "priority": "high",
                "threadId": data["bufferId"],
            }
        )

    options = {
        "httpheader": "Content-Type: application/json",
        "postfields": json.dumps(post_body),
        "failonerror": "1",
    }
    weechat.hook_process_hashtable(
        "url:https://exp.host/--/api/v2/push/send",
        options,
        20000,
        "send_push_cb",
        json.dumps(push_tokens),
    )


def send_push_cb(data: str, command: str, return_code: int, out: str, err: str) -> int:
    """Remove push tokens for unregistered devices."""
    if return_code != 0:
        return weechat.WEECHAT_RC_ERROR

    try:
        parsed = json.loads(out)
    except json.JSONDecodeError:
        return weechat.WEECHAT_RC_ERROR

    tokens = script_options.push_tokens
    request_tokens = json.loads(data)
    statuses = parsed.get("data", [])
    changed = False

    for index, status in enumerate(statuses):
        if (
            status["status"] == "error"
            and status["details"]["error"] == "DeviceNotRegistered"
        ):
            unregistered_token = request_tokens[index]
            if unregistered_token in tokens:
                tokens.remove(unregistered_token)
                changed = True

    if changed:
        script_options.push_tokens = tokens

    return weechat.WEECHAT_RC_OK


def main():
    """Main entrypoint for plugin."""
    if weechat.register(
        "WeechatRN",
        "mhoran",
        "1.4.1",
        "MIT",
        "WeechatRN push notification plugin",
        "",
        "",
    ):
        weechat.hook_command(
            "weechatrn",
            "Manage Expo push tokens for WeechatRN",
            "<token>",
            "token: Append the given push token to the list of push tokens",
            "",
            "weechatrn_cb",
            "",
        )
        weechat.hook_config("plugins.var.python.WeechatRN.*", "config_cb", "")
        weechat.hook_print("", "irc_privmsg", "", 1, "priv_msg_cb", "")

        for option, value in script_options_default.items():
            if weechat.config_is_set_plugin(option):
                script_options[option] = weechat.config_get_plugin(option)
            else:
                weechat.config_set_plugin(option, value[0])
            weechat.config_set_desc_plugin(
                option, f'{value[1]} (default: "{value[0]}")'
            )


if __name__ == "__main__":
    main()
