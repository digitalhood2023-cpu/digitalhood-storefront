// Aborting a request does not guarantee that its body or cancellation promise
// will settle. Publish cache updates only after this race succeeds.
export async function withDeadline(ms, work) {
  const controller = new AbortController()
  let timer
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(controller.signal.reason)
    }, ms)
  })
  try {
    return await Promise.race([work(controller.signal), expired])
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}
