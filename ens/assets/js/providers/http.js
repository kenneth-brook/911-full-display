export async function fetchJson(url, signal, timeout = 14000) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, {once:true});
  const timer = setTimeout(abort, timeout);
  try {
    const response = await fetch(url, {signal:controller.signal, headers:{Accept:'application/json'}, cache:'no-store'});
    if (!response.ok) throw new Error('Feed returned HTTP ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
export function cachedProvider(load, ttl) {
  let cached, time = 0;
  return async signal => {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (cached !== undefined && Date.now() - time < ttl) return cached;
    const value = await load(signal);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    cached = value; time = Date.now();
    return value;
  };
}
// No overlapping polls. Aborted views cannot schedule further work.
export function poll(context, task, interval) {
  let timer;
  async function run() {
    if (context.signal.aborted) return;
    try { await task(); }
    catch (error) {
      if (!context.signal.aborted) {
        context.setStatus('Data unavailable. Last refresh failed; any retained information may be stale.');
        console.warn('ENS provider update failed:', context.id, error.name);
      }
    } finally {
      if (!context.signal.aborted) timer = setTimeout(run, interval);
    }
  }
  context.signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
  void run();
}
