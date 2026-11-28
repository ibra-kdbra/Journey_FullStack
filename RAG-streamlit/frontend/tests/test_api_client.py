import asyncio
import json
from unittest.mock import patch

import pytest

from src.api_client import APIClientError, APIClientFactory, RAGAPIClient


class FakeContent:
    def __init__(self, lines, fail_after_lines=False):
        self.lines = lines
        self.fail = fail_after_lines

    def __aiter__(self):
        async def gen():
            for line in self.lines:
                yield line
            if self.fail:
                raise ConnectionResetError("stream dropped")
        return gen()


class FakeResponse:
    def __init__(self, status=200, lines=(), fail=False, body=None):
        self.status = status
        self.content = FakeContent(list(lines), fail)
        self._body = {"response": "ok"} if body is None else body

    async def text(self):
        return f"status {self.status}"

    async def json(self):
        return self._body

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False


class FakeSession:
    def __init__(self, responses):
        self.responses = responses
        self.calls = 0

    def post(self, url, json=None, headers=None):
        resp = self.responses[min(self.calls, len(self.responses) - 1)]
        self.calls += 1
        return resp

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False


def _client():
    return RAGAPIClient(base_url="http://test", max_retries=3, retry_delay=0)


def _chunk(text):
    return f'data: {{"content": "{text}"}}\n'.encode()


def test_422_raises_on_first_attempt():
    session = FakeSession([FakeResponse(status=422)])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(APIClientError, match="422"):
            asyncio.run(_client()._get_response_async("hi"))
    assert session.calls == 1


def test_streaming_422_raises_on_first_attempt():
    session = FakeSession([FakeResponse(status=422)])

    async def consume():
        return [c async for c in _client()._get_streaming_response_async("hi")]

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(APIClientError, match="422"):
            asyncio.run(consume())
    assert session.calls == 1


def test_5xx_is_still_retried():
    session = FakeSession([FakeResponse(status=503), FakeResponse(status=200)])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert asyncio.run(_client()._get_response_async("hi")) == "ok"
    assert session.calls == 2


def test_stream_failure_after_chunk_does_not_replay():
    session = FakeSession([
        FakeResponse(lines=[_chunk("a"), _chunk("b")], fail=True),
        FakeResponse(lines=[_chunk("a"), _chunk("b"), b"data: [DONE]\n"]),
    ])
    seen = []

    async def consume():
        async for c in _client()._get_streaming_response_async("hi"):
            seen.append(c)

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(APIClientError):
            asyncio.run(consume())
    assert seen == ["a", "b"]
    assert session.calls == 1


def test_stream_failure_before_first_chunk_is_retried():
    session = FakeSession([
        FakeResponse(lines=[], fail=True),
        FakeResponse(lines=[_chunk("a"), b"data: [DONE]\n"]),
    ])

    async def consume():
        return [c async for c in _client()._get_streaming_response_async("hi")]

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert asyncio.run(consume()) == ["a"]
    assert session.calls == 2


def test_history_is_sent_in_payload():
    sent = []

    class Spy(FakeSession):
        def post(self, url, json=None, headers=None):
            sent.append(json)
            return super().post(url, json=json, headers=headers)

    history = [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}]
    with patch("src.api_client.aiohttp.ClientSession", return_value=Spy([FakeResponse()])):
        asyncio.run(_client()._get_response_async("c", history))
    assert sent == [{"user_prompt": "c", "history": history}]


def test_no_history_sends_empty_list():
    assert RAGAPIClient._build_payload("q", None) == {"user_prompt": "q", "history": []}


def test_api_key_is_sent_as_header():
    seen = []

    class Spy(FakeSession):
        def post(self, url, json=None, headers=None):
            seen.append(headers)
            return super().post(url, json=json, headers=headers)

    client = RAGAPIClient(base_url="http://test", max_retries=1, retry_delay=0, api_key="k" * 16)
    with patch("src.api_client.aiohttp.ClientSession", return_value=Spy([FakeResponse()])):
        asyncio.run(client._get_response_async("hi"))
    assert seen == [{"X-API-Key": "k" * 16}]


# --- non-streaming success and failure ---------------------------------------

def test_200_returns_the_response_field():
    session = FakeSession([FakeResponse(body={"response": "hello"})])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert asyncio.run(_client()._get_response_async("hi")) == "hello"
    assert session.calls == 1


def test_200_without_response_field_returns_empty_string():
    session = FakeSession([FakeResponse(body={})])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert asyncio.run(_client()._get_response_async("hi")) == ""


def test_500_is_retried_then_raises_after_max_attempts():
    session = FakeSession([FakeResponse(status=500)])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(Exception, match="500") as exc:
            asyncio.run(_client()._get_response_async("hi"))
    assert not isinstance(exc.value, APIClientError)
    assert session.calls == 3


