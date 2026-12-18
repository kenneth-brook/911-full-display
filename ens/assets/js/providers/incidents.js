import {fetchJson, cachedProvider} from './http.js';
export const text = value => value == null ? '' : String(value);
export function isClosure(record) {
  return text(record.type_description).trim().toUpperCase() === 'ROAD CLOSURE';
}
export function coordinates(record) {
  const {longitude, latitude} = record;
  if (longitude == null || latitude == null || text(longitude).trim() === '' || text(latitude).trim() === '') return null;
  const lng = Number(longitude), lat = Number(latitude);
  return Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90 && (lng !== 0 || lat !== 0) ? [lng,lat] : null;
}
export function formatTime(value, timeZone) {
  if (!value) return '—';
  // Do not invent a timezone for an ambiguous backend timestamp.
  if (typeof value === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return text(value);
  try { return new Intl.DateTimeFormat('en-US',{timeZone,dateStyle:'short',timeStyle:'short'}).format(date); }
  catch { return date.toISOString(); }
}
export function createIncidentProvider(url) {
  return cachedProvider(async signal => {
    const data = await fetchJson(url, signal, 15500);
    if (!Array.isArray(data?.records) || !data.retrievedAt || !data.records.every(r => r && typeof r === 'object')) throw new Error('Invalid public CAD response');
    return {...data, records:data.records.filter(r => text(r.type).trim().toUpperCase() !== 'PERBURN')};
  }, 50000);
}
export function filterRecords(records, view, filters) {
  return records.filter(r => (view !== 'road-closures' || isClosure(r)) &&
    Object.entries(filters).every(([key,val]) => val === 'all' || text(r[key]) === val));
}
export function recordKey(record) {
  return JSON.stringify(['master_incident_id','sequencenumber','jurisdiction','agency_type','type','location','latitude','longitude'].map(k=>text(record[k])));
}
export function incidentFeatures(records) {
  return {type:'FeatureCollection', features:records.flatMap(r => {
    const coords = coordinates(r);
    if (!coords) return [];
    const color = isClosure(r) ? '#d96c00' : r.agency_type === 'Fire' ? '#c43b26' : r.agency_type === 'EMS' ? '#188a78' : '#258bda';
    return [{type:'Feature', geometry:{type:'Point',coordinates:coords}, properties:{key:recordKey(r),color}}];
  })};
}
