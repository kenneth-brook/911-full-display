import {coordinates, filterRecords, formatTime, incidentFeatures, recordKey, text} from '../providers/incidents.js';
import {poll} from '../providers/http.js';
import {createMapFeatures} from '../core/map-features.js';

const keys = [['agency_type','Agency type'],['jurisdiction','Agency'],['city','Area']];
export function incidentView(provider, timeZone) {
  let layer;
  return {
    activate(context) {
      const {content,signal,root} = context;
      const body = content.querySelector('[data-incidents]');
      const filters = {status:'all',agency_type:'all',jurisdiction:'all',city:'all'};
      let payload, shown = [], map = null, stale = false;
      let sortNewest = true;
      const controls = document.createElement('div');
      controls.className = 'ens-record-filters';
      const selects = new Map();
      const detail = record => context.showDetail(text(record.type_description || record.type || 'Incident'), [
        ['Incident #',text(record.master_incident_id || record.sequencenumber)],['Status',text(record.status)],
        ['Time created',formatTime(record.creation,timeZone)],['Agency',text(record.jurisdiction)],['Location',text(record.location)],['Area',text(record.city)]
      ]);
      for (const [key,label] of keys) {
        const field = document.createElement('label'), select = document.createElement('select');
        field.textContent = label + ': ';
        field.append(select); controls.append(field); selects.set(key,select);
        select.disabled = true;
        select.addEventListener('change',() => {filters[key]=select.value; render();});
      }
      const sort = document.createElement('button');
      sort.type='button'; sort.textContent='Newest first'; sort.disabled=true;
      sort.addEventListener('click',()=>{sortNewest=!sortNewest; sort.textContent=sortNewest?'Newest first':'Oldest first';render();});
      controls.append(sort); content.prepend(controls);
      function message(str) {
        body.replaceChildren(); const cell=body.insertRow().insertCell();cell.colSpan=8;cell.textContent=str;
      }
      function render() {
        if (!payload || signal.aborted) return;
        shown=filterRecords(payload.records,context.id,filters).sort((a,b)=>{
          const x=Date.parse(a.creation),y=Date.parse(b.creation);
          return Number.isFinite(x)&&Number.isFinite(y)?(sortNewest?y-x:x-y):0;
        });
        body.replaceChildren();
        if (!shown.length) message('No matching public records in the retrieved feed.');
        for (const record of shown) {
          const row=body.insertRow();
          const values=[record.agency_type,record.status,record.master_incident_id||record.sequencenumber,formatTime(record.creation,timeZone),record.jurisdiction,record.type,record.location,record.city];
          for (let i=0;i<values.length;i++) {
            const cell=row.insertCell();
            if(i===6) {
              const button=document.createElement('button');button.type='button';button.className='ens-location-button';button.textContent=text(values[i])||'Details';
              button.addEventListener('click',()=>{detail(record);const pos=coordinates(record);if(map&&pos)map.flyTo({center:pos,zoom:16});});
              cell.append(button);
            } else cell.textContent=text(values[i])||'—';
          }
        }
        const features=incidentFeatures(shown);
        if(map) {
          if(layer)layer.update(features);
          else layer=createMapFeatures(map,'ens-incidents',features,{cluster:true,onSelect: p=>{const row=shown.find(r=>recordKey(r)===p.key);if(row)detail(row);}});
        }
        context.setStatus((stale?'Stale data — last refresh failed · ':'')+shown.length+' matching public records · Feed retrieved '+formatTime(payload.retrievedAt,timeZone)+(map?'':' · Map not available yet.'));
      }
      function populate() {
        const base=filterRecords(payload.records,context.id,{});
        for (const [key,select] of selects) {
          const values=[...new Set(base.map(r=>text(r[key])).filter(Boolean))].sort();
          // Keep the chosen filter even if it currently has no matches.
          if(filters[key]!=='all'&&!values.includes(filters[key]))values.push(filters[key]);
          select.replaceChildren();
          for(const val of ['all',...values]) {const option=document.createElement('option');option.value=val;option.textContent=val==='all'?'All':val;select.append(option);}
          select.value=filters[key];select.disabled=false;
        }
        sort.disabled=false;
      }
      root.addEventListener('ens:filter',event=>{if(event.detail.view===context.id){filters.status=event.detail.status;render();}},{signal});
      context.registerTool('summary',panel=>{
        const line=document.createElement('p');line.textContent=payload?shown.length+' matching public records.':'Incident feed not available.';panel.append(line);
      });
      context.registerTool('filters',panel=>{
        const line=document.createElement('p');line.textContent='Agency, area and type filters are available above the table.';panel.append(line);
      });
      context.setStatus('Connecting to public incident feed…');message('Waiting for the public incident feed.');
      context.mapReady.then(value=>{if(!signal.aborted){map=value;try{render();}catch{context.setStatus('Incident table available; map rendering failed.');}}});
      poll(context,async()=>{
        try {
          const next=await provider(signal);if(signal.aborted)return;payload=next;stale=false;
          populate();context.enableStatusFilter();render();
        } catch(error) {
          if(!signal.aborted){stale=true;if(!payload)message('Public incident feed unavailable. Check configuration.');}
          throw error;
        }
      },60000);
    },
    deactivate(){layer?.remove();layer=null;}
  };
}
