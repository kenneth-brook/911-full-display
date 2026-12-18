/** Serialized, cancellable view lifecycle. No map creation or data fetching here. */
export class ViewManager {
  constructor(definitions, hooks) {
    this.definitions = new Map(Object.entries(definitions));
    this.adapters = new Map();
    this.hooks = hooks;
    this.current = null;
    this.request = null;
    this.queue = Promise.resolve();
  }
  register(id, adapter) {
    if (!this.definitions.has(id) || typeof adapter?.activate !== 'function') {
      throw new Error('Invalid view adapter: ' + id);
    }
    this.adapters.set(id, adapter);
  }
  select(id, {force = false} = {}) {
    if (!this.definitions.has(id)) return Promise.reject(new Error('Unknown view: ' + id));
    if (!force && this.request?.id === id && !this.request.controller.signal.aborted) return this.queue;
    this.request?.controller.abort();
    const request = {id, controller: new AbortController()};
    this.request = request;
    this.queue = this.queue.catch(() => {}).then(() => this.transition(request));
    return this.queue;
  }
  async transition(request) {
    if (request !== this.request) return false;
    const previous = this.current;
    this.current = null;
    if (previous) {
      try {
        await previous.adapter?.deactivate?.(previous.context);
      } catch (error) {
        // Do not activate another operational view if previous map cleanup failed.
        this.hooks.failed(previous.id, error);
        this.current = previous;
        request.controller.abort();
        return false;
      }
    }
    if (request !== this.request) return false;
    const {id, controller} = request;
    const definition = this.definitions.get(id);
    const adapter = this.adapters.get(id);
    const context = this.hooks.render(id, definition, controller.signal);
    this.current = {id, adapter, context};
    try {
      if (adapter) await adapter.activate(context);
    } catch (error) {
      if (!controller.signal.aborted) this.hooks.failed(id, error);
      // Keep the context for cleanup on the next switch, including partial activation.
      controller.abort();
      return false;
    }
    if (controller.signal.aborted) return false;
    this.hooks.changed(id, definition);
    return true;
  }
}
