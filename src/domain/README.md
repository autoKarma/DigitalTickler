# src/domain — pure domain logic

Plain TypeScript: tab engine, recurrence, filing rules, metrics. No React, Dexie, Zustand or DOM (enforced by ESLint).
"Now" always comes from an injected `Clock` (see `clock.ts`), never `new Date()` or `Date.now()`.
Written test-first; coverage ≥ 90%. Import as `@domain/...`.
