---
"invisi-rolls": patch
---

Add release-check guards: the live checks exit non-zero when any check fails or none ran, `npm run record:live-check` validates and records a green stack in docs/upstream.json, and tests pin the upstream-watch workflow, the verify order and the workflows' Node/install order.