import {fetchJson} from './http.js';
export async function loadRadar(signal) {
  const data=await fetchJson('https://api.rainviewer.com/public/weather-maps.json',signal);
  const host=new URL(data.host);
  if(host.protocol!=='https:'||host.username||host.password)throw new Error('Invalid radar tile host');
  const frame=data.radar?.past?.at(-1);
  if(!frame?.path||!/^\/[a-zA-Z0-9/_-]+$/.test(frame.path)||!Number.isFinite(frame.time))throw new Error('No valid radar frame');
  return {tiles:host.origin+frame.path+'/256/{z}/{x}/{y}/2/1_1.png',time:frame.time};
}
