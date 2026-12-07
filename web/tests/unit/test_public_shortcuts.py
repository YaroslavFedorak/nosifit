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
    assert "Sitemap: http://localhost/sitemap.xml" in response.get_data(as_text=True)


def test_sitemap_lists_only_public_pages(client):
    response = client.get("/sitemap.xml")
    assert response.status_code == 200
    assert response.mimetype == "application/xml"
    body = response.get_data(as_text=True)
    assert "<loc>http://localhost/</loc>" in body
    assert "<loc>http://localhost/privacy</loc>" in body
    assert "/app/" not in body and "/auth/" not in body


@pytest.mark.parametrize("locale", ["en", "uk", "ru", "pl"])
def test_landing_has_a_link_preview_in_the_visitor_language(client, locale):
    client.set_cookie("nosifit_locale", locale)
    body = client.get("/").get_data(as_text=True)
    assert '<link rel="canonical" href="http://localhost/" />' in body
    assert 'name="twitter:card" content="summary_large_image"' in body
    image = body.split('property="og:image" content="', 1)[1].split('"', 1)[0]
    assert image.endswith(f"/img/share/share-{locale}.png")
    assert client.get(image.removeprefix("http://localhost")).status_code == 200
