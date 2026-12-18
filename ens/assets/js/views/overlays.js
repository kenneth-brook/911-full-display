import {poll,fetchJson} from '../providers/http.js';
import {loadRadar} from '../providers/radar.js';
import {createMapFeatures} from '../core/map-features.js';
import {formatTime} from '../providers/incidents.js';

function panel(context,text) {
  const p=document.createElement('p');p.className='ens-view-empty';p.textContent=text;context.content.replaceChildren(p);return p;
}
export function precipitationView(timeZone) {
  let map,sourceId='ens-radar-source',layerId='ens-radar-layer',lastTime;
  function remove(){if(map?.getLayer(layerId))map.removeLayer(layerId);if(map?.getSource(sourceId))map.removeSource(sourceId);}
  return {
    activate(context){
      const p=panel(context,'Loading precipitation radar…');context.setStatus('Connecting to radar provider…');
      lastTime=null;map=null;
      context.mapReady.then(m=>{
        if(context.signal.aborted)return;
        if(!m){p.textContent='Map required for precipitation radar.';context.setStatus('Map unavailable. Radar not displayed.');return;}
        map=m;
        poll(context,async()=>{
          const frame=await loadRadar(context.signal);if(context.signal.aborted)return;
          if(lastTime!==frame.time){
            remove();map.addSource(sourceId,{type:'raster',tiles:[frame.tiles],tileSize:256,maxzoom:7,attribution:'Weather radar © RainViewer'});
            map.addLayer({id:layerId,type:'raster',source:sourceId,paint:{'raster-opacity':0.7}});
            lastTime=frame.time;
          }
          p.textContent='Radar source: RainViewer. Image time '+formatTime(frame.time*1000,timeZone)+'. Radar coverage and resolution depend on the provider.';
          context.setStatus('Radar frame '+formatTime(frame.time*1000,timeZone)+' · Tile coverage is provider-dependent.');
        },300000);
      });
    },
    deactivate(){remove();map=null;lastTime=null;}
  };
}
export function evacuationView(url,center,zoom) {
  let layer;
  return {
    activate(context){
      const p=panel(context,'Loading evacuation routes…');context.setStatus('Retrieving configured evacuation route data…');
      void (async()=>{
        try{
          const [map,data]=await Promise.all([context.mapReady,fetchJson(url,context.signal)]);
          if(context.signal.aborted)return;
          if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.every(f=>['LineString','MultiLineString'].includes(f?.geometry?.type)))throw new Error('Invalid evacuation route GeoJSON');
          if(!data.features.length)throw new Error('No route features supplied');
          if(!map){p.textContent='Route data retrieved, but map unavailable.';context.setStatus('Map unavailable. Evacuation routes not displayed.');return;}
          map.stop();map.jumpTo({center,zoom,pitch:0,bearing:0});
          layer=createMapFeatures(map,'ens-evac',data,{color:'#f59b13'});
          p.textContent='Configured evacuation routes. Follow current instructions from local emergency management.';
          context.setStatus('Evacuation route file loaded. Route conditions and activation are not verified by this display.');
        }catch{if(!context.signal.aborted){p.textContent='Evacuation route file unavailable or invalid.';context.setStatus('Evacuation routes not available. Check the configured GeoJSON file.');}}
      })();
    },
    deactivate(){layer?.remove();layer=null;}
  };
}
export function windView(center) {
  return {
    activate(context) {
      const [lng,lat]=center;
      const url=new URL('https://embed.windy.com/embed.html');
      url.search=new URLSearchParams({type:'map',location:'coordinates',metricRain:'default',metricTemp:'default',metricWind:'default',zoom:'10',overlay:'wind',product:'ecmwf',level:'surface',lat:String(lat),lon:String(lng)});
      const p=panel(context,'Wind visualization is provided by Windy in the embedded map below. It is not a Mapbox layer.');
      const iframe=document.createElement('iframe');iframe.className='ens-wind-frame';iframe.title='Windy wind map';iframe.src=url.href;iframe.loading='lazy';iframe.referrerPolicy='strict-origin-when-cross-origin';
      const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open Windy map separately';
      p.append(document.createElement('br'),link);context.content.append(iframe);
      context.setStatus('Windy embedded visualization requested. Availability is controlled by the external provider.');
    }
  };
}
