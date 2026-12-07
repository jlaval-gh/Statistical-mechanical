import {Surface,scales,statistics} from './simulation.mjs';
self.onmessage=({data:{model,seed,length,steps=2048}})=>{
 const sizes=[length/4,length/2,length],times=scales(steps),runs=12,curves=[];
 for(const [j,L] of sizes.entries()){
   const totals=times.map(()=>0);
   for(let run=0;run<runs;run++){
     const s=new Surface(model,L,(seed+7919*(run+1)+104729*j)>>>0,false);
     times.forEach((t,i)=>{s.step(t-s.time);totals[i]+=statistics(s.h).width**2;});
     self.postMessage({progress:(j*runs+run+1)/(3*runs)});
   }
   curves.push({length:L,points:times.map((t,i)=>[t,Math.sqrt(totals[i]/runs)])});
 }
 self.postMessage({curves,runs});
};
