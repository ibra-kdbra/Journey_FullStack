"""Every route, driven through the real app and the real agent graph.

Only the chat model (a fake) and Milvus (stubbed) are replaced, so these tests
exercise request parsing, auth, the graph, the SSE framing and error mapping.
"""

import asyncio
import json
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.fake_chat_models import FakeMessagesListChatModel
from langchain_core.messages import AIMessage

import app as backend
import langgraph_agent
import tools

AUTH = {"X-API-Key": backend.settings.API_KEY}


class FakeChatModel(FakeMessagesListChatModel):
    """Replays canned messages; accepts bind_tools like a real chat model."""

    def bind_tools(self, tools: Any, **kwargs: Any) -> "FakeChatModel":
        return self


def install_model(monkeypatch, model: Any) -> None:
    class Factory:
        def create_model(self, *args: Any, **kwargs: Any) -> Any:
            return model

    monkeypatch.setattr(langgraph_agent, "OllamaModelFactory", Factory)


def install_responses(monkeypatch, *responses: AIMessage) -> None:
    install_model(monkeypatch, FakeChatModel(responses=list(responses)))


def tool_call(name: str, args: dict[str, Any]) -> AIMessage:
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": "call-1"}])


def sse_events(body: str) -> list[str]:
    """Split an SSE body into the payload of each `data:` event."""
    events = []
    for block in body.split("\n\n"):
        if not block:
            continue
        assert block.startswith("data: "), f"not an SSE data frame: {block!r}"
        events.append(block[len("data: "):])
    return events


@pytest.fixture
def client():
    return TestClient(backend.app, headers=AUTH, raise_server_exceptions=False)


