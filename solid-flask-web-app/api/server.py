from flask.helpers import get_debug_flag

from app.app import create_app
from app.config import select_config

CONFIG = select_config(get_debug_flag())

app = create_app(config_object=CONFIG)
celery_app = app.extensions["celery"]
