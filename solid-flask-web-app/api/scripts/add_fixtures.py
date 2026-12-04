from app.app import create_app
from app.config import select_config
from app.db.user import User
from app.extensions import db


def clear_database():
    db.reflect()
    db.drop_all()
    db.create_all()


def add_users(db):
    user = User(
        email="admin@test.nl",
        is_admin=True,
    )
    user.set_password("admin")

    db.session.add(user)
    db.session.commit()


def add_fixtures():
    # Dev (MySQL) by default; MY_SOLID_APP_CONFIG=e2e resets the SQLite database
    # the Cypress suite runs against.
    app = create_app(config_object=select_config(debug=True))
    with app.app_context():
        clear_database()
        add_users(db)


if __name__ == "__main__":
    add_fixtures()
