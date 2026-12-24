# 0010. The lecturer writes the policy, in the course

Date: 2026-12-24 · Status: Accepted (project lead, 2026-12-24) · Amends ADR 0004

## Context

Policies were data in the contract package, one per capability level, and the caller said which level
a learner was at. A lecturer who wanted something else needed a pull request to this repository, and
any caller could claim a wider level.

## Decision

A course carries its own policy in `ai.yaml` at its root. `tutors build` publishes it in
`tutors.json` as `ai`, and every host reads it from there.

```yaml
contract: "0.2"
level: first-year        # the ceiling: a level policy from the contract
hints: reviewed          # off | reviewed | direct
rules:
  - where: topic-05-recursion
    depth: redirect
  - where: topic-05-recursion/book-01-lab/06
    solution: true       # never retrieved; answers are checked against it
```

- **No file means off.** A course without a policy gets no AI anywhere.
- **Level policies stay in the contract package, as ceilings.** The course picks one.
- **Policy only narrows**: the level's ceiling, then the course, then the topic or lab, then the
  request. One pure function, `resolveBound`, computes the limit, and nothing else can.
- **A rule that widens is refused**, not ignored. The exchange fails with `invalid-policy`, so a
  lecturer's mistake is seen rather than quietly reinterpreted.
- **Three hint modes.** `off`: no answer. `reviewed`: the answer is a draft for a lecturer.
  `direct`: it may go to the student. Every answer says which it is.
- **The level belongs to the course, not the learner.** No request can carry one, and no model
  infers one.
- **A step marked `solution`** is never given to the model, and an answer that repeats a run of its
  words is refused.

## Consequences

- The trace names the course policy by a digest of its content, and the rules that set the limit.
- The level policies and golden sets have owners in `CODEOWNERS`.
- Two copies of one check exist on purpose: the monorepo's course rules tell the lecturer while they
  write, and `resolveBound` refuses at run time whatever got through.
