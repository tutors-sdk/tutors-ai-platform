# @tutors-ai/evaluation

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/evaluation`: dist/index.d.ts

## dist/index.d.ts

```ts
export { accepted, summarise } from './summary.js';
```

## dist/summary.d.ts

```ts
import type { EvaluationReport } from '@tutors-ai/core';
export declare function summarise(report: EvaluationReport): string;
export declare function accepted(report: EvaluationReport): boolean;
```
