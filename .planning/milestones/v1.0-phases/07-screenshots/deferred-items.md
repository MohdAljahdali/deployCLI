# Deferred Items

## Pre-existing TypeScript Errors (out-of-scope for Phase 07)

Discovered during 07-01 Task 1 typecheck. These errors existed before Phase 07 began.

### src/utils/changelog.ts
- Line 75: Object is possibly 'undefined'
- Line 96: 'type' is possibly 'undefined'
- Line 99: Type 'string | undefined' is not assignable to type 'string'

### src/utils/deploy-orchestrator.ts
- Lines 257, 273: Type '"cancelled"' is not assignable to type '"skipped" | "success" | "failed" | "not_reached"'
- Lines 315, 322, 325, 332, 336, 342: Type 'string | undefined' is not assignable to type 'string'

These should be fixed in a future maintenance pass.
