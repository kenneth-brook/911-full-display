import { createCountyBoundary } from './core/county-boundary.js';
import { registerBuiltInViews } from './views/register.js';
import { ViewManager } from './core/view-manager.js';
import { renderViewContent } from './core/view-content.js';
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
    this.viewTools = new Map();
    this.tools = new Map();
    this.map = null;
    this.activeTool = null;
    this.bind();
    this.mapReady = this.initMap();
    this.views = new ViewManager(this.config.views, {
      render: (id, definition, signal) => this.renderView(id, definition, signal),
      changed: (id, definition) => this.emit('view-change', {id, definition}),
      failed: (id, error) => {
        this.setStatus('View unavailable. Unable to complete view transition.');
        console.error('ENS view:', id, error);
      }
    });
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
        this.resizeObserver = new ResizeObserver(() => {
          if (this.countyBoundary) this.countyBoundary.resize();
          else map.resize();
        });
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
      this.countyBoundary = createCountyBoundary(map,this.config,{
        getOcclusion:()=>this.mapOcclusion(),
        onStatus:message=>{
          const status=this.find('[data-county-notice]');
          status.textContent=message;
          status.hidden=!message;
        }
      });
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
      if (button.dataset.menuToggle) {
        this.toggleMenu(button);
        return;
      }
      this.closeMenus();
      if (button.dataset.view || button.dataset.subview) {
        void this.selectView(button.dataset.view || button.dataset.subview);
        return;
      }
      if (button.dataset.tool) this.openTool(button);
      if (button.hasAttribute('data-close-tool')) this.closeTool(true);
      if (button.hasAttribute('data-close-detail')) this.closeDetail();
      if (button.hasAttribute('data-reset') && this.map) {
        this.countyBoundary?.reset();
      }
    });
    this.root.addEventListener('change', event => {
      if (event.target.matches('[data-status-filter]') && !this.find('[data-status-filters]').disabled) {
        this.emit('filter', {view: this.views.current?.id, status:event.target.value});
      }
    });
    this.root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { this.closeMenus(true); this.closeTool(true); this.closeDetail(); }
    });
  }
  mapOcclusion() {
    const viewport=this.find('[data-map]').getBoundingClientRect();
    const result={left:0,right:0,top:0,bottom:0};
    for(const [selector,side] of [['[data-tool-panel]','left'],['[data-detail-panel]','right']]){
      const drawer=this.find(selector);
      if(drawer.hidden)continue;
      const rect=drawer.getBoundingClientRect();
      // At mobile widths drawers span the map bottom rather than its sides.
      if(rect.width>=viewport.width*0.85)result.bottom=Math.max(result.bottom,Math.max(0,viewport.bottom-rect.top));
      else if(side==='left')result.left=Math.max(result.left,Math.max(0,rect.right-viewport.left));
      else result.right=Math.max(result.right,Math.max(0,viewport.right-rect.left));
    }
    return result;
  }
  registerView(id, adapter) { this.views.register(id, adapter); }
  selectView(id, options) { return this.views.select(id, options); }
  toggleMenu(button) {
    const wasOpen = button.getAttribute('aria-expanded') === 'true';
    this.closeMenus();
    if (wasOpen) return;
    const panel = this.find('[data-view-menu="' + button.dataset.menuToggle + '"]');
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  }
  closeMenus(restoreFocus = false) {
    for (const button of this.root.querySelectorAll('[data-menu-toggle]')) {
      const wasOpen = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', 'false');
      this.find('[data-view-menu="' + button.dataset.menuToggle + '"]').hidden = true;
      if (wasOpen && restoreFocus) button.focus();
    }
  }
  renderView(id, definition, signal) {
    this.closeMenus();
    this.closeTool();
    this.closeDetail();
    this.countyBoundary?.reset();
    this.viewTools = new Map();
    this.root.dataset.activeView = id;
    this.find('[data-view-title]').textContent = definition.label;
    const icon = this.find('[data-view-icon]');
    icon.textContent = definition.icon;
    icon.style.setProperty('--ens-icon', definition.color);
    const content = this.find('[data-view-content]');
    renderViewContent(content, definition);
    for (const button of this.root.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === (definition.parent || id)));
    }
    for (const button of this.root.querySelectorAll('[data-subview]')) {
      button.setAttribute('aria-pressed', String(button.dataset.subview === id));
    }
    const filters = this.find('[data-status-filters]');
    filters.hidden = !definition.statusFilter;
    filters.disabled = true;
    for (const input of filters.querySelectorAll('input')) input.checked = input.value === 'all';
    this.setStatus(definition.label + ': data source not connected.');
    const active = () => !signal.aborted;
    return {
      id, definition, signal, content, root: this.root, mapReady: this.mapReady,
      setStatus: message => { if (active()) this.setStatus(message); },
      showDetail: (title, fields) => { if (active()) this.showDetail(title, fields); },
      enableStatusFilter: () => { if (active() && definition.statusFilter) filters.disabled = false; },
      registerTool: (key, handler) => { if (active()) this.viewTools.set(key, handler); }
    };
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
    this.countyBoundary?.refit();
    const handler = this.viewTools.get(id) || this.tools.get(id);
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
    this.countyBoundary?.refit();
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
    this.countyBoundary?.refit();
  }
  closeDetail() { this.find('[data-detail-panel]').hidden = true; this.countyBoundary?.refit(); }
}
for (const root of document.querySelectorAll('.ens-display[data-config]')) {
  if (!root.ensDisplay) {
    root.ensDisplay = new EnsDisplay(root);
    registerBuiltInViews(root.ensDisplay);
    root.ensDisplay.emit('ready', {display:root.ensDisplay});
    void root.ensDisplay.selectView(root.ensDisplay.config.initialView);
  }
}
