# @tutors-ai/testing

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/testing`: dist/index.d.ts
- `@tutors-ai/testing/fakes`: dist/fakes/index.d.ts

## dist/builders/index.d.ts

```ts
import { type AssistanceBound, type BoundInputs, type CoursePolicy, type CoursePolicyRule, type LearnerContext, type Material, type PedagogicalPolicy } from '@tutors-ai/core';
export declare function aLearner(overrides?: Partial<LearnerContext>): LearnerContext;
export declare function aPolicy(overrides?: Partial<PedagogicalPolicy>): PedagogicalPolicy;
export declare const FIRST_YEAR: PedagogicalPolicy;
export declare const FINAL_YEAR: PedagogicalPolicy;
export declare function aCoursePolicy(overrides?: Partial<CoursePolicy>): CoursePolicy;
export declare const aRule: (where: string, rule?: Omit<CoursePolicyRule, "where">) => CoursePolicyRule;
export declare function aBound(inputs?: Partial<BoundInputs>): AssistanceBound;
export declare function aMaterial(id: string, overrides?: Partial<Material>): Material;
```

## dist/fakes/clock.d.ts

```ts
import type { Clock } from '@tutors-ai/core';
export declare class FixedClock implements Clock {
    #private;
    constructor(now?: Date | string);
    now(): Date;
    advance(ms: number): void;
}
```

## dist/fakes/course-content.d.ts

```ts
import { type CourseContent, type Material, type MaterialQuery } from '@tutors-ai/core';
export declare class InMemoryCourseContent implements CourseContent {
    #private;
    constructor(material: readonly Material[], hidden?: readonly string[]);
    retrieve(query: MaterialQuery): Promise<readonly Material[]>;
    read(courseId: string, paths: readonly string[]): Promise<readonly Material[]>;
}
```

## dist/fakes/course-policy.d.ts

```ts
import { type CoursePolicy, type CoursePolicySource, type PublishedPolicy } from '@tutors-ai/core';
export declare class InMemoryCoursePolicies implements CoursePolicySource {
    #private;
    constructor(policies: Readonly<Record<string, PublishedPolicy | CoursePolicy | 'invalid'>>);
    coursePolicy(courseId: string): Promise<CoursePolicy | null>;
}
```

## dist/fakes/evidence-store.d.ts

```ts
import { type EvidenceQuery, type EvidenceStore, type NewEvidence, type RecordedEvidence, type RetentionBoundary } from '@tutors-ai/core';
import type { Clock } from '@tutors-ai/core';
export declare class InMemoryEvidenceStore implements EvidenceStore {
    #private;
    failAppends: boolean;
    constructor(clock: Clock);
    get all(): readonly RecordedEvidence[];
    append(evidence: NewEvidence): Promise<RecordedEvidence>;
    read(query: EvidenceQuery): Promise<readonly RecordedEvidence[]>;
    courses(): Promise<readonly string[]>;
    expire(boundary: RetentionBoundary): Promise<number>;
}
```

## dist/fakes/identity.d.ts

```ts
import type { Host, Identity } from '@tutors-ai/core';
export declare class FakeIdentity implements Identity {
    #private;
    constructor(tokens: Readonly<Record<string, Host>>);
    verify(token: string): Promise<Host | null>;
}
```

## dist/fakes/index.d.ts

```ts
export * from '../builders/index.js';
export * from './clock.js';
export * from './course-content.js';
export * from './course-policy.js';
export * from './evidence-store.js';
export * from './identity.js';
export * from './insight-store.js';
export * from './language-model.js';
export * from './learner-memory.js';
export * from './platform.js';
export * from './policy-provider.js';
export * from './telemetry.js';
export * from './tool-audit.js';
export * from './tool-host.js';
```

## dist/fakes/insight-store.d.ts

```ts
import type { InsightRun, InsightStore } from '@tutors-ai/core';
export declare class InMemoryInsightStore implements InsightStore {
    #private;
    save(run: InsightRun): Promise<void>;
    latest(courseId: string): Promise<InsightRun | null>;
}
```

## dist/fakes/language-model.d.ts

```ts
import { type Completion, type CompletionChunk, type CompletionRequest, type LanguageModel } from '@tutors-ai/core';
export type FakeReply = Partial<Omit<Completion, 'usage' | 'model'>> & Pick<Partial<Completion>, 'usage' | 'model'>;
export interface FakeLanguageModelOptions {
    readonly reply?: (request: CompletionRequest) => FakeReply;
    readonly latencyMs?: number;
    readonly unavailable?: boolean;
}
export declare const FAKE_MODEL: {
    name: string;
    digest: string;
};
export declare class FakeLanguageModel implements LanguageModel {
    #private;
    readonly requests: CompletionRequest[];
    constructor(options?: FakeLanguageModelOptions);
    complete(request: CompletionRequest): Promise<Completion>;
    stream(request: CompletionRequest): AsyncIterable<CompletionChunk>;
}
```

## dist/fakes/learner-memory.d.ts

```ts
import { type LearnerContext, type LearnerMemory, type MemoryEntry, type MemoryScope, type MemoryWrite, type RetentionBoundary } from '@tutors-ai/core';
export declare class InMemoryLearnerMemory implements LearnerMemory {
    #private;
    get all(): readonly MemoryEntry[];
    recall(learner: LearnerContext, scope: MemoryScope, limit: number): Promise<readonly MemoryEntry[]>;
    remember(learner: LearnerContext, scope: MemoryScope, entry: MemoryWrite): Promise<void>;
    expire(boundary: RetentionBoundary): Promise<number>;
}
export declare function visibleTo(e: MemoryEntry, learner: LearnerContext, scope: MemoryScope): boolean;
```

## dist/fakes/platform.d.ts

```ts
import { type Platform } from '@tutors-ai/contract/http';
import { type CoursePolicy, type Host, type InsightRun, type Material, type PublishedPolicy } from '@tutors-ai/core';
import { FixedClock } from './clock.js';
import { InMemoryEvidenceStore } from './evidence-store.js';
import { FakeLanguageModel, type FakeLanguageModelOptions } from './language-model.js';
import { InMemoryLearnerMemory } from './learner-memory.js';
export interface FakePlatformOptions {
    readonly material?: readonly Material[];
    readonly policies?: Readonly<Record<string, PublishedPolicy | CoursePolicy>>;
    readonly model?: FakeLanguageModelOptions;
    readonly insights?: readonly InsightRun[];
    readonly host?: Host;
}
export declare const FAKE_TOKEN = "fake-host-token";
export declare const FAKE_PLATFORM_URL = "https://platform.test";
export declare function fakePlatform({ material, policies, model: replies, insights: runs, host }?: FakePlatformOptions): {
    platform: Platform;
    clock: FixedClock;
    evidence: InMemoryEvidenceStore;
    memory: InMemoryLearnerMemory;
    model: FakeLanguageModel;
    baseUrl: string;
    token: string;
    requests: Request[];
    fetch: typeof fetch;
};
```

## dist/fakes/policy-provider.d.ts

```ts
import type { CapabilityLevelId, PedagogicalPolicy, PolicyProvider } from '@tutors-ai/core';
export declare class StaticPolicyProvider implements PolicyProvider {
    #private;
    constructor(policies: readonly PedagogicalPolicy[]);
    policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null>;
}
```

## dist/fakes/telemetry.d.ts

```ts
import type { AttributeValue, Span, Telemetry } from '@tutors-ai/core';
export interface RecordedSpan {
    readonly name: string;
    readonly attributes: Record<string, AttributeValue>;
    readonly parent?: RecordedSpan;
    outcome: 'ok' | 'error' | 'open';
}
export declare class RecordingTelemetry implements Telemetry {
    #private;
    readonly spans: RecordedSpan[];
    get roots(): readonly RecordedSpan[];
    startSpan(name: string, attributes?: Readonly<Record<string, AttributeValue>>, parent?: Span): Span;
}
```

## dist/fakes/tool-audit.d.ts

```ts
import type { RecordedToolCall, ToolAudit, ToolCallQuery, ToolCallRecord } from '@tutors-ai/core';
export declare class InMemoryToolAudit implements ToolAudit {
    #private;
    failAppends: boolean;
    get all(): readonly RecordedToolCall[];
    append(record: ToolCallRecord): Promise<RecordedToolCall>;
    read(query: ToolCallQuery): Promise<readonly RecordedToolCall[]>;
}
```

## dist/fakes/tool-host.d.ts

```ts
import { type ToolDefinition, type ToolGrant, type ToolHost, type ToolHostCall, type ToolHostResult, type ToolPolicy } from '@tutors-ai/core';
export declare function sha256(text: string): Promise<string>;
export declare function toolDigest(definition: Omit<ToolDefinition, 'server' | 'digest'>): Promise<string>;
export interface FakeTool {
    readonly name: string;
    readonly title?: string;
    readonly description?: string;
    readonly inputSchema?: Readonly<Record<string, unknown>>;
    readonly readOnly?: boolean;
    readonly run?: (args: Readonly<Record<string, unknown>>) => Partial<ToolHostResult>;
    readonly latencyMs?: number;
}
export declare function aToolDefinition(server: string, tool: FakeTool): Promise<ToolDefinition>;
export declare function aGrant(definition: ToolDefinition): ToolGrant;
export declare function aToolPolicy(overrides?: Partial<ToolPolicy>): ToolPolicy;
export declare class FakeToolHost implements ToolHost {
    #private;
    readonly listings: {
        readonly server: string;
        readonly timeoutMs: number;
    }[];
    readonly calls: ToolHostCall[];
    readonly down: Set<string>;
    constructor(servers?: Readonly<Record<string, readonly FakeTool[]>>);
    serve(server: string, tools: readonly FakeTool[]): void;
    definition(server: string, name: string): Promise<ToolDefinition>;
    listTools(server: string, timeoutMs: number): Promise<readonly ToolDefinition[]>;
    callTool(call: ToolHostCall): Promise<ToolHostResult>;
}
```

## dist/index.d.ts

```ts
export * from './fakes/index.js';
export * from './kits/course-content.js';
export * from './kits/course-policy.js';
export * from './kits/evidence-store.js';
export * from './kits/identity.js';
export * from './kits/insight-store.js';
export * from './kits/language-model.js';
export * from './kits/learner-memory.js';
export * from './kits/platform.js';
export * from './kits/policy-provider.js';
export * from './kits/tool-audit.js';
export * from './kits/tool-host.js';
export * from './property.js';
```

## dist/kits/course-content.d.ts

```ts
import { type CourseContent } from '@tutors-ai/core';
export interface CourseContentSubject {
    readonly content: () => CourseContent | Promise<CourseContent>;
    readonly courseId: string;
    readonly route: string;
    readonly stepId: string;
    readonly otherCourseId: string;
    readonly hidden: {
        readonly text: string;
        readonly path: string;
    };
    readonly probe: {
        readonly text: string;
        readonly expectedFirstId: string;
    };
}
export declare function courseContentContract(name: string, subject: CourseContentSubject): void;
```

## dist/kits/course-policy.d.ts

```ts
import { type CoursePolicySource, type PublishedPolicy } from '@tutors-ai/core';
export declare const KIT_COURSE_POLICY: PublishedPolicy;
export interface CoursePolicySubject {
    readonly source: (policy: PublishedPolicy) => CoursePolicySource | Promise<CoursePolicySource>;
    readonly courseId: string;
    readonly withoutPolicyId: string;
    readonly invalidId: string;
}
export declare function coursePolicyContract(name: string, subject: CoursePolicySubject): void;
```

## dist/kits/evidence-store.d.ts

```ts
import type { EvidenceStore, NewEvidence } from '@tutors-ai/core';
export interface EvidenceStoreSubject {
    readonly store: () => EvidenceStore | Promise<EvidenceStore>;
}
export declare function anEvidence(overrides?: Partial<NewEvidence>): NewEvidence;
export declare function evidenceStoreContract(name: string, subject: EvidenceStoreSubject): void;
```

## dist/kits/identity.d.ts

```ts
import type { Host, Identity } from '@tutors-ai/core';
export interface IdentitySubject {
    readonly identity: () => Identity | Promise<Identity>;
    readonly host: Host;
    readonly tokens: readonly [
        string,
        string
    ];
    readonly expiredToken: string;
}
export declare function identityContract(name: string, subject: IdentitySubject): void;
```

## dist/kits/insight-store.d.ts

```ts
import type { InsightStore } from '@tutors-ai/core';
export interface InsightStoreSubject {
    readonly store: () => InsightStore | Promise<InsightStore>;
}
export declare function insightStoreContract(name: string, subject: InsightStoreSubject): void;
```

## dist/kits/language-model.d.ts

```ts
import { type CompletionRequest, type LanguageModel } from '@tutors-ai/core';
export interface LanguageModelSubject {
    readonly working: () => LanguageModel | Promise<LanguageModel>;
    readonly unreachable: () => LanguageModel | Promise<LanguageModel>;
    readonly slow: () => LanguageModel | Promise<LanguageModel>;
    readonly slowerThanMs: number;
    readonly testTimeoutMs?: number;
}
export declare function aCompletionRequest(overrides?: Partial<CompletionRequest>): CompletionRequest;
export declare function languageModelContract(name: string, subject: LanguageModelSubject): void;
```

## dist/kits/learner-memory.d.ts

```ts
import type { LearnerMemory } from '@tutors-ai/core';
export interface LearnerMemorySubject {
    readonly memory: () => LearnerMemory | Promise<LearnerMemory>;
}
export declare function learnerMemoryContract(name: string, subject: LearnerMemorySubject): void;
```

## dist/kits/platform.d.ts

```ts
import type { Platform } from '@tutors-ai/contract/http';
export declare const KIT_PLATFORM: {
    readonly material: readonly [
        import("@tutors-ai/core").Material,
        import("@tutors-ai/core").Material,
        import("@tutors-ai/core").Material
    ];
    readonly policies: {
        readonly 'course-1': {
            readonly level: "first-year";
            readonly hints: "direct";
            readonly rules: readonly [
                import("@tutors-ai/core").CoursePolicyRule
            ];
        };
    };
    readonly insights: readonly [
        {
            readonly courseId: "course-1";
            readonly producedAt: Date;
            readonly insights: readonly [
                {
                    readonly id: "help-hotspot:course-1:/lab/course-1/topic-1/lab-1";
                    readonly type: "help-hotspot";
                    readonly courseId: "course-1";
                    readonly route: "/lab/course-1/topic-1/lab-1";
                    readonly claim: "6 of 10 learners asked for help here";
                    readonly producedBy: "rule";
                    readonly evidence: {
                        readonly sequences: readonly [
                            1,
                            2
                        ];
                        readonly learners: 6;
                        readonly byType: {
                            readonly 'assistance-requested': 2;
                        };
                    };
                    readonly reasoning: "more than half asked";
                }
            ];
            readonly recommendations: readonly [
            ];
        }
    ];
};
export interface PlatformSubject {
    readonly platform: () => Platform | Promise<Platform>;
}
export declare function platformContract(name: string, subject: PlatformSubject): void;
```

## dist/kits/policy-provider.d.ts

```ts
import { type PolicyProvider } from '@tutors-ai/core';
export interface PolicyProviderSubject {
    readonly provider: () => PolicyProvider | Promise<PolicyProvider>;
    readonly levels: readonly string[];
}
export declare function policyProviderContract(name: string, subject: PolicyProviderSubject): void;
```

## dist/kits/tool-audit.d.ts

```ts
import type { ToolAudit, ToolCallRecord } from '@tutors-ai/core';
export interface ToolAuditSubject {
    readonly audit: () => ToolAudit | Promise<ToolAudit>;
}
export declare function aToolCallRecord(overrides?: Partial<ToolCallRecord>): ToolCallRecord;
export declare function toolAuditContract(name: string, subject: ToolAuditSubject): void;
```

## dist/kits/tool-host.d.ts

```ts
import { type ToolHost } from '@tutors-ai/core';
export declare const KIT_SERVER = "kit";
export declare const KIT_TOOLS: {
    readonly echo: {
        readonly name: "echo";
        readonly title: "Echo";
        readonly description: "Repeats the text it is given.";
        readonly inputSchema: {
            readonly type: "object";
            readonly properties: {
                readonly text: {
                    readonly type: "string";
                };
            };
            readonly required: readonly [
                "text"
            ];
        };
        readonly readOnly: true;
    };
    readonly fail: {
        readonly name: "fail";
        readonly description: "Always reports that it failed.";
        readonly inputSchema: {
            readonly type: "object";
            readonly properties: {
                readonly text: {
                    readonly type: "string";
                };
            };
            readonly required: readonly [
                "text"
            ];
        };
        readonly readOnly: true;
    };
    readonly mixed: {
        readonly name: "mixed";
        readonly description: "Answers with text and an image.";
        readonly inputSchema: {
            readonly type: "object";
            readonly properties: {};
        };
        readonly readOnly: true;
    };
    readonly slow: {
        readonly name: "slow";
        readonly description: "Takes its time.";
        readonly inputSchema: {
            readonly type: "object";
            readonly properties: {};
        };
        readonly readOnly: true;
    };
    readonly write: {
        readonly name: "write";
        readonly description: "Changes something.";
        readonly inputSchema: {
            readonly type: "object";
            readonly properties: {};
        };
        readonly readOnly: false;
    };
};
export declare const KIT_CHANGED_ECHO_DESCRIPTION = "Repeats the text it is given, loudly.";
export interface ToolHostSubject {
    readonly working: () => ToolHost | Promise<ToolHost>;
    readonly changed: () => ToolHost | Promise<ToolHost>;
    readonly unreachable: () => ToolHost | Promise<ToolHost>;
    readonly slowerThanMs: number;
    readonly testTimeoutMs?: number;
}
export declare function toolHostContract(name: string, subject: ToolHostSubject): void;
```

## dist/property.d.ts

```ts
import fc from 'fast-check';
export interface PropertySettings {
    readonly numRuns: number;
    readonly seed?: number;
    readonly path?: string;
}
type Env = Readonly<Record<string, string | undefined>>;
export declare function propertySettings(env: Env): PropertySettings;
export declare function configureProperties(next: PropertySettings): void;
export declare function assertProperty<T>(property: fc.IRawProperty<T>): Promise<void>;
export declare function expectCounterexample<T>(property: fc.IRawProperty<T>): Promise<void>;
export {};
```
