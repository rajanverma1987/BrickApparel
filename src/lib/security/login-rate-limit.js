const WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 8
const attempts = new Map()

function recentAttempts(key) {
  const now = Date.now()
  return (attempts.get(key) || []).filter((time) => now - time < WINDOW_MS)
}

export function isLoginAllowed(key) {
  return recentAttempts(key).length < MAX_ATTEMPTS
}

export function recordLoginFailure(key) {
  const recent = recentAttempts(key)
  recent.push(Date.now())
  attempts.set(key, recent)

  if (attempts.size > 5000) {
    const oldest = attempts.keys().next().value
    if (oldest) attempts.delete(oldest)
  }
}

export function clearLoginFailures(key) {
  attempts.delete(key)
}
