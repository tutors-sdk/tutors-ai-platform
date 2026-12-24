# @tutors-ai/evaluation

Runs a set of golden cases through a platform and reports what was accepted and what drifted.

```sh
npx @tutors-ai/evaluation --api https://ai.example.org --token-file token --golden set.json --out report.json
```

`summarise` and `accepted` read a report in code.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
