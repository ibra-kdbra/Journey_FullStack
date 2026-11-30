import logging
import warnings

from app.app import create_app
from app.config import TestConfig
from app.db.user import User
from app.resources.authentication import load_user


def test_logged_in_admin_fixture_returns_admin_user(logged_in_admin):
    assert isinstance(logged_in_admin, User)
    assert logged_in_admin.is_admin


def test_load_user_uses_session_get_without_legacy_warning(db, user):
    with warnings.catch_warnings():
        warnings.simplefilter("error")
        assert load_user(str(user.id)) == user
        assert load_user("999999") is None


def test_request_log_uses_client_address_behind_proxy():
    class BehindProxy(TestConfig):
        TRUSTED_PROXY_COUNT = 1

    messages: list[str] = []

    class Capture(logging.Handler):
        def emit(self, record):
            messages.append(record.getMessage())

    app = create_app(config_object=BehindProxy())
    # alembic's fileConfig (test_migrations) disables pre-existing loggers.
    app.logger.disabled = False
    app.logger.addHandler(Capture())
    app.test_client().get(
        "/whoami",
        headers={"X-Forwarded-For": "203.0.113.9", "X-Forwarded-Proto": "https"},
        environ_base={"REMOTE_ADDR": "172.18.0.2"},
    )
    text = "\n".join(messages)
    assert "203.0.113.9" in text
    assert "172.18.0.2" not in text
