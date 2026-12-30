import re


def evaluate_text_quality(text: str, min_chars: int = 40) -> dict:
    """
    Determine whether extracted digital text is usable or requires OCR fallback.
    """
    stripped = (text or "").strip()
    char_count = len(stripped)

    if char_count == 0:
        return {"needs_ocr": True, "reason": "empty_digital_text", "printable_ratio": 0.0}

    if char_count < min_chars:
        return {"needs_ocr": True, "reason": "low_char_count", "printable_ratio": 1.0}

    # Detect replacement characters or garbled font encodings
    bad_chars = len(re.findall(r"[\ufffd\x00-\x08\x0b\x0c\x0e-\x1f]", stripped))
    printable_ratio = max(0.0, (char_count - bad_chars) / char_count)

    if printable_ratio < 0.85:
        return {"needs_ocr": True, "reason": "garbled_encoding", "printable_ratio": round(printable_ratio, 3)}

    return {"needs_ocr": False, "reason": "ok", "printable_ratio": round(printable_ratio, 3)}
