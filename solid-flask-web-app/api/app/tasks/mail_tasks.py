from collections.abc import Callable
from string import Template
from typing import cast
from urllib.parse import urlencode

from celery import Task, shared_task
from celery.utils.log import get_task_logger
from flask_mail import Message

from app.config import (
    MY_SOLID_APP_FRONTEND_URL,
    MY_SOLID_APP_PASSWORD_RESET_TOKEN_EXPIRE_HOURS,
)
from app.extensions import mail

logger = get_task_logger(__name__)


def mail_task(func: Callable[..., None]) -> Task:
    """Register ``func`` as a Celery task that ignores its result.

    ``shared_task`` returns a lazy ``Proxy``, which celery's own annotations
    describe as ``Any | Proxy`` and then mis-type ``.delay`` on. The cast gives
    callers the ``Task`` interface they actually get at runtime.
    """
    return cast(Task, shared_task(ignore_result=True)(func))


@mail_task
def send_forgot_password_email(*, receiver: str, reset_token: str):
    query = urlencode({"email": receiver, "reset_token": reset_token})
    reset_link = f"{MY_SOLID_APP_FRONTEND_URL}/reset-password?{query}"

    with open("./email_templates/forgot_password.html") as file:
        html_content = file.read()

    html_content = Template(html_content).safe_substitute(
        reset_link=reset_link,
        reset_hours=MY_SOLID_APP_PASSWORD_RESET_TOKEN_EXPIRE_HOURS,
    )

    message = Message(
        subject="🛁 MySolidApp - Password reset",
        recipients=[receiver],
        html=html_content,
    )
    mail.send(message)


@mail_task
def send_email_verification_email(*, receiver: str, verification_token: str):
    query = urlencode({"email": receiver, "verification_token": verification_token})
    verification_link = f"{MY_SOLID_APP_FRONTEND_URL}/verify-email?{query}"

    with open("./email_templates/verify_email.html") as file:
        html_content = file.read()

    html_content = Template(html_content).safe_substitute(
        verification_link=verification_link
    )

    message = Message(
        subject="🛁 MySolidApp - Email verification",
        recipients=[receiver],
        html=html_content,
    )
    mail.send(message)
