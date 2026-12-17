const MAPBOX_VERSION = '3.9.0';
let mapboxLoading;
function loadMapbox() {
  if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
  if (!mapboxLoading) mapboxLoading = new Promise((resolve, reject) => {
    const base = 'https://api.mapbox.com/mapbox-gl-js/v' + MAPBOX_VERSION;
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = base + '/mapbox-gl.css';
    document.head.append(css);
    const script = document.createElement('script');
    script.src = base + '/mapbox-gl.js';
    script.onload = () => window.mapboxgl ? resolve(window.mapboxgl) : reject(new Error('Mapbox unavailable'));
    script.onerror = () => reject(new Error('Mapbox script failed'));
    document.head.append(script);
  });
  return mapboxLoading;
}
class EnsDisplay {
  constructor(root) {
    this.root = root;
    this.config = JSON.parse(root.dataset.config);
    this.layers = new Map();
    this.tools = new Map();
    this.map = null;
    this.activeTool = null;
    this.bind();
    this.mapReady = this.initMap();
  }
  find(selector) { return this.root.querySelector(selector); }
  setStatus(message) { this.find('[data-feed-status]').textContent = message; }
  emit(name, detail) { this.root.dispatchEvent(new CustomEvent('ens:' + name, { bubbles:true, detail })); }
  async initMap() {
    const notice = this.find('[data-map-notice]');
    if (!this.config.token) {
      notice.textContent = 'Mapbox public token required to load the map.';
      return null;
    }
    try {
      const gl = await loadMapbox();
      if (!gl.supported()) throw new Error('WebGL is unavailable');
      const map = new gl.Map({
        container: this.find('[data-map]'), accessToken: this.config.token,
        style: this.config.style, center: this.config.center, zoom: this.config.zoom
      });
      this.map = map;
      map.addControl(new gl.NavigationControl(), 'top-right');
      map.addControl(new gl.FullscreenControl({container: this.find('.ens-map-area')}), 'top-right');
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => map.resize());
        this.resizeObserver.observe(this.find('[data-map]'));
      }
      const loaded = await new Promise(resolve => {
        const timeout = setTimeout(() => resolve(false), 20000);
        map.once('load', () => { clearTimeout(timeout); resolve(true); });
      });
      if (!loaded) {
        map.remove(); this.map = null;
        this.resizeObserver?.disconnect();
        throw new Error('Map load timed out');
      }
      notice.hidden = true;
      this.find('[data-reset]').disabled = false;
      this.emit('map-ready', {map});
      return map;
    } catch (error) {
      notice.hidden = false;
      notice.textContent = 'Map unavailable. Check Mapbox configuration and connectivity.';
      console.error('ENS map:', error);
      return null;
    }
  }
  bind() {
    this.root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !this.root.contains(button)) return;
      if (button.dataset.layer) void this.toggleLayer(button);
      if (button.dataset.tool) this.openTool(button);
      if (button.hasAttribute('data-close-tool')) this.closeTool(true);
      if (button.hasAttribute('data-close-detail')) this.closeDetail();
      if (button.hasAttribute('data-reset') && this.map) {
        this.map.flyTo({center:this.config.center, zoom:this.config.zoom, pitch:0, bearing:0});
      }
    });
    this.root.addEventListener('change', event => {
      if (event.target.matches('[data-status-filter]')) this.emit('filter', {status:event.target.value});
    });
    this.root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { this.closeTool(true); this.closeDetail(); }
    });
  }
  registerLayer(id, adapter) {
    const button = Array.from(this.root.querySelectorAll('[data-layer]')).find(b => b.dataset.layer === id);
    if (!button || typeof adapter?.setVisible !== 'function') throw new Error('Invalid layer adapter: ' + id);
    this.layers.set(id, adapter);
    button.removeAttribute('aria-disabled');
    button.removeAttribute('title');
  }
  async toggleLayer(button) {
    const id = button.dataset.layer;
    const adapter = this.layers.get(id);
    if (!adapter) {
      this.showDetail(button.textContent.trim(), [['Availability','Data source not connected.']]);
      return;
    }
    if (button.disabled) return;
    const visible = button.getAttribute('aria-pressed') !== 'true';
    button.disabled = true;
    try {
      await adapter.setVisible(visible);
      button.setAttribute('aria-pressed', String(visible));
      this.emit('layer-change', {id, visible});
    } catch (error) {
      this.showDetail(id, [['Availability','Layer update failed.']]);
      console.error('ENS layer:', error);
    } finally { button.disabled = false; }
  }
  registerTool(id, handler) {
    if (typeof handler !== 'function') throw new Error('Invalid tool adapter');
    this.tools.set(id, handler);
  }
  openTool(button) {
    const id = button.dataset.tool;
    if (this.activeTool === button) { this.closeTool(true); return; }
    this.closeTool(false);
    this.activeTool = button;
    button.setAttribute('aria-expanded','true');
    const panel = this.find('[data-tool-panel]');
    const content = this.find('[data-tool-content]');
    this.find('[data-tool-title]').textContent = button.lastElementChild.textContent;
    content.replaceChildren();
    panel.hidden = false;
    const handler = this.tools.get(id);
    if (handler) { handler(content, this); return; }
    const message = document.createElement('p');
    message.textContent = 'This tool is not connected yet.';
    content.append(message);
    if (id === 'location') {
      const label = document.createElement('label');
      label.textContent = 'Address or ZIP code';
      const input = document.createElement('input');
      input.placeholder = 'Enter an address or ZIP code';
      input.disabled = true;
      label.append(input);
      content.append(label);
      for (const name of ['District','Super District']) {
        const field = document.createElement('label');
        field.textContent = name;
        const select = document.createElement('select');
        select.disabled = true;
        const option = document.createElement('option');
        option.textContent = '0 Selected';
        select.append(option); field.append(select); content.append(field);
      }
    }
  }
  closeTool(restoreFocus = false) {
    this.find('[data-tool-panel]').hidden = true;
    if (this.activeTool) {
      this.activeTool.setAttribute('aria-expanded','false');
      if (restoreFocus) this.activeTool.focus();
    }
    this.activeTool = null;
  }
  showDetail(title, fields) {
    this.find('[data-detail-title]').textContent = title;
    const content = this.find('[data-detail-content]');
    content.replaceChildren();
    for (const [label,value] of fields) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value ?? '';
      content.append(dt,dd);
    }
    this.find('[data-detail-panel]').hidden = false;
  }
  closeDetail() { this.find('[data-detail-panel]').hidden = true; }
}
for (const root of document.querySelectorAll('.ens-display[data-config]')) {
  if (!root.ensDisplay) {
    root.ensDisplay = new EnsDisplay(root);
    root.ensDisplay.emit('ready', {display:root.ensDisplay});
  }
}
