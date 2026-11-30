import asyncio
import json
import logging
import os
from collections.abc import AsyncGenerator, Callable

import aiohttp
from dotenv import load_dotenv

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class APIError(Exception):
    """The backend could not be reached or returned an error.

    Every failure of the client surfaces as this type, so callers only need to
    catch one exception. Some failures are raised immediately because retrying
    cannot fix them (a 4xx response, or a stream that already produced output).
    """


class RAGAPIClient:
    def __init__(self, base_url: str | None = None, max_retries: int = 3, retry_delay: float = 1.0, api_key: str | None = None):
        load_dotenv()
        self.base_url = base_url or os.getenv("API_BASE_URL", "http://localhost:8000")
        self.max_retries = max_retries
        self.retry_delay = retry_delay
        self.api_key = api_key if api_key is not None else os.getenv("API_KEY", "")

    def get_response(self, user_input: str, history: list | None = None) -> str:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(self._get_response_async(user_input, history))
        finally:
            loop.close()

    async def get_streaming_response(self, user_input: str, callback: Callable[[str], None] | None = None, history: list | None = None) -> AsyncGenerator[str, None]:
        async for chunk in self._get_streaming_response_async(user_input, callback, history):
            yield chunk

    def _headers(self) -> dict:
        """Auth header for the backend; empty when no key is configured."""
        return {"X-API-Key": self.api_key} if self.api_key else {}

    @staticmethod
    def _build_payload(user_input: str, history: list | None) -> dict:
        """Chat request body: the new prompt plus the earlier turns (oldest first)."""
        return {
            "user_prompt": user_input,
            "history": [
                {"role": m["role"], "content": m["content"]} for m in (history or [])
            ],
        }

    async def _get_response_async(self, user_input: str, history: list | None = None) -> str:
        url = f"{self.base_url}/chat"
        payload = self._build_payload(user_input, history)

        for attempt in range(self.max_retries):
            try:
                async with aiohttp.ClientSession() as session:
                    async with session.post(url, json=payload, headers=self._headers()) as response:
                        if response.status == 200:
                            data = await response.json()
                            return data.get("response", "")
                        else:
                            await self._log_and_retry(response, attempt)
            except APIError:
                raise
            except Exception as e:
                if attempt < self.max_retries - 1:
                    logger.error(f"Request error (attempt {attempt+1}): {str(e)}")
                    await asyncio.sleep(self.retry_delay)
                else:
                    raise APIError(f"Failed to get response after {self.max_retries} attempts: {str(e)}") from e

    async def _get_streaming_response_async(self, user_input: str, callback: Callable[[str], None] | None = None, history: list | None = None) -> AsyncGenerator[str, None]:
        url = f"{self.base_url}/chat/stream"
        payload = self._build_payload(user_input, history)

        yielded_any = False
        for attempt in range(self.max_retries):
            try:
                async with aiohttp.ClientSession() as session:
                    async with session.post(url, json=payload, headers=self._headers()) as response:
                        if response.status == 200:
                            async for chunk in self._handle_response_stream(response, callback):
                                yielded_any = True
                                yield chunk
                            return
                        else:
                            await self._log_and_retry(response, attempt)
            except APIError:
                raise
            except Exception as e:
                if yielded_any:
                    # Re-POSTing would replay chunks the caller already has.
                    logger.error(f"Streaming request failed after partial output: {str(e)}")
                    raise APIError(f"Streaming response failed after partial output: {str(e)}") from e
                if attempt < self.max_retries - 1:
                    logger.error(f"Streaming request error (attempt {attempt+1}): {str(e)}")
                    await asyncio.sleep(self.retry_delay)
                else:
                    raise APIError(f"Failed to get streaming response after {self.max_retries} attempts: {str(e)}") from e

    async def _handle_response_stream(self, response: aiohttp.ClientResponse, callback: Callable[[str], None] | None) -> AsyncGenerator[str, None]:
        async for line in response.content:
            line = line.decode('utf-8').strip()
            if not line.startswith("data: "):
                continue
            data = line[6:]
            if data == "[DONE]":
                break
            content_or_error = self._parse_stream_line(data)
            if content_or_error is not None:
                if callback:
                    callback(content_or_error)
                yield content_or_error

    def _parse_stream_line(self, data: str) -> str | None:
        try:
            json_data = json.loads(data)
            if 'content' in json_data:
                return json_data['content']
            elif 'error' in json_data:
                logger.error(f"Streaming error: {json_data['error']}")
                return f"Error: {json_data['error']}"
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse JSON: {data}")
        return None

    async def _log_and_retry(self, response: aiohttp.ClientResponse, attempt: int):
        error_text = await response.text()
        logger.error(f"API error (attempt {attempt+1}/{self.max_retries}): {response.status} - {error_text}")
        if 400 <= response.status < 500:
            # Client errors (e.g. 422 validation) will not succeed on retry.
            raise APIError(f"API error: {response.status} - {error_text}")
        if attempt < self.max_retries - 1:
            await asyncio.sleep(self.retry_delay)
        else:
            raise APIError(f"API error: {response.status} - {error_text}")

def get_response(user_input: str, history: list | None = None) -> str:
    return RAGAPIClient().get_response(user_input, history)


async def get_streaming_response(
    user_input: str,
    callback: Callable[[str], None] | None = None,
    history: list | None = None,
) -> AsyncGenerator[str, None]:
    async for chunk in RAGAPIClient().get_streaming_response(user_input, callback, history):
        yield chunk
