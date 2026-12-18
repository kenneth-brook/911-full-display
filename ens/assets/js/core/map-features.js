import {addViewLayer} from './county-boundary.js';
/** View-owned GeoJSON sources/layers and click listeners, cleaned in reverse order. */
export function createMapFeatures(map, prefix, data, {cluster=false, onSelect, outlineOnly=false, color='#d96c00'}={}) {
  const names = [], listeners = [];
  const sourceId = prefix + '-source';
  const add = layer => { addViewLayer(map,layer); names.push(layer.id); };
  const listen = (event, layer, handler) => { map.on(event,layer,handler); listeners.push([event,layer,handler]); };
  const remove = () => {
    for (const [event,layer,handler] of listeners.splice(0)) map.off(event,layer,handler);
    for (const name of names.splice(0).reverse()) if (map.getLayer(name)) map.removeLayer(name);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
  };
  try {
    map.addSource(sourceId,{type:'geojson',data, ...(cluster ? {cluster:true,clusterRadius:45,clusterMaxZoom:14} : {})});
    const paintColor = ['coalesce',['get','color'],color];
    if (!cluster) {
      if(!outlineOnly) add({id:prefix+'-fill',type:'fill',source:sourceId,filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':paintColor,'fill-opacity':0.22}});
      add({id:prefix+'-line',type:'line',source:sourceId,filter:['any',['==',['geometry-type'],'Polygon'],['==',['geometry-type'],'LineString']],paint:{'line-color':paintColor,'line-width':3}});
    }
    if (cluster) {
      add({id:prefix+'-cluster',type:'circle',source:sourceId,filter:['has','point_count'],paint:{'circle-radius':19,'circle-color':'#4a525d','circle-stroke-color':'#fff','circle-stroke-width':2}});
      add({id:prefix+'-count',type:'symbol',source:sourceId,filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':13},paint:{'text-color':'#fff'}});
      listen('click',prefix+'-cluster',event => {
        const f = event.features?.[0];
        if (f) map.getSource(sourceId)?.getClusterExpansionZoom(f.properties.cluster_id,(error,zoom) => {
          if (!error && map.getSource(sourceId)) map.easeTo({center:f.geometry.coordinates,zoom});
        });
      });
    }
    add({id:prefix+'-points',type:'circle',source:sourceId,filter:['all',['==',['geometry-type'],'Point'],['!',['has','point_count']]],paint:{'circle-radius':8,'circle-color':paintColor,'circle-stroke-color':'#fff','circle-stroke-width':2}});
    if (onSelect) {
      for (const layer of names.filter(n => !n.endsWith('-cluster') && !n.endsWith('-count'))) {
        listen('click',layer,event => { const feature=event.features?.[0]; if(feature) onSelect(feature.properties); });
      }
    }
    return {update: next => map.getSource(sourceId)?.setData(next), remove};
  } catch(error) { remove(); throw error; }
}
