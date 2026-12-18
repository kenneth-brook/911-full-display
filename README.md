# 911 Full Display

Version 0.2.1-county-overview. Portable PHP / vanilla JavaScript display for 911 ENS, inspired by Event Forge. The existing Node backend and site-wide counters are not replaced.

## Try the frame

Run `php -S localhost:8000` at the repository root and open http://localhost:8000/index.php. On a staging server, upload the repository and open its `index.php` URL (for example `/911-full-display/index.php`). The standalone entry and `examples/preview.php` resolve assets relative to their own locations, including when installed under a subdirectory. A direct request to `ens/display.php` redirects to the standalone entry; when included in a host page it only defines the rendering function.

No database, npm or build process is required. For the standalone preview, use `ENS_MAPBOX_PUBLIC_TOKEN` or copy `ens/config/local.example.php` to `ens/config/local.php` and set its `mapbox_token` to your URL-restricted public token. Local configuration is Git-ignored. Without a token the frame explicitly shows a map configuration notice; no incident data is fabricated.

## Embed in a website

Copy the `ens/` directory to the web root. Keep the existing site header/counters. At the intended display location:

```php
<?php
require_once $_SERVER['DOCUMENT_ROOT'] . '/ens/display.php';
ens_render_display([
    'asset_base' => '/ens',
    'mapbox_token' => getenv('ENS_MAPBOX_PUBLIC_TOKEN') ?: '',
    'center' => [-85.239854, 35.088743],
    'zoom' => 11,
    'title' => 'Active Incidents',
    'initial_view' => 'active-incidents',
]);
?>
```

Use only a URL-restricted public Mapbox token; never supply a secret token. Override the center/zoom per installation. If installed under a subdirectory, adjust asset_base. Mapbox GL JS v3.9.0 is loaded from Mapbox's CDN only when a token is supplied. CSP must allow the relevant Mapbox resources and workers.

## Shared county overview

The main map owns one persistent county outline across all views. By default it loads the NWS county-zone polygon using the configured `county_code` (Hamilton County defaults to TNC065). You can optionally set `county_boundary_url` to an agency-approved local GeoJSON Polygon, MultiPolygon, Feature or FeatureCollection in `ens/config/local.php` or the embedded renderer options.

The full county is fitted on initial load, view selection, and Reset map. The camera targets 90% of the usable map's limiting dimension (5% padding on each side), taking sidebar overlap into account when space permits. Shapes retain their proportions, so 90% of both axes or surface area is not guaranteed. Overview resizing refits the county; deliberate zoom/incident focus remains usable. All built-in view layers are inserted below the outline. If the boundary is unavailable, a separate map notice is displayed and the configured center/zoom is retained as fallback.

## Connect existing data providers

The preview now registers eight view adapters. Existing global counters and Node service remain unchanged.

**Incidents and road closures:** The PHP gateway `ens/api/incidents.php` uses only the existing approved public CAD endpoint. It requires PHP cURL and an explicit local enable flag. Merge these entries into the existing `ens/config/local.php` (keep your Mapbox token):

```php
    'incident_feed_enabled' => true,
    'calls_frontend_auth' => 'EXISTING_FRONTEND_AUTH_VALUE',
```

Use the same authorization value configured for the old public feed, if required. Do not use any private CAD/dispatch feed or token permitting extra records. Confirm with the backend owner that server-to-server requests from the host are authorized; the gateway does not forge an Origin header. The auth value never enters browser configuration. If auth is not required, omit it or use an empty string. GET the gateway on staging to check success; it returns the allowlisted record fields and retrieval timestamp, or an explicit HTTP error. It relies on the existing Node cache rather than adding another persistent cache.

**Weather / tornadoes / flooding:** NWS county-zone alerts and local forecast use installation options `county_code`, `center`, and `timezone`; preview defaults match Hamilton County. NWS warnings with valid polygon geometry are drawn; alerts without geometry remain in the list. Flooding and tornadoes show matching official alerts, not observed event tracks or flood depths. Forecast temperatures are not current observations.

**Precipitation:** RainViewer past radar frame raster overlay, refreshed every five minutes. Verify provider access, coverage and licensing for this deployment. **Wind:** external Windy embed beneath the main map, not native Mapbox wind vectors. **Evacuation:** put the official `routs2.geojson` under `ens/data/`, or configure `evacuation_url`. No route data was included in the JS archive.

## Status

Eight adapters are implemented, pending live integration and browser verification. Road closures currently have point data only. Existing catalog views for RWIS, outages, wildfires, centers, public health and clinics remain explicitly disconnected. Icons and styling are provisional; reporting and historical analysis are not implemented.

See docs/ARCHITECTURE.md for integration hooks.

## Development checks

Run `node --test tests/*.test.mjs` (Node 22+; no npm dependencies). PHP/browser and live Mapbox validation are still required before production deployment.
