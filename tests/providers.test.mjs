import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinates,filterRecords,incidentFeatures,recordKey,formatTime,createIncidentProvider} from '../ens/assets/js/providers/incidents.js';
import {selectAlerts,alertFeatures,alertKey} from '../ens/assets/js/providers/nws.js';
import {cachedProvider} from '../ens/assets/js/providers/http.js';
const sample={type:'EXAMPLE',agency_type:'Law',status:'Reported',master_incident_id:'test-1',latitude:'35',longitude:'-85',city:'Example'};
test('incident mapping uses longitude, latitude and rejects invalid coordinates without dropping table records',()=>{
  assert.deepEqual(coordinates(sample),[-85,35]);
  for(const bad of [null,'','abc',999])assert.equal(coordinates({...sample,latitude:bad}),null);
  const list=[sample,{...sample,latitude:null}];
  assert.equal(filterRecords(list,'active-incidents',{}).length,2);
  assert.equal(incidentFeatures(list).features.length,1);
  assert.equal(incidentFeatures(list).features[0].properties.key,recordKey(sample));
});
test('closures and selected status/area filter independently',()=>{
  const road={...sample,type_description:'ROAD CLOSURE',status:'Active'};
  assert.deepEqual(filterRecords([sample,road],'road-closures',{}),[road]);
  assert.deepEqual(filterRecords([sample,road],'active-incidents',{status:'Reported',city:'Example'}),[sample]);
});
test('timestamp conversion specifies agency timezone and does not invent offset for ambiguous data',()=>{
  assert.match(formatTime('2026-12-18T14:00:00Z','America/New_York'),/9:00\s*AM/);
  assert.equal(formatTime('2026-12-18 14:00:00','America/New_York'),'2026-12-18 14:00:00');
});
test('NWS categories use actual event names and null geometry does not make fake points',()=>{
  const t={id:'test-t',properties:{event:'Tornado Warning'},geometry:null};
  const f={id:'test-f',properties:{event:'Flash Flood Warning'},geometry:{type:'Polygon',coordinates:[[[-85,35],[-84,35],[-84,36],[-85,35]]]}};
  assert.deepEqual(selectAlerts([t,f],'tornadoes'),[t]);
  assert.deepEqual(selectAlerts([t,f],'flooding'),[f]);
  const features=alertFeatures([t,f]).features;
  assert.equal(features.length,1);assert.equal(features[0].properties.key,alertKey(f));
});
test('shared provider caches successful result and rejects an aborted request',async()=>{
  let calls=0;const get=cachedProvider(async()=>++calls,50000);
  assert.equal(await get(),1);assert.equal(await get(),1);
  const c=new AbortController();c.abort();
  await assert.rejects(get(c.signal),{name:'AbortError'});
});
test('public CAD response: successful empty array distinct from failed schema and exclusion is preserved',async()=>{
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async()=>({ok:true,json:async()=>({records:[],retrievedAt:'2026-12-18T14:00:00Z'})});
    assert.deepEqual((await createIncidentProvider('/example')()).records,[]);
    globalThis.fetch=async()=>({ok:true,json:async()=>({error:'unavailable'})});
    await assert.rejects(createIncidentProvider('/example')(),/Invalid public CAD response/);
    globalThis.fetch=async()=>({ok:true,json:async()=>({records:[sample,{...sample,type:'PERBURN'}],retrievedAt:'2026-12-18T14:00:00Z'})});
    assert.deepEqual((await createIncidentProvider('/example')()).records,[sample]);
  } finally {globalThis.fetch=original;}
});
