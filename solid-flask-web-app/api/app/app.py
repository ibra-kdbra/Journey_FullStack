import logging
from logging.handlers import RotatingFileHandler

from celery import Celery, Task
from flask import Flask, request
from flask.typing import ResponseReturnValue
from flask_limiter import RateLimitExceeded
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from app.commands import register_commands
from app.config import DevConfig, E2EConfig, ProdConfig, TestConfig
from app.csrf import init_csrf
from app.errors import APIError, APIErrorEnum
from app.extensions import api, db, limiter, login_manager, mail, migrate


def create_app(
    config_object: DevConfig | ProdConfig | TestConfig | E2EConfig | None = None,
):
    """Build the Flask application.

    config_object defaults to a fresh ProdConfig built per call. It used to be
    a `= ProdConfig()` default argument, which Python evaluates once at import:
    every caller that did not pass its own shared that instance, and anything
    ProdConfig read from the environment was read when the module was imported
    rather than when the app was made (issue #1435).
    """
    if config_object is None:
        config_object = ProdConfig()

    app = Flask(__name__)
    app.config.from_object(config_object)
    if app.config["TRUSTED_PROXY_COUNT"] > 0:
        # Behind nginx the client address is in X-Forwarded-For; without this
        # every client would share the proxy's address for rate limiting.
        # X-Forwarded-Proto is trusted for the same reason, so request.scheme and
        # the Secure-cookie logic see https rather than the proxy hop's http.
        proxies = app.config["TRUSTED_PROXY_COUNT"]
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=proxies, x_proto=proxies)

    db.init_app(app)
    login_manager.init_app(app)
    api.init_app(app)
    migrate.init_app(app, db)
    mail.init_app(app)
    limiter.init_app(app)
    init_celery_app(app)

    init_csrf(app)
    register_commands(app)

    @api.errorhandler(APIError)
    def handle_api_error(error):
        app.logger.info(
            "%s %s - error: %s [%s %s]",
            request.method,
            request.path,
            error.status,
            error.code.value,
            error.code.name,
        )
        return error.to_response()

    @app.errorhandler(RateLimitExceeded)
    @api.errorhandler(RateLimitExceeded)
    def handle_rate_limit(error):
        app.logger.warning(
            "%s %s - rate limit exceeded: %s", request.method, request.path, error
        )
        return APIError(
            APIErrorEnum.too_many_requests,
            "Too many requests, please try again later",
            429,
        ).to_response()

    @app.errorhandler(HTTPException)
    def handle_http_error(error: HTTPException) -> ResponseReturnValue:
        # Without this, the catch-all below turns werkzeug's NotFound,
        # MethodNotAllowed, etc. into 500 unknown_error responses.
        status = error.code or 500
        if status >= 500:
            return handle_generic_error(error)
        app.logger.info(
            "%s %s - %s %s", request.method, request.path, error.code, error.name
        )
        return {
            "error": APIErrorEnum.invalid_request.value,
            "message": error.name,
        }, status

    @app.errorhandler(Exception)
    def handle_generic_error(error):
        app.logger.exception(
            "Internal Server Error: %s %s [%s] %s %s",
            request.method,
            request.path,
            500,
            str(error),
            repr(error),
        )
        return {
            "error": APIErrorEnum.unknown_error.value,
            "message": "An unknown error occurred",
        }, 500

    @app.after_request
    def logging_after_request(response):
        app.logger.info(
            "%s %s [%s] %s %s %s",
            request.method,
            request.path,
            response.status,
            request.referrer,
            request.remote_addr,
            request.user_agent,
        )
        return response

    gunicorn_logger = logging.getLogger("gunicorn.error")
    app.logger.handlers = gunicorn_logger.handlers
    app.logger.setLevel(logging.DEBUG if app.config["DEBUG"] else logging.INFO)

    if app.config["FILE_LOGGING"]:
        file_handler = RotatingFileHandler("api.log")
        file_handler.setLevel(logging.DEBUG if app.config["DEBUG"] else logging.INFO)
        file_handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]"
            )
        )
        app.logger.addHandler(file_handler)

    return app


def init_celery_app(app) -> Celery:
    class FlaskTask(Task):
        def __call__(self, *args: object, **kwargs: object) -> object:
            with app.app_context():
                return self.run(*args, **kwargs)

    celery_app = Celery(app.name, task_cls=FlaskTask)
    celery_app.config_from_object(app.config["CELERY"])
    celery_app.set_default()
    app.extensions["celery"] = celery_app
    return celery_app
