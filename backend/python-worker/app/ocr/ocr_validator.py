def validate_ocr_result(ocr_result: dict, min_confidence: float = 55.0) -> list:
    """
    Return quality flags for an OCR page result without silently discarding text.
    """
    flags = []
    text = (ocr_result.get("text") or "").strip()
    conf = ocr_result.get("ocr_confidence", 0.0)

    if not text:
        flags.append("empty_ocr_output")
    if conf < min_confidence:
        flags.append("poor_ocr_confidence")

    return flags
