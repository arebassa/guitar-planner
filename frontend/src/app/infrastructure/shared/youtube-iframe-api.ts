/// <reference types="youtube" />

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void
    YT?: { Player: typeof YT.Player }
  }
}

// Module-level singleton — the IFrame API script must only be injected once
// per session, shared across every component that embeds a YouTube player
// (looper-execution, looper-exercise-form) — ADR-0051/ADR-0052.
let youtubeApiPromise: Promise<void> | null = null

export function loadYoutubeIframeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        previous?.()
        resolve()
      }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(script)
    })
  }
  return youtubeApiPromise
}

// The 4 URL shapes YouTube itself commonly produces (full watch URL, the
// "Compartir" short link, an already-built embed URL, and Shorts) — ADR-0051.
const YOUTUBE_URL_PATTERN =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/

export function extractYoutubeVideoId(url: string): string | null {
  return YOUTUBE_URL_PATTERN.exec(url)?.[1] ?? null
}
