import {fetchJson} from '../providers/http.js';

export const COUNTY_SOURCE = 'ens-county-boundary';
export const COUNTY_HALO = 'ens-county-outline-halo';
export const COUNTY_OUTLINE = 'ens-county-outline';

// Accept county polygon data from NWS or an agency-supplied GeoJSON file.
export function normalizeBoundary(data) {
  const features = data?.type === 'FeatureCollection' ? data.features :
    data?.type === 'Feature' ? [data] : [{type:'Feature',geometry:data,properties:{}}];
  if (!Array.isArray(features) || !features.length) throw new Error('County boundary is empty');
  let west=180,south=90,east=-180,north=-90;
  const geometryFeatures=features.map(feature => {
    const geometry=feature?.geometry;
    if (!['Polygon','MultiPolygon'].includes(geometry?.type)) throw new Error('Expected county polygon geometry');
    const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
    if(!Array.isArray(polygons)||!polygons.length)throw new Error('Missing county polygons');
    for(const polygon of polygons) {
      if(!Array.isArray(polygon)||!polygon.length)throw new Error('Missing county rings');
      for(const ring of polygon) {
        if(!Array.isArray(ring)||ring.length<4)throw new Error('Invalid county ring');
        for(const point of ring) {
          if(!Array.isArray(point)||point.length<2||!Number.isFinite(point[0])||!Number.isFinite(point[1])||
            Math.abs(point[0])>180||Math.abs(point[1])>90)throw new Error('Invalid county coordinate');
          const [lng,lat]=point;
          west=Math.min(west,lng);east=Math.max(east,lng);south=Math.min(south,lat);north=Math.max(north,lat);
        }
        if(ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])throw new Error('County ring not closed');
      }
    }
    return {type:'Feature',geometry,properties:{}};
  });
  if(west>=east||south>=north)throw new Error('Degenerate county boundary');
  return {data:{type:'FeatureCollection',features:geometryFeatures},bounds:[[west,south],[east,north]]};
}

/** Fit the whole county to 90% of the usable map width/height (whichever limits zoom). */
export function countyPadding(width,height,occlusion={}) {
  const clamp=(n,max)=>Math.round(Math.max(0,Math.min(max,Number(n)||0)));
  let left=clamp(occlusion.left,width),right=clamp(occlusion.right,width);
  let top=clamp(occlusion.top,height),bottom=clamp(occlusion.bottom,height);
  // When drawers consume nearly all the viewport, use the full map rather than an invalid camera.
  if(width-left-right<60){left=0;right=0;}
  if(height-top-bottom<60){top=0;bottom=0;}
  const x=Math.max(1,Math.round((width-left-right)*0.05));
  const y=Math.max(1,Math.round((height-top-bottom)*0.05));
  return {left:left+x,right:right+x,top:top+y,bottom:bottom+y};
}

/** Built-in overlays go underneath the persistent county outline and its contrast casing. */
export function addViewLayer(map,layer) {
  const before = map.getLayer(COUNTY_HALO) ? COUNTY_HALO : map.getLayer(COUNTY_OUTLINE) ? COUNTY_OUTLINE : undefined;
  map.addLayer(layer,before);
}

export function createCountyBoundary(map,config,{getOcclusion=()=>({}),onStatus=()=>{}}={}) {
  let boundary=null,overview=true,resizing=false,requestFrame=null;
  const eventData={ensCountyOverview:true};
  const sourceUrl=config.countyBoundaryUrl||'https://api.weather.gov/zones/county/'+encodeURIComponent(config.countyCode);
  function ensureLayers() {
    if(!boundary)return;
    if(!map.getSource(COUNTY_SOURCE))map.addSource(COUNTY_SOURCE,{type:'geojson',data:boundary.data});
    if(!map.getLayer(COUNTY_HALO))map.addLayer({id:COUNTY_HALO,type:'line',source:COUNTY_SOURCE,
      paint:{'line-color':'#ffffff','line-width':5,'line-opacity':0.92}});
    if(!map.getLayer(COUNTY_OUTLINE))map.addLayer({id:COUNTY_OUTLINE,type:'line',source:COUNTY_SOURCE,
      paint:{'line-color':'#a51c23','line-width':2.5,'line-opacity':1}});
  }
  function fit() {
    if(!overview||!boundary)return false;
    const viewport=map.getContainer(),width=viewport.clientWidth,height=viewport.clientHeight;
    if(width<10||height<10)return false;
    map.fitBounds(boundary.bounds,{padding:countyPadding(width,height,getOcclusion()),bearing:0,pitch:0,duration:0,retainPadding:false},eventData);
    return true;
  }
  function refit() {
    if(!overview||!boundary||requestFrame!==null)return;
    requestFrame=requestAnimationFrame(()=>{requestFrame=null;fit();});
  }
  function reset() {
    overview=true;
    map.stop();
    if(!fit())map.jumpTo({center:config.center,zoom:config.zoom,pitch:0,bearing:0},eventData);
  }
  function resize() {
    resizing=true;
    try{map.resize();}finally{resizing=false;}
    refit();
  }
  map.on('movestart',event=>{if(!resizing&&!event.ensCountyOverview)overview=false;});
  map.on('style.load',()=>{if(boundary){ensureLayers();refit();}});
  onStatus('Loading county boundary…');
  // This fetch belongs to the map, not the selected view; switching views must not abort it.
  const ready=fetchJson(sourceUrl).then(data=>{
    boundary=normalizeBoundary(data);
    ensureLayers();
    refit();
    onStatus('');
    return boundary;
  }).catch(error=>{
    boundary=null;
    onStatus('County boundary unavailable. Showing configured map extent.');
    console.warn('ENS county boundary:',error.message);
    return null;
  });
  return {ready,reset,resize,refit,getBoundary:()=>boundary};
}
