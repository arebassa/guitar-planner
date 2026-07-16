/** Shared asset paths for every AlphaTab-based execution component
 *  (`guitar_pro`, `spiderwalk`) and the SpiderwalkDrill editor's live
 *  preview — AlphaTab's own worker auto-detection (based on import.meta.url)
 *  does not resolve correctly under Angular's esbuild-based bundler, so it's
 *  pointed explicitly at the assets copied via angular.json instead. */
export const ALPHATAB_WORKER_SCRIPT = '/assets/alphatab/alphaTab.worker.mjs'
export const ALPHATAB_WORKLET_SCRIPT = '/assets/alphatab/alphaTab.worklet.mjs'
export const ALPHATAB_FONT_DIRECTORY = '/assets/alphatab/font/'
export const ALPHATAB_SOUNDFONT = '/assets/alphatab/soundfont/sonivox.sf2'
