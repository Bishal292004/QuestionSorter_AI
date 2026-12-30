import argparse
import json
import os
import sys
import fitz
from dotenv import load_dotenv

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

# Ensure app/ imports resolve cleanly regardless of working directory
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
WORKER_ROOT = os.path.dirname(CURRENT_DIR)
if WORKER_ROOT not in sys.path:
    sys.path.insert(0, WORKER_ROOT)

load_dotenv(os.path.join(WORKER_ROOT, ".env"))

from app.extractors.digital_extractor import extract_digital_page_text
from app.extractors.page_renderer import render_page_to_pil
from app.extractors.text_quality import evaluate_text_quality
from app.ocr.image_preprocessor import preprocess_for_ocr
from app.ocr.ocr_engine import run_ocr
from app.ocr.ocr_validator import validate_ocr_result
from app.services.similarity_service import find_near_duplicates


def process_pdf(pdf_path: str, dpi: int = 250, min_digital_chars: int = 40) -> dict:
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF file not found: {pdf_path}")

    doc = fitz.open(pdf_path)
    pages = []
    digital_count = 0
    ocr_count = 0

    try:
        page_count = len(doc)
        for idx in range(page_count):
            digital = extract_digital_page_text(doc, idx)
            quality = evaluate_text_quality(digital["text"], min_chars=min_digital_chars)

            if not quality["needs_ocr"]:
                digital_count += 1
                pages.append({
                    "page_number": digital["page_number"],
                    "extracted_text": digital["text"],
                    "extraction_method": "digital",
                    "char_count": digital["char_count"],
                    "ocr_confidence": None,
                    "has_figure": digital["has_figure"],
                    "quality_flags": [],
                })
            else:
                pil_img = render_page_to_pil(doc, idx, dpi=dpi)
                processed_img = preprocess_for_ocr(pil_img)
                ocr_res = run_ocr(processed_img)
                flags = validate_ocr_result(ocr_res)
                ocr_text = ocr_res["text"]

                if ocr_text:
                    ocr_count += 1
                    method = "ocr"
                else:
                    method = "empty"

                pages.append({
                    "page_number": digital["page_number"],
                    "extracted_text": ocr_text,
                    "extraction_method": method,
                    "char_count": len(ocr_text),
                    "ocr_confidence": ocr_res["ocr_confidence"],
                    "has_figure": digital["has_figure"],
                    "quality_flags": flags,
                })

        if digital_count > 0 and ocr_count > 0:
            pdf_type = "mixed"
        elif ocr_count > 0:
            pdf_type = "scanned"
        elif digital_count > 0:
            pdf_type = "digital"
        else:
            pdf_type = "unknown"

        return {
            "page_count": page_count,
            "pdf_type": pdf_type,
            "pages": pages,
        }
    finally:
        doc.close()


def main():
    parser = argparse.ArgumentParser(description="Question Sorter Python PDF & Similarity Worker")
    subparsers = parser.add_subparsers(dest="command", required=True)

    extract_cmd = subparsers.add_parser("extract", help="Extract page-wise text from a PDF")
    extract_cmd.add_argument("pdf_path", help="Path to PDF file")
    extract_cmd.add_argument("--dpi", type=int, default=int(os.environ.get("OCR_DPI", 250)))
    extract_cmd.add_argument("--min-chars", type=int, default=int(os.environ.get("MIN_DIGITAL_CHARS_PER_PAGE", 40)))

    sim_cmd = subparsers.add_parser("similarity", help="Find near-duplicate questions via RapidFuzz")
    sim_cmd.add_argument("--threshold", type=float, default=float(os.environ.get("NEAR_DUPLICATE_THRESHOLD", 82)))

    args = parser.parse_args()

    try:
        if args.command == "extract":
            result = process_pdf(args.pdf_path, dpi=args.dpi, min_digital_chars=args.min_chars)
            print(json.dumps({"success": True, "data": result}, ensure_ascii=True))
        elif args.command == "similarity":
            payload = json.loads(sys.stdin.read() or "{}")
            matches = find_near_duplicates(
                payload.get("candidates", []),
                payload.get("existing", []),
                threshold=args.threshold,
            )
            print(json.dumps({"success": True, "data": matches}, ensure_ascii=True))
    except Exception as exc:
        print(json.dumps({"success": False, "error": type(exc).__name__, "message": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
