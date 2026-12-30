import os
import sys
import tempfile
import unittest
import fitz

WORKER_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "python-worker"))
if WORKER_ROOT not in sys.path:
    sys.path.insert(0, WORKER_ROOT)

from app.main import process_pdf
from app.services.similarity_service import find_near_duplicates


class TestPythonWorker(unittest.TestCase):
    def test_digital_pdf_extraction(self):
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            pdf_path = tmp.name

        try:
            doc = fitz.open()
            p1 = doc.new_page()
            p1.insert_text((72, 72), "Section A\n1. Define osmosis and explain its role in plant cells.")
            p2 = doc.new_page()
            p2.insert_text((72, 72), "2. Draw a labelled diagram of a human nephron and explain filtration.")
            doc.save(pdf_path)
            doc.close()

            result = process_pdf(pdf_path)
            self.assertEqual(result["page_count"], 2)
            self.assertEqual(result["pdf_type"], "digital")
            self.assertEqual(len(result["pages"]), 2)
            self.assertIn("osmosis", result["pages"][0]["extracted_text"])
            self.assertIn("nephron", result["pages"][1]["extracted_text"])
        finally:
            if os.path.exists(pdf_path):
                os.remove(pdf_path)

    def test_bilingual_hindi_and_kruti_filtering(self):
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            pdf_path = tmp.name

        try:
            doc = fitz.open()
            p1 = doc.new_page()
            p1.insert_text((72, 72), "1. Explain H2O transport and CO2 fixation in plants.")
            p1.insert_text((72, 100), "(i) S>m{dZ mam n> {H$E JE AZwHy$br {d{H$aU H$s n[aKQ>Zm H$m dUZ H$s{OE &")
            doc.save(pdf_path)
            doc.close()

            result = process_pdf(pdf_path)
            extracted = result["pages"][0]["extracted_text"]
            self.assertIn("Explain H2O transport", extracted)
            self.assertNotIn("H$s{OE", extracted)
        finally:
            if os.path.exists(pdf_path):
                os.remove(pdf_path)

    def test_rapidfuzz_near_duplicate_detection(self):
        candidates = [
            {"id": "new-1", "normalized_text": "explain the process of double fertilization in flowering plants"},
            {"id": "new-2", "normalized_text": "state kirchhoffs laws for electrical circuits"},
        ]
        existing = [
            {"id": "old-1", "normalized_text": "explain double fertilization process in flowering plants"},
        ]
        matches = find_near_duplicates(candidates, existing, threshold=80)
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["candidate_id"], "new-1")
        self.assertEqual(matches[0]["existing_question_id"], "old-1")


if __name__ == "__main__":
    unittest.main()
