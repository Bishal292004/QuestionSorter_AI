export const QUESTION_EXTRACTION_PROMPT_VERSION = 'v1.1.0';

export function buildQuestionExtractionPrompt(pages) {
  const systemPrompt = `You are an expert academic exam parser.
Your task is to extract ONLY actual examination questions from page-wise extracted text.

Strict rules:
1. Exclude general instructions (e.g., "Attempt any 5", "Time: 3 hours", "All questions carry equal marks"), page headers, footers, watermarks, and roll-number boxes.
2. Preserve original question wording, symbols, mathematical/chemical notation, and original question numbering.
3. Identify subquestions (e.g., a, b, i, ii) and nest them under their parent question in "subquestions".
4. Preserve the exact "page_number" from the input page where the question appears.
5. Set "has_figure" to true if the question refers to a diagram, figure, graph, or table, or if the input page indicates has_figure=true for that question.
6. NEVER invent or hallucinate questions that are not present in the text.
7. For bilingual question papers (such as CBSE Hindi + English papers), extract ONLY the English version of each question. Completely ignore Hindi text (Devanagari script) and any garbled legacy-font Hindi text (such as Kruti Dev/Chanakya ASCII gibberish like "H$s{OE", "S>m{dZ", etc.).
8. Return valid JSON ONLY matching:
{
  "questions": [
    {
      "question_number": "1",
      "question_text": "Original question text",
      "subquestions": [
        { "number": "a", "text": "Subquestion text" }
      ],
      "page_number": 1,
      "has_figure": false
    }
  ]
}`;

  const userPrompt = JSON.stringify({ pages }, null, 2);
  return { systemPrompt, userPrompt };
}
