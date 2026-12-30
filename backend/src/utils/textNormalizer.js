/**
 * Conservative question text normalization for exact duplicate detection.
 * Preserves mathematical symbols, chemical notation, punctuation, and wording,
 * while normalizing Unicode forms, line breaks, zero-width characters, and whitespace.
 */
export function normalizeQuestionText(text, subquestions = []) {
  const parts = [text || ''];
  if (Array.isArray(subquestions) && subquestions.length > 0) {
    for (const sub of subquestions) {
      if (sub && typeof sub === 'object') {
        parts.push(`${sub.number || ''} ${sub.text || ''}`.trim());
      }
    }
  }

  return parts
    .join(' ')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([.,;:?!])/g, '$1')
    .trim()
    .toLowerCase();
}
