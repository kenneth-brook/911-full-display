# 911 Full Display

Version 0.1.2-preview. Portable PHP / vanilla JavaScript display for 911 ENS, inspired by Event Forge. The existing Node backend and site-wide counters are not replaced.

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

## Status

Frame only: all 13 primary view buttons plus nested Road Temperatures, a shared Mapbox instance, view lifecycle manager, tool/detail drawers, dynamic heading and content panel, status filter scaffold, incident/closure table shells, and Road Temperatures map/chart/readings shells with Road/Graph/List switching. Other views show explicit disconnected data notices. No live providers are implemented. No changes to Node, production website, or counters. No live API credentials included.

See docs/ARCHITECTURE.md for integration hooks.

## Development checks

Run `node --test tests/view-manager.test.mjs` (Node 22+; no npm dependencies). PHP/browser and live Mapbox validation are still required before production deployment.
