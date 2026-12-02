export type ThrottledFn<A extends unknown[]> = ((...args: A) => void) & { cancel: () => void }

/**
 * Trailing-edge throttle: the first call starts a `wait` ms window, and when it
 * ends `fn` runs once with the arguments of the latest call. `cancel()` drops a
 * pending invocation. Equivalent to lodash `throttle(fn, wait, { leading: false })`.
 */
export function throttle<A extends unknown[]>(
  fn: (...args: A) => unknown,
  wait: number
): ThrottledFn<A> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastArgs: A | undefined

  const throttled = (...args: A): void => {
    lastArgs = args
    if (timer !== undefined) return
    timer = setTimeout(() => {
      const callArgs = lastArgs as A
      timer = undefined
      lastArgs = undefined
      fn(...callArgs)
    }, wait)
  }

  throttled.cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    lastArgs = undefined
  }

  return throttled
}
