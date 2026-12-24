# @tutors-ai/adapter-ollama

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/adapter-ollama`: dist/index.d.ts

## dist/index.d.ts

```ts
export * from './json-text-stream.js';
export * from './ollama-language-model.js';
export { buildMessages, PROMPT_VERSION, responseSchema } from './prompt.js';
```

## dist/json-text-stream.d.ts

```ts
export declare class JsonTextStream {
    #private;
    push(fragment: string): string;
    get json(): string;
}
```

## dist/ollama-language-model.d.ts

```ts
import { type Completion, type CompletionChunk, type CompletionRequest, type LanguageModel } from '@tutors-ai/core';
export interface OllamaConfig {
    readonly baseUrl: string;
    readonly model: string;
    readonly digest: string;
    readonly seed?: number;
    readonly fetch: typeof fetch;
}
export declare class OllamaLanguageModel implements LanguageModel {
    #private;
    constructor(config: OllamaConfig);
    complete(request: CompletionRequest): Promise<Completion>;
    stream(request: CompletionRequest): AsyncIterable<CompletionChunk>;
}
```

## dist/prompt.d.ts

```ts
import type { AssistanceDepth, CompletionRequest } from '@tutors-ai/core';
export declare const PROMPT_VERSION = "ollama-assist-0.1.0";
export interface ChatMessage {
    readonly role: 'system' | 'user' | 'assistant';
    readonly content: string;
}
export declare function responseSchema(maxDepth: AssistanceDepth): {
    readonly type: "object";
    readonly properties: {
        readonly depth: {
            readonly type: "string";
            readonly enum: ("redirect" | "hint" | "explanation")[];
        };
        readonly citations: {
            readonly type: "array";
            readonly items: {
                readonly type: "string";
            };
        };
        readonly text: {
            readonly type: "string";
        };
    };
    readonly required: readonly [
        "depth",
        "citations",
        "text"
    ];
};
export declare function buildMessages(request: CompletionRequest): ChatMessage[];
```
