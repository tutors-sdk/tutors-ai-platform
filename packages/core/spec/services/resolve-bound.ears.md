---
id: RB
port: resolveBound
kind: service
status: implemented
---

# resolveBound

The one place an exchange's limits are decided (docs/adr/0010). A pure function of the level's
policy, the course's policy, where the learner is, and what the request asked to give up. Every limit
is the narrowest of the four. An `AssistanceBound` can be made nowhere else.

A rule covers a place when its `where` is the place's path or a parent of it. The path of a learning
object is its route without the type and the course: `/lab/cs101/topic-01/book-a` is
`topic-01/book-a`, and a step adds its id.

- **RB-001** If the course has no policy, or its policy names a level that has none, then the resolveBound function shall refuse with reason `no-policy`.
- **RB-002** The resolveBound function shall take depth, memory and hint mode from the narrowest of the level's policy, the course policy and every rule that covers the place, and length and material limits from the level's policy.
- **RB-003** If a course policy, or a rule that covers the place, states a depth, memory scope or hint mode wider than what the level, the course policy and the rules for its parents allow, then the resolveBound function shall refuse with reason `invalid-policy` and name where it was stated.
- **RB-004** When a request asks for a shallower depth or a narrower memory scope, the resolveBound function shall apply it; if it asks for a deeper or wider one, then the resolveBound function shall keep the policy's limit.
- **RB-005** If the hint mode at the place is `off`, then the resolveBound function shall refuse with reason `hints-off`.
- **RB-006** The resolveBound function shall record the level policy's id and version, the course policy's version, the limits, and the rules that set them, most specific first.
- **RB-007** When a rule is added to a valid course policy, the resolveBound function shall never return a wider limit at any place than it did without the rule.
