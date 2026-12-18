import {alertFeatures,selectAlerts,alertKey} from '../providers/nws.js';
import {poll} from '../providers/http.js';
import {createMapFeatures} from '../core/map-features.js';
import {formatTime} from '../providers/incidents.js';

function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
export function weatherView(provider,timeZone) {
  let layer,boundary,map;
  return {
    activate(context) {
      const {content,signal,id}=context;
      map=null;
      let alerts,forecast,alertError=false,forecastError=false;
      const panel=node('section',undefined,'ens-data-panel');
      const alertBox=node('section');const forecastBox=node('section');
      if(id==='weather')panel.append(forecastBox);
      panel.append(alertBox,node('p','Data source: National Weather Service. County-zone alerts only; null-geometry alerts appear in the list. Follow official instructions.','ens-source'));
      content.replaceChildren(panel);
      context.setStatus('Retrieving National Weather Service data…');
      const detail=p=>context.showDetail(p.event,[
        ['Headline',p.headline],['Severity',p.severity],['Effective',formatTime(p.effective,timeZone)],
        ['Expires',formatTime(p.expires,timeZone)],['Area',p.areaDesc],['Description',p.description],['Instructions',p.instruction]
      ]);
      function render() {
        if(signal.aborted)return;
        alertBox.replaceChildren(node('h3','Active NWS alerts'));
        if(!alerts)alertBox.append(node('p',alertError?'County alert feed unavailable.':'Loading alerts…'));
        const selected=alerts?selectAlerts(alerts.features,id):[];
        if(alerts){
          if(alertError)alertBox.append(node('p','Last retrieved alerts may be stale.','ens-data-warning'));
          if(!selected.length)alertBox.append(node('p','No matching alerts in the last retrieved county-zone feed.'));
          for(const f of selected) {
            const p=f.properties;
            const button=node('button',(p.event||'Weather alert')+' — '+(p.headline||p.areaDesc||''),'ens-alert-button');
            button.type='button';button.addEventListener('click',()=>detail(p));alertBox.append(button);
          }
          if(map){
            const data=alertFeatures(selected);
            if(layer)layer.update(data);
            else layer=createMapFeatures(map,'ens-nws-alert',data,{onSelect:p=>{const latest=selectAlerts(alerts.features,id).find(f=>alertKey(f)===p.key);if(latest)detail(latest.properties);}});
          }
        }
        if(id==='weather'){
          forecastBox.replaceChildren(node('h3','Local forecast (not observed temperature)'));
          if(!forecast)forecastBox.append(node('p',forecastError?'Forecast unavailable.':'Loading forecast…'));
          else{
            if(forecastError)forecastBox.append(node('p','Last retrieved forecast may be stale.','ens-data-warning'));
            const grid=node('div',undefined,'ens-forecast-grid');
            for(const period of forecast.periods.slice(0,10)){
              const card=node('article',undefined,'ens-forecast-card');
              card.append(node('h4',period.name),node('strong',period.temperature+'°'+period.temperatureUnit),node('p',period.shortForecast),node('p',period.detailedForecast));grid.append(card);
            }
            forecastBox.append(grid);
          }
        }
        const status=[];
        if(alerts)status.push((alertError?'Stale alerts, last retrieved ':'Alerts retrieved ')+formatTime(alerts.retrievedAt,timeZone));
        else status.push(alertError?'Alerts unavailable':'Loading alerts');
        if(id==='weather')status.push(forecast?(forecastError?'Stale forecast, last retrieved ':'Forecast retrieved ')+formatTime(forecast.retrievedAt,timeZone):forecastError?'Forecast unavailable':'Loading forecast');
        if(!map)status.push('Map not available yet');
        context.setStatus(status.join(' · '));
      }
      context.mapReady.then(async m=>{
        if(signal.aborted||!m)return;map=m;
        try{render();const data=await provider.boundary(signal);if(!signal.aborted)boundary=createMapFeatures(m,'ens-county',data,{color:'#b42525',outlineOnly:true});}
        catch{if(!signal.aborted)console.warn('ENS county boundary unavailable');}
      });
      poll(context,async()=>{
        const result=await Promise.allSettled([provider.alerts(signal),...(id==='weather'?[provider.forecast(signal)]:[])]);
        if(signal.aborted)return;
        alertError=result[0].status==='rejected';if(!alertError)alerts=result[0].value;
        if(result[1]){forecastError=result[1].status==='rejected';if(!forecastError)forecast=result[1].value;}
        render();
      },120000);
    },
    deactivate(){layer?.remove();boundary?.remove();layer=null;boundary=null;map=null;}
  };
}
