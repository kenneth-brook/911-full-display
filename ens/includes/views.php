<?php
/** Single source of truth for navigation and the default view shells. */
return [
    'active-incidents' => ['label' => 'Active Incidents', 'icon' => '◆', 'color' => '#258bda', 'content' => 'incidents', 'statusFilter' => true],
    'road-closures' => ['label' => 'Road Closures', 'icon' => '▧', 'color' => '#d96c00', 'content' => 'incidents', 'children' => [
        'road-closures' => 'Road Closures Map',
        'road-temperatures' => 'Road Temperatures',
    ]],
    'weather' => ['label' => 'Weather', 'icon' => '☀', 'color' => '#d96c00'],
    'precipitation' => ['label' => 'Precipitation', 'icon' => '☂', 'color' => '#258bda'],
    'wind' => ['label' => 'Wind', 'icon' => '≋', 'color' => '#258bda'],
    'evacuation-routes' => ['label' => 'Evac Routes', 'icon' => '⚠', 'color' => '#d96c00'],
    'utility-outages' => ['label' => 'Utility Outages', 'icon' => '◉', 'color' => '#333333'],
    'wildfires' => ['label' => 'Wildfires', 'icon' => '♨', 'color' => '#d96c00'],
    'warming-cooling-centers' => ['label' => 'Warming Centers / Cooling Stations', 'icon' => '♨', 'color' => '#258bda'],
    'tornadoes' => ['label' => 'Tornadoes', 'icon' => '◎', 'color' => '#258bda'],
    'flooding' => ['label' => 'Flooding', 'icon' => '●', 'color' => '#258bda'],
    'public-health-alerts' => ['label' => 'Public Health Alerts', 'icon' => '✚', 'color' => '#d40000'],
    'health-clinics' => ['label' => 'Health Clinics', 'icon' => '✚', 'color' => '#d40000'],
    'road-temperatures' => ['label' => 'Road Temperatures', 'icon' => '▧', 'color' => '#d96c00', 'parent' => 'road-closures', 'content' => 'rwis'],
];
