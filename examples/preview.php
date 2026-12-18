<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/ens/display.php';
$localPath = dirname(__DIR__) . '/ens/config/local.php';
$local = is_file($localPath) ? require $localPath : [];
$local = is_array($local) ? $local : [];
$token = (string)($local['mapbox_token'] ?? (getenv('ENS_MAPBOX_PUBLIC_TOKEN') ?: ''));
$invalidToken = $token !== '' && strpos($token, 'pk.') !== 0;
if ($invalidToken) {
    $token = '';
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ENS Display Frame Preview</title>
<style>body{margin:0;background:#fff;font:15px Arial,sans-serif}.preview-header{padding:16px;text-align:center;background:#efba00;color:#333;font-weight:bold}.preview-notice{padding:12px;background:#fff3cd;color:#332701}</style>
</head>
<body>
<header class="preview-header">Host website header / existing counters go here (not included in ENS frame)</header>
<?php if ($invalidToken): ?>
<p class="preview-notice" role="status">The supplied map token is not a Mapbox public token. Check the local configuration.</p>
<?php endif; ?>
<?php
ens_render_display([
    'asset_base' => $ensPreviewAssetBase ?? '../ens',
    'mapbox_token' => $token,
    'center' => $local['center'] ?? [-85.239854,35.088743],
    'zoom' => $local['zoom'] ?? 11,
    'county_code' => $local['county_code'] ?? 'TNC065',
    'county_boundary_url' => $local['county_boundary_url'] ?? null,
    'timezone' => $local['timezone'] ?? 'America/New_York',
    'evacuation_url' => $local['evacuation_url'] ?? null,
]);
?>
</body>
</html>
