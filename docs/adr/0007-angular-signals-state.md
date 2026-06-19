# Angular Signals for frontend state management

We use Angular native Signals (`signal()`, `computed()`, `effect()`) for reactive state in the frontend. State lives in application-layer services (e.g. `PracticeSessionService`) and is consumed by infrastructure-layer components. NgRx was considered but rejected as disproportionate — Signals are Angular's recommended approach from v17+ and add no extra dependencies. NgRx Signal Store can be introduced later if global state complexity grows significantly.
