---
id: RE
port: RecordEvidence
kind: driving
status: implemented
---

# RecordEvidence

Append what a host observed about the AI's use, after checking it against the domain's rules. What the
AI did itself is recorded by AssistStudent, and what a student did stays in Tutors (docs/adr/0012).
Evidence is append-only.

- **RE-001** If the evidence is neither `draft-reviewed` nor `assistance-rated`, then the RecordEvidence use case shall reject it.
- **RE-002** If the learner, session, course or source is empty, then the RecordEvidence use case shall reject the evidence.
- **RE-003** If the confidence is not a finite number between 0 and 1 inclusive, then the RecordEvidence use case shall reject the evidence.
- **RE-004** If the observation time is invalid or later than the clock's time plus the allowed skew, then the RecordEvidence use case shall reject the evidence.
- **RE-005** If the retention is not one of `session`, `course` or `programme`, then the RecordEvidence use case shall reject the evidence.
- **RE-006** If the evidence carries a depth, then the RecordEvidence use case shall reject the evidence.
- **RE-007** When evidence passes every rule, the RecordEvidence use case shall append it to the evidence store and return the stored record with its sequence.
- **RE-008** If `draft-reviewed` evidence does not say whether the draft was `sent`, `edited` or `discarded`, or `assistance-rated` evidence does not say whether it helped, `yes` or `no`, then the RecordEvidence use case shall reject the evidence.
