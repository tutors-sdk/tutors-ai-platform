# @tutors-ai/adapter-resilience

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/adapter-resilience`: dist/index.d.ts

## dist/backoff.d.ts

```ts
export interface BackoffOptions {
    readonly baseMs: number;
    readonly maxMs: number;
}
export declare function backoffCeiling(retry: number, { baseMs, maxMs }: BackoffOptions): number;
export declare function backoffDelay(retry: number, options: BackoffOptions, random: () => number): number;
```

## dist/bulkhead.d.ts

```ts
export interface Entry {
    readonly admitted: Promise<void>;
    cancel(): void;
}
export interface BulkheadOptions {
    readonly maxConcurrent: number;
    readonly maxQueued: number;
}
export declare class Bulkhead {
    #private;
    constructor(options: BulkheadOptions);
    get active(): number;
    get queued(): number;
    enter(): Entry | undefined;
}
```

## dist/circuit-breaker.d.ts

```ts
import type { Timer } from './timer.js';
export type CircuitState = 'closed' | 'open' | 'half-open';
export interface CircuitBreakerOptions {
    readonly failureThreshold: number;
    readonly resetAfterMs: number;
}
export interface Ticket {
    readonly phase: object;
}
export declare class CircuitBreaker {
    #private;
    constructor(options: CircuitBreakerOptions, timer: Timer, onChange?: (from: CircuitState, to: CircuitState) => void);
    get state(): CircuitState;
    admits(): boolean;
    admit(): Ticket | undefined;
    succeeded(ticket: Ticket): void;
    failed(ticket: Ticket): void;
}
```

## dist/guard.d.ts

```ts
import { type BulkheadOptions, type Entry } from './bulkhead.js';
import { type CircuitBreakerOptions, type CircuitState, type Ticket } from './circuit-breaker.js';
import type { Timer } from './timer.js';
export type ShedReason = 'circuit-open' | 'queue-full' | 'queue-timeout';
export type GuardEvent = {
    readonly type: 'circuit';
    readonly from: CircuitState;
    readonly to: CircuitState;
} | {
    readonly type: 'shed';
    readonly reason: ShedReason;
};
export interface GuardOptions {
    readonly circuit: CircuitBreakerOptions;
    readonly bulkhead: BulkheadOptions;
}
export declare class Guard {
    #private;
    constructor(port: string, dependency: string, options: GuardOptions, timer: Timer, observe: (event: GuardEvent) => void);
    get circuit(): CircuitState;
    admits(): boolean;
    enter(deadline: number): Promise<Entry>;
    admit(): Ticket;
    admitOrRelease(entry: Entry): Ticket;
    succeeded(ticket: Ticket): void;
    record(ticket: Ticket, error: unknown): void;
    remaining(deadline: number): number;
}
```

## dist/index.d.ts

```ts
export * from './backoff.js';
export * from './bulkhead.js';
export * from './circuit-breaker.js';
export * from './resilient-language-model.js';
export * from './timer.js';
export * from './guard.js';
export * from './resilient-tool-host.js';
```

## dist/resilient-language-model.d.ts

```ts
import { type Completion, type CompletionChunk, type CompletionRequest, type LanguageModel } from '@tutors-ai/core';
import { type BackoffOptions } from './backoff.js';
import type { BulkheadOptions } from './bulkhead.js';
import type { CircuitBreakerOptions, CircuitState } from './circuit-breaker.js';
import { type GuardEvent } from './guard.js';
import { type Timer } from './timer.js';
export type { ShedReason } from './guard.js';
export interface ResilienceOptions {
    readonly circuit: CircuitBreakerOptions;
    readonly retries: number;
    readonly backoff: BackoffOptions;
    readonly bulkhead: BulkheadOptions;
}
export declare const DEFAULT_RESILIENCE: ResilienceOptions;
export type ResilienceEvent = GuardEvent | {
    readonly type: 'retry';
    readonly retry: number;
    readonly delayMs: number;
    readonly cause: string;
};
export interface ResilienceDeps {
    readonly timer?: Timer;
    readonly random?: () => number;
    readonly observe?: (event: ResilienceEvent) => void;
}
export declare class ResilientLanguageModel implements LanguageModel {
    #private;
    constructor(inner: LanguageModel, options?: ResilienceOptions, deps?: ResilienceDeps);
    get circuit(): CircuitState;
    complete(request: CompletionRequest): Promise<Completion>;
    stream(request: CompletionRequest): AsyncGenerator<CompletionChunk>;
}
```

## dist/resilient-tool-host.d.ts

```ts
import type { ToolDefinition, ToolHost, ToolHostCall, ToolHostResult } from '@tutors-ai/core';
import type { BulkheadOptions } from './bulkhead.js';
import type { CircuitBreakerOptions, CircuitState } from './circuit-breaker.js';
import { type GuardEvent } from './guard.js';
import { type Timer } from './timer.js';
export interface ToolHostResilienceOptions {
    readonly circuit: CircuitBreakerOptions;
    readonly bulkhead: BulkheadOptions;
}
export declare const DEFAULT_TOOL_HOST_RESILIENCE: ToolHostResilienceOptions;
export type ToolHostResilienceEvent = GuardEvent & {
    readonly server: string;
};
export interface ToolHostResilienceDeps {
    readonly timer?: Timer;
    readonly observe?: (event: ToolHostResilienceEvent) => void;
}
export declare class ResilientToolHost implements ToolHost {
    #private;
    constructor(inner: ToolHost, options?: ToolHostResilienceOptions, deps?: ToolHostResilienceDeps);
    circuit(server: string): CircuitState;
    listTools(server: string, timeoutMs: number): Promise<readonly ToolDefinition[]>;
    callTool(call: ToolHostCall): Promise<ToolHostResult>;
}
```

## dist/timer.d.ts

```ts
export interface Delay {
    readonly elapsed: Promise<void>;
    cancel(): void;
}
export interface Timer {
    now(): number;
    delay(ms: number): Delay;
}
export declare const systemTimer: Timer;
```
