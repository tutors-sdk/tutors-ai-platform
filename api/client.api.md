# @tutors-ai/client

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/client`: dist/index.d.ts

## dist/index.d.ts

```ts
export * from './platform-client.js';
```

## dist/platform-client.d.ts

```ts
import { type Platform } from '@tutors-ai/contract/http';
export interface PlatformClientOptions {
    readonly baseUrl: string;
    readonly token: string;
    readonly fetch: typeof fetch;
    readonly signal?: () => AbortSignal;
}
export declare function createPlatformClient({ baseUrl, token, fetch, signal }: PlatformClientOptions): Platform;
```
