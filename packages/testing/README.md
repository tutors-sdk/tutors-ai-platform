# @tutors-ai/testing

Fakes, builders and contract kits for the platform and its ports.

```ts
import { fakePlatform } from '@tutors-ai/testing/fakes';

const platform = fakePlatform();
// platform.fetch answers as the service does, with no model and no network.
```

`@tutors-ai/testing/fakes` needs no test runner. The package's main entry adds the kits, which run
under Vitest: an adapter you write for a port passes the port's kit before you use it.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
