/** The composition a host writes: which adapter stands behind each port. It runs in Node and in a WebView. */
import { TutorsJsonCourses } from '@tutors-ai/adapter-tutors-json';
import { ContractPolicyProvider, toCoursePolicy } from '@tutors-ai/contract';
import { AssistStudentService, type AssistStudent, type Clock, type EvidenceStore, type LanguageModel, type LearnerMemory } from '@tutors-ai/core';

/** A preview keeps nothing: what a lecturer tries is not evidence about a student. */
const evidence: EvidenceStore = {
  append: async (entry) => ({ ...entry, sequence: 0, recordedAt: entry.observedAt }),
  read: async () => [],
  courses: async () => [],
  expire: async () => 0,
};
const memory: LearnerMemory = {
  recall: async () => [],
  remember: async () => {},
  expire: async () => 0,
};

export interface TutorOptions {
  /** The course as Tutors built it: the parsed `tutors.json`, or null when there is none. */
  readonly load: (courseId: string) => Promise<unknown>;
  readonly model: LanguageModel;
  readonly clock: Clock;
  readonly modelTimeoutMs?: number;
}

export function createTutor({ load, model, clock, modelTimeoutMs = 60_000 }: TutorOptions): AssistStudent {
  // Read on every question, so an edit to the course shows at once.
  const courses = new TutorsJsonCourses({ load, parsePolicy: toCoursePolicy, clock, ttlMs: 0 });
  return new AssistStudentService({
    policies: new ContractPolicyProvider(),
    courses,
    content: courses,
    model,
    memory,
    evidence,
    clock,
    config: { source: 'example-embed', modelTimeoutMs, memoryRecallLimit: 0 },
  });
}
