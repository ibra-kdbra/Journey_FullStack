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
