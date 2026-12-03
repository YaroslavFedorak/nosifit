import pytest


@pytest.mark.parametrize(
    ("path", "target"),
    [
        ("/login", "/auth/login"),
        ("/register", "/auth/register"),
        ("/signup", "/auth/register"),
    ],
)
def test_short_addresses_lead_to_the_sign_in_pages(client, path, target):
    response = client.get(path)
    assert response.status_code == 301
    assert response.headers["Location"].endswith(target)


@pytest.mark.parametrize(
    ("path", "asset"),
    [
        ("/favicon.ico", "img/brand/favicon.ico"),
        ("/apple-touch-icon.png", "img/brand/apple-touch-icon.png"),
        ("/apple-touch-icon-precomposed.png", "img/brand/apple-touch-icon.png"),
    ],
)
def test_root_icons_point_at_the_brand_files(client, path, asset):
    response = client.get(path)
    assert response.status_code == 302
    assert response.headers["Location"].endswith(asset)
    assert client.get(response.headers["Location"]).status_code == 200


def test_robots_keeps_crawlers_out_of_private_pages(client):
    response = client.get("/robots.txt")
    assert response.status_code == 200
    assert response.mimetype == "text/plain"
    assert "Disallow: /app/" in response.get_data(as_text=True)
