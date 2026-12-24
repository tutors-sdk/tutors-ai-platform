---
id: ID
port: Identity
kind: driven
status: implemented
---

# Identity

Authentication of the applications that call this platform (docs/adr/0011). A host is an application,
such as the Tutors reader's server, that has already signed its people in. Verified by the kit in
`packages/testing/src/kits/identity.ts`.

- **ID-001** When given the token of a configured host, the Identity adapter shall return the host's id and the operations it may use.
- **ID-002** If a token is empty, unknown or past its expiry, then the Identity adapter shall return null.
- **ID-003** The Identity adapter shall hold no token it could disclose: only a digest of each.
- **ID-004** Where a host has more than one unexpired token, the Identity adapter shall accept each of them.
