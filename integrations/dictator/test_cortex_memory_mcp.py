import io
import json
import urllib.error
import urllib.parse
import unittest

from cortex_memory_mcp import BridgeError, CortexMemoryClient, TOOL_SPECS, handle_message, serve


TOKEN = "a" * 43


class FakeResponse:
    def __init__(self, body, status=200):
        self.body = body
        self.status = status

    def read(self, size=-1):
        return self.body[:size]

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


class FakeOpener:
    def __init__(self, body=b'{"items":[]}'):
        self.body = body
        self.request = None
        self.timeout = None

    def open(self, request, timeout):
        self.request = request
        self.timeout = timeout
        return FakeResponse(self.body)


class RejectingRedirectOpener:
    def __init__(self):
        self.called = False

    def open(self, request, timeout):
        self.called = True
        raise urllib.error.HTTPError(request.full_url, 302, "redirect", {}, io.BytesIO(b"secret must not leak"))


class DictatorMCPBridgeTests(unittest.TestCase):
    def client(self, opener=None):
        return CortexMemoryClient("http://127.0.0.1:18090", TOKEN, "personal", opener=opener)

    def test_requires_encrypted_non_loopback_endpoint_and_valid_scope(self):
        with self.assertRaises(BridgeError):
            CortexMemoryClient("http://cortex.example:8090", TOKEN, "personal")
        with self.assertRaises(BridgeError):
            CortexMemoryClient("https://user:pass@cortex.example", TOKEN, "personal")
        with self.assertRaises(BridgeError):
            CortexMemoryClient("http://127.0.0.1:8090", TOKEN, "../other")

    def test_only_read_only_tools_are_advertised(self):
        self.assertEqual(set(TOOL_SPECS), {
            "cortex_memory_status",
            "cortex_memory_search",
            "cortex_memory_brief",
        })
        response = handle_message({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, self.client())
        tools = response["result"]["tools"]
        self.assertEqual(len(tools), 3)
        self.assertTrue(all(tool["annotations"]["readOnlyHint"] for tool in tools))
        self.assertTrue(all(tool["annotations"]["destructiveHint"] is False for tool in tools))

    def test_search_uses_fixed_scope_and_bearer_header(self):
        opener = FakeOpener(b'{"items":[{"id":"record-1"}]}')
        client = self.client(opener)
        result = client.read("search", {"query": "local notes", "limit": 2})
        params = urllib.parse.parse_qs(urllib.parse.urlsplit(opener.request.full_url).query)
        self.assertEqual(params, {"scope": ["personal"], "q": ["local notes"], "limit": ["2"]})
        self.assertEqual(opener.request.get_header("Authorization"), f"Bearer {TOKEN}")
        self.assertNotIn(TOKEN, opener.request.full_url)
        self.assertEqual(result, {"items": [{"id": "record-1"}]})

    def test_model_cannot_override_scope_or_add_parameters(self):
        opener = FakeOpener()
        with self.assertRaises(BridgeError):
            self.client(opener).read("search", {"query": "notes", "scope": "other"})
        self.assertIsNone(opener.request)

    def test_write_tool_is_not_exposed(self):
        response = handle_message({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "cortex_memory_import", "arguments": {"path": "/tmp/x"}},
        }, self.client())
        self.assertTrue(response["result"]["isError"])
        self.assertNotIn("import", str(response["result"]["content"]))

    def test_redirect_is_not_followed_and_error_does_not_leak_body(self):
        opener = RejectingRedirectOpener()
        with self.assertRaises(BridgeError) as caught:
            self.client(opener).read("status", {})
        self.assertEqual(str(caught.exception), "Cortex memory request was rejected (HTTP 302).")
        self.assertNotIn(TOKEN, str(caught.exception))

    def test_stdio_protocol_initializes_and_ignores_notifications(self):
        client = self.client()
        source = io.BytesIO(
            b'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05"}}\n'
            b'{"jsonrpc":"2.0","method":"notifications/initialized"}\n'
        )
        sink = io.BytesIO()
        serve(source, sink, client)
        lines = sink.getvalue().splitlines()
        self.assertEqual(len(lines), 1)
        response = json.loads(lines[0])
        self.assertEqual(response["result"]["protocolVersion"], "2024-11-05")
        self.assertIn("untrusted evidence", response["result"]["instructions"])


if __name__ == "__main__":
    unittest.main()
