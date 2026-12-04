/**
 * Ensure a URL has an http(s):// protocol, so a bare "example.com" links out instead of to a relative path
 */
export function ensureHttps (url) {
  if (!url) {
    return ''
  }
  const urlStr = url.toString().trim()
  if (/^https?:\/\//i.test(urlStr)) {
    return urlStr
  }
  return `https://${urlStr}`
}

/**
 * Where to go after signing in: the ?redirect= query if it is a path inside the app, else home.
 * Rejects anything that could leave the site ("//host", "/\host", "https://…") or loop back to /auth.
 */
export function safeRedirectPath (redirect) {
  if (typeof redirect !== 'string' || !redirect.startsWith('/') || /^\/[/\\]/.test(redirect)) {
    return '/'
  }
  if (redirect === '/auth' || redirect.startsWith('/auth?') || redirect.startsWith('/auth/')) {
    return '/'
  }
  return redirect
}