def test_connection_error_is_retried_then_reported():
    class Refusing(FakeSession):
        def post(self, url, json=None, headers=None):
            self.calls += 1
            raise ConnectionRefusedError("nope")

    session = Refusing([])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(Exception, match="Failed to get response after 3 attempts"):
            asyncio.run(_client()._get_response_async("hi"))
    assert session.calls == 3


def test_streaming_500_is_retried_then_raises():
    session = FakeSession([FakeResponse(status=500)])

    async def consume():
        return [c async for c in _client()._get_streaming_response_async("hi")]

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(Exception, match="500"):
            asyncio.run(consume())
    assert session.calls == 3


def test_sync_get_response_runs_the_async_path():
    session = FakeSession([FakeResponse(body={"response": "sync ok"})])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert _client().get_response("hi") == "sync ok"


def test_requests_go_to_the_documented_endpoints():
    urls = []

    class Spy(FakeSession):
        def post(self, url, json=None, headers=None):
            urls.append(url)
            return super().post(url, json=json, headers=headers)

    chat = Spy([FakeResponse()])
    stream = Spy([FakeResponse(lines=[b"data: [DONE]\n"])])

    async def consume():
        return [c async for c in _client()._get_streaming_response_async("hi")]

    with patch("src.api_client.aiohttp.ClientSession", return_value=chat):
        asyncio.run(_client()._get_response_async("hi"))
    with patch("src.api_client.aiohttp.ClientSession", return_value=stream):
        asyncio.run(consume())
    assert urls == ["http://test/chat", "http://test/chat/stream"]


# --- SSE parsing --------------------------------------------------------------

def _stream(lines, callback=None):
    session = FakeSession([FakeResponse(lines=lines)])

    async def consume():
        return [c async for c in _client()._get_streaming_response_async("hi", callback)]

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        return asyncio.run(consume())


def test_sse_content_chunks_are_yielded_in_order_until_done():
    chunks = _stream([_chunk("Hel"), _chunk("lo"), b"data: [DONE]\n", _chunk("never seen")])
    assert chunks == ["Hel", "lo"]


def test_sse_blank_and_non_data_lines_are_ignored():
    chunks = _stream([b"\n", b": keep-alive\n", b"event: ping\n", _chunk("a"), b"\n", b"data: [DONE]\n"])
    assert chunks == ["a"]


def test_sse_error_frame_is_surfaced_as_text():
    chunks = _stream([_chunk("a"), b'data: {"error": "Internal server error"}\n', b"data: [DONE]\n"])
    assert chunks == ["a", "Error: Internal server error"]


def test_sse_invalid_json_is_skipped_not_fatal():
    chunks = _stream([b"data: {not json\n", _chunk("ok"), b"data: [DONE]\n"])
    assert chunks == ["ok"]


def test_sse_frame_with_neither_content_nor_error_is_skipped():
    chunks = _stream([b'data: {"other": 1}\n', _chunk("ok"), b"data: [DONE]\n"])
    assert chunks == ["ok"]


def test_sse_unicode_content_round_trips():
    line = ('data: ' + json.dumps({"content": "naïve ✓"}, ensure_ascii=False) + "\n").encode()
    assert _stream([line, b"data: [DONE]\n"]) == ["naïve ✓"]


def test_callback_receives_every_chunk_including_errors():
    seen = []
    _stream([_chunk("a"), b'data: {"error": "x"}\n', b"data: [DONE]\n"], callback=seen.append)
    assert seen == ["a", "Error: x"]


def test_public_streaming_wrapper_yields_the_same_chunks():
    session = FakeSession([FakeResponse(lines=[_chunk("a"), _chunk("b"), b"data: [DONE]\n"])])

    async def consume():
        return [c async for c in _client().get_streaming_response("hi")]

    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        assert asyncio.run(consume()) == ["a", "b"]


# --- configuration ------------------------------------------------------------

def test_factory_builds_a_rag_client_and_rejects_unknown_types():
    client = APIClientFactory.create_client("RAG", base_url="http://x", api_key="")
    assert isinstance(client, RAGAPIClient) and client.base_url == "http://x"
    with pytest.raises(ValueError, match="Unsupported"):
        APIClientFactory.create_client("graphql")


def test_base_url_and_key_default_from_environment(monkeypatch):
    monkeypatch.setenv("API_BASE_URL", "http://from-env:9000")
    monkeypatch.setenv("API_KEY", "env-key-0123456789")
    client = RAGAPIClient()
    assert client.base_url == "http://from-env:9000"
    assert client._headers() == {"X-API-Key": "env-key-0123456789"}


def test_no_key_sends_no_auth_header():
    assert RAGAPIClient(base_url="http://x", api_key="")._headers() == {}


def test_non_json_200_body_is_retried_then_reported():
    class BadJson(FakeResponse):
        async def json(self):
            raise ValueError("not json")

    session = FakeSession([BadJson()])
    with patch("src.api_client.aiohttp.ClientSession", return_value=session):
        with pytest.raises(Exception, match="not json"):
            asyncio.run(_client()._get_response_async("hi"))
    assert session.calls == 3
