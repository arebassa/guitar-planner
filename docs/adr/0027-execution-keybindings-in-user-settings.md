# ADR-0027 — Execution keybindings stored in UserSettings

The user can customize which keyboard keys control the practice execution screen (increment counter, reset, fail, register execution, skip exercise). These keybindings are stored as `keybindings Json?` on `UserSettings` rather than in `localStorage`.

**Why DB over localStorage**: keybindings belong to the user's practice configuration, not to the device session. Storing them alongside `defaultBpmProgressionStep`, `masteryThreshold`, and other practice parameters in `UserSettings` is consistent with the model's purpose. A user who configures shortcuts on desktop expects them to work when opening the app on another device.

**Schema**: `keybindings Json?` on `UserSettings`. Shape: `{ increment: string, reset: string, fail: string, register: string, skip: string }` with defaults `Space`, `r`, `f`, `Enter`, `s`. `null` means use defaults — no migration needed when the field is first added; the frontend falls back to defaults when the value is absent.

**Scope**: keybindings are active only on the practice execution screen (`/practices/:id/execute`). They have no effect outside that route. On mobile/touch devices, counter buttons are displayed without keyboard shortcut labels and shortcuts are not registered.
