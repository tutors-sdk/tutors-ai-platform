# @tutors-ai/adapter-resilience

A circuit breaker, a bounded retry and a bulkhead around a driven port.

```ts
import { DEFAULT_RESILIENCE, ResilientLanguageModel } from '@tutors-ai/adapter-resilience';

const model = new ResilientLanguageModel(inner, DEFAULT_RESILIENCE);
```

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
