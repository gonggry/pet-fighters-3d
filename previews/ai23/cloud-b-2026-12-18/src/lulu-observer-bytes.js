
// The portable release retains the original embedded payload. The verified
// HTTP server can instead place a capability with exact length and SHA-256.
// The two optional views call this only after activation; use one legacy-safe
// controller per view so close and the network deadline share the same signal.
export function beginObserverLoad(payload, { deadlineMs = 18000, ...options } = {}) {
  if (!payload?.dataset?.observerSrc) {
    return { promise: observerBytes(payload, options), cancel() {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deadlineMs);
  const promise = observerBytes(payload, { ...options, signal: controller.signal })
    .finally(() => clearTimeout(timer));
  return { promise, cancel: () => controller.abort() };
}

function ensureActive(signal) {
  if (signal?.aborted) throw signal.reason ?? new DOMException("Observer load canceled", "AbortError");
}

export async function observerBytes(payload, { signal, fetchImpl = fetch, page = location, cryptoImpl = globalThis.crypto } = {}) {
  if (!payload) throw Error("missing observer payload");
  const src = payload.dataset?.observerSrc;
  if (!src) {
    const raw = atob(payload.textContent);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  const digest = payload.dataset.observerSha;
  const length = Number(payload.dataset.observerBytes);
  if (!/^[a-f0-9]{64}$/.test(digest || "") || !Number.isSafeInteger(length) || length <= 0 || length > 2_000_000 ||
      !["https:", "http:"].includes(page.protocol) || !cryptoImpl?.subtle ||
      src !== "./assets/lulu-observer-" + digest + ".glb.gz") throw Error("unverified observer origin");
  const u = new URL(src, page.href);
  if (u.origin !== page.origin || u.hash || u.username || u.password || u.search)
    throw Error("observer resource must be same origin");
  // A protected test link needs the same gateway query on assets, just like
  // other exact-origin textures. Never transfer it to a different origin.
  u.search = page.search;
  const response = await fetchImpl(u, { method: "GET", mode: "same-origin", credentials: "omit",
      redirect: "error", referrerPolicy: "no-referrer", signal });
  if (!response.ok || response.redirected || response.url !== u.href ||
      response.headers.get("content-type")?.split(";")[0].trim() !== "application/octet-stream" ||
      !response.body) throw Error("observer asset unavailable");
  const advertised = response.headers.get("content-length");
  if (advertised && Number(advertised) !== length) throw Error("observer asset has wrong length");
  const bytes = new Uint8Array(length);
  let used = 0, complete = false;
  const input = response.body.getReader();
  try {
    for (;;) {
      ensureActive(signal);
      const part = await input.read();
      if (part.done) break;
      if (used + part.value.length > length) throw Error("oversized observer asset");
      bytes.set(part.value, used); used += part.value.length;
    }
    complete = true;
  } finally {
    if (!complete) await input.cancel().catch(() => {});
    input.releaseLock();
  }
  if (used !== length) throw Error("incomplete observer asset");
  ensureActive(signal);
  const got = [...new Uint8Array(await cryptoImpl.subtle.digest("SHA-256", bytes))]
    .map(b => b.toString(16).padStart(2, "0")).join("");
  ensureActive(signal);
  if (got !== digest) throw Error("observer asset integrity mismatch");
  return bytes;
}
