<?php
declare(strict_types=1);

// Public-display gateway for the existing, approved public CAD feed only.
// No arbitrary upstream URL, query forwarding, or raw error/payload output.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function ens_feed_error(int $status, string $message): void {
    http_response_code($status);
    echo json_encode(['error' => $message]);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    ens_feed_error(405, 'Method not allowed.');
}
$path = dirname(__DIR__) . '/config/local.php';
$settings = is_file($path) ? require $path : [];
if (!is_array($settings) || ($settings['incident_feed_enabled'] ?? false) !== true) {
    ens_feed_error(503, 'Public incident feed not enabled.');
}
if (!function_exists('curl_init')) ens_feed_error(503, 'Incident gateway unavailable.');
$auth = (string)($settings['calls_frontend_auth'] ?? (getenv('ENS_CALLS_FRONTEND_AUTH') ?: ''));
if (preg_match('/[\r\n]/', $auth)) ens_feed_error(503, 'Incident gateway configuration invalid.');
$headers = ['Accept: application/json'];
if ($auth !== '') $headers[] = 'X-Frontend-Auth: ' . $auth;
$ch = curl_init('https://hc911server.com/api/calls');
$body = '';
curl_setopt_array($ch, [
    CURLOPT_HTTPHEADER => $headers, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 12,
    CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
    CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$body): int {
        if (strlen($body) + strlen($chunk) > 5 * 1024 * 1024) return 0;
        $body .= $chunk;
        return strlen($chunk);
    },
]);
$ok = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
if ($ok === false || $status !== 200) ens_feed_error(502, 'Incident feed unavailable.');
$records = json_decode($body, true);
// JSON arrays only; a provider error object must not become an empty incident list.
if (!is_array($records) || substr(ltrim($body), 0, 1) !== '[') ens_feed_error(502, 'Invalid incident feed.');
$fields = ['master_incident_id','sequencenumber','agency_type','status','creation','jurisdiction','type','type_description','location','city','latitude','longitude'];
$output = [];
foreach ($records as $record) {
    if (!is_array($record) || !isset($record['type'], $record['agency_type'], $record['status']) || !is_scalar($record['type']) || !is_scalar($record['agency_type']) || !is_scalar($record['status'])) {
        ens_feed_error(502, 'Unexpected incident record format.');
    }
    if (strtoupper(trim((string)$record['type'])) === 'PERBURN') continue;
    $public = [];
    foreach ($fields as $field) {
        $value = $record[$field] ?? null;
        $public[$field] = is_scalar($value) ? $value : null;
    }
    $output[] = $public;
}
echo json_encode(['records' => $output, 'retrievedAt' => gmdate('c')], JSON_INVALID_UTF8_SUBSTITUTE);
