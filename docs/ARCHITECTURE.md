# Display architecture

The host includes `ens/display.php` and calls `ens_render_display(options)`. It emits scoped markup and shared CSS/ES module assets once per page. Each display instance owns a persistent main Mapbox map, view manager, tool and detail drawers, and content panel. Existing counters remain in the host header; the Node backend is unchanged.

## Persistent county boundary

`core/county-boundary.js` owns and validates the configured county polygon, derives bounds from every ring of every polygon, and inserts a dark red outline with white casing in the shared map. Its fetch lifetime is independent of view cancellation. All built-in overlays use `addViewLayer` to place their layers below the persistent outline; view cleanup must never remove the county source or layers. Style changes restore the county geometry. The map uses the county bounds for first display, every view change and reset; the camera fits the whole county with 5% per-axis padding within the unobstructed viewport where possible. An intentional user zoom or incident fly-to suspends overview fitting during resize until the next reset/view selection. County failures show a separate map notice and use the configured center and zoom. The default geometry source is the NWS county zone; `county_boundary_url` allows a local approved GeoJSON override. This applies to the main shared map, not external embedded maps.

## Navigation vs layers

Every primary toolbar button selects a view; they are not independent overlay switches. There are 13 primary views and a Road Temperatures subview under Road Closures. The Road Closures label opens the closure view, and its adjacent arrow opens an ordinary keyboard-accessible submenu. Selecting a subview highlights its parent.

`ens/includes/views.php` is the catalog for navigation, labels, icons, and default content. `ens/assets/js/core/view-content.js` renders the basic shell for each selection. Active Incidents and Road Closures use a provider-backed record table; Road Temperatures has dedicated Road, Graph and List modes with empty station map, graph and readings containers; remaining views have explicit disconnected data notices pending their specifications. The status filter belongs to Active Incidents alone and stays disabled until its adapter retrieves data. Built-in adapters are registered before ens:ready, allowing hosts to replace them.

## View lifecycle

`frame.js` creates the main map once, then uses `core/view-manager.js` to switch views. Each switch aborts the previous view signal, waits for its deactivation, then renders the incoming view and calls its adapter. Rapid navigation skips intermediate queued requests. Cleanup errors block the transition; activation errors are reported. Tool and detail drawers close on switching, and view-scoped tool handlers and filters reset. The host header and counters are not affected.

Register adapters through the bubbling `ens:ready` event (attach the listener before the frame initializes); or through the initialized `root.ensDisplay`. The event fires before the initial view is selected. For an adapter registered later, call `selectView(id, {force: true})` to activate it if it is the current view.

```js
document.addEventListener('ens:ready', ({detail: {display}}) => {
  display.registerView('road-closures', {
    async activate(context) {
      const map = await context.mapReady;
      if (context.signal.aborted) return;
      // Register owned sources, layers, listeners and data here.
      // Pass context.signal to fetch and check it after awaits.
    },
    async deactivate(context) {
      // Remove owned layers BEFORE sources, detach listeners, clear timers.
      // Make cleanup safe after a partially completed activation or retry.
      // Never remove the shared map or another view's resources.
    }
  });
});
```

The context includes `id`, `definition`, `signal`, `content` (the selected view's panel), `root`, and `mapReady` (resolves to the shared map or null). The guarded methods `setStatus(message)`, `showDetail(title, fields)`, `enableStatusFilter()`, and `registerTool(id, handler)` ignore aborted views. Detail fields are arrays of [label, value], rendered as text. Use the signal to stop any direct DOM or Mapbox writes after switching; async activation must settle when aborted. All view-specific data and resources belong to its adapter; the shared county overview is established by the frame before each view activation; reset restores the county overview.

The display exposes `registerView`, `selectView`, `registerTool` (global tools), `showDetail`, `setStatus`, `map`, and `mapReady`. It emits `ens:ready`, `ens:map-ready`, `ens:view-change`, and `ens:filter` (detail.view and detail.status). The former toolbar-oriented registerLayer API has been replaced by view-specific adapter ownership; overlays are now implemented within the selected view.

## Integration boundary

Mapbox is optional in preview. No token, load error, or unavailable data is surfaced honestly. The built-in providers are based on the original public site JavaScript. No credentials or fabricated incident rows are included. The public-only CAD gateway forwards no arbitrary URLs or query parameters, filters PERBURN, allows only fields formerly consumed by the display, and requires explicit operator enablement; the backend remains responsible for approved public visibility. Retrieval timestamps are not source update timestamps. Browser session provider caching avoids duplicate incident requests when switching views; polling stops on abort. NWS uses county-zone alert and point forecast endpoints; null-geometry alerts remain visible in the list. RainViewer raster, Windy external embed and configured route file are independent view adapters. Secondary station map and chart remain layout slots. Provider permissions, public visibility policies, PHP runtime, map rendering and live feed availability still require staging verification. The host may style the frame through --ens-* variables.

Run lifecycle tests with Node 22+ using `node --test tests/*.test.mjs`. Node is for development tests only, not a new runtime dependency.
