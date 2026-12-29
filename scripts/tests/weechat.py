from typing import Any
from unittest.mock import MagicMock

WEECHAT_RC_OK = 0
WEECHAT_RC_OK_EAT = 1
WEECHAT_RC_ERROR = -1


class FakeWeechat:
    def __init__(self) -> None:
        self.hdata_store: dict[tuple[str, str], dict[str, Any]] = {}
        self.options: dict[str, str] = {}

    def reset(self) -> None:
        self.hdata_store.clear()
        self.options.clear()

    def register_hdata(
        self,
        hdata_name: str,
        pointer: str,
        fields: dict[str, Any],
    ) -> None:
        self.hdata_store[(hdata_name, pointer)] = fields

    def hdata_get(self, hdata_name: str) -> str:
        return hdata_name

    def _hdata_lookup(
        self,
        hdata_name: str,
        pointer: str,
        field_name: str,
    ) -> Any:
        return self.hdata_store.get((hdata_name, pointer), {}).get(field_name)

    hdata_pointer = _hdata_lookup
    hdata_longlong = _hdata_lookup
    hdata_integer = _hdata_lookup

    def hdata_get_var_type_string(self, hdata_name: str, field_name: str) -> str:
        return "longlong"

    def buffer_get_string(self, buffer_ptr: str, prop: str) -> str:
        value = self.hdata_store.get(("buffer", buffer_ptr), {}).get(prop)
        return value if isinstance(value, str) else ""

    def config_set_plugin(self, option: str, value: str) -> None:
        self.options[option] = value

    def config_get_plugin(self, option: str) -> str:
        return self.options.get(option, "")

    def config_is_set_plugin(self, option: str) -> bool:
        return option in self.options

    def config_set_desc_plugin(self, option: str, description: str) -> None:
        pass

    def config_string_to_boolean(self, value: str) -> bool:
        return value.lower() in {"1", "on", "true", "yes"}

    def current_buffer(self) -> str:
        return ""

    def info_get(self, identifier: str, arguments: str) -> str:
        return ""

    def hook_timer(
        self,
        interval: int,
        align_second: int,
        max_calls: int,
        callback: str,
        data: str,
    ) -> None:
        pass

    def hook_process_hashtable(
        self,
        command: str,
        options: dict[str, str],
        timeout: int,
        callback: str,
        data: str,
    ) -> None:
        pass

    def register(
        self,
        name: str,
        author: str,
        version: str,
        license: str,
        description: str,
        shutdown_function: str,
        charset: str,
    ) -> bool:
        return True

    def hook_command(
        self,
        command: str,
        description: str,
        args: str,
        args_description: str,
        completion: str,
        callback: str,
        callback_data: str,
    ) -> None:
        pass

    def hook_config(
        self,
        option: str,
        callback: str,
        callback_data: str,
    ) -> None:
        pass

    def hook_print(
        self,
        buffer: str,
        tags: str,
        message: str,
        strip_colors: int,
        callback: str,
        callback_data: str,
    ) -> None:
        pass


fake = FakeWeechat()
mock = MagicMock(spec_set=FakeWeechat, wraps=fake)


def __getattr__(name: str) -> Any:
    return getattr(mock, name)
