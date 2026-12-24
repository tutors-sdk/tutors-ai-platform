# @tutors-ai/core

The domain, the ports and the use cases of the Tutors AI platform: a tutor that answers from the course, at the level the course allows, and says so when it cannot. No dependencies, no Node, no network.

```ts
import { AssistStudentService, resolveBound } from '@tutors-ai/core';

const assist = new AssistStudentService({ policies, courses, content, model, memory, evidence, clock, config });
const response = await assist.assist({ learner, question });
```

Everything `AssistStudentService` takes is a port. The adapters beside this package implement some of
them, `@tutors-ai/testing` has a fake and a contract kit for each, and a host may write its own.
`resolveBound` works out what a course allows at one place, without asking a model, which is what an
editor shows a lecturer.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