def test_root(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "RAG Backend" in r.json()["message"]


def test_config_returns_rag_settings(client):
    r = client.get("/config")
    assert r.status_code == 200
    s = backend.settings
    assert r.json() == {
        "ollama": {"model": s.OLLAMA_MODEL},
        "rag": {
            "chunk_size": s.CHUNK_SIZE,
            "chunk_overlap": s.CHUNK_OVERLAP,
            "max_tokens": s.MAX_TOKENS,
            "temperature": s.TEMPERATURE,
        },
    }


def test_health_reports_healthy_when_dependencies_answer(client, monkeypatch):
    monkeypatch.setattr(backend, "check_dependencies", lambda: None)
    assert client.get("/health").json() == {"status": "healthy"}


def test_check_dependencies_names_the_failing_service(monkeypatch):
    def milvus_down():
        raise ConnectionError("refused")

    monkeypatch.setattr(backend, "check_milvus", milvus_down)
    with pytest.raises(RuntimeError, match="Milvus unavailable"):
        backend.check_dependencies()

    monkeypatch.setattr(backend, "check_milvus", lambda: None)

    class Resp:
        status = 500

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    monkeypatch.setattr(backend.urllib.request, "urlopen", lambda url, timeout: Resp())
    with pytest.raises(RuntimeError, match="Ollama unavailable"):
        backend.check_dependencies()


def test_chat_returns_model_answer(client, monkeypatch):
    install_responses(monkeypatch, AIMessage(content="Hello from the model"))
    r = client.post("/chat", json={"user_prompt": "Hi"})
    assert r.status_code == 200
    assert r.json() == {"response": "Hello from the model"}


def test_chat_runs_a_tool_then_answers(client, monkeypatch):
    install_responses(
        monkeypatch, tool_call("multiply", {"a": 6, "b": 7}), AIMessage(content="It is 42")
    )
    r = client.post("/chat", json={"user_prompt": "6 times 7?"})
    assert r.json() == {"response": "It is 42"}


def test_chat_retrieval_tool_uses_stubbed_milvus(client, monkeypatch):
    class Retriever:
        def retrieve(self, query: str, top_k: int | None = None):
            return [{"text": "DataNinja is a platform", "metadata": {"src": "a.md"}}]

    monkeypatch.setattr(tools, "get_context_retriever", lambda: Retriever())
    seen: list[Any] = []

    class Recorder(FakeChatModel):
        async def ainvoke(self, messages, *a, **k):
            seen.append(messages)
            return await super().ainvoke(messages, *a, **k)

    install_model(
        monkeypatch,
        Recorder(responses=[tool_call("retrieve_context", {"query": "ninja"}), AIMessage(content="done")]),
    )
    r = client.post("/chat", json={"user_prompt": "What is DataNinja?"})
    assert r.json() == {"response": "done"}
    assert "DataNinja is a platform" in str(seen[-1][-1].content)


def test_chat_model_error_is_a_generic_500(client, monkeypatch):
    class Exploding(FakeChatModel):
        async def ainvoke(self, *a, **k):
            raise RuntimeError("ollama said hunter2")

    install_model(monkeypatch, Exploding(responses=[]))
    r = client.post("/chat", json={"user_prompt": "Hi"})
    assert r.status_code == 500
    assert r.json() == {"detail": backend.INTERNAL_ERROR}


def test_chat_rejects_a_model_outside_the_allow_list(client):
    r = client.post("/chat", json={"user_prompt": "Hi", "model": "evil:70b"})
    assert r.status_code == 400


def test_chat_validates_the_body(client):
    assert client.post("/chat", json={}).status_code == 422
    bad_role = {"user_prompt": "x", "history": [{"role": "system", "content": "y"}]}
    assert client.post("/chat", json=bad_role).status_code == 422


def test_stream_without_tool_call_sends_the_answer_then_done(client, monkeypatch):
    install_responses(monkeypatch, AIMessage(content="Hello from the model"))
    r = client.post("/chat/stream", json={"user_prompt": "Hi"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    assert r.headers["cache-control"] == "no-cache"
    events = sse_events(r.text)
    assert events[-1] == "[DONE]"
    assert [json.loads(e) for e in events[:-1]] == [{"content": "Hello from the model"}]


def test_stream_with_tool_call_streams_the_final_answer(client, monkeypatch):
    install_responses(
        monkeypatch, tool_call("multiply", {"a": 2, "b": 3}), AIMessage(content="The answer is 6")
    )
    r = client.post("/chat/stream", json={"user_prompt": "2 times 3?"})
    events = sse_events(r.text)
    assert events[-1] == "[DONE]"
    text = "".join(json.loads(e)["content"] for e in events[:-1])
    assert text == "The answer is 6"
    assert "No stream available." not in r.text


def test_stream_failure_is_reported_as_an_error_frame_without_details(client, monkeypatch):
    async def broken(*a, **k):
        raise RuntimeError("secret detail")
        yield  # pragma: no cover

    monkeypatch.setattr(backend, "run_agent_graph_streaming", broken)
    r = client.post("/chat/stream", json={"user_prompt": "Hi"})
    events = sse_events(r.text)
    assert json.loads(events[0]) == {"error": backend.INTERNAL_ERROR}
    assert events[-1] == "[DONE]"
    assert "secret detail" not in r.text


def test_stream_rejects_a_disallowed_model_before_streaming(client):
    r = client.post("/chat/stream", json={"user_prompt": "Hi", "model": "evil:70b"})
    assert r.status_code == 400


def test_multiply_tool():
    assert tools.multiply.invoke({"a": 6, "b": 7}) == 42
    assert tools.multiply.invoke({"a": -3, "b": 4}) == -12
    assert tools.multiply.invoke({"a": 0, "b": 99}) == 0


class SlowModel(FakeChatModel):
    """Answers only once released, like an Ollama call that is still generating.

    `invoke` is a blocking call, which is what a synchronous handler would run
    on the event loop; `ainvoke` is the awaitable the graph must use instead.
    """

    release: Any = None

    def invoke(self, *a, **k):
        import time

        time.sleep(1.0)
        return AIMessage(content="slow answer")

    async def ainvoke(self, *a, **k):
        await self.release.wait()
        return AIMessage(content="slow answer")


@pytest.mark.parametrize("path", ["/chat", "/chat/stream"])
def test_health_responds_while_a_chat_request_waits_on_the_model(monkeypatch, path):
    monkeypatch.setattr(backend, "check_dependencies", lambda: None)

    async def scenario() -> tuple[bool, httpx.Response, httpx.Response]:
        release = asyncio.Event()
        install_model(monkeypatch, SlowModel(responses=[], release=release))
        transport = httpx.ASGITransport(app=backend.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://t", headers=AUTH) as c:
            chat = asyncio.create_task(c.post(path, json={"user_prompt": "Hi"}))
            await asyncio.sleep(0.2)  # let the request reach the model call
            health = await asyncio.wait_for(c.get("/health"), timeout=0.5)
            still_waiting = not chat.done()
            release.set()
            return still_waiting, health, await asyncio.wait_for(chat, timeout=5)

    still_waiting, health, chat = asyncio.run(scenario())
    assert still_waiting, "the chat request finished before /health was asked"
    assert health.status_code == 200
    assert chat.status_code == 200
    assert "slow answer" in chat.text
