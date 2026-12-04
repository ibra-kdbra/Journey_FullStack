import pytest

from app import config as cfg
from app.config import (
    DEV_FERNET_SECRET_KEY,
    ConfigurationError,
    DevConfig,
    ProdConfig,
)

REQUIRED = {
    "MY_SOLID_APP_SECRET_KEY": "s3cret-for-tests-only-1",
    "MY_SOLID_APP_FERNET_SECRET_KEY": "x" * 44,
    "MY_SOLID_APP_DB_PASSWORD": "db-pass-for-tests-only",
    "MY_SOLID_APP_MAIL_PASSWORD": "mail-pass-for-tests-only",
}


@pytest.fixture
def clean_env(monkeypatch):
    for name in REQUIRED:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def set_all(monkeypatch):
    for name, value in REQUIRED.items():
        monkeypatch.setenv(name, value)


def test_prod_config_with_all_secrets(clean_env):
    set_all(clean_env)
    config = ProdConfig()
    assert config.SECRET_KEY == REQUIRED["MY_SOLID_APP_SECRET_KEY"]
    assert config.FERNET_SECRET_KEY == REQUIRED["MY_SOLID_APP_FERNET_SECRET_KEY"]


@pytest.mark.parametrize("missing", list(REQUIRED))
def test_prod_config_requires_each_secret(clean_env, missing):
    set_all(clean_env)
    clean_env.delenv(missing)
    with pytest.raises(ConfigurationError, match=missing):
        ProdConfig()


@pytest.mark.parametrize("name", list(REQUIRED))
def test_prod_config_rejects_empty_secret(clean_env, name):
    set_all(clean_env)
    clean_env.setenv(name, "")
    with pytest.raises(ConfigurationError, match=name):
        ProdConfig()


@pytest.mark.parametrize(
    "name,value",
    [
        ("MY_SOLID_APP_SECRET_KEY", "secret_oohhhhhh"),
        ("MY_SOLID_APP_FERNET_SECRET_KEY", DEV_FERNET_SECRET_KEY),
        ("MY_SOLID_APP_DB_PASSWORD", "my_solid_app_password"),
        ("MY_SOLID_APP_MAIL_PASSWORD", "12345678"),
    ],
)
def test_prod_config_rejects_dev_defaults(clean_env, name, value):
    set_all(clean_env)
    clean_env.setenv(name, value)
    with pytest.raises(ConfigurationError, match=name):
        ProdConfig()


def test_dev_and_test_config_keep_dev_defaults(clean_env):
    for config in (DevConfig(), cfg.TestConfig()):
        assert config.SECRET_KEY
        assert config.FERNET_SECRET_KEY == DEV_FERNET_SECRET_KEY


def test_create_app_without_config_fails_in_prod_without_secrets(clean_env):
    from app.app import create_app

    with pytest.raises(ConfigurationError):
        create_app()


def test_redis_url_includes_password_when_set():
    import os
    import subprocess
    import sys

    env = {
        **os.environ,
        "MY_SOLID_APP_REDIS_HOST": "redis",
        "MY_SOLID_APP_REDIS_PASSWORD": "p@ss/word",
    }
    code = (
        "from app.config import BaseConfig as C;"
        "print(C.CELERY['broker_url']);print(C.RATELIMIT_STORAGE_URI)"
    )
    out = subprocess.run(
        [sys.executable, "-c", code], env=env, capture_output=True, text=True, check=True
    ).stdout.split()
    assert out == ["redis://:p%40ss%2Fword@redis"] * 2


def test_select_config_defaults_keep_dev_and_prod(clean_env):
    clean_env.delenv("MY_SOLID_APP_CONFIG", raising=False)
    assert isinstance(cfg.select_config(debug=True), DevConfig)
    set_all(clean_env)
    assert isinstance(cfg.select_config(debug=False), ProdConfig)


def test_select_config_rejects_unknown_name(clean_env):
    clean_env.setenv("MY_SOLID_APP_CONFIG", "staging")
    with pytest.raises(ConfigurationError):
        cfg.select_config()


def test_e2e_config_is_sqlite_and_needs_no_services(clean_env, tmp_path):
    db_file = tmp_path / "e2e.sqlite3"
    clean_env.setenv("MY_SOLID_APP_CONFIG", "e2e")
    clean_env.setenv("MY_SOLID_APP_E2E_DB", str(db_file))
    config = cfg.select_config()
    assert isinstance(config, cfg.E2EConfig)
    assert config.SQLALCHEMY_DATABASE_URI == f"sqlite:///{db_file}"
    assert config.CELERY["task_always_eager"] is True
    assert config.RATELIMIT_STORAGE_URI == "memory://"
    # The CSRF protection the UI client has to satisfy stays on.
    assert config.CSRF_PROTECTION is True


def test_e2e_fixtures_reset_the_sqlite_database(clean_env, tmp_path):
    from app.app import create_app
    from app.db.user import User
    from scripts.add_fixtures import add_fixtures

    clean_env.setenv("MY_SOLID_APP_CONFIG", "e2e")
    clean_env.setenv("MY_SOLID_APP_E2E_DB", str(tmp_path / "e2e.sqlite3"))
    add_fixtures()
    add_fixtures()  # resetting twice leaves exactly the one admin
    app = create_app(config_object=cfg.select_config())
    with app.app_context():
        users = User.query.all()
        assert [(u.email, u.is_admin) for u in users] == [("admin@test.nl", True)]
