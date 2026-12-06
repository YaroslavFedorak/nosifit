"""Numbers drawn as a 5x7 grid of dots, as the React interface draws them
(frontend/src/ui/DotNumber.tsx): the same glyphs, so the landing and the app
show one figure face."""

from markupsafe import Markup, escape

GLYPHS = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ".": ["0", "0", "0", "0", "0", "0", "1"],
    ",": ["0", "0", "0", "0", "0", "1", "1"],
    ":": ["0", "0", "1", "0", "1", "0", "0"],
    "-": ["000", "000", "000", "111", "000", "000", "000"],
    " ": ["0", "0", "0", "0", "0", "0", "0"],
}


def dot_number(value, height=72, label=None):
    """An inline SVG of the value plus its text for screen readers.

    Unlit dots stay faintly visible, which is what makes the figure read as a
    matrix rather than as a pixel font.
    """
    text = str(value)
    rects = []
    x = 0
    for char in text:
        glyph = GLYPHS.get(char)
        if glyph is None:
            continue
        for y, row in enumerate(glyph):
            for i, on in enumerate(row):
                opacity = "" if on == "1" else ' opacity=".1"'
                rects.append(f'<rect x="{x + i + 0.09:g}" y="{y + 0.09:g}" width=".82" height=".82" rx=".16"{opacity}/>')
        x += len(glyph[0]) + 1
    width = max(x - 1, 1)
    svg = (
        f'<svg class="dots" viewBox="0 0 {width} 7" height="{height}" width="{height * width / 7:g}" '
        f'fill="currentColor" aria-hidden="true" focusable="false">{"".join(rects)}</svg>'
    )
    return Markup(f'{svg}<span class="visually-hidden">{escape(label or text)}</span>')
