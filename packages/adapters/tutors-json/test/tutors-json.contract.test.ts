import { CONTRACT_VERSION } from '@tutors-ai/contract';
import { courseContentContract, coursePolicyContract } from '@tutors-ai/testing';
import { DATABASES, FULL_STACK, over } from './fixtures.ts';

courseContentContract('TutorsJsonCourses', {
  content: () => over({ 'full-stack-1': FULL_STACK, 'databases-1': DATABASES }),
  courseId: 'full-stack-1',
  route: '/lab/full-stack-1/topic-01-javascript/lab-01-loops',
  stepId: '00',
  otherCourseId: 'databases-1',
  hidden: { text: 'memoisation', path: 'topic-09-exam' },
  probe: { text: 'why does my while loop condition never become false?', expectedFirstId: 'topic-01-javascript/lab-01-loops/01#0' },
});

coursePolicyContract('TutorsJsonCourses', {
  source: (policy) =>
    over({
      'full-stack-1': { ...FULL_STACK, ai: { contract: CONTRACT_VERSION, ...policy } },
      'databases-1': DATABASES,
      broken: { ...DATABASES, ai: { contract: CONTRACT_VERSION, level: 'first-year' } },
    }),
  courseId: 'full-stack-1',
  withoutPolicyId: 'databases-1',
  invalidId: 'broken',
});
