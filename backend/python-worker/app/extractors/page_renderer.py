import io
import fitz  # PyMuPDF
from PIL import Image


def render_page_to_pil(doc: fitz.Document, page_index: int, dpi: int = 250) -> Image.Image:
    """
    Render a PDF page to a PIL Image at the specified DPI for OCR.
    """
    page = doc[page_index]
    zoom = dpi / 72.0
    matrix = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=matrix, alpha=False)
    img_bytes = pix.tobytes("png")
    return Image.open(io.BytesIO(img_bytes))
