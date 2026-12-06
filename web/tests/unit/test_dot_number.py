from web.app.routes.public.dot_number import dot_number


def test_screen_readers_get_the_value_as_text():
    html = str(dot_number("2 200", 72))
    assert 'aria-hidden="true"' in html
    assert '<span class="visually-hidden">2 200</span>' in html


def test_label_replaces_the_spoken_text_and_is_escaped():
    html = str(dot_number(78, 40, label="78 <of> 100"))
    assert "78 &lt;of&gt; 100" in html
    assert "<of>" not in html


def test_unknown_characters_draw_nothing():
    assert "<rect" not in str(dot_number("?", 40))
