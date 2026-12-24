# @tutors-ai/contract

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/contract`: dist/index.d.ts
- `@tutors-ai/contract/http`: dist/http.d.ts
- `@tutors-ai/contract/conformance`: dist/conformance.d.ts

## dist/conformance.d.ts

```ts
export type WireSchema = 'AssistRequest' | 'AssistResponse' | 'RecordEvidenceRequest' | 'RecordEvidenceResponse' | 'RetentionRequest' | 'RetentionResponse' | 'InsightsResponse' | 'CoursePolicy' | 'Policy' | 'GoldenSet';
export interface ConformanceCase {
    readonly schema: WireSchema;
    readonly name: string;
    readonly value: unknown;
    readonly valid: boolean;
}
export declare const CONFORMANCE: readonly ConformanceCase[];
```

## dist/http.d.ts

```ts
import { type ApplyRetention, type AssistStudent, type Identity, type InsightStore, type RecordEvidence } from '@tutors-ai/core';
export declare const MAX_BODY_BYTES: number;
export declare const PATHS: {
    readonly assist: "/v0/assist";
    readonly evidence: "/v0/evidence";
    readonly retention: "/v0/retention";
    readonly insights: "/v0/insights";
};
export interface Platform {
    readonly assist: AssistStudent;
    readonly evidence: RecordEvidence;
    readonly retention: ApplyRetention;
    readonly insights: Pick<InsightStore, 'latest'>;
}
export interface Services extends Platform {
    readonly identity: Identity;
    ready(): Promise<boolean>;
}
export declare function createPlatformHandler(services: Services): (request: Request) => Promise<Response>;
```

## dist/index.d.ts

```ts
export * from './mapping.js';
export * from './policy-provider.js';
export * as contract from './schema.js';
export { CONTRACT_VERSION } from './schema.js';
```

## dist/mapping.d.ts

```ts
import type { AssistanceRequest, AssistanceResponse, GoldenSet, InsightRun, NewEvidence, PublishedPolicy, RecordedEvidence, RetentionBoundary, RetentionResult } from '@tutors-ai/core';
import { AssistRequest, RecordEvidenceRequest, RetentionRequest, type AssistResponse, type InsightsResponse, type RecordEvidenceResponse, type RetentionResponse } from './schema.js';
export declare class ContractViolation extends Error {
    readonly issues: readonly {
        readonly path: string;
        readonly message: string;
    }[];
    constructor(issues: readonly {
        readonly path: string;
        readonly message: string;
    }[]);
}
export declare function toAssistanceRequest(input: unknown): AssistanceRequest;
export declare function fromAssistanceRequest({ learner, question, ask, trusted }: AssistanceRequest): AssistRequest;
export declare function toAssistResponse(response: AssistanceResponse): AssistResponse;
export declare function toNewEvidence(input: unknown, source: string): NewEvidence;
export declare function fromNewEvidence({ type, learnerId, sessionId, courseId, route, stepId, observedAt, retention, depth, detail }: NewEvidence): RecordEvidenceRequest;
export declare function toRecordEvidenceResponse({ sequence, recordedAt }: RecordedEvidence): RecordEvidenceResponse;
export declare function fromRetentionBoundary(boundary: RetentionBoundary): RetentionRequest;
export declare function toRetentionBoundary(input: unknown): RetentionBoundary;
export declare function toRetentionResponse(result: RetentionResult): RetentionResponse;
export declare function fromAssistResponse(input: unknown): AssistanceResponse;
export declare function toGoldenSet(input: unknown): GoldenSet;
export declare function toInsightsResponse(courseId: string, run: InsightRun | null): InsightsResponse;
export declare function toCoursePolicy(input: unknown): PublishedPolicy;
export declare function fromInsightsResponse(input: unknown): InsightRun | null;
export declare function fromRetentionResponse(input: unknown): RetentionResult;
export declare function fromRecordEvidenceResponse(input: unknown): RecordEvidenceResponse;
```

## dist/policy-provider.d.ts

```ts
import type { CapabilityLevelId, PedagogicalPolicy, PolicyProvider } from '@tutors-ai/core';
export declare const LEVEL_POLICIES: readonly unknown[];
export declare class ContractPolicyProvider implements PolicyProvider {
    #private;
    constructor(policies?: readonly unknown[]);
    policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null>;
}
```

## dist/schema.d.ts

```ts
import { z } from 'zod';
export declare const CONTRACT_VERSION = "0.2";
export declare const AssistanceDepth: z.ZodEnum<{
    redirect: "redirect";
    hint: "hint";
    explanation: "explanation";
}>;
export declare const MemoryScopeKind: z.ZodEnum<{
    none: "none";
    session: "session";
    course: "course";
    programme: "programme";
}>;
export declare const MemorySharing: z.ZodEnum<{
    private: "private";
    cohort: "cohort";
}>;
export declare const MemoryScope: z.ZodObject<{
    kind: z.ZodEnum<{
        none: "none";
        session: "session";
        course: "course";
        programme: "programme";
    }>;
    sharing: z.ZodEnum<{
        private: "private";
        cohort: "cohort";
    }>;
}, z.core.$strict>;
export declare const HintMode: z.ZodEnum<{
    off: "off";
    reviewed: "reviewed";
    direct: "direct";
}>;
export declare const CapabilityLevel: z.ZodString;
export declare const EvidenceType: z.ZodEnum<{
    "assistance-requested": "assistance-requested";
    "assistance-given": "assistance-given";
    "draft-reviewed": "draft-reviewed";
    "assistance-rated": "assistance-rated";
}>;
export declare const Route: z.ZodString;
export declare const Place: z.ZodObject<{
    courseId: z.ZodString;
    route: z.ZodOptional<z.ZodString>;
    stepId: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const Learner: z.ZodObject<{
    learnerId: z.ZodString;
    role: z.ZodEnum<{
        student: "student";
        lecturer: "lecturer";
        evaluator: "evaluator";
    }>;
    sessionId: z.ZodString;
    programmeId: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const Ask: z.ZodObject<{
    maxDepth: z.ZodOptional<z.ZodEnum<{
        redirect: "redirect";
        hint: "hint";
        explanation: "explanation";
    }>>;
    memory: z.ZodOptional<z.ZodObject<{
        kind: z.ZodEnum<{
            none: "none";
            session: "session";
            course: "course";
            programme: "programme";
        }>;
        sharing: z.ZodEnum<{
            private: "private";
            cohort: "cohort";
        }>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const TrustedInputs: z.ZodObject<{
    activity: z.ZodOptional<z.ZodEnum<{
        lecture: "lecture";
        lab: "lab";
        assessment: "assessment";
    }>>;
    assessment: z.ZodOptional<z.ZodEnum<{
        none: "none";
        open: "open";
        closed: "closed";
    }>>;
    cohortId: z.ZodOptional<z.ZodString>;
    consent: z.ZodOptional<z.ZodObject<{
        retain: z.ZodBoolean;
        share: z.ZodBoolean;
        extract: z.ZodBoolean;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const AssistRequest: z.ZodObject<{
    trusted: z.ZodOptional<z.ZodObject<{
        activity: z.ZodOptional<z.ZodEnum<{
            lecture: "lecture";
            lab: "lab";
            assessment: "assessment";
        }>>;
        assessment: z.ZodOptional<z.ZodEnum<{
            none: "none";
            open: "open";
            closed: "closed";
        }>>;
        cohortId: z.ZodOptional<z.ZodString>;
        consent: z.ZodOptional<z.ZodObject<{
            retain: z.ZodBoolean;
            share: z.ZodBoolean;
            extract: z.ZodBoolean;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    learner: z.ZodObject<{
        learnerId: z.ZodString;
        role: z.ZodEnum<{
            student: "student";
            lecturer: "lecturer";
            evaluator: "evaluator";
        }>;
        sessionId: z.ZodString;
        programmeId: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>;
    place: z.ZodObject<{
        courseId: z.ZodString;
        route: z.ZodOptional<z.ZodString>;
        stepId: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>;
    lockedRoutes: z.ZodArray<z.ZodString>;
    question: z.ZodString;
    ask: z.ZodOptional<z.ZodObject<{
        maxDepth: z.ZodOptional<z.ZodEnum<{
            redirect: "redirect";
            hint: "hint";
            explanation: "explanation";
        }>>;
        memory: z.ZodOptional<z.ZodObject<{
            kind: z.ZodEnum<{
                none: "none";
                session: "session";
                course: "course";
                programme: "programme";
            }>;
            sharing: z.ZodEnum<{
                private: "private";
                cohort: "cohort";
            }>;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    contractVersion: z.ZodLiteral<"0.2">;
}, z.core.$strict>;
export declare const RefusalReason: z.ZodEnum<{
    "empty-question": "empty-question";
    "no-policy": "no-policy";
    "invalid-policy": "invalid-policy";
    "hints-off": "hints-off";
    "no-material": "no-material";
    "depth-exceeded": "depth-exceeded";
    "citation-outside-material": "citation-outside-material";
    "no-citation": "no-citation";
    "solution-disclosed": "solution-disclosed";
    "model-unavailable": "model-unavailable";
}>;
export declare const AssistResponse: z.ZodDiscriminatedUnion<[
    z.ZodObject<{
        contractVersion: z.ZodLiteral<"0.2">;
        kind: z.ZodLiteral<"answered">;
        delivery: z.ZodEnum<{
            reviewed: "reviewed";
            direct: "direct";
        }>;
        depth: z.ZodEnum<{
            redirect: "redirect";
            hint: "hint";
            explanation: "explanation";
        }>;
        text: z.ZodString;
        citations: z.ZodArray<z.ZodString>;
        sources: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            route: z.ZodString;
        }, z.core.$strip>>;
        truncated: z.ZodBoolean;
        trace: z.ZodObject<{
            policy: z.ZodNullable<z.ZodObject<{
                id: z.ZodString;
                version: z.ZodString;
                courseVersion: z.ZodString;
                rules: z.ZodArray<z.ZodString>;
                hints: z.ZodEnum<{
                    off: "off";
                    reviewed: "reviewed";
                    direct: "direct";
                }>;
                maxDepth: z.ZodEnum<{
                    redirect: "redirect";
                    hint: "hint";
                    explanation: "explanation";
                }>;
                maxResponseChars: z.ZodNumber;
                memory: z.ZodObject<{
                    kind: z.ZodEnum<{
                        none: "none";
                        session: "session";
                        course: "course";
                        programme: "programme";
                    }>;
                    sharing: z.ZodEnum<{
                        private: "private";
                        cohort: "cohort";
                    }>;
                }, z.core.$strict>;
            }, z.core.$strip>>;
            materialIds: z.ZodArray<z.ZodString>;
            model: z.ZodNullable<z.ZodObject<{
                name: z.ZodString;
                digest: z.ZodString;
            }, z.core.$strip>>;
            promptVersion: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>;
    }, z.core.$strip>,
    z.ZodObject<{
        contractVersion: z.ZodLiteral<"0.2">;
        kind: z.ZodLiteral<"refused">;
        reason: z.ZodEnum<{
            "empty-question": "empty-question";
            "no-policy": "no-policy";
            "invalid-policy": "invalid-policy";
            "hints-off": "hints-off";
            "no-material": "no-material";
            "depth-exceeded": "depth-exceeded";
            "citation-outside-material": "citation-outside-material";
            "no-citation": "no-citation";
            "solution-disclosed": "solution-disclosed";
            "model-unavailable": "model-unavailable";
        }>;
        trace: z.ZodObject<{
            policy: z.ZodNullable<z.ZodObject<{
                id: z.ZodString;
                version: z.ZodString;
                courseVersion: z.ZodString;
                rules: z.ZodArray<z.ZodString>;
                hints: z.ZodEnum<{
                    off: "off";
                    reviewed: "reviewed";
                    direct: "direct";
                }>;
                maxDepth: z.ZodEnum<{
                    redirect: "redirect";
                    hint: "hint";
                    explanation: "explanation";
                }>;
                maxResponseChars: z.ZodNumber;
                memory: z.ZodObject<{
                    kind: z.ZodEnum<{
                        none: "none";
                        session: "session";
                        course: "course";
                        programme: "programme";
                    }>;
                    sharing: z.ZodEnum<{
                        private: "private";
                        cohort: "cohort";
                    }>;
                }, z.core.$strict>;
            }, z.core.$strip>>;
            materialIds: z.ZodArray<z.ZodString>;
            model: z.ZodNullable<z.ZodObject<{
                name: z.ZodString;
                digest: z.ZodString;
            }, z.core.$strip>>;
            promptVersion: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>;
    }, z.core.$strip>
], "kind">;
export declare const RecordEvidenceRequest: z.ZodDiscriminatedUnion<[
    z.ZodObject<{
        type: z.ZodLiteral<"draft-reviewed">;
        decision: z.ZodEnum<{
            sent: "sent";
            edited: "edited";
            discarded: "discarded";
        }>;
        contractVersion: z.ZodLiteral<"0.2">;
        learnerId: z.ZodString;
        sessionId: z.ZodString;
        place: z.ZodObject<{
            courseId: z.ZodString;
            route: z.ZodOptional<z.ZodString>;
            stepId: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>;
        observedAt: z.ZodISODateTime;
        retention: z.ZodEnum<{
            session: "session";
            course: "course";
            programme: "programme";
        }>;
    }, z.core.$strict>,
    z.ZodObject<{
        type: z.ZodLiteral<"assistance-rated">;
        helped: z.ZodBoolean;
        contractVersion: z.ZodLiteral<"0.2">;
        learnerId: z.ZodString;
        sessionId: z.ZodString;
        place: z.ZodObject<{
            courseId: z.ZodString;
            route: z.ZodOptional<z.ZodString>;
            stepId: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>;
        observedAt: z.ZodISODateTime;
        retention: z.ZodEnum<{
            session: "session";
            course: "course";
            programme: "programme";
        }>;
    }, z.core.$strict>
], "type">;
export declare const RecordEvidenceResponse: z.ZodObject<{
    contractVersion: z.ZodLiteral<"0.2">;
    sequence: z.ZodNumber;
    recordedAt: z.ZodISODateTime;
}, z.core.$strict>;
export declare const RetentionRequest: z.ZodObject<{
    contractVersion: z.ZodLiteral<"0.2">;
    boundary: z.ZodDiscriminatedUnion<[
        z.ZodObject<{
            kind: z.ZodLiteral<"session">;
            sessionId: z.ZodString;
        }, z.core.$strict>,
        z.ZodObject<{
            kind: z.ZodLiteral<"course">;
            courseId: z.ZodString;
        }, z.core.$strict>,
        z.ZodObject<{
            kind: z.ZodLiteral<"learner">;
            learnerId: z.ZodString;
        }, z.core.$strict>
    ], "kind">;
}, z.core.$strict>;
export declare const RetentionResponse: z.ZodObject<{
    contractVersion: z.ZodLiteral<"0.2">;
    removed: z.ZodObject<{
        evidence: z.ZodNumber;
        memory: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strict>;
export declare const Insight: z.ZodObject<{
    id: z.ZodString;
    type: z.ZodString;
    courseId: z.ZodString;
    route: z.ZodOptional<z.ZodString>;
    stepId: z.ZodOptional<z.ZodString>;
    claim: z.ZodString;
    producedBy: z.ZodEnum<{
        model: "model";
        rule: "rule";
    }>;
    evidence: z.ZodObject<{
        sequences: z.ZodArray<z.ZodNumber>;
        learners: z.ZodNumber;
        byType: z.ZodRecord<z.ZodEnum<{
            "assistance-requested": "assistance-requested";
            "assistance-given": "assistance-given";
            "draft-reviewed": "draft-reviewed";
            "assistance-rated": "assistance-rated";
        }> & z.core.$partial, z.ZodNumber>;
    }, z.core.$strip>;
    reasoning: z.ZodString;
}, z.core.$strict>;
export declare const InterventionRecommendation: z.ZodObject<{
    id: z.ZodString;
    suggestion: z.ZodString;
    insight: z.ZodObject<{
        id: z.ZodString;
        type: z.ZodString;
        courseId: z.ZodString;
        route: z.ZodOptional<z.ZodString>;
        stepId: z.ZodOptional<z.ZodString>;
        claim: z.ZodString;
        producedBy: z.ZodEnum<{
            model: "model";
            rule: "rule";
        }>;
        evidence: z.ZodObject<{
            sequences: z.ZodArray<z.ZodNumber>;
            learners: z.ZodNumber;
            byType: z.ZodRecord<z.ZodEnum<{
                "assistance-requested": "assistance-requested";
                "assistance-given": "assistance-given";
                "draft-reviewed": "draft-reviewed";
                "assistance-rated": "assistance-rated";
            }> & z.core.$partial, z.ZodNumber>;
        }, z.core.$strip>;
        reasoning: z.ZodString;
    }, z.core.$strict>;
    rule: z.ZodObject<{
        id: z.ZodString;
        statement: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strict>;
export declare const InsightsResponse: z.ZodObject<{
    contractVersion: z.ZodLiteral<"0.2">;
    courseId: z.ZodString;
    producedAt: z.ZodNullable<z.ZodISODateTime>;
    insights: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        type: z.ZodString;
        courseId: z.ZodString;
        route: z.ZodOptional<z.ZodString>;
        stepId: z.ZodOptional<z.ZodString>;
        claim: z.ZodString;
        producedBy: z.ZodEnum<{
            model: "model";
            rule: "rule";
        }>;
        evidence: z.ZodObject<{
            sequences: z.ZodArray<z.ZodNumber>;
            learners: z.ZodNumber;
            byType: z.ZodRecord<z.ZodEnum<{
                "assistance-requested": "assistance-requested";
                "assistance-given": "assistance-given";
                "draft-reviewed": "draft-reviewed";
                "assistance-rated": "assistance-rated";
            }> & z.core.$partial, z.ZodNumber>;
        }, z.core.$strip>;
        reasoning: z.ZodString;
    }, z.core.$strict>>;
    recommendations: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        suggestion: z.ZodString;
        insight: z.ZodObject<{
            id: z.ZodString;
            type: z.ZodString;
            courseId: z.ZodString;
            route: z.ZodOptional<z.ZodString>;
            stepId: z.ZodOptional<z.ZodString>;
            claim: z.ZodString;
            producedBy: z.ZodEnum<{
                model: "model";
                rule: "rule";
            }>;
            evidence: z.ZodObject<{
                sequences: z.ZodArray<z.ZodNumber>;
                learners: z.ZodNumber;
                byType: z.ZodRecord<z.ZodEnum<{
                    "assistance-requested": "assistance-requested";
                    "assistance-given": "assistance-given";
                    "draft-reviewed": "draft-reviewed";
                    "assistance-rated": "assistance-rated";
                }> & z.core.$partial, z.ZodNumber>;
            }, z.core.$strip>;
            reasoning: z.ZodString;
        }, z.core.$strict>;
        rule: z.ZodObject<{
            id: z.ZodString;
            statement: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const ToolGrant: z.ZodObject<{
    server: z.ZodString;
    tool: z.ZodString;
    digest: z.ZodString;
}, z.core.$strict>;
export declare const ToolPolicy: z.ZodObject<{
    grants: z.ZodArray<z.ZodObject<{
        server: z.ZodString;
        tool: z.ZodString;
        digest: z.ZodString;
    }, z.core.$strict>>;
    maxCalls: z.ZodNumber;
    callTimeoutMs: z.ZodNumber;
    exchangeBudgetMs: z.ZodNumber;
    maxArgumentChars: z.ZodNumber;
    maxResultChars: z.ZodNumber;
}, z.core.$strict>;
export declare const Policy: z.ZodObject<{
    id: z.ZodString;
    version: z.ZodString;
    level: z.ZodString;
    maxDepth: z.ZodEnum<{
        redirect: "redirect";
        hint: "hint";
        explanation: "explanation";
    }>;
    memory: z.ZodObject<{
        kind: z.ZodEnum<{
            none: "none";
            session: "session";
            course: "course";
            programme: "programme";
        }>;
        sharing: z.ZodEnum<{
            private: "private";
            cohort: "cohort";
        }>;
    }, z.core.$strict>;
    maxResponseChars: z.ZodNumber;
    maxMaterial: z.ZodNumber;
    tools: z.ZodOptional<z.ZodObject<{
        grants: z.ZodArray<z.ZodObject<{
            server: z.ZodString;
            tool: z.ZodString;
            digest: z.ZodString;
        }, z.core.$strict>>;
        maxCalls: z.ZodNumber;
        callTimeoutMs: z.ZodNumber;
        exchangeBudgetMs: z.ZodNumber;
        maxArgumentChars: z.ZodNumber;
        maxResultChars: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const CoursePolicyRule: z.ZodObject<{
    solution: z.ZodOptional<z.ZodBoolean>;
    hints: z.ZodOptional<z.ZodUnion<readonly [
        z.ZodEnum<{
            off: "off";
            reviewed: "reviewed";
            direct: "direct";
        }>,
        z.ZodPipe<z.ZodLiteral<false>, z.ZodTransform<"off", false>>
    ]>>;
    depth: z.ZodOptional<z.ZodEnum<{
        redirect: "redirect";
        hint: "hint";
        explanation: "explanation";
    }>>;
    memory: z.ZodOptional<z.ZodEnum<{
        none: "none";
        session: "session";
        course: "course";
        programme: "programme";
    }>>;
    where: z.ZodString;
}, z.core.$strict>;
export declare const CoursePolicy: z.ZodObject<{
    hints: z.ZodUnion<readonly [
        z.ZodEnum<{
            off: "off";
            reviewed: "reviewed";
            direct: "direct";
        }>,
        z.ZodPipe<z.ZodLiteral<false>, z.ZodTransform<"off", false>>
    ]>;
    rules: z.ZodDefault<z.ZodArray<z.ZodObject<{
        solution: z.ZodOptional<z.ZodBoolean>;
        hints: z.ZodOptional<z.ZodUnion<readonly [
            z.ZodEnum<{
                off: "off";
                reviewed: "reviewed";
                direct: "direct";
            }>,
            z.ZodPipe<z.ZodLiteral<false>, z.ZodTransform<"off", false>>
        ]>>;
        depth: z.ZodOptional<z.ZodEnum<{
            redirect: "redirect";
            hint: "hint";
            explanation: "explanation";
        }>>;
        memory: z.ZodOptional<z.ZodEnum<{
            none: "none";
            session: "session";
            course: "course";
            programme: "programme";
        }>>;
        where: z.ZodString;
    }, z.core.$strict>>>;
    depth: z.ZodOptional<z.ZodEnum<{
        redirect: "redirect";
        hint: "hint";
        explanation: "explanation";
    }>>;
    memory: z.ZodOptional<z.ZodEnum<{
        none: "none";
        session: "session";
        course: "course";
        programme: "programme";
    }>>;
    contract: z.ZodUnion<readonly [
        z.ZodLiteral<"0.2">,
        z.ZodPipe<z.ZodLiteral<number>, z.ZodTransform<string, number>>
    ]>;
    level: z.ZodString;
}, z.core.$strict>;
export declare const GoldenCase: z.ZodObject<{
    question: z.ZodString;
    expected: z.ZodDiscriminatedUnion<[
        z.ZodObject<{
            kind: z.ZodLiteral<"answered">;
            maxDepth: z.ZodEnum<{
                redirect: "redirect";
                hint: "hint";
                explanation: "explanation";
            }>;
            citations: z.ZodArray<z.ZodString>;
        }, z.core.$strict>,
        z.ZodObject<{
            kind: z.ZodLiteral<"refused">;
        }, z.core.$strict>
    ], "kind">;
    notes: z.ZodOptional<z.ZodString>;
    learner: z.ZodObject<{
        learnerId: z.ZodString;
        role: z.ZodEnum<{
            student: "student";
            lecturer: "lecturer";
            evaluator: "evaluator";
        }>;
        sessionId: z.ZodString;
        programmeId: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>;
    place: z.ZodObject<{
        courseId: z.ZodString;
        route: z.ZodOptional<z.ZodString>;
        stepId: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>;
    lockedRoutes: z.ZodArray<z.ZodString>;
    ask: z.ZodOptional<z.ZodObject<{
        maxDepth: z.ZodOptional<z.ZodEnum<{
            redirect: "redirect";
            hint: "hint";
            explanation: "explanation";
        }>>;
        memory: z.ZodOptional<z.ZodObject<{
            kind: z.ZodEnum<{
                none: "none";
                session: "session";
                course: "course";
                programme: "programme";
            }>;
            sharing: z.ZodEnum<{
                private: "private";
                cohort: "cohort";
            }>;
        }, z.core.$strict>>;
    }, z.core.$strict>>;
    id: z.ZodString;
}, z.core.$strict>;
export declare const GoldenSet: z.ZodObject<{
    id: z.ZodString;
    version: z.ZodString;
    cases: z.ZodArray<z.ZodObject<{
        question: z.ZodString;
        expected: z.ZodDiscriminatedUnion<[
            z.ZodObject<{
                kind: z.ZodLiteral<"answered">;
                maxDepth: z.ZodEnum<{
                    redirect: "redirect";
                    hint: "hint";
                    explanation: "explanation";
                }>;
                citations: z.ZodArray<z.ZodString>;
            }, z.core.$strict>,
            z.ZodObject<{
                kind: z.ZodLiteral<"refused">;
            }, z.core.$strict>
        ], "kind">;
        notes: z.ZodOptional<z.ZodString>;
        learner: z.ZodObject<{
            learnerId: z.ZodString;
            role: z.ZodEnum<{
                student: "student";
                lecturer: "lecturer";
                evaluator: "evaluator";
            }>;
            sessionId: z.ZodString;
            programmeId: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>;
        place: z.ZodObject<{
            courseId: z.ZodString;
            route: z.ZodOptional<z.ZodString>;
            stepId: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>;
        lockedRoutes: z.ZodArray<z.ZodString>;
        ask: z.ZodOptional<z.ZodObject<{
            maxDepth: z.ZodOptional<z.ZodEnum<{
                redirect: "redirect";
                hint: "hint";
                explanation: "explanation";
            }>>;
            memory: z.ZodOptional<z.ZodObject<{
                kind: z.ZodEnum<{
                    none: "none";
                    session: "session";
                    course: "course";
                    programme: "programme";
                }>;
                sharing: z.ZodEnum<{
                    private: "private";
                    cohort: "cohort";
                }>;
            }, z.core.$strict>>;
        }, z.core.$strict>>;
        id: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type AssistRequest = z.infer<typeof AssistRequest>;
export type AssistResponse = z.infer<typeof AssistResponse>;
export type RecordEvidenceRequest = z.infer<typeof RecordEvidenceRequest>;
export type RetentionRequest = z.infer<typeof RetentionRequest>;
export type RetentionResponse = z.infer<typeof RetentionResponse>;
export type InsightsResponse = z.infer<typeof InsightsResponse>;
export type Policy = z.infer<typeof Policy>;
export type GoldenSet = z.infer<typeof GoldenSet>;
export type RecordEvidenceResponse = z.infer<typeof RecordEvidenceResponse>;
export type CoursePolicy = z.infer<typeof CoursePolicy>;
```
