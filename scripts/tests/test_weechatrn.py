import json
import time
from unittest.mock import MagicMock
import pytest

import weechat  # pylint: disable=import-error
import weechatrn


def test_hook_print_skips_push_with_no_tokens(
    weechat_fake: weechat.FakeWeechat, mock_weechat: MagicMock
):
    mock_weechat.info_get.return_value = "67371008"  # 0x04040000

    weechat_fake.register_hdata(
        "buffer",
        "0x86c417600",
        {"id": 1798296909399791, "own_lines": "0x8580eeec0", "short_name": "#weechat"},
    )
    weechat_fake.register_hdata(
        "lines",
        "0x8580eeec0",
        {"last_line": "0x8580dcf80"},
    )
    weechat_fake.register_hdata(
        "line",
        "0x8580dcf80",
        {"data": "0x86c2fefd0"},
    )
    weechat_fake.register_hdata(
        "line_data",
        "0x86c2fefd0",
        {"id": 1798296909400142},
    )

    rc = weechatrn.priv_msg_cb(
        data="",
        buffer="0x86c417600",
        date="1798507329",
        tags="",
        displayed=1,
        highlight=1,
        prefix="user2",
        message="Hello user1",
    )

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.hook_process_hashtable.assert_not_called()


def test_hook_print_skips_push_for_filtered_message(
    weechat_fake: weechat.FakeWeechat,
    mock_weechat: MagicMock,
    script_options: weechatrn.Options,
):
    script_options["push_tokens"] = "ExponentPushToken[token]"

    mock_weechat.info_get.return_value = "67371008"  # 0x04040000

    weechat_fake.register_hdata(
        "buffer",
        "0x86c417600",
        {"id": 1798296909399791, "own_lines": "0x8580eeec0", "short_name": "#weechat"},
    )
    weechat_fake.register_hdata(
        "lines",
        "0x8580eeec0",
        {"last_line": "0x8580dcf80"},
    )
    weechat_fake.register_hdata(
        "line",
        "0x8580dcf80",
        {"data": "0x86c2fefd0"},
    )
    weechat_fake.register_hdata(
        "line_data",
        "0x86c2fefd0",
        {"id": 1798296909400142},
    )

    rc = weechatrn.priv_msg_cb(
        data="",
        buffer="0x86c417600",
        date="1798507329",
        tags="",
        displayed=0,
        highlight=1,
        prefix="user2",
        message="Hello user1",
    )

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.hook_process_hashtable.assert_not_called()


def test_hook_print_triggers_push(
    weechat_fake: weechat.FakeWeechat,
    mock_weechat: MagicMock,
    script_options: weechatrn.Options,
):
    script_options["push_tokens"] = "ExponentPushToken[token]"

    mock_weechat.info_get.return_value = "67371008"  # 0x04040000

    weechat_fake.register_hdata(
        "buffer",
        "0x86c417600",
        {"id": 1798296909399791, "own_lines": "0x8580eeec0", "short_name": "#weechat"},
    )
    weechat_fake.register_hdata(
        "lines",
        "0x8580eeec0",
        {"last_line": "0x8580dcf80"},
    )
    weechat_fake.register_hdata(
        "line",
        "0x8580dcf80",
        {"data": "0x86c2fefd0"},
    )
    weechat_fake.register_hdata(
        "line_data",
        "0x86c2fefd0",
        {"id": 1798296909400142},
    )

    rc = weechatrn.priv_msg_cb(
        data="",
        buffer="0x86c417600",
        date="1798507329",
        tags="",
        displayed=1,
        highlight=1,
        prefix="user2",
        message="Hello user1",
    )

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.hook_process_hashtable.assert_called_once_with(
        "url:https://exp.host/--/api/v2/push/send",
        {
            "httpheader": "Content-Type: application/json",
            "postfields": json.dumps(
                [
                    {
                        "to": "ExponentPushToken[token]",
                        "title": "Highlight in #weechat",
                        "body": "<user2> Hello user1",
                        "data": {
                            "bufferId": "1798296909399791",
                            "lineId": 1798296909400142,
                        },
                        "priority": "high",
                        "threadId": "1798296909399791",
                    }
                ]
            ),
            "failonerror": "1",
        },
        20000,
        "send_push_cb",
        '["ExponentPushToken[token]"]',
    )


def test_send_push_cb_removes_unregistered_devices(
    script_options: weechatrn.Options, mock_weechat: MagicMock
):
    script_options["push_tokens"] = "ExponentPushToken[token]"

    rc = weechatrn.send_push_cb(
        data=json.dumps(["ExponentPushToken[token]"]),
        command="",
        return_code=0,
        out=json.dumps(
            {
                "data": [
                    {
                        "status": "error",
                        "details": {
                            "error": "DeviceNotRegistered",
                            "expoPushToken": "ExponentPushToken[token]",
                        },
                    }
                ]
            }
        ),
        err="",
    )

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.config_set_plugin.assert_called_once_with("push_tokens", "")


def test_send_push_cb_adds_the_push_ticket_to_the_queue():
    rc = weechatrn.send_push_cb(
        data=json.dumps(["ExponentPushToken[token]"]),
        command="",
        return_code=0,
        out=json.dumps(
            {"data": [{"status": "ok", "id": "01a2a9ae-1904-74b9-a038-2cbb7d352da3"}]}
        ),
        err="",
    )

    assert rc == weechat.WEECHAT_RC_OK
    assert weechatrn.ticket_queue[0][1] == {
        "01a2a9ae-1904-74b9-a038-2cbb7d352da3": "ExponentPushToken[token]"
    }


def test_push_receipt_timer_cb_checks_push_receipts(
    monkeypatch: pytest.MonkeyPatch, mock_weechat: MagicMock
):

    now = time.monotonic()
    weechatrn.ticket_queue.append(
        (
            now,
            {"01a2a9ae-1904-74b9-a038-2cbb7d352da3": "ExponentPushToken[token]"},
        )
    )
    monkeypatch.setattr(weechatrn.time, "monotonic", lambda: now + 15 * 60)

    rc = weechatrn.push_receipt_timer_cb(data="", remaining_calls=0)

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.hook_process_hashtable.assert_called_once_with(
        "url:https://exp.host/--/api/v2/push/getReceipts",
        {
            "httpheader": "Content-Type: application/json",
            "postfields": json.dumps({"ids": ["01a2a9ae-1904-74b9-a038-2cbb7d352da3"]}),
            "failonerror": "1",
        },
        20000,
        "check_push_receipts_cb",
        json.dumps(
            {"01a2a9ae-1904-74b9-a038-2cbb7d352da3": "ExponentPushToken[token]"}
        ),
    )
    assert not weechatrn.ticket_queue


def test_check_push_receipts_cb_removes_unregistered_devices(
    script_options: weechatrn.Options,
    mock_weechat: MagicMock,
):
    script_options["push_tokens"] = "ExponentPushToken[token]"

    rc = weechatrn.check_push_receipts_cb(
        data=json.dumps(
            {"01a2a9ae-1904-74b9-a038-2cbb7d352da3": "ExponentPushToken[token]"}
        ),
        command="",
        return_code=0,
        out=json.dumps(
            {
                "data": {
                    "01a2a9ae-1904-74b9-a038-2cbb7d352da3": {
                        "status": "error",
                        "details": {
                            "error": "DeviceNotRegistered",
                            "expoPushToken": "ExponentPushToken[token]",
                        },
                    }
                }
            }
        ),
        err="",
    )

    assert rc == weechat.WEECHAT_RC_OK
    mock_weechat.config_set_plugin.assert_called_once_with("push_tokens", "")
