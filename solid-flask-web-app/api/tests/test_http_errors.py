def test_unknown_url_returns_404_not_500(client):
    response = client.get("/this-route-does-not-exist")
    assert response.status_code == 404
    assert response.get_json()["message"] == "Not Found"


def test_wrong_method_on_api_route_still_returns_405(client):
    # /login only accepts POST; GET is a safe method, so the CSRF check does not
    # answer first.
    response = client.get("/login")
    assert response.status_code == 405
