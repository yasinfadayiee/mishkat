/**
 * Ensures `window.fetch` has a setter if an outer preview frame or runtime
 * defined it with only a getter, preventing browser extensions (e.g. VPN/request
 * interceptors) from throwing `TypeError: Cannot set property fetch of #<Window> which has only a getter`.
 */
export function ensureWritableFetch(target: object = globalThis): void {
  for (const obj of [target, Object.getPrototypeOf(target)]) {
    if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) continue
    const desc = Object.getOwnPropertyDescriptor(obj, 'fetch')
    if (!desc || !desc.configurable) continue
    if (desc.get && !desc.set) {
      let override: unknown = undefined
      try {
        Object.defineProperty(obj, 'fetch', {
          configurable: true,
          enumerable: desc.enumerable ?? true,
          get() {
            return override !== undefined ? override : desc.get!.call(this)
          },
          set(fn: unknown) {
            if (typeof fn === 'function') override = fn
          },
        })
      } catch {
        /* ignore if host locked descriptor */
      }
    } else if ('value' in desc && desc.writable === false) {
      try {
        Object.defineProperty(obj, 'fetch', { ...desc, writable: true })
      } catch {
        /* ignore if host locked descriptor */
      }
    }
  }
}
