import type { NewEvidence, RecordedEvidence } from '../../domain/evidence.ts';

/** Driving port: append what a host observed about the AI's use. */
export interface RecordEvidence {
  record(evidence: NewEvidence): Promise<RecordedEvidence>;
}
