// Bypass proxy for browser page navigations (Accept: text/html).
// This lets Angular handle SPA routing while still proxying API calls (Accept: application/json).
function spaBypass(req) {
  const accept = req.headers['accept'] ?? ''
  if (accept.includes('text/html')) {
    return '/index.html'
  }
  return null
}

const backendProxy = (extraOptions = {}) => ({
  // The E2E stack points its own dev server at its own backend.
  target: process.env.API_PROXY_TARGET ?? 'http://backend:3000',
  secure: false,
  changeOrigin: true,
  bypass: spaBypass,
  ...extraOptions,
})

export default {
  '/catalogs': backendProxy(),
  '/categories': backendProxy(),
  '/exercises': backendProxy(),
  '/templates': backendProxy(),
  '/practices': backendProxy(),
  '/tips': backendProxy(),
  '/dashboard': backendProxy(),
  '/uploads': backendProxy(),
  '/library': backendProxy(),
  '/fretboard': backendProxy(),
  '/answers': backendProxy(),
  '/settings': backendProxy(),
  '/metronome': backendProxy(),
}
