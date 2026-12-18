<?php
// Copy to local.php on the staging server; local.php is ignored by Git.
// Use a public, URL-restricted Mapbox token, not a secret token.
return [
    'mapbox_token' => '',
    // Enable only after confirming this is the approved, filtered public CAD feed.
    'incident_feed_enabled' => false,
    'calls_frontend_auth' => '', // Existing Node frontend auth value; server-only.
    'county_code' => 'TNC065',
    // Optional: 'county_boundary_url' => '/911-full-display/ens/data/county.geojson',
    'timezone' => 'America/New_York',
    // Optional: 'evacuation_url' => '/911-full-display/ens/data/routs2.geojson',

];
