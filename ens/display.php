<?php
declare(strict_types=1);

// A direct web request is a preview request; included use remains render-only.
if (PHP_SAPI !== 'cli' && isset($_SERVER['SCRIPT_FILENAME']) &&
    realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    header('Location: ../index.php', true, 302);
    exit;
}

/** Render an independent ENS display. Include this file without rendering assets. */
function ens_render_display(array $options = []): void
{
    static $assetsLoaded = false;
    static $instance = 0;
    $base = rtrim((string)($options['asset_base'] ?? '/ens'), '/');
    $title = (string)($options['title'] ?? 'Active Incidents');
    $token = (string)($options['mapbox_token'] ?? '');
    if ($token !== '' && strpos($token, 'pk.') !== 0) {
        throw new InvalidArgumentException('ENS requires a public Mapbox token.');
    }
    $views = require __DIR__ . '/includes/views.php';
    $views['active-incidents']['label'] = $title;
    $initialView = (string)($options['initial_view'] ?? 'active-incidents');
    if (!isset($views[$initialView])) {
        throw new InvalidArgumentException('Unknown ENS initial view.');
    }
    $config = [
        'token' => $token,
        'center' => $options['center'] ?? [-85.239854, 35.088743],
        'zoom' => $options['zoom'] ?? 11,
        'style' => $options['map_style'] ?? 'mapbox://styles/mapbox/outdoors-v12',
        'views' => $views,
        'initialView' => $initialView,
        'incidentUrl' => $base . '/api/incidents.php',
        'countyCode' => $options['county_code'] ?? 'TNC065',
        'countyBoundaryUrl' => $options['county_boundary_url'] ?? null,
        'timeZone' => $options['timezone'] ?? 'America/New_York',
        'evacuationUrl' => $options['evacuation_url'] ?? ($base . '/data/routs2.geojson'),
    ];
    $e = static function ($value): string {
        return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    };
    $id = 'ens-display-' . (++$instance);
    $primaryViews = array_filter($views, static function (array $view): bool { return !isset($view['parent']); });
    $tools = [
        'summary' => ['Summary', '▤'],
        'filters' => ['Filter Results', '☷'],
        'location' => ['Location Selection', '⌖'],
        'timeframe' => ['Timeframe Settings', '◷'],
        'reports' => ['Generate Report', '▥'],
        'charts' => ['Charts', '◔'],
        'print' => ['Print', '▣'],
    ];
    if (!$assetsLoaded) {
        $assetsLoaded = true;
        echo '<link rel="stylesheet" href="' . $e($base . '/assets/css/ens.css') . '">' . PHP_EOL;
        echo '<script type="module" src="' . $e($base . '/assets/js/frame.js') . '"></script>' . PHP_EOL;
    }
    ?>
    <section class="ens-display" id="<?= $e($id) ?>" aria-label="Emergency information display"
             data-config="<?= $e(json_encode($config, JSON_THROW_ON_ERROR)) ?>">
        <nav class="ens-toolbar" aria-label="Emergency information views">
            <?php foreach (array_chunk($primaryViews, 7, true) as $group): ?>
                <div class="ens-layer-row">
                    <?php foreach ($group as $key => $view): ?>
                        <div class="ens-view-option">
                            <button type="button" class="ens-layer" data-view="<?= $e($key) ?>"
                                    aria-pressed="<?= ($initialView === $key || ($views[$initialView]['parent'] ?? null) === $key) ? 'true' : 'false' ?>">
                                <span class="ens-layer-icon" style="--ens-icon:<?= $e($view['color']) ?>" aria-hidden="true"><?= $e($view['icon']) ?></span>
                                <span><?= $e($view['label']) ?></span>
                            </button>
                            <?php if (isset($view['children'])): ?>
                                <button type="button" class="ens-subview-toggle" data-menu-toggle="<?= $e($key) ?>"
                                        aria-label="<?= $e($view['label']) ?> options" aria-expanded="false"
                                        aria-controls="<?= $e($id . '-' . $key . '-menu') ?>">▾</button>
                                <div class="ens-subview-menu" data-view-menu="<?= $e($key) ?>" id="<?= $e($id . '-' . $key . '-menu') ?>" hidden>
                                    <?php foreach ($view['children'] as $child => $label): ?>
                                        <button type="button" data-subview="<?= $e($child) ?>" aria-pressed="<?= $initialView === $child ? 'true' : 'false' ?>"><?= $e($label) ?></button>
                                    <?php endforeach; ?>
                                </div>
                            <?php endif; ?>
                        </div>
                    <?php endforeach; ?>
                </div>
            <?php endforeach; ?>
        </nav>
        <div class="ens-stage">
            <nav class="ens-rail" aria-label="Display tools">
                <?php foreach ($tools as $key => [$label, $icon]): ?>
                    <button type="button" data-tool="<?= $e($key) ?>" aria-expanded="false"
                            aria-controls="<?= $e($id) ?>-tools">
                        <span class="ens-tool-icon" aria-hidden="true"><?= $e($icon) ?></span>
                        <span><?= $e($label) ?></span>
                    </button>
                <?php endforeach; ?>
            </nav>
            <div class="ens-map-area">
                <div class="ens-map" data-map role="region" aria-label="Emergency information map"></div>
                <div class="ens-map-notice" data-map-notice role="status">Initializing map…</div>
                <div class="ens-county-notice" data-county-notice role="status" hidden></div>
                <button class="ens-reset" type="button" data-reset disabled>Reset map</button>
                <aside class="ens-drawer ens-tool-drawer" id="<?= $e($id) ?>-tools" data-tool-panel hidden aria-label="Display tool">
                    <button type="button" class="ens-close" data-close-tool>× Close</button>
                    <h2 data-tool-title></h2>
                    <div data-tool-content></div>
                </aside>
                <aside class="ens-drawer ens-detail-drawer" data-detail-panel hidden aria-label="Selected feature details">
                    <button type="button" class="ens-close" data-close-detail>× Close</button>
                    <h2 data-detail-title></h2>
                    <dl data-detail-content></dl>
                </aside>
            </div>
        </div>
        <div class="ens-list-header">
            <h2 data-view-heading><span data-view-icon aria-hidden="true" style="--ens-icon:<?= $e($views[$initialView]['color']) ?>"><?= $e($views[$initialView]['icon']) ?></span> <span data-view-title><?= $e($views[$initialView]['label']) ?></span></h2>
            <fieldset class="ens-status-filters" data-status-filters hidden disabled>
                <legend>Click to Filter by Status:</legend>
                <?php foreach (['all'=>'All Status','Reported'=>'R = Reported','Enroute'=>'E = Enroute','On Scene'=>'OS = On Scene','Transporting'=>'T = Transporting','At Hospital'=>'H = At Hospital'] as $value => $label): ?>
                    <label><input type="radio" name="<?= $e($id) ?>-status" value="<?= $e($value) ?>" data-status-filter <?= $value === 'all' ? 'checked' : '' ?>> <?= $e($label) ?></label>
                <?php endforeach; ?>
            </fieldset>
        </div>
        <div class="ens-feed-status" role="status" data-feed-status>Data source not connected.</div>
        <div class="ens-content-panel" data-view-content aria-label="View content">
            <p>Initializing view…</p>
            <noscript>JavaScript is required to load this display.</noscript>
        </div>
    </section>
    <?php
}
