# ADR-0019 — Exercise content rendering as an output port

Rendering an Exercise's type-specific content (strumming pattern, chord sequence, scale info...) for different targets (screen, printable PDF) is modelled as an output port: `ExerciseRendererPort`. Each ExerciseType plugin provides renderer adapters for the targets it supports. The application layer calls the port without knowing the target.

## Context

Type-specific exercises produce structured content (a strumming pattern grid, a chord change sequence, a scale with an attached fretboard diagram). This content must be displayed during practice execution and optionally printed. The rendering logic for screen and PDF differs, but the underlying data is the same. Hardcoding both rendering paths inside each exercise component would couple the content model to the presentation target.

## Decision

```
domain/ports/
  ExerciseRendererPort  ← interface: render(payload, target) → RenderedContent

infrastructure/adapters/rendering/
  ScreenExerciseRenderer   ← Angular component tree
  PdfExerciseRenderer      ← text/SVG document structure
```

Each ExerciseType plugin registers implementations for the targets it supports. Types that have no printable content (Free) implement only the screen target. The PDF target produces a structured document (text + optional SVG) that the browser's print dialog can render — no external PDF library required in V1.

## Considered options

- **Hardcoded if/switch per target in each component**: simple to start, becomes unmaintainable as types and targets multiply. Rejected.
- **Single renderer with template switching**: one component with conditional blocks per type. Couples all type UIs into one file. Rejected.
- **Output port per type** (chosen): each type owns its renderers. The port is the stable interface. New targets (e.g. MIDI export, image export) can be added as new adapters without changing existing renderers.
