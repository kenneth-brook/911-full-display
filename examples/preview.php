<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ENS Display Frame Preview</title>
<style>body{margin:0;background:#fff;font:15px Arial,sans-serif}.preview-header{padding:16px;text-align:center;background:#efba00;color:#333;font-weight:bold}</style>
</head>
<body>
<header class="preview-header">Host website header / existing counters go here (not included in ENS frame)</header>
<?php
require_once dirname(__DIR__) . '/ens/display.php';
ens_render_display(['mapbox_token' => getenv('ENS_MAPBOX_PUBLIC_TOKEN') ?: '']);
?>
</body>
</html>
