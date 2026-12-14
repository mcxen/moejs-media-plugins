const defaultRetryStatus = new Set([408, 425, 429, 500, 502, 503, 504])

export function createLimiter({ concurrency = 2, intervalMs = 450 } = {}) {
  let active = 0
  let nextAt = 0
  const queue = []

  const drain = () => {
    while (active < concurrency && queue.length) {
      const job = queue.shift()
      active++
      job()
    }
  }

  return async function run(work) {
    await new Promise((resolve) => {
      queue.push(resolve)
      drain()
    })
    const wait = Math.max(0, nextAt - Date.now())
    nextAt = Date.now() + wait + intervalMs
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
    try {
      return await work()
    } finally {
      active--
      drain()
    }
  }
}

function retryDelay(response, attempt) {
  const retryAfter = response?.headers?.get?.("retry-after")
  if (retryAfter) {
    const seconds = Number(retryAfter)
    if (Number.isFinite(seconds)) return Math.min(8000, Math.max(250, seconds * 1000))
    const date = Date.parse(retryAfter)
    if (Number.isFinite(date)) return Math.min(8000, Math.max(250, date - Date.now()))
  }
  return Math.min(8000, 250 * 2 ** attempt + Math.floor(Math.random() * 180))
}

export async function requestText(url, options = {}) {
  const {
    fetchImpl = fetch,
    limiter = createLimiter(),
    retries = 3,
    timeoutMs = 8000,
    shouldRetry = (response, error) => Boolean(error) || defaultRetryStatus.has(response?.status),
    signal
  } = options

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const abort = () => controller.abort()
    signal?.addEventListener?.("abort", abort, { once: true })
    try {
      const response = await limiter(() => fetchImpl(url, {
        method: "GET",
        headers: { Accept: "text/html,application/xhtml+xml" },
        signal: controller.signal
      }))
      if (!response.ok && shouldRetry(response, null) && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay(response, attempt)))
        continue
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.text()
    } catch (error) {
      if (signal?.aborted) throw error
      if (attempt >= retries || !shouldRetry(null, error)) throw error
      await new Promise((resolve) => setTimeout(resolve, retryDelay(null, attempt)))
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener?.("abort", abort)
    }
  }
  throw new Error("request retries exhausted")
}
