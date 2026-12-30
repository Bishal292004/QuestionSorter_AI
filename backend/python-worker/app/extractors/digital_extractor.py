import re
import fitz  # PyMuPDF

LEGACY_HINDI_FONT_KEYWORDS = (
    "kruti",
    "devlys",
    "chanakya",
    "walkman",
    "shree-dev",
    "shreedev",
    "kundli",
    "agrasen",
    "aps-",
    "bhasha",
    "subhash",
    "ankit",
)

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]+")
# Typical Kruti Dev / Chanakya artifacts inside words (e.g. H$s{OE, S>m{dZ, n[aKQ>Zm)
KRUTI_ARTIFACT_RE = re.compile(r"[A-Za-z][${}>|_][A-Za-z]|[{}>][A-Za-z]{1,3}[${}>|]")


def _is_legacy_hindi_font(font_name: str) -> bool:
    lower = (font_name or "").lower()
    return any(k in lower for k in LEGACY_HINDI_FONT_KEYWORDS)


def _is_hindi_or_garbled_line(line: str) -> bool:
    stripped = line.strip()
    if not stripped:
        return True

    # Strip Unicode Devanagari; if little/no meaningful ASCII remains, drop the line
    without_dev = DEVANAGARI_RE.sub("", stripped).strip()
    if len(without_dev) < len(stripped) * 0.4:
        return True

    # Detect legacy Kruti Dev / Chanakya ASCII gibberish
    artifacts = len(KRUTI_ARTIFACT_RE.findall(stripped))
    if artifacts >= 2:
        return True

    return False


def extract_digital_page_text(doc: fitz.Document, page_index: int) -> dict:
    """
    Extract selectable digital English text and figure indicators from a single PDF page,
    filtering out Unicode Devanagari and legacy Hindi font spans (e.g. Kruti Dev / Chanakya).
    """
    page = doc[page_index]
    page_dict = page.get_text("dict")
    clean_lines = []

    for block in page_dict.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            span_texts = []
            for span in line.get("spans", []):
                if _is_legacy_hindi_font(span.get("font", "")):
                    continue
                txt = DEVANAGARI_RE.sub("", span.get("text", ""))
                if txt:
                    span_texts.append(txt)

            joined = "".join(span_texts).strip()
            if joined and not _is_hindi_or_garbled_line(joined):
                clean_lines.append(joined)

    text = "\n".join(clean_lines).strip()
    images = page.get_images(full=True)
    drawings = page.get_drawings()
    has_figure = len(images) > 0 or len(drawings) > 8

    return {
        "page_number": page_index + 1,
        "text": text,
        "char_count": len(text),
        "has_figure": has_figure,
    }
