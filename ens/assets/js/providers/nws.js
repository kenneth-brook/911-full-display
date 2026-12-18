import {fetchJson,cachedProvider} from './http.js';
const NWS = 'https://api.weather.gov';
export function createNwsProvider(zone, center) {
  const county = encodeURIComponent(zone);
  return {
    alerts: cachedProvider(async signal => {
      const data = await fetchJson(NWS+'/alerts/active?zone='+county,signal);
      if(!Array.isArray(data?.features))throw new Error('Invalid NWS alert response');
      if(!data.features.every(f=>f?.properties&&typeof f.properties.event==='string'))throw new Error('Invalid NWS alert feature');
      return {features:data.features,retrievedAt:new Date().toISOString()};
    },60000),
    forecast: cachedProvider(async signal => {
      const [lng,lat]=center;
      const point=await fetchJson(NWS+'/points/'+Number(lat).toFixed(4)+','+Number(lng).toFixed(4),signal);
      const url=new URL(point.properties?.forecast);
      if(url.origin!==NWS)throw new Error('Invalid NWS forecast URL');
      const data=await fetchJson(url.href,signal);
      if(!Array.isArray(data?.properties?.periods)||!data.properties.periods.length)throw new Error('NWS forecast unavailable');
      return {periods:data.properties.periods,retrievedAt:new Date().toISOString()};
    },300000),
    boundary: cachedProvider(async signal => {
      const data=await fetchJson(NWS+'/zones/county/'+county,signal);
      if(!['Polygon','MultiPolygon'].includes(data?.geometry?.type))throw new Error('Invalid county boundary');
      return {type:'FeatureCollection',features:[{type:'Feature',geometry:data.geometry,properties:{}}]};
    },3600000)
  };
}
export function selectAlerts(features, view) {
  if(view==='tornadoes')return features.filter(f=>/tornado/i.test(f.properties.event));
  if(view==='flooding')return features.filter(f=>/flood/i.test(f.properties.event));
  return features;
}
export function alertKey(feature) {
  return String(feature.id || feature.properties.id || JSON.stringify([feature.properties.event,feature.properties.sent,feature.properties.areaDesc]));
}
export function alertFeatures(features) {
  return {type:'FeatureCollection',features:features.flatMap(feature=>{
    // Alerts without a polygon remain in the list. Never fabricate positions.
    return ['Polygon','MultiPolygon'].includes(feature.geometry?.type) ?
      [{type:'Feature',geometry:feature.geometry,properties:{key:alertKey(feature),color:/warning/i.test(feature.properties.event)?'#c23026':'#d96c00'}}]:[];
  })};
}
