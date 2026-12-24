# @tutors-ai/adapter-tutors-json

What a course says and what it allows, read from the `tutors.json` that Tutors publishes. Hidden and locked material is never returned.

```ts
import { toCoursePolicy } from '@tutors-ai/contract';
import { fetchCourse, TutorsJsonCourses } from '@tutors-ai/adapter-tutors-json';

const courses = new TutorsJsonCourses({ load: fetchCourse({ fetch }), parsePolicy: toCoursePolicy, clock });
```

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
