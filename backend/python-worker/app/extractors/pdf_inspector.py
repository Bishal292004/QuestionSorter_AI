import fitz  # PyMuPDF


def inspect_pdf(pdf_path: str) -> dict:
    """
    Inspect a PDF file and return page count and basic per-page characteristics.
    """
    doc = fitz.open(pdf_path)
    try:
        page_count = len(doc)
        pages_info = []
        for idx in range(page_count):
            page = doc[idx]
            text = page.get_text("text") or ""
            images = page.get_images(full=True)
            drawings = page.get_drawings()
            pages_info.append({
                "page_number": idx + 1,
                "digital_char_count": len(text.strip()),
                "image_count": len(images),
                "drawing_count": len(drawings),
                "has_figure": len(images) > 0 or len(drawings) > 8,
            })

        return {
            "page_count": page_count,
            "pages_info": pages_info,
        }
    finally:
        doc.close()
