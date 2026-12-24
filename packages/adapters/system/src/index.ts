import type { Clock } from '@tutors-ai/core';

/** Clock over the host's wall clock. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** A signal that aborts after `ms` of the host's time. */
export const deadline = (ms: number): AbortSignal => AbortSignal.timeout(ms);
