HX = {"HX-Request": "true", "HX-Current-URL": "http://testserver/authors"}
AUTHOR = {"first_name": "Ada", "last_name": "Lovelace", "email": "ada@example.com"}


def add_author(client):
    return client.post("/authors/add", data=AUTHOR, headers=HX)


def test_home_page_renders(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]


def test_books_and_authors_pages_render_when_empty(client):
    assert client.get("/books").status_code == 200
    assert client.get("/authors").status_code == 200


def test_static_assets_are_served(client):
    # layout links /static/fontawesome-free/...; keep exactly one copy working
    assert client.get("/static/fontawesome-free/css/all.min.css").status_code == 200


def test_add_author_then_list_it(client):
    res = add_author(client)
    assert res.status_code == 200
    page = client.get("/authors")
    assert "Lovelace" in page.text


def test_duplicate_author_email_is_rejected(client):
    assert add_author(client).status_code == 200
    again = add_author(client)
    assert again.status_code == 400
    assert again.json()["detail"] == "Email already registered"


def test_add_book_then_list_and_search_it(client):
    add_author(client)
    res = client.post("/books/add", data={"title": "Notes", "pages": "42", "author_id": "1"})
    assert res.status_code == 302
    assert "Notes" in client.get("/books").text
    found = client.get("/books/search", params={"search_text": "notes"}, headers={"HX-Request": "true"})
    assert found.status_code == 200
    assert "Notes" in found.text


def test_duplicate_book_title_is_rejected(client):
    add_author(client)
    data = {"title": "Notes", "pages": "42", "author_id": "1"}
    assert client.post("/books/add", data=data).status_code == 302
    assert client.post("/books/add", data=data).status_code == 400


def test_search_requires_search_text(client):
    assert client.get("/books/search").status_code == 422


# One test per route that renders a Jinja template. These guard the
# `TemplateResponse(request, name, context)` call shape that current
# Starlette/FastAPI require (the old `TemplateResponse(name, {"request": ...})`
# form raises TypeError on every route).
def _is_html(res):
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]
    assert "<" in res.text


def test_template_author_add_form(client):
    _is_html(client.get("/author/add"))


def test_template_authors_cancel_add_on_authors_and_home(client):
    _is_html(client.get("/authors/cancel_add", headers={"HX-Current-URL": "http://testserver/authors"}))
    _is_html(client.get("/authors/cancel_add", headers={"HX-Current-URL": "http://testserver/"}))


def test_template_add_author_from_home_returns_book_form_partial(client):
    res = client.post(
        "/authors/add", data=AUTHOR, headers={"HX-Request": "true", "HX-Current-URL": "http://testserver/"}
    )
    _is_html(res)


def test_template_close_authors_books(client):
    _is_html(client.get("/authors/close_books/1"))


def test_template_authors_books(client):
    add_author(client)
    client.post("/books/add", data={"title": "Notes", "pages": "42", "author_id": "1"})
    res = client.get("/author/books/1")
    _is_html(res)
    assert "Notes" in res.text


def test_template_books_add_form_lists_authors(client):
    add_author(client)
    res = client.get("/books/add")
    _is_html(res)
    assert "Lovelace" in res.text


def test_template_books_cancel_add(client):
    _is_html(client.get("/books/cancel_add"))


def test_template_books_search_full_page_without_htmx_header(client):
    add_author(client)
    client.post("/books/add", data={"title": "Notes", "pages": "42", "author_id": "1"})
    res = client.get("/books/search", params={"search_text": "notes"})
    _is_html(res)
    assert "Notes" in res.text


def test_author_books_for_unknown_author_is_404(client):
    assert client.get("/author/books/999").status_code == 404


def test_non_htmx_requests_do_not_crash_without_hx_headers(client):
    # Browsers/curl do not send HX-Current-URL; the routes must not 500.
    res = client.post("/authors/add", data=AUTHOR)
    assert res.status_code == 302
    _is_html(client.get("/authors/cancel_add"))


def test_add_book_with_non_numeric_pages_is_422(client):
    add_author(client)
    res = client.post("/books/add", data={"title": "Bad", "pages": "x", "author_id": "1"})
    assert res.status_code == 422
