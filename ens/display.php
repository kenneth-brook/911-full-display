<?php
declare(strict_types=1);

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
    $config = [
        'token' => $token,
        'center' => $options['center'] ?? [-85.239854, 35.088743],
        'zoom' => $options['zoom'] ?? 11,
        'style' => $options['map_style'] ?? 'mapbox://styles/mapbox/outdoors-v12',
    ];
    $e = static function ($value): string {
        return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    };
    $id = 'ens-display-' . (++$instance);
    $layers = require __DIR__ . '/includes/layers.php';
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
        <div class="ens-toolbar" aria-label="Map layers">
            <?php foreach (array_chunk($layers, 7, true) as $group): ?>
                <div class="ens-layer-row">
                    <?php foreach ($group as $key => [$label, $icon, $color]): ?>
                        <button type="button" class="ens-layer" data-layer="<?= $e($key) ?>"
                                aria-pressed="false" aria-disabled="true" title="Data source not connected">
                            <span class="ens-layer-icon" style="--ens-icon:<?= $e($color) ?>" aria-hidden="true"><?= $e($icon) ?></span>
                            <span><?= $e($label) ?></span>
                        </button>
                    <?php endforeach; ?>
                </div>
            <?php endforeach; ?>
        </div>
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
            <h2><?= $e($title) ?></h2>
            <fieldset class="ens-status-filters">
                <legend>Click to Filter by Status:</legend>
                <?php foreach (['all'=>'All Status','Reported'=>'R = Reported','Enroute'=>'E = Enroute','On Scene'=>'OS = On Scene','Transporting'=>'T = Transporting','At Hospital'=>'H = At Hospital'] as $value => $label): ?>
                    <label><input type="radio" name="<?= $e($id) ?>-status" value="<?= $e($value) ?>" data-status-filter <?= $value === 'all' ? 'checked' : '' ?>> <?= $e($label) ?></label>
                <?php endforeach; ?>
            </fieldset>
        </div>
        <div class="ens-feed-status" role="status" data-feed-status>Incident data source not connected.</div>
        <div class="ens-table-wrap" tabindex="0" role="region" aria-label="Incident list">
            <table class="ens-table">
                <thead><tr><?php foreach (['Type','Status','Master Incident','Time Created','Agency','Event','Location','Area'] as $label): ?>
                    <th scope="col"><?= $e($label) ?></th>
                <?php endforeach; ?></tr></thead>
                <tbody data-incidents><tr><td colspan="8">Waiting for incident integration.</td></tr></tbody>
            </table>
        </div>
    </section>
    <?php
}
