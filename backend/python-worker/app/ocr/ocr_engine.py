import os
import pytesseract
from PIL import Image


def configure_tesseract():
    cmd = os.environ.get("TESSERACT_CMD", "tesseract")
    if cmd:
        pytesseract.pytesseract.tesseract_cmd = cmd


def run_ocr(pil_image: Image.Image) -> dict:
    """
    Run Tesseract OCR on a preprocessed PIL image and return text + mean confidence.
    """
    configure_tesseract()
    data = pytesseract.image_to_data(pil_image, output_type=pytesseract.Output.DICT)
    text = (pytesseract.image_to_string(pil_image) or "").strip()

    confidences = []
    for raw_conf in data.get("conf", []):
        try:
            val = float(raw_conf)
            if val >= 0:
                confidences.append(val)
        except (ValueError, TypeError):
            continue

    mean_conf = round(sum(confidences) / len(confidences), 2) if confidences else 0.0
    return {
        "text": text,
        "ocr_confidence": mean_conf,
    }
