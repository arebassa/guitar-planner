// ─── Strumming pattern generator ───────────────────────────────────────────────
//
// Deterministic (seeded LCG) strumming pattern generation, shared by seed.ts
// (a small representative sample — Initial Content, ADR-0065) and
// dev-fixtures.ts (the full combinatorial set — Dev Fixtures). Pulled out of
// seed.ts into its own side-effect-free module so both can import it without
// triggering seed.ts's own module-load side effect of connecting to Postgres
// and running the whole seeding script (same rationale as caged-shapes.ts).

export type TSig = '4/4' | '3/4' | '2/4' | '6/8'
export type Sub = 'eighth' | 'sixteenth'

export const STRUMMING_COMBOS: Array<[TSig, Sub]> = [
  ['4/4', 'eighth'],
  ['4/4', 'sixteenth'],
  ['3/4', 'eighth'],
  ['3/4', 'sixteenth'],
  ['2/4', 'eighth'],
  ['2/4', 'sixteenth'],
  ['6/8', 'eighth'],
  ['6/8', 'sixteenth'],
]

const POS_COUNT: Record<string, number> = {
  '4/4:eighth': 8,
  '4/4:sixteenth': 16,
  '3/4:eighth': 6,
  '3/4:sixteenth': 12,
  '2/4:eighth': 4,
  '2/4:sixteenth': 8,
  '6/8:eighth': 6,
  '6/8:sixteenth': 12,
}

// Positions that fall on metric downbeats (tend to have down strokes)
const DOWNBEATS: Record<string, Set<number>> = {
  '4/4:eighth': new Set([0, 2, 4, 6]),
  '4/4:sixteenth': new Set([0, 4, 8, 12]),
  '3/4:eighth': new Set([0, 2, 4]),
  '3/4:sixteenth': new Set([0, 4, 8]),
  '2/4:eighth': new Set([0, 2]),
  '2/4:sixteenth': new Set([0, 4]),
  '6/8:eighth': new Set([0, 3]),
  '6/8:sixteenth': new Set([0, 6]),
}

// Deterministic LCG — produces the same sequence for the same seed
function makeLcg(seed: number) {
  let s = seed >>> 0
  return () => {
    s = Math.imul(s, 1664525) + 1013904223
    return (s >>> 0) / 0xffffffff
  }
}

export function buildStrummingPatterns(ts: TSig, sub: Sub, count: number) {
  const key = `${ts}:${sub}`
  const posCount = POS_COUNT[key]
  const downbeats = DOWNBEATS[key]
  const subLabel = sub === 'eighth' ? 'Corcheas' : 'Semicorcheas'

  return Array.from({ length: count }, (_, idx) => {
    // Unique deterministic seed per combination + index
    const rng = makeLcg(idx * 997 + ts.charCodeAt(0) * 31 + (sub === 'eighth' ? 0 : 1999))

    const pattern: { beat: number; stroke: string }[] = []

    // Beat 0 always present; use accent on every 10th pattern for variety
    pattern.push({ beat: 0, stroke: idx % 10 === 0 ? 'accent_down' : 'down' })

    for (let pos = 1; pos < posCount; pos++) {
      const isDown = downbeats.has(pos)
      // Downbeats appear more often than offbeats
      if (rng() < (isDown ? 0.55 : 0.38)) {
        const r = rng()
        let stroke: string
        if (isDown) {
          stroke = r < 0.08 ? 'accent_down' : r < 0.14 ? 'muted' : 'down'
        } else {
          stroke = r < 0.08 ? 'accent_up' : r < 0.18 ? 'muted' : 'up'
        }
        pattern.push({ beat: pos, stroke })
      }
    }

    // Guarantee at least 2 active cells so the pattern isn't trivial
    if (pattern.length < 2) {
      const fallback = [...downbeats].find((p) => p !== 0) ?? 2
      pattern.push({ beat: fallback, stroke: 'down' })
    }

    return {
      name: `${ts} ${subLabel} — Patrón ${String(idx + 1).padStart(2, '0')}`,
      timeSignature: ts,
      subdivision: sub,
      bars: 1,
      generationMode: 'fixed',
      pattern,
      randomConstraints: null,
    }
  })
}
