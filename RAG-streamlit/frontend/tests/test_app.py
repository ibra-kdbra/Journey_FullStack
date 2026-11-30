import os
from unittest.mock import MagicMock, patch

import pytest

from api_client import APIError
from app import BACKEND_ERROR_MESSAGE, ChatApp


@pytest.fixture
def mock_streamlit():
    """Fixture to mock Streamlit functionality."""
    with patch('streamlit.set_page_config') as mock_set_page_config, \
         patch('streamlit.title') as mock_title, \
         patch('streamlit.chat_input') as mock_chat_input, \
         patch('streamlit.chat_message') as mock_chat_message, \
         patch('streamlit.error') as mock_error, \
         patch('streamlit.markdown') as mock_markdown, \
         patch('streamlit.empty') as mock_empty, \
         patch('streamlit.sidebar.checkbox') as mock_checkbox, \
         patch('streamlit.session_state', new_callable=dict) as mock_session_state:
        
        # Setup mock chat_message context manager
        mock_chat_message.return_value.__enter__.return_value = MagicMock()
        mock_chat_message.return_value.__exit__.return_value = None
        
        # Setup mock empty context manager
        mock_empty.return_value = MagicMock()
        
        # Setup mock checkbox to return True for streaming
        mock_checkbox.return_value = True
        
        yield {
            'set_page_config': mock_set_page_config,
            'title': mock_title,
            'chat_input': mock_chat_input,
            'chat_message': mock_chat_message,
            'error': mock_error,
            'markdown': mock_markdown,
            'empty': mock_empty,
            'checkbox': mock_checkbox,
            'session_state': mock_session_state
        }

@pytest.fixture
def mock_api_client():
    """Fixture to mock API client."""
    # Mock the get_response function
    with patch('app.get_response') as mock_get_response, \
         patch('app.get_streaming_response') as mock_get_streaming_response:
        
        # Setup the regular response mock
        mock_get_response.return_value = "Test response"
        
        # Setup the streaming response mock
        async def mock_streaming_generator():
            yield "Hello"
            yield " world"
            yield "!"
        
        # Create an AsyncMock that returns our generator
        mock_get_streaming_response.return_value = mock_streaming_generator()
        
        yield {
            'get_response': mock_get_response,
            'get_streaming_response': mock_get_streaming_response
        }

@pytest.fixture
def chat_app(mock_streamlit):
    """Fixture to create a ChatApp instance."""
    return ChatApp(use_streaming=True)

def test_chat_app_initialization(chat_app, mock_streamlit):
    """Test ChatApp initialization."""
    # Verify page config was set
    mock_streamlit['set_page_config'].assert_called_once_with(
        page_title="Chat with RAG",
        layout="wide"
    )
    
    # Verify session state was initialized
    assert 'messages' in mock_streamlit['session_state']
    assert mock_streamlit['session_state']['messages'] == []

def test_initialize_session_state(chat_app, mock_streamlit):
    """Test session state initialization."""
    chat_app._initialize_session_state()
    assert 'messages' in mock_streamlit['session_state']
    assert mock_streamlit['session_state']['messages'] == []

def _fake_streaming(chunks, calls=None):
    """Stand-in for api_client.get_streaming_response: feeds the callback like the real one."""
    async def fake(user_input, callback=None, history=None):
        if calls is not None:
            calls.append((user_input, list(history or [])))
        for chunk in chunks:
            if callback:
                callback(chunk)
            yield chunk
    return fake


def test_handle_streaming_response_renders_progressively_and_saves_full_text(chat_app, mock_streamlit):
    """Runs the real asyncio.run(run_streaming) path with a fake client."""
    placeholder = MagicMock()
    calls = []
    mock_streamlit['session_state']['messages'] = [
        {'role': 'user', 'content': 'earlier'},
        {'role': 'assistant', 'content': 'reply'},
        {'role': 'user', 'content': 'now'},
    ]
    with patch('app.get_streaming_response', _fake_streaming(["Hello", " world", "!"], calls)):
        chat_app._handle_streaming_response("now", placeholder)

    assert [c.args[0] for c in placeholder.markdown.call_args_list] == [
        "Hello", "Hello world", "Hello world!"
    ]
    assert mock_streamlit['session_state']['messages'][-1] == {
        'role': 'assistant', 'content': 'Hello world!'
    }
    # earlier turns, not the prompt being answered, are sent as history
    assert calls == [("now", [
        {'role': 'user', 'content': 'earlier'},
        {'role': 'assistant', 'content': 'reply'},
    ])]


def test_handle_user_input_streams_into_the_assistant_message(chat_app, mock_streamlit):
    mock_placeholder = MagicMock()
    mock_streamlit['empty'].return_value = mock_placeholder

    with patch('app.get_streaming_response', _fake_streaming(["Hi ", "there"])):
        chat_app._handle_user_input("Hello, how are you?")

    mock_streamlit['markdown'].assert_called_once_with("Hello, how are you?")
    assert mock_placeholder.markdown.call_args_list[-1].args == ("Hi there",)
    assert mock_streamlit['session_state']['messages'] == [
        {'role': 'user', 'content': 'Hello, how are you?'},
        {'role': 'assistant', 'content': 'Hi there'},
    ]


