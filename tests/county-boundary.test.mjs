import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBoundary,countyPadding,createCountyBoundary,addViewLayer,COUNTY_SOURCE,COUNTY_OUTLINE,COUNTY_HALO} from '../ens/assets/js/core/county-boundary.js';

const polygon={type:'Polygon',coordinates:[[[-85.4,35],[-85,35],[-85,35.4],[-85.4,35.4],[-85.4,35]]]};
test('whole county bounds include every polygon, not only the first',()=>{
  const result=normalizeBoundary({type:'MultiPolygon',coordinates:[polygon.coordinates,[[[-85.6,34.9],[-85.5,34.9],[-85.5,35.5],[-85.6,34.9]]]]});
  assert.deepEqual(result.bounds,[[-85.6,34.9],[-85,35.5]]);
  assert.equal(result.data.features.length,1);
  assert.throws(()=>normalizeBoundary({type:'Polygon',coordinates:[]}));
  assert.throws(()=>normalizeBoundary({type:'Polygon',coordinates:[[[0,0],[181,0],[1,1],[0,0]]]}));
});
test('90% overview: five percent padding on each side of the usable viewport',()=>{
  assert.deepEqual(countyPadding(1000,600),{left:50,right:50,top:30,bottom:30});
  assert.deepEqual(countyPadding(1000,600,{left:200,right:300}),{left:225,right:325,top:30,bottom:30});
  assert.deepEqual(countyPadding(400,500,{bottom:300}),{left:20,right:20,top:10,bottom:310});
  assert.deepEqual(countyPadding(400,500,{bottom:490}),{left:20,right:20,top:25,bottom:25});
});
test('shared boundary stays over view layers; camera reset restores 90% overview while user zoom is preserved on resize',async()=>{
  const oldFetch=globalThis.fetch,oldRaf=globalThis.requestAnimationFrame;
  const queued=[]; let pending=0;
  globalThis.requestAnimationFrame=fn=>{queued.push(fn);return ++pending;};
  globalThis.fetch=async()=>({ok:true,json:async()=>({type:'Feature',geometry:polygon,properties:{}})});
  const sources=new Map(),layers=[],handlers=new Map(),fits=[],jumps=[];
  const viewport={clientWidth:1000,clientHeight:600};
  const map={
    getContainer:()=>viewport,getSource:id=>sources.get(id),addSource:(id,source)=>sources.set(id,source),
    getLayer:id=>layers.find(l=>l.id===id),
    addLayer:(layer,before)=>{if(before)layers.splice(layers.findIndex(l=>l.id===before),0,layer);else layers.push(layer);},
    on:(e,fn)=>handlers.set(e,fn),
    fitBounds:(bounds,options,eventData)=>{fits.push({bounds,options});handlers.get('movestart')?.(eventData);},
    jumpTo:(options,eventData)=>{jumps.push(options);handlers.get('movestart')?.(eventData);},
    stop(){},resize(){handlers.get('movestart')?.({});}
  };
  const flush=()=>{while(queued.length)queued.shift()();};
  try {
    const county=createCountyBoundary(map,{countyCode:'TNC065',center:[-85,35],zoom:11});
    await county.ready;flush();
    assert.ok(sources.has(COUNTY_SOURCE));
    assert.deepEqual(layers.map(l=>l.id),[COUNTY_HALO,COUNTY_OUTLINE]);
    assert.deepEqual(fits[0].options.padding,{left:50,right:50,top:30,bottom:30});
    addViewLayer(map,{id:'radar'});
    addViewLayer(map,{id:'incident-clusters'});
    assert.deepEqual(layers.map(l=>l.id),['radar','incident-clusters',COUNTY_HALO,COUNTY_OUTLINE]);
    // User navigates to an incident; resizing should not undo that focus.
    handlers.get('movestart')({});
    viewport.clientWidth=800;county.resize();flush();assert.equal(fits.length,1);
    county.reset();assert.equal(fits.length,2);
    assert.equal(fits[1].options.padding.left,40);
    assert.equal(jumps.length,0);
    // A new basemap style loses its custom layers; county is restored.
    sources.clear();layers.splice(0);handlers.get('style.load')();flush();
    assert.ok(sources.has(COUNTY_SOURCE));assert.deepEqual(layers.map(l=>l.id),[COUNTY_HALO,COUNTY_OUTLINE]);
  }finally{globalThis.fetch=oldFetch;globalThis.requestAnimationFrame=oldRaf;}
});
test('unavailable boundary reports error and uses configured camera fallback',async()=>{
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async()=>({ok:false,status:503});
  const statuses=[],jumps=[];
  const map={on(){},stop(){},jumpTo:opt=>jumps.push(opt)};
  try {
    const county=createCountyBoundary(map,{countyCode:'TNC065',center:[-85,35],zoom:11},{onStatus:s=>statuses.push(s)});
    assert.equal(await county.ready,null);
    assert.match(statuses.at(-1),/County boundary unavailable/);
    county.reset();assert.deepEqual(jumps[0].center,[-85,35]);
  }finally{globalThis.fetch=oldFetch;}
});
