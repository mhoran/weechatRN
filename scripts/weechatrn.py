import json
from collections import UserDict, deque
from math import ceil
import time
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


PUSH_TICKET_TTL_SECONDS = 15 * 60
ticket_queue: deque[tuple[float, dict[str, str]]] = deque()


def schedule_push_receipt_timer():
    """Schedule a timer to check push receipts."""
    if not ticket_queue:
        return

    next_due = ticket_queue[0][0]
    remaining_ms = ceil((next_due - time.monotonic()) * 1000)
    delay_ms = max(1000, remaining_ms)
    weechat.hook_timer(delay_ms, 0, 1, "push_receipt_timer_cb", "")


def push_receipt_timer_cb(data: str, remaining_calls: int | str):
    """Check push receipts for expired tickets."""
    now = time.monotonic()
    while ticket_queue and ticket_queue[0][0] <= now:
        _, tickets = ticket_queue.popleft()
        check_push_receipts(tickets)

    schedule_push_receipt_timer()
    return weechat.WEECHAT_RC_OK


def check_push_receipts(tickets: dict[str, str]):
    """Request push receipts for the given tickets."""
    options = {
        "httpheader": "Content-Type: application/json",
        "postfields": json.dumps({"ids": list(tickets.keys())}),
        "failonerror": "1",
    }
    weechat.hook_process_hashtable(
        "url:https://exp.host/--/api/v2/push/getReceipts",
        options,
        20000,
        "check_push_receipts_cb",
        json.dumps(tickets),
    )


def check_push_receipts_cb(
    data: str, command: str, return_code: int, out: str, err: str
) -> int:
    """Callback for Expo push receipts request."""
    if return_code != 0:
        return weechat.WEECHAT_RC_ERROR

    tokens = script_options.push_tokens
    tickets: dict[str, str] = json.loads(data)
    try:
        statuses = json.loads(out)
    except json.JSONDecodeError:
        return weechat.WEECHAT_RC_ERROR

    changed = False

    for ticket_id, status in statuses["data"].items():
        if (
            status["status"] == "error"
            and status["details"]["error"] == "DeviceNotRegistered"
        ):
            unregistered_token = tickets.get(ticket_id)
            if unregistered_token in tokens:
                tokens.remove(unregistered_token)
                changed = True

    if changed:
        script_options.push_tokens = tokens

    return weechat.WEECHAT_RC_OK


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
    if push_tokens == []:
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
    """Callback for Expo push notification request."""
    if return_code != 0:
        return weechat.WEECHAT_RC_ERROR

    request_tokens = json.loads(data)
    remove_unregistered_devices(out, request_tokens)
    return weechat.WEECHAT_RC_OK


def remove_unregistered_devices(response: str, request_tokens: list[str]) -> None:
    """Remove invalid push tokens and schedule push receipt check."""
    try:
        statuses = json.loads(response)
    except json.JSONDecodeError:
        return

    data = statuses.get("data")
    tokens = script_options.push_tokens
    tickets: dict[str, str] = {}
    changed = False

    for index, status in enumerate(data):
        if status["status"] == "ok":
            tickets[status["id"]] = request_tokens[index]
        elif (
            status["status"] == "error"
            and status["details"]["error"] == "DeviceNotRegistered"
        ):
            unregistered_token = status["details"]["expoPushToken"]
            if unregistered_token in tokens:
                tokens.remove(unregistered_token)
                changed = True

    if changed:
        script_options.push_tokens = tokens

    if tickets:
        due_at = time.monotonic() + PUSH_TICKET_TTL_SECONDS
        ticket_queue.append((due_at, tickets))
        schedule_push_receipt_timer()


def main():
    """Main entrypoint for plugin."""
    if weechat.register(
        "WeechatRN",
        "mhoran",
        "1.4.2",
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
