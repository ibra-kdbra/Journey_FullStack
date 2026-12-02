import os
import sys
import tempfile

import pytest

# Point the app at a throwaway SQLite file *before* it is imported, because
# db/database.py builds its engine at import time.
_tmp = tempfile.TemporaryDirectory()
os.environ["SQLALCHEMY_DATABASE_URL"] = f"sqlite:///{_tmp.name}/test.db"

# Allow `import main`, `import db...` when pytest runs from the repo root.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

from db.database import engine  # noqa: E402
from main import app  # noqa: E402
from models import models  # noqa: E402


@pytest.fixture()
def client():
    models.Base.metadata.drop_all(bind=engine)
    models.Base.metadata.create_all(bind=engine)
    with TestClient(app, follow_redirects=False) as c:
        yield c
