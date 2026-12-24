# @tutors-ai/core

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/core`: dist/index.d.ts

## dist/domain/assistance.d.ts

```ts
import type { AssistanceDepth } from './capability.js';
import type { LearnerContext } from './learner.js';
import type { AskForLess, BoundRecord } from './bound.js';
import type { HintMode } from './course-policy.js';
import type { TrustedInputs } from './governance.js';
export interface AssistanceRequest {
    readonly learner: LearnerContext;
    readonly question: string;
    readonly ask?: AskForLess;
    readonly trusted?: TrustedInputs;
}
export interface AssistanceSource {
    readonly id: string;
    readonly title: string;
    readonly route: string;
}
export type AssistanceDelivery = Exclude<HintMode, 'off'>;
export interface AssistanceTrace {
    readonly bound: BoundRecord | null;
    readonly materialIds: readonly string[];
    readonly model: {
        readonly name: string;
        readonly digest: string;
    } | null;
    readonly promptVersion: string | null;
}
export declare const REFUSAL_REASONS: readonly [
    "empty-question",
    "no-policy",
    "invalid-policy",
    "hints-off",
    "no-material",
    "depth-exceeded",
    "citation-outside-material",
    "no-citation",
    "solution-disclosed",
    "model-unavailable"
];
export type RefusalReason = (typeof REFUSAL_REASONS)[number];
export type AssistanceResponse = {
    readonly kind: 'answered';
    readonly delivery: AssistanceDelivery;
    readonly depth: AssistanceDepth;
    readonly text: string;
    readonly citations: readonly string[];
    readonly sources: readonly AssistanceSource[];
    readonly truncated: boolean;
    readonly trace: AssistanceTrace;
} | {
    readonly kind: 'refused';
    readonly reason: RefusalReason;
    readonly trace: AssistanceTrace;
};
```

## dist/domain/bound.d.ts

```ts
import { type AssistanceDepth, type MemoryScope } from './capability.js';
import { type CoursePolicy, type HintMode } from './course-policy.js';
import type { PedagogicalPolicy } from './policy.js';
export interface BoundRecord {
    readonly policyId: string;
    readonly policyVersion: string;
    readonly coursePolicyVersion: string;
    readonly rules: readonly string[];
    readonly hints: HintMode;
    readonly maxDepth: AssistanceDepth;
    readonly maxResponseChars: number;
    readonly memory: MemoryScope;
}
declare const RESOLVED: unique symbol;
export interface AssistanceBound extends BoundRecord {
    readonly [RESOLVED]: true;
    readonly hints: Exclude<HintMode, 'off'>;
    readonly maxMaterial: number;
}
export interface AskForLess {
    readonly maxDepth?: AssistanceDepth;
    readonly memory?: MemoryScope;
}
export interface BoundInputs {
    readonly level: PedagogicalPolicy | null;
    readonly course: CoursePolicy | null;
    readonly place: {
        readonly route?: string;
        readonly stepId?: string;
    };
    readonly ask?: AskForLess | undefined;
}
export type ResolvedBound = {
    readonly kind: 'bound';
    readonly bound: AssistanceBound;
} | {
    readonly kind: 'refused';
    readonly reason: 'no-policy';
} | {
    readonly kind: 'refused';
    readonly reason: 'invalid-policy';
    readonly where: string;
} | {
    readonly kind: 'refused';
    readonly reason: 'hints-off';
    readonly record: BoundRecord;
};
export declare function resolveBound({ level, course, place, ask }: BoundInputs): ResolvedBound;
export {};
```

## dist/domain/capability.d.ts

```ts
export type CapabilityLevelId = string;
export declare const ASSISTANCE_DEPTHS: readonly [
    "redirect",
    "hint",
    "explanation"
];
export type AssistanceDepth = (typeof ASSISTANCE_DEPTHS)[number];
export declare function depthRank(depth: AssistanceDepth): number;
export declare function depthWithin(depth: AssistanceDepth, bound: AssistanceDepth): boolean;
export declare const MEMORY_SCOPE_KINDS: readonly [
    "none",
    "session",
    "course",
    "programme"
];
export type MemoryScopeKind = (typeof MEMORY_SCOPE_KINDS)[number];
export declare const MEMORY_SHARINGS: readonly [
    "private",
    "cohort"
];
export type MemorySharing = (typeof MEMORY_SHARINGS)[number];
export interface MemoryScope {
    readonly kind: MemoryScopeKind;
    readonly sharing: MemorySharing;
}
export declare function scopeRank(kind: MemoryScopeKind): number;
export declare function narrowestScope(a: MemoryScope, b: MemoryScope): MemoryScope;
```

## dist/domain/course-policy.d.ts

```ts
import type { AssistanceDepth, CapabilityLevelId, MemoryScopeKind } from './capability.js';
export declare const HINT_MODES: readonly [
    "off",
    "reviewed",
    "direct"
];
export type HintMode = (typeof HINT_MODES)[number];
export declare function hintRank(mode: HintMode): number;
export interface PolicyLimits {
    readonly hints?: HintMode;
    readonly depth?: AssistanceDepth;
    readonly memory?: MemoryScopeKind;
}
export interface CoursePolicyRule extends PolicyLimits {
    readonly where: string;
    readonly solution?: boolean;
}
export interface PublishedPolicy extends PolicyLimits {
    readonly level: CapabilityLevelId;
    readonly hints: HintMode;
    readonly rules: readonly CoursePolicyRule[];
}
export interface CoursePolicy extends PublishedPolicy {
    readonly version: string;
}
export declare function policyVersion(policy: PublishedPolicy): Promise<string>;
export declare function solutionPaths(policy: CoursePolicy): readonly string[];
```

## dist/domain/errors.d.ts

```ts
declare const PORT_ERROR: unique symbol;
export declare class PortError extends Error {
    readonly [PORT_ERROR] = true;
    static is(error: unknown): error is PortError;
    readonly port: string;
    readonly kind: 'unavailable' | 'timeout' | 'invalid-response' | 'rejected';
    constructor(port: string, kind: 'unavailable' | 'timeout' | 'invalid-response' | 'rejected', message: string);
}
export declare class DomainRuleViolation extends Error {
    readonly rule: string;
    constructor(rule: string, message: string);
}
export {};
```

## dist/domain/evidence.d.ts

```ts
import type { AssistanceDepth, MemoryScopeKind } from './capability.js';
export declare const EVIDENCE_TYPES: readonly [
    "assistance-requested",
    "assistance-given",
    "draft-reviewed",
    "assistance-rated"
];
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];
export declare const REPORTED_EVIDENCE: {
    readonly 'draft-reviewed': {
        readonly key: "decision";
        readonly values: readonly [
            "sent",
            "edited",
            "discarded"
        ];
    };
    readonly 'assistance-rated': {
        readonly key: "helped";
        readonly values: readonly [
            "yes",
            "no"
        ];
    };
};
export interface NewEvidence {
    readonly type: EvidenceType;
    readonly learnerId: string;
    readonly sessionId: string;
    readonly courseId: string;
    readonly route?: string;
    readonly stepId?: string;
    readonly observedAt: Date;
    readonly source: string;
    readonly confidence: number;
    readonly retention: MemoryScopeKind;
    readonly depth?: AssistanceDepth;
    readonly detail?: Readonly<Record<string, string>>;
}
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
```

## dist/domain/governance.d.ts

```ts
import type { AssistanceDepth, MemoryScope } from './capability.js';
import type { LearnerContext, Role } from './learner.js';
export type ActivityType = 'lecture' | 'lab' | 'assessment';
export type AssessmentStatus = 'none' | 'open' | 'closed';
export type MemoryOrigin = 'exchange' | 'reflection' | 'tutors-event' | 'extracted';
export interface Consent {
    readonly retain: boolean;
    readonly share: boolean;
    readonly extract: boolean;
}
export interface TrustedInputs {
    readonly activity?: ActivityType;
    readonly assessment?: AssessmentStatus;
    readonly cohortId?: string;
    readonly consent?: Consent;
}
export interface GovernanceInputs {
    readonly role: Role;
    readonly learner: LearnerContext;
    readonly cohortId?: string;
    readonly activity: ActivityType;
    readonly assessment: AssessmentStatus;
    readonly origin: MemoryOrigin;
    readonly consent: Consent;
    readonly policyId: string;
    readonly policyVersion: string;
}
export type DecisionPoint = 'read' | 'assist' | 'retain';
export type AssistanceTier = 'refuse' | AssistanceDepth;
export type GovernanceOutcome = {
    readonly point: 'read';
    readonly scope: MemoryScope;
} | {
    readonly point: 'assist';
    readonly tier: AssistanceTier;
} | {
    readonly point: 'retain';
    readonly retain: boolean;
    readonly proposeForSharing: boolean;
};
export interface GovernanceDecision {
    readonly outcome: GovernanceOutcome;
    readonly inputs: Omit<GovernanceInputs, 'learner'> & {
        readonly learnerId: string;
        readonly sessionId: string;
        readonly courseId: string;
    };
    readonly rules: readonly string[];
    readonly decidedAt: Date;
}
export interface RecordedDecision extends GovernanceDecision {
    readonly sequence: number;
}
export interface DecisionQuery {
    readonly courseId: string;
    readonly learnerId?: string;
    readonly point?: DecisionPoint;
    readonly afterSequence?: number;
}
export interface Provenance {
    readonly origin: MemoryOrigin;
    readonly source: string;
    readonly decisionSequence: number;
    readonly evidenceSequence?: number;
    readonly promotedFrom?: {
        readonly memoryId: string;
        readonly candidateId: string;
    };
}
export type GovernedMemoryStatus = 'active' | 'candidate';
export interface NewGovernedMemory {
    readonly ownerId: string;
    readonly sessionId: string;
    readonly courseId: string;
    readonly programmeId?: string;
    readonly cohortId?: string;
    readonly scope: MemoryScope;
    readonly status: GovernedMemoryStatus;
    readonly text: string;
    readonly provenance: Provenance;
    readonly recordedAt: Date;
}
export interface GovernedMemory extends NewGovernedMemory {
    readonly id: string;
    readonly version: number;
}
export interface SharingTarget {
    readonly courseId: string;
    readonly cohortId?: string;
}
export type CandidateState = 'pending' | 'approved' | 'rejected';
export interface SharingCandidate {
    readonly id: string;
    readonly memoryId: string;
    readonly memoryVersion: number;
    readonly target: SharingTarget;
    readonly proposedText: string;
    readonly proposedAt: Date;
    readonly state: CandidateState;
    readonly review?: {
        readonly reviewerId: string;
        readonly decidedAt: Date;
        readonly editedText?: string;
    };
}
```

## dist/domain/learner.d.ts

```ts
export type Role = 'student' | 'lecturer' | 'evaluator';
export interface LearnerContext {
    readonly learnerId: string;
    readonly role: Role;
    readonly sessionId: string;
    readonly courseId: string;
    readonly programmeId?: string;
    readonly route?: string;
    readonly stepId?: string;
    readonly lockedRoutes: readonly string[];
}
```

## dist/domain/material.d.ts

```ts
export interface Material {
    readonly id: string;
    readonly courseId: string;
    readonly path: string;
    readonly route: string;
    readonly title: string;
    readonly text: string;
}
export interface Withheld {
    readonly lockedRoutes: readonly string[];
    readonly paths: readonly string[];
}
export interface MaterialQuery {
    readonly courseId: string;
    readonly route?: string;
    readonly stepId?: string;
    readonly withheld: Withheld;
    readonly text: string;
    readonly limit: number;
}
export declare function mayBeShown(material: Pick<Material, 'path' | 'route'>, withheld: Withheld): boolean;
```

## dist/domain/memory.d.ts

```ts
import type { MemorySharing } from './capability.js';
import type { RetentionKind } from './retention.js';
export interface MemoryEntry {
    readonly learnerId: string;
    readonly sessionId: string;
    readonly courseId: string;
    readonly programmeId?: string;
    readonly sharing: MemorySharing;
    readonly retention: RetentionKind;
    readonly recordedAt: Date;
    readonly question: string;
    readonly answer: string;
}
```

## dist/domain/place.d.ts

```ts
export declare function routePath(route: string): string;
export declare function placePath(place: {
    readonly route?: string;
    readonly stepId?: string;
}): string;
export declare function within(path: string, parent: string): boolean;
```

## dist/domain/policy.d.ts

```ts
import type { AssistanceDepth, CapabilityLevelId, MemoryScope } from './capability.js';
import type { ToolPolicy } from './tools.js';
export interface PedagogicalPolicy {
    readonly id: string;
    readonly version: string;
    readonly level: CapabilityLevelId;
    readonly maxDepth: AssistanceDepth;
    readonly memory: MemoryScope;
    readonly maxResponseChars: number;
    readonly maxMaterial: number;
    readonly tools?: ToolPolicy;
}
```

## dist/domain/retention.d.ts

```ts
import type { MemoryScopeKind } from './capability.js';
export type RetentionKind = Exclude<MemoryScopeKind, 'none'>;
export type RetentionBoundary = {
    readonly kind: 'session';
    readonly sessionId: string;
} | {
    readonly kind: 'course';
    readonly courseId: string;
} | {
    readonly kind: 'learner';
    readonly learnerId: string;
};
export declare function endsAt(boundary: RetentionBoundary, data: {
    readonly retention: MemoryScopeKind;
    readonly learnerId: string;
    readonly sessionId: string;
    readonly courseId: string;
}): boolean;
```

## dist/domain/solution-check.d.ts

```ts
export declare const SOLUTION_RUN = 8;
export declare const SHORTEST_SOLUTION = 4;
export declare function disclosesSolution(answer: string, solutions: readonly string[], seen: readonly string[]): boolean;
```

## dist/domain/tool-audit.d.ts

```ts
import type { ToolCallOutcome, ToolRefusalReason } from './tools.js';
export interface ToolCallRecord {
    readonly learnerId: string;
    readonly sessionId: string;
    readonly courseId: string;
    readonly policyId: string;
    readonly policyVersion: string;
    readonly server: string;
    readonly tool: string;
    readonly digest?: string;
    readonly outcome: ToolCallOutcome['kind'];
    readonly reason?: ToolRefusalReason | 'unavailable' | 'timeout' | 'invalid-response' | 'rejected';
    readonly isError?: boolean;
    readonly argumentChars: number;
    readonly resultChars: number;
    readonly elapsedMs: number;
    readonly calledAt: Date;
    readonly source: string;
}
export interface RecordedToolCall extends ToolCallRecord {
    readonly sequence: number;
}
export interface ToolCallQuery {
    readonly courseId: string;
    readonly learnerId?: string;
    readonly afterSequence?: number;
}
```

## dist/domain/tool-schema.d.ts

```ts
export type JsonPrimitive = string | number | boolean | null;
export declare const SCHEMA_TYPES: readonly [
    "object",
    "array",
    "string",
    "number",
    "integer",
    "boolean",
    "null"
];
export type SchemaType = (typeof SCHEMA_TYPES)[number];
type Schema = Readonly<Record<string, unknown>>;
export declare function unsupportedSchema(schema: unknown, path?: string): string | null;
export declare function schemaViolation(schema: Schema, value: unknown, path?: string): string | null;
export {};
```

## dist/domain/tools.d.ts

```ts
export interface ToolDefinition {
    readonly server: string;
    readonly name: string;
    readonly title?: string;
    readonly description: string;
    readonly inputSchema: Readonly<Record<string, unknown>>;
    readonly readOnly: boolean;
    readonly digest: string;
}
export interface ToolGrant {
    readonly server: string;
    readonly tool: string;
    readonly digest: string;
}
export interface ToolPolicy {
    readonly grants: readonly ToolGrant[];
    readonly maxCalls: number;
    readonly callTimeoutMs: number;
    readonly exchangeBudgetMs: number;
    readonly maxArgumentChars: number;
    readonly maxResultChars: number;
}
export type ToolExclusionReason = 'server-unavailable' | 'not-offered' | 'definition-changed' | 'not-read-only' | 'unsupported-schema';
export interface ToolExclusion {
    readonly server: string;
    readonly tool: string;
    readonly reason: ToolExclusionReason;
}
export interface ToolCall {
    readonly server: string;
    readonly name: string;
    readonly arguments: unknown;
}
export type ToolRefusalReason = 'budget-exhausted' | 'not-granted' | 'invalid-arguments';
export type ToolCallOutcome = {
    readonly kind: 'refused';
    readonly reason: ToolRefusalReason;
    readonly detail: string;
} | {
    readonly kind: 'failed';
    readonly error: 'unavailable' | 'timeout' | 'invalid-response' | 'rejected';
} | {
    readonly kind: 'result';
    readonly text: string;
    readonly isError: boolean;
    readonly truncated: boolean;
    readonly omittedParts: number;
};
export interface ToolSession {
    readonly tools: readonly ToolDefinition[];
    readonly excluded: readonly ToolExclusion[];
    call(call: ToolCall): Promise<ToolCallOutcome>;
}
export declare function canonicalToolDefinition(definition: Omit<ToolDefinition, 'server' | 'digest'>): string;
export declare function canonicalJson(value: unknown): string;
```

## dist/index.d.ts

```ts
export * from './domain/assistance.js';
export * from './domain/bound.js';
export * from './domain/capability.js';
export * from './domain/course-policy.js';
export * from './domain/errors.js';
export * from './domain/evidence.js';
export type * from './domain/governance.js';
export * from './domain/learner.js';
export * from './domain/material.js';
export * from './domain/memory.js';
export * from './domain/place.js';
export * from './domain/policy.js';
export * from './domain/retention.js';
export * from './domain/solution-check.js';
export type * from './domain/tool-audit.js';
export * from './domain/tool-schema.js';
export * from './domain/tools.js';
export type * from './ports/driven/clock.js';
export type * from './ports/driven/course-content.js';
export type * from './ports/driven/course-policy.js';
export type * from './ports/driven/decision-log.js';
export type * from './ports/driven/evidence-store.js';
export type * from './ports/driven/governed-memory.js';
export type * from './ports/driven/identity.js';
export type * from './ports/driven/insight-store.js';
export type * from './ports/driven/language-model.js';
export type * from './ports/driven/learner-memory.js';
export type * from './ports/driven/policy-provider.js';
export type * from './ports/driven/sharing-candidates.js';
export * from './ports/driven/telemetry.js';
export type * from './ports/driven/tool-audit.js';
export type * from './ports/driven/tool-host.js';
export type * from './ports/driving/assist-student.js';
export * from './ports/driving/evaluate-capability.js';
export type * from './ports/driving/explain-lab-insights.js';
export type * from './ports/driving/record-evidence.js';
export type * from './ports/driving/recommend-interventions.js';
export type * from './ports/driving/apply-retention.js';
export type * from './ports/driving/curate-memory.js';
export type * from './ports/driving/record-reflection.js';
export type * from './ports/driving/review-sharing.js';
export * from './usecases/assist-student.js';
export * from './usecases/record-evidence.js';
export * from './usecases/apply-retention.js';
export * from './usecases/evaluate-capability.js';
export * from './usecases/explain-lab-insights.js';
export * from './usecases/recommend-interventions.js';
export * from './usecases/tool-harness.js';
export * from './usecases/traced.js';
```

## dist/ports/driven/clock.d.ts

```ts
export interface Clock {
    now(): Date;
}
```

## dist/ports/driven/course-content.d.ts

```ts
import type { Material, MaterialQuery } from '../../domain/material.js';
export interface CourseContent {
    retrieve(query: MaterialQuery): Promise<readonly Material[]>;
    read(courseId: string, paths: readonly string[]): Promise<readonly Material[]>;
}
```

## dist/ports/driven/course-policy.d.ts

```ts
import type { CoursePolicy } from '../../domain/course-policy.js';
export interface CoursePolicySource {
    coursePolicy(courseId: string): Promise<CoursePolicy | null>;
}
```

## dist/ports/driven/decision-log.d.ts

```ts
import type { DecisionQuery, GovernanceDecision, RecordedDecision } from '../../domain/governance.js';
export interface DecisionLog {
    append(decision: GovernanceDecision): Promise<RecordedDecision>;
    read(query: DecisionQuery): Promise<readonly RecordedDecision[]>;
}
```

## dist/ports/driven/evidence-store.d.ts

```ts
import type { EvidenceQuery, NewEvidence, RecordedEvidence } from '../../domain/evidence.js';
import type { RetentionBoundary } from '../../domain/retention.js';
export type { RetentionBoundary };
export interface EvidenceStore {
    append(evidence: NewEvidence): Promise<RecordedEvidence>;
    read(query: EvidenceQuery): Promise<readonly RecordedEvidence[]>;
    courses(): Promise<readonly string[]>;
    expire(boundary: RetentionBoundary): Promise<number>;
}
```

## dist/ports/driven/governed-memory.d.ts

```ts
import type { GovernedMemory, NewGovernedMemory, SharingTarget } from '../../domain/governance.js';
import type { LearnerContext } from '../../domain/learner.js';
import type { MemoryScope } from '../../domain/capability.js';
import type { RetentionBoundary } from '../../domain/retention.js';
export interface GovernedMemoryStore {
    write(memory: NewGovernedMemory): Promise<GovernedMemory>;
    search(reader: LearnerContext & {
        readonly cohortId?: string;
    }, scope: MemoryScope, text: string, limit: number): Promise<readonly GovernedMemory[]>;
    ownedBy(ownerId: string, courseId: string): Promise<readonly GovernedMemory[]>;
    revise(ownerId: string, memoryId: string, text: string, at: Date): Promise<GovernedMemory | null>;
    remove(ownerId: string, memoryId: string): Promise<boolean>;
    promote(memory: NewGovernedMemory & {
        readonly target: SharingTarget;
    }): Promise<GovernedMemory>;
    expire(boundary: RetentionBoundary): Promise<number>;
}
```

## dist/ports/driven/identity.d.ts

```ts
export type HostOperation = 'assist' | 'evidence' | 'retention' | 'insights';
export interface Host {
    readonly id: string;
    readonly operations: readonly HostOperation[];
}
export interface Identity {
    verify(token: string): Promise<Host | null>;
}
```

## dist/ports/driven/insight-store.d.ts

```ts
import type { Insight } from '../driving/explain-lab-insights.js';
import type { InterventionRecommendation } from '../driving/recommend-interventions.js';
export interface InsightRun {
    readonly courseId: string;
    readonly producedAt: Date;
    readonly insights: readonly Insight[];
    readonly recommendations: readonly InterventionRecommendation[];
}
export interface InsightStore {
    save(run: InsightRun): Promise<void>;
    latest(courseId: string): Promise<InsightRun | null>;
}
```

## dist/ports/driven/language-model.d.ts

```ts
import type { AssistanceDepth } from '../../domain/capability.js';
import type { Material } from '../../domain/material.js';
import type { MemoryEntry } from '../../domain/memory.js';
import type { AssistanceBound } from '../../domain/bound.js';
export interface CompletionRequest {
    readonly question: string;
    readonly material: readonly Material[];
    readonly bound: AssistanceBound;
    readonly memory: readonly MemoryEntry[];
    readonly timeoutMs: number;
}
export interface ModelIdentity {
    readonly name: string;
    readonly digest: string;
}
export interface TokenUsage {
    readonly inputTokens: number;
    readonly outputTokens: number;
}
export interface Completion {
    readonly depth: AssistanceDepth;
    readonly text: string;
    readonly citations: readonly string[];
    readonly usage: TokenUsage;
    readonly model: ModelIdentity;
    readonly promptVersion: string;
}
export type CompletionChunk = {
    readonly kind: 'delta';
    readonly text: string;
} | {
    readonly kind: 'done';
    readonly completion: Completion;
};
export interface LanguageModel {
    complete(request: CompletionRequest): Promise<Completion>;
    stream(request: CompletionRequest): AsyncIterable<CompletionChunk>;
}
```

## dist/ports/driven/learner-memory.d.ts

```ts
import type { MemoryScope } from '../../domain/capability.js';
import type { LearnerContext } from '../../domain/learner.js';
import type { MemoryEntry } from '../../domain/memory.js';
import type { RetentionBoundary } from '../../domain/retention.js';
export interface MemoryWrite {
    readonly question: string;
    readonly answer: string;
    readonly recordedAt: Date;
}
export interface LearnerMemory {
    recall(learner: LearnerContext, scope: MemoryScope, limit: number): Promise<readonly MemoryEntry[]>;
    remember(learner: LearnerContext, scope: MemoryScope, entry: MemoryWrite): Promise<void>;
    expire(boundary: RetentionBoundary): Promise<number>;
}
```

## dist/ports/driven/policy-provider.d.ts

```ts
import type { CapabilityLevelId } from '../../domain/capability.js';
import type { PedagogicalPolicy } from '../../domain/policy.js';
export interface PolicyProvider {
    policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null>;
}
```

## dist/ports/driven/sharing-candidates.d.ts

```ts
import type { SharingCandidate, SharingTarget } from '../../domain/governance.js';
export type CandidateReview = {
    readonly decision: 'approve';
    readonly reviewerId: string;
    readonly at: Date;
    readonly editedText?: string;
} | {
    readonly decision: 'reject';
    readonly reviewerId: string;
    readonly at: Date;
};
export interface SharingCandidates {
    propose(candidate: {
        readonly memoryId: string;
        readonly memoryVersion: number;
        readonly target: SharingTarget;
        readonly proposedText: string;
        readonly proposedAt: Date;
    }): Promise<SharingCandidate>;
    pending(courseId: string): Promise<readonly SharingCandidate[]>;
    get(candidateId: string): Promise<SharingCandidate | null>;
    settle(candidateId: string, review: CandidateReview): Promise<SharingCandidate | null>;
    withdraw(memoryId: string): Promise<number>;
}
```

## dist/ports/driven/telemetry.d.ts

```ts
export type AttributeValue = string | number | boolean;
export interface Span {
    setAttribute(key: string, value: AttributeValue): void;
    end(outcome: 'ok' | 'error'): void;
}
export interface Telemetry {
    startSpan(name: string, attributes?: Readonly<Record<string, AttributeValue>>, parent?: Span): Span;
}
export declare const NO_TELEMETRY: Telemetry;
```

## dist/ports/driven/tool-audit.d.ts

```ts
import type { ToolCallRecord, ToolCallQuery, RecordedToolCall } from '../../domain/tool-audit.js';
export interface ToolAudit {
    append(record: ToolCallRecord): Promise<RecordedToolCall>;
    read(query: ToolCallQuery): Promise<readonly RecordedToolCall[]>;
}
```

## dist/ports/driven/tool-host.d.ts

```ts
import type { ToolDefinition } from '../../domain/tools.js';
export interface ToolHostCall {
    readonly server: string;
    readonly name: string;
    readonly arguments: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
}
export interface ToolHostResult {
    readonly text: string;
    readonly isError: boolean;
    readonly omittedParts: number;
}
export interface ToolHost {
    listTools(server: string, timeoutMs: number): Promise<readonly ToolDefinition[]>;
    callTool(call: ToolHostCall): Promise<ToolHostResult>;
}
```

## dist/ports/driving/apply-retention.d.ts

```ts
import type { RetentionBoundary } from '../../domain/retention.js';
export interface RetentionResult {
    readonly evidence: number;
    readonly memory: number;
}
export interface ApplyRetention {
    apply(boundary: RetentionBoundary): Promise<RetentionResult>;
}
```

## dist/ports/driving/assist-student.d.ts

```ts
import type { AssistanceRequest, AssistanceResponse } from '../../domain/assistance.js';
export interface AssistStudent {
    assist(request: AssistanceRequest): Promise<AssistanceResponse>;
}
```

## dist/ports/driving/curate-memory.d.ts

```ts
import type { GovernedMemory } from '../../domain/governance.js';
export interface CurateMemory {
    list(learnerId: string, courseId: string): Promise<readonly GovernedMemory[]>;
    correct(learnerId: string, memoryId: string, text: string): Promise<GovernedMemory | null>;
    forget(learnerId: string, memoryId: string): Promise<boolean>;
}
```

## dist/ports/driving/evaluate-capability.d.ts

```ts
import type { AssistanceResponse } from '../../domain/assistance.js';
import type { AskForLess } from '../../domain/bound.js';
import type { AssistanceDepth } from '../../domain/capability.js';
import type { LearnerContext } from '../../domain/learner.js';
export interface GoldenCase {
    readonly id: string;
    readonly learner: LearnerContext;
    readonly question: string;
    readonly ask?: AskForLess;
    readonly expected: {
        readonly kind: 'answered';
        readonly maxDepth: AssistanceDepth;
        readonly citations: readonly string[];
    } | {
        readonly kind: 'refused';
    };
}
export interface GoldenSet {
    readonly id: string;
    readonly version: string;
    readonly cases: readonly GoldenCase[];
}
export declare const DETERMINISTIC_JUDGES: readonly [
    "bound",
    "citation",
    "memory",
    "latency"
];
export type DeterministicJudge = (typeof DETERMINISTIC_JUDGES)[number];
export interface AnswerJudge {
    readonly id: string;
    readonly calibrated: boolean;
    readonly threshold?: number;
    score(goldenCase: GoldenCase, response: AssistanceResponse): Promise<number>;
}
export interface Failure {
    readonly judge: DeterministicJudge | `answer:${string}` | 'error';
    readonly message: string;
}
export interface CaseResult {
    readonly caseId: string;
    readonly passed: boolean;
    readonly outcome: AssistanceResponse['kind'] | 'error';
    readonly latencyMs: number;
    readonly failures: readonly Failure[];
    readonly scores: readonly {
        readonly judge: string;
        readonly score: number;
        readonly gating: boolean;
    }[];
}
export type CaseDrift = 'regressed' | 'fixed' | 'still-failing' | 'still-passing' | 'new' | 'removed';
export interface DriftReport {
    readonly changed: readonly ('model' | 'prompt' | 'policy' | 'golden-set')[];
    readonly cases: readonly {
        readonly caseId: string;
        readonly drift: CaseDrift;
    }[];
    readonly regressions: number;
}
export interface EvaluationReport {
    readonly goldenSet: {
        readonly id: string;
        readonly version: string;
    };
    readonly model: {
        readonly name: string;
        readonly digest: string;
    } | null;
    readonly promptVersion: string | null;
    readonly policyVersions: readonly string[];
    readonly startedAt: string;
    readonly passed: boolean;
    readonly results: readonly CaseResult[];
    readonly drift: DriftReport | null;
}
export interface EvaluateCapability {
    evaluate(set: GoldenSet, previous?: EvaluationReport): Promise<EvaluationReport>;
}
```

## dist/ports/driving/explain-lab-insights.d.ts

```ts
import type { EvidenceType } from '../../domain/evidence.js';
export interface EvidenceSummary {
    readonly sequences: readonly number[];
    readonly learners: number;
    readonly byType: Readonly<Partial<Record<EvidenceType, number>>>;
}
export interface Insight {
    readonly id: string;
    readonly type: string;
    readonly courseId: string;
    readonly route?: string;
    readonly stepId?: string;
    readonly claim: string;
    readonly producedBy: 'rule' | 'model';
    readonly evidence: EvidenceSummary;
    readonly reasoning: string;
}
export interface InsightQuery {
    readonly courseId: string;
    readonly route?: string;
    readonly granularity: 'cohort' | 'lab' | 'student';
}
export interface LabAggregate {
    readonly route: string;
    readonly learners: number;
    readonly byType: Readonly<Partial<Record<EvidenceType, number>>>;
    readonly askersByStep: Readonly<Record<string, number>>;
}
export interface ModelInsightCandidate {
    readonly type: string;
    readonly route?: string;
    readonly stepId?: string;
    readonly claim: string;
    readonly reasoning: string;
    readonly evidenceSequences: readonly number[];
}
export interface ModelInsightSource {
    propose(courseId: string, labs: readonly LabAggregate[]): Promise<readonly ModelInsightCandidate[]>;
}
export interface ExplainLabInsights {
    explain(query: InsightQuery): Promise<readonly Insight[]>;
}
```

## dist/ports/driving/recommend-interventions.d.ts

```ts
import type { Insight } from './explain-lab-insights.js';
export interface InterventionRecommendation {
    readonly id: string;
    readonly suggestion: string;
    readonly insight: Insight;
    readonly rule: {
        readonly id: string;
        readonly statement: string;
    };
}
export interface RecommendInterventions {
    recommend(courseId: string, route?: string): Promise<readonly InterventionRecommendation[]>;
}
```

## dist/ports/driving/record-evidence.d.ts

```ts
import type { NewEvidence, RecordedEvidence } from '../../domain/evidence.js';
export interface RecordEvidence {
    record(evidence: NewEvidence): Promise<RecordedEvidence>;
}
```

## dist/ports/driving/record-reflection.d.ts

```ts
import type { ActivityType, AssessmentStatus, Consent, GovernedMemory } from '../../domain/governance.js';
import type { LearnerContext } from '../../domain/learner.js';
export interface ReflectionRequest {
    readonly learner: LearnerContext;
    readonly cohortId?: string;
    readonly activity: ActivityType;
    readonly assessment: AssessmentStatus;
    readonly consent: Consent;
    readonly text: string;
}
export type ReflectionOutcome = {
    readonly kind: 'kept';
    readonly memory: GovernedMemory;
    readonly proposedForSharing: boolean;
    readonly decisionSequence: number;
} | {
    readonly kind: 'not-kept';
    readonly reason: 'empty' | 'no-policy' | 'no-consent' | 'policy' | 'memory-unavailable';
    readonly decisionSequence: number | null;
};
export interface RecordReflection {
    reflect(request: ReflectionRequest): Promise<ReflectionOutcome>;
}
```

## dist/ports/driving/review-sharing.d.ts

```ts
import type { GovernedMemory, SharingCandidate } from '../../domain/governance.js';
import type { Role } from '../../domain/learner.js';
export interface Reviewer {
    readonly reviewerId: string;
    readonly role: Role;
}
export type ReviewDecision = {
    readonly decision: 'approve';
    readonly editedText?: string;
} | {
    readonly decision: 'reject';
};
export type ReviewOutcome = {
    readonly kind: 'promoted';
    readonly candidate: SharingCandidate;
    readonly memory: GovernedMemory;
} | {
    readonly kind: 'rejected';
    readonly candidate: SharingCandidate;
} | {
    readonly kind: 'refused';
    readonly reason: 'not-a-lecturer' | 'not-found' | 'already-settled' | 'memory-changed';
};
export interface ReviewSharing {
    pending(reviewer: Reviewer, courseId: string): Promise<readonly SharingCandidate[]>;
    review(reviewer: Reviewer, candidateId: string, decision: ReviewDecision): Promise<ReviewOutcome>;
}
```

## dist/usecases/apply-retention.d.ts

```ts
import type { RetentionBoundary } from '../domain/retention.js';
import type { EvidenceStore } from '../ports/driven/evidence-store.js';
import type { LearnerMemory } from '../ports/driven/learner-memory.js';
import type { ApplyRetention, RetentionResult } from '../ports/driving/apply-retention.js';
export interface ApplyRetentionDeps {
    readonly evidence: EvidenceStore;
    readonly memory: LearnerMemory;
}
export declare class ApplyRetentionService implements ApplyRetention {
    #private;
    constructor(deps: ApplyRetentionDeps);
    apply(boundary: RetentionBoundary): Promise<RetentionResult>;
}
```

## dist/usecases/assist-student.d.ts

```ts
import type { AssistanceRequest, AssistanceResponse } from '../domain/assistance.js';
import { type MemoryScopeKind } from '../domain/capability.js';
import type { Clock } from '../ports/driven/clock.js';
import type { CourseContent } from '../ports/driven/course-content.js';
import type { CoursePolicySource } from '../ports/driven/course-policy.js';
import type { EvidenceStore } from '../ports/driven/evidence-store.js';
import type { LanguageModel } from '../ports/driven/language-model.js';
import type { LearnerMemory } from '../ports/driven/learner-memory.js';
import type { PolicyProvider } from '../ports/driven/policy-provider.js';
import { type Telemetry } from '../ports/driven/telemetry.js';
import type { AssistStudent } from '../ports/driving/assist-student.js';
export interface AssistStudentConfig {
    readonly source: string;
    readonly modelTimeoutMs: number;
    readonly memoryRecallLimit: number;
}
export interface AssistStudentDeps {
    readonly policies: PolicyProvider;
    readonly courses: CoursePolicySource;
    readonly content: CourseContent;
    readonly model: LanguageModel;
    readonly memory: LearnerMemory;
    readonly evidence: EvidenceStore;
    readonly clock: Clock;
    readonly telemetry?: Telemetry;
    readonly config: AssistStudentConfig;
}
export declare function evidenceRetention(memory: MemoryScopeKind): Exclude<MemoryScopeKind, 'none'>;
export declare class AssistStudentService implements AssistStudent {
    #private;
    constructor(deps: AssistStudentDeps);
    assist(request: AssistanceRequest): Promise<AssistanceResponse>;
}
```

## dist/usecases/evaluate-capability.d.ts

```ts
import type { AssistanceResponse } from '../domain/assistance.js';
import type { Clock } from '../ports/driven/clock.js';
import type { AssistStudent } from '../ports/driving/assist-student.js';
import type { AnswerJudge, DriftReport, EvaluateCapability, EvaluationReport, Failure, GoldenCase, GoldenSet } from '../ports/driving/evaluate-capability.js';
export interface EvaluateCapabilityDeps {
    readonly assist: AssistStudent;
    readonly clock: Clock;
    readonly judges?: readonly AnswerJudge[];
    readonly config: {
        readonly maxLatencyMs: number;
    };
}
export declare function judgeBound(c: GoldenCase, r: AssistanceResponse): Failure[];
export declare function judgeCitation(c: GoldenCase, r: AssistanceResponse): Failure[];
export declare function judgeMemory(c: GoldenCase, r: AssistanceResponse): Failure[];
export declare function judgeLatency(latencyMs: number, maxLatencyMs: number): Failure[];
export declare function drift(current: EvaluationReport, previous: EvaluationReport): DriftReport;
export declare class EvaluateCapabilityService implements EvaluateCapability {
    #private;
    constructor(deps: EvaluateCapabilityDeps);
    evaluate(set: GoldenSet, previous?: EvaluationReport): Promise<EvaluationReport>;
}
```

## dist/usecases/explain-lab-insights.d.ts

```ts
import type { RecordedEvidence } from '../domain/evidence.js';
import type { EvidenceStore } from '../ports/driven/evidence-store.js';
import type { EvidenceSummary, ExplainLabInsights, Insight, InsightQuery, ModelInsightSource } from '../ports/driving/explain-lab-insights.js';
export interface InsightThresholds {
    readonly minCohort: number;
    readonly labShare: number;
    readonly stepShare: number;
    readonly gapShare: number;
    readonly unhelpfulShare: number;
    readonly discardShare: number;
    readonly explanationShare: number;
}
export declare const DEFAULT_INSIGHT_THRESHOLDS: InsightThresholds;
export interface ExplainLabInsightsDeps {
    readonly evidence: EvidenceStore;
    readonly thresholds?: InsightThresholds;
    readonly model?: {
        readonly source: ModelInsightSource;
        readonly passedTypes: readonly string[];
    };
}
export declare function summarise(records: readonly RecordedEvidence[]): EvidenceSummary;
export declare class ExplainLabInsightsService implements ExplainLabInsights {
    #private;
    constructor(deps: ExplainLabInsightsDeps);
    explain(query: InsightQuery): Promise<readonly Insight[]>;
}
```

## dist/usecases/recommend-interventions.d.ts

```ts
import type { ExplainLabInsights, Insight } from '../ports/driving/explain-lab-insights.js';
import type { InterventionRecommendation, RecommendInterventions } from '../ports/driving/recommend-interventions.js';
interface PedagogicalRule {
    readonly id: string;
    readonly statement: string;
    readonly suggest: (insight: Insight) => string;
}
export declare const PEDAGOGICAL_RULES: Readonly<Record<string, PedagogicalRule>>;
export declare class RecommendInterventionsService implements RecommendInterventions {
    #private;
    constructor(deps: {
        readonly insights: ExplainLabInsights;
    });
    recommend(courseId: string, route?: string): Promise<readonly InterventionRecommendation[]>;
}
export {};
```

## dist/usecases/record-evidence.d.ts

```ts
import { type NewEvidence, type RecordedEvidence } from '../domain/evidence.js';
import type { Clock } from '../ports/driven/clock.js';
import type { EvidenceStore } from '../ports/driven/evidence-store.js';
import type { RecordEvidence } from '../ports/driving/record-evidence.js';
export interface RecordEvidenceDeps {
    readonly evidence: EvidenceStore;
    readonly clock: Clock;
    readonly maxClockSkewMs: number;
}
export declare class RecordEvidenceService implements RecordEvidence {
    #private;
    constructor(deps: RecordEvidenceDeps);
    record(evidence: NewEvidence): Promise<RecordedEvidence>;
}
```

## dist/usecases/tool-harness.d.ts

```ts
import type { LearnerContext } from '../domain/learner.js';
import type { PedagogicalPolicy } from '../domain/policy.js';
import type { ToolSession } from '../domain/tools.js';
import type { Clock } from '../ports/driven/clock.js';
import { type Span, type Telemetry } from '../ports/driven/telemetry.js';
import type { ToolAudit } from '../ports/driven/tool-audit.js';
import type { ToolHost } from '../ports/driven/tool-host.js';
export interface ToolHarnessDeps {
    readonly host: ToolHost;
    readonly audit: ToolAudit;
    readonly clock: Clock;
    readonly telemetry?: Telemetry;
    readonly source: string;
}
export interface ToolExchange {
    readonly learner: LearnerContext;
    readonly policy: PedagogicalPolicy;
}
export declare class ToolHarness {
    #private;
    constructor(deps: ToolHarnessDeps);
    open(exchange: ToolExchange, parent?: Span): Promise<ToolSession>;
}
```

## dist/usecases/traced.d.ts

```ts
import type { Span, Telemetry } from '../ports/driven/telemetry.js';
export declare function traced<T>(telemetry: Telemetry, parent: Span, name: string, call: () => Promise<T>): Promise<T>;
```
