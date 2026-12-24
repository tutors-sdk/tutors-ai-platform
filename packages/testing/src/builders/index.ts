import {
  resolveBound,
  type AssistanceBound,
  type BoundInputs,
  type CoursePolicy,
  type CoursePolicyRule,
  type LearnerContext,
  type Material,
  type PedagogicalPolicy,
} from '@tutors-ai/core';

export function aLearner(overrides: Partial<LearnerContext> = {}): LearnerContext {
  return {
    learnerId: 'learner-1',
    role: 'student',
    sessionId: 'session-1',
    courseId: 'course-1',
    programmeId: 'programme-1',
    route: '/lab/course-1/topic-1/lab-1',
    lockedRoutes: [],
    ...overrides,
  };
}

export function aPolicy(overrides: Partial<PedagogicalPolicy> = {}): PedagogicalPolicy {
  return {
    id: 'first-year',
    version: '0.1.0',
    level: 'first-year',
    maxDepth: 'hint',
    memory: { kind: 'session', sharing: 'private' },
    maxResponseChars: 600,
    maxMaterial: 4,
    ...overrides,
  };
}

export const FIRST_YEAR = aPolicy();

export const FINAL_YEAR = aPolicy({
  id: 'final-year',
  level: 'final-year',
  maxDepth: 'explanation',
  memory: { kind: 'course', sharing: 'private' },
  maxResponseChars: 2400,
  maxMaterial: 8,
});

/** A course that lets first-year hints go straight to students, narrowed by whatever is given. */
export function aCoursePolicy(overrides: Partial<CoursePolicy> = {}): CoursePolicy {
  return { version: 'sha256:course-1', level: 'first-year', hints: 'direct', rules: [], ...overrides };
}

export const aRule = (where: string, rule: Omit<CoursePolicyRule, 'where'> = {}): CoursePolicyRule => ({ where, ...rule });

/** A bound as the core makes one. There is no other way to get one. */
export function aBound(inputs: Partial<BoundInputs> = {}): AssistanceBound {
  const resolved = resolveBound({ level: FIRST_YEAR, course: aCoursePolicy(), place: {}, ...inputs });
  if (resolved.kind === 'refused') throw new Error(`these inputs allow no exchange: ${resolved.reason}`);
  return resolved.bound;
}

/** Material in a step of `topic-1/lab-1`, unless told otherwise. */
export function aMaterial(id: string, overrides: Partial<Material> = {}): Material {
  return {
    id,
    courseId: 'course-1',
    path: `topic-1/lab-1/${id}`,
    route: '/lab/course-1/topic-1/lab-1',
    title: `Step ${id}`,
    text: `Material for ${id}.`,
    ...overrides,
  };
}
