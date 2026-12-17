# 911 Full Display

Version 0.1.0-frame. Portable PHP / vanilla JavaScript display for 911 ENS, inspired by Event Forge. The existing Node backend and site-wide counters are not replaced.

## Try the frame

Run `php -S localhost:8000` at the repository root and open http://localhost:8000/examples/preview.php. No database, npm or build process is required. Without a Mapbox token the frame explicitly shows a map configuration notice; no incident data is fabricated.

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
]);
?>
```

Use only a URL-restricted public Mapbox token; never supply a secret token. Override the center/zoom per installation. If installed under a subdirectory, adjust asset_base. Mapbox GL JS v3.9.0 is loaded from Mapbox's CDN only when a token is supplied. CSP must allow the relevant Mapbox resources and workers.

## Status

Frame only: responsive layer toolbar, tool drawers, detail drawer, status filters, incident table scaffold, Mapbox initialization/reset/fullscreen. All data-driven controls are marked unavailable until adapters are registered. No changes to Node, production website, or counters. No live API credentials included.

See docs/ARCHITECTURE.md for integration hooks.
