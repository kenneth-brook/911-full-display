import {createIncidentProvider} from '../providers/incidents.js';
import {createNwsProvider} from '../providers/nws.js';
import {incidentView} from './incidents.js';
import {weatherView} from './weather.js';
import {precipitationView,evacuationView,windView} from './overlays.js';
export function registerBuiltInViews(display) {
  const cfg=display.config;
  const provider=createIncidentProvider(cfg.incidentUrl);
  const nws=createNwsProvider(cfg.countyCode,cfg.center);
  for (const id of ['active-incidents','road-closures'])display.registerView(id,incidentView(provider,cfg.timeZone));
  for (const id of ['weather','tornadoes','flooding'])display.registerView(id,weatherView(nws,cfg.timeZone));
  display.registerView('precipitation',precipitationView(cfg.timeZone));
  display.registerView('wind',windView(cfg.center));
  display.registerView('evacuation-routes',evacuationView(cfg.evacuationUrl,cfg.center,cfg.zoom));
}
