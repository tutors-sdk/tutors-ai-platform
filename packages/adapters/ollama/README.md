# @tutors-ai/adapter-ollama

The `LanguageModel` port over Ollama, with structured output and the model pinned by digest.

```ts
import { OllamaLanguageModel } from '@tutors-ai/adapter-ollama';

const model = new OllamaLanguageModel({ baseUrl: 'http://127.0.0.1:11434', model, digest, fetch });
```

It refuses to answer when the weights under that name are not the ones the digest names.

Part of the [Tutors AI platform](https://github.com/tutors-sdk/tutors-ai-platform). MIT.
