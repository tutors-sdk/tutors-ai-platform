import type { AssistanceDepth, MemoryScopeKind } from './capability.ts';

/**
 * What the platform keeps evidence of: what the AI did and what people made
 * of it. What a student did stays in Tutors (docs/adr/0012).
 */
export const EVIDENCE_TYPES = ['assistance-requested', 'assistance-given', 'draft-reviewed', 'assistance-rated'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

/** The evidence only a host can observe, with the detail key it must carry and the values allowed. */
export const REPORTED_EVIDENCE = {
  'draft-reviewed': { key: 'decision', values: ['sent', 'edited', 'discarded'] },
  'assistance-rated': { key: 'helped', values: ['yes', 'no'] },
} as const satisfies Partial<Record<EvidenceType, { key: string; values: readonly string[] }>>;

/** An observed, timestamped fact about the AI's use, before it is stored. */
export interface NewEvidence {
  readonly type: EvidenceType;
  readonly learnerId: string;
  readonly sessionId: string;
  readonly courseId: string;
  readonly route?: string;
  readonly stepId?: string;
  readonly observedAt: Date;
  /** Who observed it, e.g. "tutors-reader" or "inference-api". */
  readonly source: string;
  /** 0..1; how sure the source is that this happened. */
  readonly confidence: number;
  /** How long the evidence is kept, aligned with the learner's memory scope. */
  readonly retention: MemoryScopeKind;
  /** Present on assistance-given evidence. */
  readonly depth?: AssistanceDepth;
  readonly detail?: Readonly<Record<string, string>>;
}

/** Evidence once appended: the store assigns a monotonically increasing sequence. */
export interface RecordedEvidence extends NewEvidence {
  readonly sequence: number;
  readonly recordedAt: Date;
}

export interface EvidenceQuery {
  readonly courseId: string;
  readonly learnerId?: string;
  readonly route?: string;
  readonly afterSequence?: number;
}
