// Discriminated on `origin`, mirroring guitar_pro's filePath/url split
// (see backend/src/infrastructure/entrypoints/routes/exercise.routes.ts,
// withLooperUrl) — 'uploaded' persists an internal `filePath`; `url` is
// computed by the backend on every read and on the upload endpoint's own
// response, never sent by the client. ADR-0051.
export type LooperMediaSource =
  | { origin: 'uploaded'; mediaKind: 'audio' | 'video'; filePath: string; url?: string }
  | { origin: 'external_url'; mediaKind: 'audio' | 'video'; url: string }
  | { origin: 'youtube'; mediaKind: 'video'; url: string }

export interface LooperLoopSegment {
  label: string | null
  start: number // seconds
  end: number // seconds, always > start
  repeatCount: number | 'infinite'
  playbackRate: number // 0.25–2, default 1
}

export interface LooperPayloadV1 {
  version: 1
  mediaSource: LooperMediaSource
  segments: LooperLoopSegment[] // always ≥ 1
}
