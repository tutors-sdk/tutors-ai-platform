# @tutors-ai/client

A running platform behind the same interfaces the core has, so a host calls it the same way in its own process or across a network.

```ts
import { createPlatformClient } from '@tutors-ai/client';

const platform = createPlatformClient({ baseUrl, token, fetch, signal: () => AbortSignal.timeout(60_000) });
const response = await platform.assist.assist({ learner, question });
```

The token names the host, so it belongs on a server, never in a page.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