def test_streaming_end_to_end_through_the_real_api_client(chat_app, mock_streamlit):
    """App -> RAGAPIClient -> SSE parsing, with only the HTTP session faked."""
    lines = [
        b'data: {"content": "Par"}\n',
        b"\n",
        b'data: {"content": "is"}\n',
        b"data: [DONE]\n",
    ]

    class Content:
        def __aiter__(self):
            async def gen():
                for line in lines:
                    yield line
            return gen()

    class Response:
        status = 200
        content = Content()

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

    sent = {}

    class Session:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        def post(self, url, json=None, headers=None):
            sent.update(url=url, json=json)
            return Response()

    placeholder = MagicMock()
    with patch('aiohttp.ClientSession', return_value=Session()), \
         patch.dict(os.environ, {"API_BASE_URL": "http://backend:8000"}):
        mock_streamlit['session_state']['messages'] = [{'role': 'user', 'content': 'Capital of France?'}]
        chat_app._handle_streaming_response("Capital of France?", placeholder)

    assert sent["url"] == "http://backend:8000/chat/stream"
    assert sent["json"] == {"user_prompt": "Capital of France?", "history": []}
    assert placeholder.markdown.call_args_list[-1].args == ("Paris",)
    assert mock_streamlit['session_state']['messages'][-1]['content'] == "Paris"


def test_non_streaming_response_is_rendered_and_saved(chat_app, mock_streamlit, mock_api_client):
    chat_app.use_streaming = False
    mock_placeholder = MagicMock()
    mock_streamlit['empty'].return_value = mock_placeholder

    chat_app._handle_user_input("Hello")

    mock_placeholder.markdown.assert_called_once_with("Test response")
    assert mock_streamlit['session_state']['messages'][-1] == {
        'role': 'assistant', 'content': 'Test response'
    }


def test_display_chat_history(chat_app, mock_streamlit):
    """Test displaying chat history."""
    # Setup test messages
    mock_streamlit['session_state']['messages'] = [
        {'role': 'user', 'content': 'Hello'},
        {'role': 'assistant', 'content': 'Hi there'}
    ]
    
    chat_app._display_chat_history()
    
    # Verify chat_message was called for each message
    assert mock_streamlit['chat_message'].call_count == 2
    assert mock_streamlit['markdown'].call_count == 2

def test_run_with_user_input(chat_app, mock_streamlit, mock_api_client):
    """Test the main run method with user input."""
    mock_streamlit['chat_input'].return_value = "Hello"
    
    chat_app.run()
    
    # Verify title was set
    mock_streamlit['title'].assert_called_once_with("Chat with the RAG Model")
    
    # Verify messages were handled
    assert len(mock_streamlit['session_state']['messages']) == 2

def test_run_without_user_input(chat_app, mock_streamlit):
    """Test the main run method without user input."""
    mock_streamlit['chat_input'].return_value = None
    
    chat_app.run()
    
    # Verify title was set
    mock_streamlit['title'].assert_called_once_with("Chat with the RAG Model")
    
    # Verify no messages were added
    assert len(mock_streamlit['session_state']['messages']) == 0 

def test_previous_turns_excludes_current_prompt(chat_app, mock_streamlit):
    mock_streamlit['session_state']['messages'] = [
        {'role': 'user', 'content': 'q1'},
        {'role': 'assistant', 'content': 'a1'},
        {'role': 'user', 'content': 'q2'},
    ]
    assert chat_app._previous_turns() == [
        {'role': 'user', 'content': 'q1'},
        {'role': 'assistant', 'content': 'a1'},
    ]


def test_non_streaming_sends_history(chat_app, mock_streamlit, mock_api_client):
    chat_app.use_streaming = False
    mock_streamlit['session_state']['messages'] = [
        {'role': 'user', 'content': 'q1'},
        {'role': 'assistant', 'content': 'a1'},
    ]
    chat_app._handle_user_input("follow up")
    mock_api_client['get_response'].assert_called_once_with(
        "follow up",
        [{'role': 'user', 'content': 'q1'}, {'role': 'assistant', 'content': 'a1'}],
    )


def _failing_streaming(chunks_before_failure=()):
    async def fake(user_input, callback=None, history=None):
        for chunk in chunks_before_failure:
            if callback:
                callback(chunk)
            yield chunk
        raise APIError("backend down")
    return fake


def test_streaming_backend_error_shows_st_error_and_stores_no_assistant_turn(chat_app, mock_streamlit):
    placeholder = MagicMock()
    mock_streamlit['session_state']['messages'] = [{'role': 'user', 'content': 'hi'}]

    with patch('app.get_streaming_response', _failing_streaming()):
        chat_app._handle_streaming_response("hi", placeholder)

    mock_streamlit['error'].assert_called_once_with(BACKEND_ERROR_MESSAGE)
    assert mock_streamlit['session_state']['messages'] == [{'role': 'user', 'content': 'hi'}]


def test_streaming_failure_after_partial_output_is_not_stored(chat_app, mock_streamlit):
    placeholder = MagicMock()
    mock_streamlit['session_state']['messages'] = [{'role': 'user', 'content': 'hi'}]

    with patch('app.get_streaming_response', _failing_streaming(["Par"])):
        chat_app._handle_streaming_response("hi", placeholder)

    mock_streamlit['error'].assert_called_once_with(BACKEND_ERROR_MESSAGE)
    assert [m['role'] for m in mock_streamlit['session_state']['messages']] == ['user']


def test_non_streaming_backend_error_shows_st_error_and_stores_no_assistant_turn(chat_app, mock_streamlit):
    chat_app.use_streaming = False

    with patch('app.get_response', side_effect=APIError("backend down")):
        chat_app._handle_user_input("hi")

    mock_streamlit['error'].assert_called_once_with(BACKEND_ERROR_MESSAGE)
    assert mock_streamlit['session_state']['messages'] == [{'role': 'user', 'content': 'hi'}]
