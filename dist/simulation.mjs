export const models = {
  snow: {name:'Snow accumulation', icon:'snow', color:'teal', description:'Watch falling snow build a rough surface, one flake at a time.', rule:'A flake falls into a random column and sticks at its first contact with the top or either neighbor. Sideways sticking connects nearby columns and leaves pores beneath the surface.', family:'Ballistic deposition', unit:'layers', ref:'snow'},
  ballistic: {name:'Ballistic deposition', icon:'blocks', color:'orange', description:'Drop grains onto a line and follow the outline of the porous deposit.', rule:'Each grain drops vertically. Its final height is the largest of the landing column plus one and the heights of its two neighbors. The snow experiment uses this same rule. Reset both with the same seed to compare their profiles.', family:'Ballistic deposition',unit:'layers',ref:'bd'},
  traffic: {name:'Traffic flow',icon:'car',color:'blue',description:'Follow cars around a single-lane road and turn vehicle counts into a growing profile.',rule:'Every other cell starts with a car. Choose one road cell at random. If it holds a car and the next cell is empty, advance the car one cell. A successful hop adds one crossing at that marker. The plotted height is cumulative crossings plus an initial offset of half a count at alternating markers, removing the initial density trend. The road wraps around and the vehicle count stays fixed.',family:'Stochastic exclusion model',unit:'counts',ref:'traffic'},
  rsos: {name:'Restricted growth',icon:'steps',color:'purple',description:'Grow a compact film by limiting the step between neighboring columns.',rule:'Try to add one layer at a random column. Accept the addition only when its height differs from each neighbor by at most one layer. Rejected attempts still advance the clock.',family:'Restricted solid-on-solid',unit:'layers',ref:'rsos'},
  terrace: {name:'Crystal terraces',icon:'layers',color:'blue',description:'Watch small islands nucleate, spread sideways, and join into crystal terraces.',rule:'On each tick, every site takes the maximum of its previous height and its two neighbors. Each site independently has a 4% chance to start a new layer on top. All sites update together. This is a flat, periodic teaching variant of discrete polynuclear growth.',family:'Polynuclear growth variant',unit:'layers',ref:'png'},
  relaxation: {name:'Surface relaxation',icon:'waves',color:'teal',description:'Let grains settle downhill and measure how smoothing changes the growth rate.',rule:'A grain first chooses a random column. If a neighbor is lower, the grain settles on the lowest adjacent column, breaking ties randomly. Otherwise it stays. This Edwards–Wilkinson comparison shares the KPZ spatial exponent but grows more slowly.',family:'Edwards–Wilkinson comparison',unit:'layers',ref:'family'},
  random: {name:'Random deposition',icon:'rain',color:'orange',description:'Drop grains independently to see what happens when neighboring columns do not interact.',rule:'Each grain raises only its landing column by one layer. Independent columns keep roughening, even in a finite system. Their expected squared width is t(1 − 1/L), with t measured in attempts per column.',family:'Independent-column comparison',unit:'layers',ref:'bd'}
};
export function generator(seed) {
  let state = seed >>> 0;
  const random = () => {
    state=(state+0x6D2B79F5)>>>0;
    let x=Math.imul(state ^ (state>>>15),1|state);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
  random.copy=()=>generator(state);
  return random;
}
export function statistics(a) {
  let mean=0, m2=0, k=0;
  for(const v of a){const d=v-mean;mean+=d/++k;m2+=d*(v-mean);}
  return {mean,width:Math.sqrt(Math.max(0,m2/a.length))};
}
export class Surface {
  constructor(model='snow',length=256,seed=42,record=true) {
    this.model=model;this.length=length;this.seed=seed;this.rng=generator(seed);this.h=new Float64Array(length);this.record=record;
    this.time=0;this.partial=0;this.history=[];this.layers=[];this.nextSample=1;this.sites=new Uint8Array(length);this.next=new Float64Array(length);this.grains=[];this.snapshots=[];this.nextSnapshot=2;
    if(model==='traffic'){
      this.carIds=new Uint16Array(length);this.hopped=new Float64Array(length).fill(-1);
      for(let i=0;i<length;i++){this.sites[i]=i%2===0?1:0;this.h[i]=(i%2)/2;if(this.sites[i])this.carIds[i]=1+i/2;}
    }
  }
  step(count=1){
    const {length:n,h,rng,model}=this;
    for(let tick=0;tick<count;tick++){
      if(model==='terrace'){
        for(let i=0;i<n;i++)this.next[i]=Math.max(h[(i+n-1)%n],h[i],h[(i+1)%n])+(rng()<0.04?1:0);
        h.set(this.next);
      }else{
        for(let k=0;k<n;k++){
          const i=Math.floor(rng()*n),l=(i+n-1)%n,r=(i+1)%n;
          switch(model){
            case 'snow':case 'ballistic':this.drop(i);break;
            case 'traffic':this.hop(i,r,this.time+k/n);break;
            case 'rsos':if(h[i]<=h[l]&&h[i]<=h[r])h[i]++;break;
            case 'relaxation':{let j=i;if(Math.min(h[l],h[r])<h[i])j=h[l]===h[r]?(rng()<.5?l:r):(h[l]<h[r]?l:r);h[j]++;break;}
            default:h[i]++;
          }
        }
      }
      this.finishSweep();
    }
  }
  finishSweep(){
    this.time++;
    if(!this.record)return;
    if(this.time>=this.nextSample){this.history.push([this.time,statistics(this.h).width]);this.nextSample=Math.max(this.time+1,Math.ceil(this.time*1.04));}
    if(this.time===this.nextSnapshot){this.snapshots.push({time:this.time,h:this.h.slice()});if(this.snapshots.length>7)this.snapshots.shift();this.nextSnapshot*=2;}
    if(this.time%3===0){this.layers.push(this.h.slice());if(this.layers.length>26)this.layers.shift();}
    if(this.grains.length>this.length*90)this.grains.splice(0,this.length*30);
  }
  drop(i){
    const h=this.h,n=this.length;
    h[i]=Math.max(h[(i+n-1)%n],h[i]+1,h[(i+1)%n]);
    if(this.model==='ballistic'&&this.record)this.grains.push([i,h[i],this.time]);
  }
  hop(i,r,t){
    if(!this.sites[i]||this.sites[r])return false;
    this.sites[i]=0;this.sites[r]=1;this.h[i]++;
    this.carIds[r]=this.carIds[i];this.carIds[i]=0;this.hopped[r]=t;
    return true;
  }
  advanceDrops(k){
    let lastCrossing=-1;
    for(let j=0;j<k;j++){
      const i=Math.floor(this.rng()*this.length);
      if(this.model==='traffic'){
        if(this.hop(i,(i+1)%this.length,this.time+this.partial/this.length))lastCrossing=i;
      }else this.drop(i);
      if(++this.partial===this.length){this.partial=0;this.finishSweep();}
    }
    return lastCrossing;
  }
}
export function scales(max,min=1){const a=[];for(let n=min;n<=max;){a.push(n);n=Math.max(n+1,Math.round(n*1.18));}if(a.at(-1)!==max)a.push(max);return a;}
export function localWidth(h,length){
  const n=h.length,mid=h[0];let sum=0,sq=0,total=0;
  for(let i=0;i<length;i++){const y=h[i]-mid;sum+=y;sq+=y*y;}
  for(let i=0;i<n;i++){
    total+=Math.max(0,sq/length-(sum/length)**2);
    const a=h[i]-mid,b=h[(i+length)%n]-mid;sum+=b-a;sq+=b*b-a*a;
  }
  return Math.sqrt(total/n);
}
export function increments(h,r){return Array.from(h,(v,i)=>Math.abs(h[(i+r)%h.length]-v));}
export function survival(values){
  const sorted=[...values].sort((a,b)=>a-b),out=[];
  for(let i=0;i<sorted.length;i++)if(sorted[i]>0&&(i===0||sorted[i]!==sorted[i-1]))out.push([sorted[i],(sorted.length-i)/sorted.length]);
  return out;
}
export function persistence(h){
  const n=h.length,cap=Math.floor(n/4),hits=new Uint32Array(cap+1);
  for(let i=0;i<n;i++){
    const sign=Math.sign(h[(i+1)%n]-h[i]);
    for(let r=1;r<=cap;r++){
      if(sign*(h[(i+r)%n]-h[i])<=0){hits[r]++;break;}
    }
  }
  let alive=n;const out=[];for(let r=1;r<=cap;r++){alive-=hits[r];out.push([r,alive/n]);}return out;
}
export function fit(points,lo,hi){
  const p=points.filter(([x,y])=>x>=lo&&x<=hi&&x>0&&y>0).map(([x,y])=>[Math.log(x),Math.log(y)]);
  if(p.length<3)return null;
  const mx=p.reduce((s,a)=>s+a[0],0)/p.length,my=p.reduce((s,a)=>s+a[1],0)/p.length;
  let xx=0,xy=0,yy=0;for(const [x,y] of p){xx+=(x-mx)**2;xy+=(x-mx)*(y-my);yy+=(y-my)**2;}
  if(xx===0||yy===0)return null;
  const slope=xy/xx;return {slope,intercept:my-slope*mx,r2:Math.min(1,xy*xy/(xx*yy)),n:p.length,lo:Math.exp(p[0][0]),hi:Math.exp(p.at(-1)[0])};
}
export function measurement(s,key,window){
  const h=s.h,n=h.length;
  if(key==='width')return scales(Math.floor(n/2),2).map(l=>[l,localWidth(h,l)]);
  if(key==='increment')return scales(n/2).map(r=>{const v=increments(h,r);return [r,Math.sqrt(v.reduce((a,b)=>a+b*b,0)/n)];});
  if(key==='growth')return [...s.history];
  if(key==='persistence')return persistence(h);
  if(key==='deviation'){const {mean}=statistics(h);return survival(Array.from(h,v=>Math.abs(v-mean)));}
  return survival(increments(h,window));
}
