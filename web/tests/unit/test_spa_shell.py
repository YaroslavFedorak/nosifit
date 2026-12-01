"""The /app shell: who may open which page, and what it hands to the React bundle."""

import json
import re

PASSWORD = "password123"


def _login(client, user):
    response = client.post("/auth/login", data={"email": user.email, "password": PASSWORD})
    assert response.status_code in (302, 303)


def _bootstrap(response):
    html = response.get_data(as_text=True)
    match = re.search(r'<script id="nosi-bootstrap" type="application/json">(.*?)</script>', html, re.S)
    assert match, "the shell must carry its bootstrap data"
    return json.loads(match.group(1))


def test_public_pages_render_the_shell_for_visitors(client):
    for path in ("/app/welcome", "/app/how-it-works"):
        response = client.get(path)
        assert response.status_code == 200, path
        assert b'<div id="root"></div>' in response.data
        assert _bootstrap(response)["user"] is None


def test_user_pages_send_visitors_to_sign_in(client):
    for path in ("/app/dashboard", "/app/training", "/app/nutrition", "/app/recovery"):
        response = client.get(path)
        assert response.status_code == 302, path
        assert "/auth/login" in response.headers["Location"]


def test_signed_in_user_gets_the_shell_with_their_name(client, user):
    _login(client, user)
    response = client.get("/app/training")
    assert response.status_code == 200
    data = _bootstrap(response)
    assert data["user"] == {"id": user.id, "name": user.username}
    assert data["locale"] in {"en", "uk", "pl", "ru"}


def test_app_root_goes_to_the_right_first_page(client, user):
    assert client.get("/app/").headers["Location"].endswith("/app/welcome")
    _login(client, user)
    assert client.get("/app/").headers["Location"].endswith("/app/dashboard")


def test_unknown_pages_are_not_served(client):
    for path in ("/app/nope", "/app/dashboard/extra", "/app/../profile"):
        assert client.get(path).status_code == 404, path


def test_shell_loads_the_versioned_bundle(app, client):
    version = app.config["ASSET_VERSION"]
    html = client.get("/app/welcome").get_data(as_text=True)
    assert f"/static/{version}/app/assets/app.js" in html
    assert f"/static/{version}/app/assets/app.css" in html


def test_profile_and_settings_are_user_pages(client, user):
    for path in ("/app/profile", "/app/settings"):
        assert client.get(path).status_code == 302, path
    _login(client, user)
    for path in ("/app/profile", "/app/settings"):
        assert client.get(path).status_code == 200, path


def test_shell_tells_the_interface_what_the_account_may_use(client, user):
    assert _bootstrap(client.get("/app/welcome"))["features"] == {}
    _login(client, user)
    assert _bootstrap(client.get("/app/dashboard"))["features"] == {"plan_generation": bool(user.is_premium)}


def test_signed_in_pages_allow_the_barcode_scanner(client, user):
    """The food picker opens from every signed-in page; public pages keep the camera off."""
    assert "camera=()" in client.get("/app/welcome").headers["Permissions-Policy"]
    _login(client, user)
    response = client.get("/app/recovery")
    assert "camera=(self)" in response.headers["Permissions-Policy"]
    assert "'wasm-unsafe-eval'" in response.headers["Content-Security-Policy"]


def _preloads(html):
    modules = re.findall(r'rel="modulepreload"\s+href="([^"]+)"', html)
    fonts = re.findall(r'rel="preload"\s+as="font"[^>]*href="([^"]+)"', html, re.S)
    return modules, fonts


def test_shell_preloads_the_page_chunk_and_everything_it_imports(app, client, user):
    _login(client, user)
    html = client.get("/app/dashboard").get_data(as_text=True)
    modules, fonts = _preloads(html)
    names = {m.rsplit("/", 1)[-1] for m in modules}
    assert {"app.js", "Dashboard.js", "Button.js", "Calendar.js"} <= names
    assert "Training.js" not in names
    assert any(f.endswith("inter-latin-opsz-normal.woff2") for f in fonts)
    version = app.config["ASSET_VERSION"]
    for url in modules + fonts:
        assert url.startswith(f"/static/{version}/app/assets/")
        assert client.get(url).status_code == 200, url


def test_shell_preloads_only_the_pages_language(client):
    client.set_cookie("nosifit_locale", "uk")
    modules, fonts = _preloads(client.get("/app/welcome").get_data(as_text=True))
    names = {m.rsplit("/", 1)[-1] for m in modules}
    assert "uk.js" in names and "pl.js" not in names and "ru.js" not in names
    assert any(f.endswith("inter-cyrillic-opsz-normal.woff2") for f in fonts)

    client.set_cookie("nosifit_locale", "en")
    modules, fonts = _preloads(client.get("/app/welcome").get_data(as_text=True))
    assert not {"uk.js", "pl.js", "ru.js"} & {m.rsplit("/", 1)[-1] for m in modules}
    assert not any("cyrillic" in f for f in fonts)
