# Shared mission outlook vectors

`mission-outlook-vectors.json` is copied unchanged from
`snap-vocab-backend/src/test/resources/mission/outlook-vectors.json` on 2026-12-10, when the
`X-Mission-Triggers` header and the `clients` field were removed (not yet committed in the backend).

The frontend tests use this snapshot so a fresh clone and Docker build do not require a sibling backend repository. Set `MISSION_OUTLOOK_VECTORS_PATH` to an upstream file to validate a coordinated backend change. Refresh the snapshot only alongside a deliberate update to the shared backend contract.
