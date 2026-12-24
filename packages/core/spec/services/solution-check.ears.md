---
id: SOL
port: SolutionCheck
kind: service
status: implemented
---

# Solution check

An answer must not give away a step the lecturer marked as a solution (docs/adr/0010). The model
never sees one, so this catches an answer that arrives at the same words by itself.

- **SOL-001** When an answer repeats eight consecutive words of a solution, ignoring case, punctuation and spacing, the solution check shall report a disclosure.
- **SOL-002** Where a solution has between four and seven words, the solution check shall report a disclosure when the answer repeats all of them in order.
- **SOL-003** If the repeated words also appear, in the same order, in the question or in the material given to the model, then the solution check shall not report them.
- **SOL-004** Where a solution has fewer than four words, the solution check shall report no disclosure for it.
