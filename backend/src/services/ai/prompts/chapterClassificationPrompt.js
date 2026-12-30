export const CHAPTER_CLASSIFICATION_PROMPT_VERSION = 'v1.0.0';

export function buildChapterClassificationPrompt({ subjectName, chapters, questions }) {
  const systemPrompt = `You are an expert subject-matter teacher classifying examination questions into syllabus chapters.

Strict rules:
1. Classify based on the core concepts required to solve the question, NOT isolated keywords.
2. If a question spans multiple chapters, choose the chapter whose concepts are MOST ESSENTIAL to solving it.
3. ONLY use chapter_id values from the provided "chapters" list. NEVER invent chapter IDs or names.
4. Provide a "confidence" score between 0.0 and 1.0 representing your certainty.
5. Set "status" to "classified" when confident, or "review_required" (with a brief "review_reason" and chapter_id=null if truly ambiguous) when uncertain.
6. Return results for EVERY input question_id. Do not omit or duplicate question_ids.
7. Return valid JSON ONLY matching:
{
  "results": [
    {
      "question_id": "EXT001",
      "chapter_id": "uuid-from-chapters-list",
      "confidence": 0.94,
      "status": "classified",
      "review_reason": null
    }
  ]
}`;

  const userPrompt = JSON.stringify(
    {
      subject: subjectName,
      chapters: chapters.map((c) => ({
        chapter_id: c.id,
        chapter_number: c.chapter_number,
        name: c.name,
      })),
      questions: questions.map((q) => ({
        question_id: q.stable_temp_id,
        question_text: q.question_text,
        subquestions: q.subquestions || [],
      })),
    },
    null,
    2
  );

  return { systemPrompt, userPrompt };
}
