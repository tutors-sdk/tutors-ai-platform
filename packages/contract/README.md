# @tutors-ai/contract

The versioned seam between a host and the platform: request and response schemas, the level policies, the course policy a lecturer writes in `ai.yaml`, and the HTTP handler.

```ts
import { contract, CONTRACT_VERSION, ContractPolicyProvider } from '@tutors-ai/contract';
import { createPlatformHandler } from '@tutors-ai/contract/http';
```

- `@tutors-ai/contract/conformance` holds messages of every kind, valid and not, for a host to run its own parser over.
- `@tutors-ai/contract/schema.json` is the same contract as JSON Schema.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
