from unittest.mock import MagicMock
import pytest

import weechat  # pylint: disable=import-error
import weechatrn


@pytest.fixture
def weechat_fake() -> weechat.FakeWeechat:
    return weechat.fake


@pytest.fixture
def mock_weechat() -> MagicMock:
    return weechat.mock


@pytest.fixture(autouse=True)
def reset_weechat():
    weechat.fake.reset()
    weechat.mock.reset_mock(return_value=True, side_effect=True)
    yield
    weechat.fake.reset()
    weechat.mock.reset_mock(return_value=True, side_effect=True)


@pytest.fixture(autouse=True)
def script_options(monkeypatch: pytest.MonkeyPatch) -> weechatrn.Options:
    options = weechatrn.Options()
    options["notify_current_buffer"] = "on"
    options["push_tokens"] = ""

    monkeypatch.setattr(weechatrn, "script_options", options)
    return options


@pytest.fixture(autouse=True)
def clear_ticket_queue():
    weechatrn.ticket_queue.clear()
    yield
    weechatrn.ticket_queue.clear()
