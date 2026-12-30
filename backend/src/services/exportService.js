export const exportService = {
  formatChapterWiseTxt({ subject, questions, includeSources = true }) {
    const lines = [];
    lines.push(String(subject.name || 'SUBJECT').toUpperCase());
    if (subject.code) {
      lines.push(`Subject Code: ${subject.code}`);
    }
    lines.push(`Exported: ${new Date().toISOString()}`);
    lines.push('='.repeat(60));
    lines.push('');

    if (!questions || questions.length === 0) {
      lines.push('No questions matched the selected filters.');
      return lines.join('\n');
    }

    // Group deterministically by chapter_number then chapter name
    const chaptersMap = new Map();
    for (const q of questions) {
      const ch = q.chapters || { id: 'unknown', chapter_number: 9999, name: 'Uncategorised' };
      if (!chaptersMap.has(ch.id)) {
        chaptersMap.set(ch.id, {
          chapter_number: ch.chapter_number ?? 9999,
          name: ch.name || 'Uncategorised',
          is_uncategorised: Boolean(ch.is_uncategorised),
          items: [],
        });
      }
      chaptersMap.get(ch.id).items.push(q);
    }

    const sortedChapters = [...chaptersMap.values()].sort((a, b) => {
      if (a.is_uncategorised !== b.is_uncategorised) {
        return a.is_uncategorised ? 1 : -1;
      }
      if (a.chapter_number !== b.chapter_number) {
        return a.chapter_number - b.chapter_number;
      }
      return a.name.localeCompare(b.name);
    });

    for (const chapter of sortedChapters) {
      const headerPrefix = chapter.is_uncategorised
        ? 'UNCATEGORISED'
        : `CHAPTER ${chapter.chapter_number}: ${chapter.name.toUpperCase()}`;
      lines.push(headerPrefix);
      lines.push('-'.repeat(Math.min(60, headerPrefix.length)));
      lines.push('');

      chapter.items.forEach((q, idx) => {
        const qLabel = `Q${idx + 1}.`;
        lines.push(`${qLabel} ${q.question_text}`);

        if (Array.isArray(q.subquestions) && q.subquestions.length > 0) {
          for (const sub of q.subquestions) {
            const subLabel = sub.number ? `  (${sub.number})` : '  -';
            lines.push(`${subLabel} ${sub.text}`);
          }
        }

        if (q.has_figure) {
          lines.push('  [Contains figure/diagram — refer to source PDF]');
        }

        if (includeSources && Array.isArray(q.question_sources) && q.question_sources.length > 0) {
          lines.push('Sources:');
          for (const src of q.question_sources) {
            const fileName = src.uploaded_files?.original_filename || 'Unknown.pdf';
            const qNum = src.original_question_number ? `Q${src.original_question_number}` : 'N/A';
            lines.push(`- ${fileName} | Page ${src.original_page_number} | ${qNum}`);
          }
        }

        lines.push('');
      });

      lines.push('');
    }

    return lines.join('\n');
  },
};
