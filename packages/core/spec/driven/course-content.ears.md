---
id: CC
port: CourseContent
kind: driven
status: implemented
---

# CourseContent

Retrieval of course material by course and learning-object route. Verified by the kit in
`packages/testing/src/kits/course-content.ts`.

- **CC-001** The CourseContent adapter shall return only material from the requested course.
- **CC-002** The CourseContent adapter shall return no more items than the requested limit.
- **CC-003** When a route is named, the CourseContent adapter shall return only material at that learning object or inside it.
- **CC-004** If the course is unknown, then the CourseContent adapter shall return an empty list.
- **CC-005** The CourseContent adapter shall give every item a unique id, the path and route of its learning object, a title and non-empty text.
- **CC-006** The CourseContent adapter shall rank the material that best matches the query text first, after any material from the step the query names.
- **CC-007** The CourseContent adapter shall never return material the course hides.
- **CC-008** When a query names locked routes or withheld paths, the CourseContent adapter shall return no material at or inside any of them.
- **CC-009** When asked to read named places, the CourseContent adapter shall return all the material the course shows at or inside them, and nothing for a place the course does not have.
