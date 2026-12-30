import cv2
import numpy as np
from PIL import Image


def preprocess_for_ocr(pil_image: Image.Image) -> Image.Image:
    """
    Apply grayscale conversion, contrast enhancement, and adaptive denoising
    to improve Tesseract OCR accuracy on scanned question papers.
    """
    img_np = np.array(pil_image.convert("RGB"))
    gray = cv2.cvtColor(img_np, cv2.COLOR_RGB2GRAY)

    # Gentle bilateral filter preserves edges while reducing scan speckle
    denoised = cv2.bilateralFilter(gray, 5, 50, 50)

    # Adaptive thresholding for uneven scan lighting
    thresh = cv2.adaptiveThreshold(
        denoised,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )

    return Image.fromarray(thresh)
