import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { normalizeQuestionText } from '../src/utils/textNormalizer.js';
import {
  parseAndValidateJson,
  extractionResponseSchema,
  classificationResponseSchema,
} from '../src/services/ai/responseValidator.js';
import { exportService } from '../src/services/exportService.js';
import { createApp } from '../src/server.js';

test('normalizeQuestionText standardizes whitespace and Unicode while preserving symbols', () => {
  const a = normalizeQuestionText('Explain   H₂O  and  CO₂   reactions\r\nin   plants .');
  const b = normalizeQuestionText('Explain H2O and CO2 reactions in plants.');
  assert.equal(a, b);
});

test('parseAndValidateJson validates Model A extraction JSON and rejects malformed JSON', () => {
  const valid = JSON.stringify({
    questions: [
      {
        question_number: '1',
        question_text: 'Define pollination.',
        subquestions: [{ number: 'a', text: 'State two agents.' }],
        page_number: 2,
        has_figure: false,
      },
    ],
  });
  const parsed = parseAndValidateJson(valid, extractionResponseSchema);
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.questions[0].page_number, 2);

  assert.throws(() => parseAndValidateJson('{bad json', extractionResponseSchema));
});

test('parseAndValidateJson validates Model B classification JSON', () => {
  const valid = JSON.stringify({
    results: [
      {
        question_id: 'EXT0001',
        chapter_id: 'ch-1',
        confidence: 0.92,
        status: 'classified',
      },
    ],
  });
  const parsed = parseAndValidateJson(valid, classificationResponseSchema);
  assert.equal(parsed.results[0].status, 'classified');

  assert.throws(() =>
    parseAndValidateJson(
      JSON.stringify({ results: [{ question_id: 'EXT1', confidence: 2.5, status: 'classified' }] }),
      classificationResponseSchema
    )
  );
});

test('exportService formats deterministic chapter-wise TXT with sources', () => {
  const txt = exportService.formatChapterWiseTxt({
    subject: { name: 'Biology', code: 'BIO-12' },
    questions: [
      {
        question_text: 'Explain double fertilization.',
        subquestions: [],
        has_figure: false,
        chapters: { id: 'c1', chapter_number: 1, name: 'Sexual Reproduction', is_uncategorised: false },
        question_sources: [
          {
            original_question_number: '5',
            original_page_number: 3,
            uploaded_files: { original_filename: 'Bio_2024.pdf' },
          },
        ],
      },
    ],
  });

  assert.match(txt, /BIOLOGY/);
  assert.match(txt, /CHAPTER 1: SEXUAL REPRODUCTION/);
  assert.match(txt, /Q1\. Explain double fertilization\./);
  assert.match(txt, /Bio_2024\.pdf \| Page 3 \| Q5/);
});

test('Express app /api/v1/health responds and protected routes block unauthenticated requests', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const healthRes = await fetch(`http://localhost:${port}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);

    const protectedRes = await fetch(`http://localhost:${port}/api/v1/subjects`);
    assert.ok([401, 503].includes(protectedRes.status));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
