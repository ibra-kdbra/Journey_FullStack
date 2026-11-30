import pytest
from flask import Flask
from flask_login import login_user, logout_user
from marshmallow import Schema, ValidationError, fields
from werkzeug.exceptions import NotFound, Unauthorized

from app.db.user import User
from app.errors import APIError, APIErrorEnum
from app.resources.decorators import (
    MAX_PER_PAGE,
    admin_required,
    insert_pagination_parameters,
)
from app.resources.utils import load_dict, load_or_400, pagination_query


@insert_pagination_parameters
def _echo(page=None, per_page=None):
    return page, per_page


class TestInsertPaginationParameters:
    def call(self, app: Flask, query: str):
        with app.test_request_context(f"/?{query}"):
            return _echo()

    def test_passes_both_values(self, app):
        assert self.call(app, "page=2&per_page=5") == (2, 5)

    def test_caps_per_page(self, app):
        assert self.call(app, "page=1&per_page=100000") == (1, MAX_PER_PAGE)

    @pytest.mark.parametrize("query", ["", "page=1", "per_page=5"])
    def test_needs_both_values_to_paginate(self, app, query):
        assert self.call(app, query) == (None, None)

    @pytest.mark.parametrize(
        "query", ["page=0", "page=-1", "page=abc", "page=1&per_page=0", "per_page=x"]
    )
    def test_rejects_non_positive_or_non_numeric(self, app, query):
        with pytest.raises(APIError) as error:
            self.call(app, query)

        assert error.value.status == 400
        assert error.value.code == APIErrorEnum.unknown_error


@admin_required
def _admin_only():
    return "ok"


class TestAdminRequired:
    def test_anonymous_gets_401_not_an_attribute_error(self, app, db):
        with app.test_request_context():
            with pytest.raises(Unauthorized):
                _admin_only()

    def test_non_admin_gets_403(self, app, db, user):
        with app.test_request_context():
            login_user(user)
            with pytest.raises(APIError) as error:
                _admin_only()
            logout_user()

        assert error.value.status == 403
        assert error.value.code == APIErrorEnum.must_be_admin

    def test_admin_passes_through(self, app, db, admin):
        with app.test_request_context():
            login_user(admin)
            assert _admin_only() == "ok"
            logout_user()


class _PairSchema(Schema):
    name = fields.String(required=True)


class TestLoadHelpers:
    def test_load_dict_returns_the_loaded_object(self):
        assert load_dict(_PairSchema(), {"name": "a"}) == {"name": "a"}

    def test_load_dict_lets_validation_errors_propagate(self):
        with pytest.raises(ValidationError):
            load_dict(_PairSchema(), {})

    def test_load_dict_rejects_a_schema_that_loads_many(self):
        with pytest.raises(TypeError):
            load_dict(_PairSchema(many=True), [{"name": "a"}])

    def test_load_or_400_names_the_invalid_fields(self):
        with pytest.raises(APIError) as error:
            load_or_400(_PairSchema(), {"nope": 1, "also": 2})

        assert error.value.status == 400
        assert error.value.code == APIErrorEnum.invalid_request
        assert "also, name, nope" in error.value.message


class TestPaginationQuery:
    def make_users(self, db, count):
        for index in range(count):
            user = User(email=f"user{index}@test.com", is_admin=False)
            user.set_password("password123")
            db.session.add(user)
        db.session.commit()

    def test_returns_the_requested_page_and_metadata(self, app, db):
        self.make_users(db, 5)

        items, meta = pagination_query(User, page=2, per_page=2)

        assert len(items) == 2
        assert meta == {"page": 2, "per_page": 2, "total_pages": 3, "total_items": 5}

    def test_last_page_may_be_short(self, app, db):
        self.make_users(db, 5)

        items, meta = pagination_query(User, page=3, per_page=2)

        assert len(items) == 1
        assert meta["page"] == 3

    def test_page_past_the_end_is_a_404(self, app, db):
        # Flask-SQLAlchemy aborts with NotFound unless told otherwise.
        self.make_users(db, 2)

        with pytest.raises(NotFound):
            pagination_query(User, page=9, per_page=2)

    def test_empty_table(self, app, db):
        items, meta = pagination_query(User, page=1, per_page=10)

        assert items == []
        assert meta["total_items"] == 0
