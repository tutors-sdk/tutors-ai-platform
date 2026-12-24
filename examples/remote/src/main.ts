/**
 * Asks a platform one question over HTTP.
 *
 *   node src/main.ts                                                        # the published fake
 *   PLATFORM_URL=http://127.0.0.1:8080 PLATFORM_TOKEN=tutors-local node src/main.ts   # scripts/dev-up.sh
 */
import { createPlatformClient } from '@tutors-ai/client';
import { aCoursePolicy, aMaterial, fakePlatform } from '@tutors-ai/testing/fakes';
import { askTutor } from './ask.ts';

const courseId = 'full-stack-1';
const route = `/lab/${courseId}/topic-01-javascript/lab-01-loops`;

const { PLATFORM_URL: baseUrl, PLATFORM_TOKEN: token } = process.env;
const connection =
  baseUrl === undefined || token === undefined ? fakePlatform({ material: [aMaterial('loops', { courseId, route })], policies: { [courseId]: aCoursePolicy() } }) : { baseUrl, token, fetch };

const { assist } = createPlatformClient({ ...connection, signal: () => AbortSignal.timeout(120_000) });
const shown = await askTutor(assist, { learnerId: 'p-example', role: 'student', sessionId: 'example', courseId, route, lockedRoutes: [] }, 'Why does my while loop never end?');
console.log(JSON.stringify(shown, null, 2));
