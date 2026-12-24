---
id: CP
port: CoursePolicySource
kind: driven
status: implemented
---

# CoursePolicySource

The policy a lecturer wrote in the course, as published with it (docs/adr/0010). Verified by the kit
in `packages/testing/src/kits/course-policy.ts`.

- **CP-001** When a course publishes a policy, the CoursePolicySource adapter shall return its level, hint mode, limits and rules as written.
- **CP-002** If a course is unknown or publishes no policy, then the CoursePolicySource adapter shall return null.
- **CP-003** The CoursePolicySource adapter shall give each policy a version that changes when its content does and stays the same when it does not.
- **CP-004** If a course publishes a policy that does not satisfy the contract, then the CoursePolicySource adapter shall fail with a port error of kind `invalid-response` rather than return part of it.
