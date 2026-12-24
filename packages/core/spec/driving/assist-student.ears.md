---
id: AS
port: AssistStudent
kind: driving
status: implemented
---

# AssistStudent

Answer a grounded question within policy. Nothing reaches a student that cannot be traced to
course material and a named policy.

- **AS-001** If the question is empty or only whitespace, then the AssistStudent use case shall refuse with reason `empty-question` without consulting policy, material, the model, memory or evidence.
- **AS-002** If the course publishes no policy, or no level policy exists for the level it names, then the AssistStudent use case shall refuse with reason `no-policy`.
- **AS-003** When both policies are found, the AssistStudent use case shall bound the exchange with `resolveBound` over the level policy, the course policy, the learner's place and what the request asked to give up, and shall refuse with the reason it returns.
- **AS-004** When assisting, the AssistStudent use case shall retrieve material for the learner's course and route, naming the learner's step, the routes locked for the learner and the paths the course marks as solutions; keep only material from the learner's course that is neither locked nor a solution; keep at most the policy's material limit; and refuse with reason `no-material` without calling the model if none remains.
- **AS-005** While the bound memory scope is `none`, the AssistStudent use case shall not read learner memory; otherwise it shall recall at most the configured number of entries under the bound scope.
- **AS-006** When material has been retrieved, the AssistStudent use case shall send the model the question, the material, the bound, the recalled memory and the configured timeout, and no prompt text of its own.
- **AS-007** If the model fails with a port error, including a timeout, then the AssistStudent use case shall refuse with reason `model-unavailable`; any other error shall propagate.
- **AS-008** If the model's declared depth exceeds the bound's maximum depth, then the AssistStudent use case shall refuse with reason `depth-exceeded`.
- **AS-009** If the model's answer cites no material, then the AssistStudent use case shall refuse with reason `no-citation`.
- **AS-010** If the model's answer cites material outside the retrieved set, then the AssistStudent use case shall refuse with reason `citation-outside-material`.
- **AS-011** If the answer is longer than the policy's maximum length, then the AssistStudent use case shall truncate it to that length and mark the response as truncated.
- **AS-012** The AssistStudent use case shall return a trace with every response naming the bound, the retrieved material ids, the model name and digest, and the prompt version, as far as each was known when the response was decided.
- **AS-013** When a non-empty question is answered or refused, the AssistStudent use case shall record `assistance-requested` evidence with the outcome and any refusal reason, and when it is answered shall also record `assistance-given` evidence with the depth, delivery, level and course policy versions and model digest.
- **AS-014** The AssistStudent use case shall give the evidence it records the retention of the bound memory scope, or `session` retention when that scope is `none` or no bound was made.
- **AS-015** When a question is answered for direct delivery and the bound memory scope is not `none`, the AssistStudent use case shall remember the question and the answer as returned under the bound scope; it shall not remember an answer that is only a draft for review.
- **AS-016** If evidence cannot be recorded, then the AssistStudent use case shall fail the request rather than return an answer it could not record.
- **AS-017** The AssistStudent use case shall emit one telemetry span per request carrying the outcome, the refusal reason or depth, the level, the policy versions, the hint mode, the model digest and token counts.
- **AS-018** The AssistStudent use case shall make every driven-port call other than the clock within a child span of the request span, named `<Port>.<operation>` and ended with `error` when the call fails.
- **AS-019** If the course policy the course publishes is invalid, then the AssistStudent use case shall refuse with reason `invalid-policy`; any other failure to read it shall propagate.
- **AS-020** If the answer discloses a step the course marks as a solution, then the AssistStudent use case shall refuse with reason `solution-disclosed`.
- **AS-021** When a question is answered, the AssistStudent use case shall say whether the answer is a draft for review or for direct delivery, and give the id, title and route of each item it cites.
