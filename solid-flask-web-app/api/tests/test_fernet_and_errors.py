import pytest
from cryptography.fernet import Fernet, InvalidToken

from app.errors import APIError, APIErrorEnum
from app.fernet import decrypt, encrypt


class TestFernet:
    def test_round_trip(self, app):
        token = encrypt("JBSWY3DPEHPK3PXP")

        assert token != "JBSWY3DPEHPK3PXP"
        assert decrypt(token) == "JBSWY3DPEHPK3PXP"

    def test_tokens_are_not_deterministic(self, app):
        assert encrypt("same") != encrypt("same")

    def test_garbage_is_rejected(self, app):
        with pytest.raises(InvalidToken):
            decrypt("not-a-token")

    def test_a_token_from_another_key_is_rejected(self, app):
        token = encrypt("secret")
        app.config["FERNET_SECRET_KEY"] = Fernet.generate_key().decode()

        with pytest.raises(InvalidToken):
            decrypt(token)


class TestAPIError:
    def test_to_response(self):
        error = APIError(APIErrorEnum.user_not_found, "No such user", 404)

        assert error.to_response() == (
            {"error": APIErrorEnum.user_not_found.value, "message": "No such user"},
            404,
        )

    def test_status_defaults_to_400(self):
        assert APIError(APIErrorEnum.unknown_error, "x").status == 400


class TestAppErrorHandlers:
    def test_unhandled_exception_becomes_a_generic_500(self, app, raw_client):
        @app.get("/boom")
        def boom():
            raise RuntimeError("secret detail")

        response = raw_client.get("/boom")

        assert response.status_code == 500
        assert response.get_json() == {
            "error": APIErrorEnum.unknown_error.value,
            "message": "An unknown error occurred",
        }
        assert b"secret detail" not in response.data

    def test_api_errors_use_their_own_status_and_code(self, client, db):
        response = client.post("/login", json={"email": "x@y.com", "password": "nope"})

        assert response.status_code == 401
        assert response.get_json()["error"] == APIErrorEnum.wrong_email_password.value
