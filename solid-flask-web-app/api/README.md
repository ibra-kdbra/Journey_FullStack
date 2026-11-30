# Flask API Backend

This is the API backend for the Solid-Flask web application.
It is based on [Flask](https://flask.palletsprojects.com/en/stable/) and [SQLAlchemy](https://www.sqlalchemy.org/).
For the rest of the dependencies, see `requirements.txt`.

## Installation

### Local Development

```bash
make deps
make fixtures
make server
```

## Configuration

The API is configured with environment variables, all read in `app/config.py`. Copy `.env.example` to
`.env` and fill it in; unset variables fall back to the defaults below.

| Variable | Default | Meaning |
| --- | --- | --- |
| `MY_SOLID_APP_SECRET_KEY` | dev value (dev/test only) | Signs session cookies. **Required in production.** |
| `MY_SOLID_APP_FERNET_SECRET_KEY` | dev value (dev/test only) | Fernet key that encrypts stored TOTP secrets. **Required in production.** |
| `MY_SOLID_APP_DB_PASSWORD` | dev value (dev/test only) | Database password. **Required in production.** |
| `MY_SOLID_APP_MAIL_PASSWORD` | dev value (dev/test only) | SMTP password. **Required in production.** |
| `MY_SOLID_APP_DB_NAME` | `my_solid_app_db` | Database name. |
| `MY_SOLID_APP_DB_USER` | `my_solid_app_user` | Database user. |
| `MY_SOLID_APP_DB_HOST` | `127.0.0.1` | Database host. |
| `MY_SOLID_APP_DB_PORT` | `3306` | Database port. |
| `MY_SOLID_APP_REDIS_HOST` | `localhost` | Redis host used by Celery and the rate limiter. |
| `MY_SOLID_APP_REDIS_PASSWORD` | empty (no auth) | Redis password, if the server uses `requirepass`. |
| `MY_SOLID_APP_MAIL_SERVER` | `localhost` | SMTP server. |
| `MY_SOLID_APP_MAIL_PORT` | `1025` | SMTP port. |
| `MY_SOLID_APP_MAIL_USE_SSL` | `False` | `True` to use SSL for SMTP (any other value disables it). |
| `MY_SOLID_APP_MAIL_USERNAME` | `mysolidapp@mail.com` | SMTP username. |
| `MY_SOLID_APP_MAIL_DEFAULT_SENDER` | `mysolidapp@mail.com` | From address of outgoing mail. |
| `MY_SOLID_APP_FRONTEND_URL` | `http://localhost:5173` | Base URL of the UI, used in links in emails. |
| `MY_SOLID_APP_PASSWORD_RESET_TOKEN_EXPIRE_HOURS` | `1` | Lifetime of password reset tokens. |
| `MY_SOLID_APP_FILE_LOGGING` | `False` | `True` to also log to `api.log`. |
| `MY_SOLID_APP_RATELIMIT_STORAGE_URI` | `redis://<REDIS_HOST>` | Storage backend for the rate limiter. |
| `MY_SOLID_APP_LOGIN_RATE_LIMIT` | `10 per minute` | Login limit per client address. |
| `MY_SOLID_APP_LOGIN_ACCOUNT_RATE_LIMIT` | `20 per 15 minutes` | Login limit per account. |
| `MY_SOLID_APP_PASSWORD_RESET_RATE_LIMIT` | `5 per hour` | Password reset limit. |
| `MY_SOLID_APP_MAX_2FA_ATTEMPTS` | `5` | Failed 2FA attempts allowed before lockout. |
| `MY_SOLID_APP_TRUSTED_PROXY_COUNT` | `0` | Number of reverse proxies in front of the API (`1` behind the bundled nginx). Their `X-Forwarded-For` and `X-Forwarded-Proto` headers are trusted, so rate limits and logs use the client address. |

In production (`ProdConfig`, used whenever Flask debug is off) the four secrets marked required must be set:
the app refuses to start if one is missing or equals a development default. Generate them with:

```bash
# MY_SOLID_APP_SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(48))"
# MY_SOLID_APP_FERNET_SECRET_KEY
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

The CSRF protection and the `Secure`/`HttpOnly`/`SameSite` cookie flags are not configurable by variable;
they are set per environment in `app/config.py`.

## Testing

```bash
make test
make test_cov
```

## Versions

- [Python](https://www.python.org/) 3.13 (see `.python-version`)
