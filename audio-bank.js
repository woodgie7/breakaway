import {FileLoader} from 'three';

import {lines} from './lines.js';
const readings=Object.fromEntries(Object.keys(lines).map(id=>[id,id+'.wav']));
// Fixed project assets, loaded once through the same local asset loader
// as the models. Both the live mix and the recording mix share PCM data.
export const files=Object.freeze({...readings,mexico:'mexico.mp3',canada:'canada.mp3',timber:'timber.wav',paving:'paving.wav'});
export const samples=new Map();
const pending=new Map();
export function prepareSamples(context){
 if(!context)return Promise.resolve();
 return Promise.all(Object.entries(files).map(([key,file])=>{
  if(samples.has(key))return;
  if(!pending.has(key)){
   const url=new URL('./audio/'+file,import.meta.url);
   const bytes=new FileLoader().setResponseType('arraybuffer').loadAsync(url.href);
   const job=bytes.then(data=>context.decodeAudioData(data)).then(buffer=>samples.set(key,buffer))
    .catch(()=>console.warn('Unavailable local audio:',file)).finally(()=>pending.delete(key));
   pending.set(key,job);
  }
  return pending.get(key);
 }));
}
