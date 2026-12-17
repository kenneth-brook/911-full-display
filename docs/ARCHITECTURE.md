# Display architecture

The host includes ens/display.php and calls ens_render_display(options). It emits scoped markup and shared CSS/ES module assets once per page. Each instance has its own map, controls and event bus. Existing counters remain in the host header.

Frame.js initializes the shell and map. Layers and tool adapters may be registered by listening to the bubbling ens:ready event on document (register listener before DOMContentLoaded), or via root.ensDisplay after initialization. Public methods:
- registerLayer(id, { setVisible(visible) }): synchronous or async toggle; button enables once registered.
- registerTool(id, handler): called with panel element and display instance; handler owns contents.
- showDetail(title, fields): fields array of [label, value]; text-only rendering.
- setStatus(message): public status notice.
- map: Mapbox map instance when configured; mapReady: promise resolving to map or null.
- root: frame root element.
- Root emits ens:filter with detail.status when a status button changes. The frame does not fetch, filter or invent incident records.

Mapbox is optional in preview. No token, load error, or unavailable data is surfaced honestly. The production API contract and data freshness policies must be verified next. The frame contains no credentials, live endpoints, agency logos, or fake CAD rows. The host may style the frame through --ens-* variables.
