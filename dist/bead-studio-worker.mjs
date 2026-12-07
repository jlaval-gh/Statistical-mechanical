import {createPacking,changePressure,pokePacking,pullBead} from './bead-packing.mjs';

self.onmessage=({data})=>{
  try{
    let reply;
    const opts={frames:data.frames??16};
    switch(data.action){
      case 'build': reply={packing:createPacking(data.config),frames:[]};break;
      case 'pull': reply=pullBead(data.packing,data.id,opts);break;
      case 'press': reply=changePressure(data.packing,data.pressure,opts);break;
      case 'probe': reply=pokePacking(data.packing,data.depth,{...opts,position:data.position});break;
      default: throw new Error('Unknown tray operation.');
    }
    self.postMessage(reply);
  }catch(err){self.postMessage({error:err.message});}
};
