/**
 * Asks the sample course two questions: one its lecturer allows, one its lecturer turned off.
 *
 *   node src/main.ts                                             # a fake model
 *   OLLAMA_MODEL=qwen2.5:0.5b OLLAMA_DIGEST=sha256:... node src/main.ts   # a model on this computer
 */
import { readFile } from 'node:fs/promises';
import { OllamaLanguageModel } from '@tutors-ai/adapter-ollama';
import type { LanguageModel } from '@tutors-ai/core';
import { FakeLanguageModel } from '@tutors-ai/testing/fakes';
import { createTutor } from './tutor.ts';

const { OLLAMA_URL: baseUrl = 'http://127.0.0.1:11434', OLLAMA_MODEL: name, OLLAMA_DIGEST: digest } = process.env;
const model: LanguageModel = name === undefined || digest === undefined ? new FakeLanguageModel() : new OllamaLanguageModel({ baseUrl, model: name, digest, fetch });

const course: unknown = JSON.parse(await readFile(new URL('../course.json', import.meta.url), 'utf8'));
const tutor = createTutor({ load: async (id) => (id === 'loops-101' ? course : null), model, clock: { now: () => new Date() } });

for (const route of ['/lab/loops-101/topic-01-loops/book-a', '/topic/loops-101/topic-02-exam']) {
  const response = await tutor.assist({
    learner: { learnerId: 'preview', role: 'lecturer', sessionId: 'preview', courseId: 'loops-101', route, lockedRoutes: [] },
    question: 'Why does my while loop never end?',
  });
  console.log(`${route}: ${response.kind === 'answered' ? `${response.text} (from ${response.sources.map((s) => s.title).join(', ')})` : `refused, ${response.reason}`}`);
}
