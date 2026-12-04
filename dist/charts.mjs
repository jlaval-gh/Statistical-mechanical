import {fit} from './simulation.mjs';
export const measures={
 persistence:{name:'First-return distance',x:'Distance along profile, r (sites)',y:'Survival probability, P(R > r)',help:'At each site, walk right until the profile touches or crosses its starting height. An equal first neighbor is an immediate return. All origins count, including those still surviving at L/4. Stationary 1D KPZ profiles can approach a slope of −½ over intermediate distances.'},
 deviation:{name:'Height deviation',x:'Absolute height deviation, u',y:'Exceedance probability, P(X ≥ u)',help:'Count the fraction of all sites whose absolute distance from the mean height reaches the threshold. A straight segment describes this sample. Its slope has no universal KPZ target.'},
 difference:{name:'Height difference',x:'Absolute height difference, u',y:'Exceedance probability, P(X ≥ u)',help:'Compare heights separated by the selected window length. The curve gives the fraction of pairs whose absolute difference reaches each threshold. Its fitted slope is descriptive.'},
 width:{name:'Window roughness',x:'Window length, ℓ (sites)',y:'Window roughness, w(ℓ)',help:'Slide a window around the whole profile. Average its within-window variances, then take the square root. For stationary 1D KPZ, doubling a window in the scaling range raises roughness by about √2, giving a slope of ½.'},
 increment:{name:'Height increments',x:'Site separation, r (sites)',y:'RMS height difference, G(r)',help:'Take the root mean square of differences between all pairs separated by r sites. At distances below the correlation length, a rough KPZ profile gives an intermediate slope near ½.'},
 growth:{name:'Growth in time',x:'Elapsed time, t (steps)',y:'Global interface width, W(t)',help:'Measure the spread of the whole profile over time. A KPZ surface growing from a flat start can give slope ⅓ before saturation. A single run fluctuates. Use the size comparison to average independent runs.'}
};
export const fmt=n=>Number.isFinite(n)?(+n.toPrecision(3)).toLocaleString('en-US',{maximumFractionDigits:4}):'—';
export function autoRange(data,key,n){
  const p=data.filter(([x,y])=>x>0&&y>0);
  if(p.length<3)return {lo:p[0]?.[0]||1,hi:p.at(-1)?.[0]||2,line:null};
  let min=p[0][0],max=p.at(-1)[0];
  if(['persistence','increment','width'].includes(key)){min=Math.max(min,3);max=Math.min(max,n/8);}
  if(key==='growth')min=Math.max(min,3);
  // Give equal log intervals similar voting weight when choosing an interval.
  const possible=p.filter(([x])=>x>=min&&x<=max);
  const ends=possible.filter((v,i)=>i===0||i===possible.length-1||i%Math.max(1,Math.floor(possible.length/22))===0);
  let best=null;
  for(let i=0;i<ends.length-1;i++)for(let j=i+1;j<ends.length;j++){
    const lo=ends[i][0],hi=ends[j][0],span=Math.log10(hi/lo);
    if(span<.5||span<=(best?.span||0))continue;
    const f=fit(possible,lo,hi);if(f&&f.n>=6&&f.r2>=.94)best={lo,hi,line:f,span};
  }
  return best||{lo:min,hi:max,line:null};
}
function ticks(min,max){
  const a=[],d=Math.log10(max/min);
  for(let p=Math.floor(Math.log10(min));p<=Math.ceil(Math.log10(max));p++)
    for(const m of d>2.8?[1]:[1,2,5]){const v=m*10**p;if(v>=min*.9999&&v<=max*1.0001)a.push(v);}
  if(a.length<2)return [min,Math.sqrt(min*max),max];
  return a;
}
export function drawPlot(elem,series,axis,regression=null){
  const W=Math.max(240,Math.floor(elem.getBoundingClientRect().width)||450),H=Math.floor(elem.getBoundingClientRect().height)||200;
  const L=57,R=13,T=13,B=42,pw=W-L-R,ph=H-T-B;
  const all=series.flatMap(s=>s.points.filter(([x,y])=>x>0&&y>0));
  if(!all.length){elem.innerHTML='<text x="50%" y="50%" text-anchor="middle">Advance the simulation to collect positive values.</text>';elem.setAttribute('viewBox','0 0 '+W+' '+H);return;}
  const xs=all.map(a=>a[0]),ys=all.map(a=>a[1]);let xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  if(xmin===xmax){xmin/=1.5;xmax*=1.5;}if(ymin===ymax){ymin/=1.5;ymax*=1.5;}
  const log=Math.log10,low=Math.floor(log(ymin)*4)/4,high=Math.ceil(log(ymax)*4)/4;
  ymin=10**low;ymax=10**(high===low?high+.25:high);
  const px=x=>L+pw*(log(x)-log(xmin))/(log(xmax)-log(xmin)),py=y=>T+ph-ph*(log(y)-log(ymin))/(log(ymax)-log(ymin));
  const line=(x1,y1,x2,y2,attr)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+attr+'/>';
  let out='';
  if(regression){out+='<rect x="'+px(regression.lo)+'" y="'+T+'" width="'+Math.max(0,px(regression.hi)-px(regression.lo))+'" height="'+ph+'" fill="#ecf5f1" opacity=".65"/>';}
  for(const v of ticks(xmin,xmax)){const x=px(v);out+=line(x,T,x,T+ph,'stroke="#dfe7e6" stroke-dasharray="3 4"')+'<text x="'+x+'" y="'+(T+ph+15)+'" text-anchor="middle">'+fmt(v)+'</text>';}
  for(const v of ticks(ymin,ymax)){const y=py(v);out+=line(L,y,W-R,y,'stroke="#dfe7e6" stroke-dasharray="3 4"')+'<text x="'+(L-7)+'" y="'+(y+4)+'" text-anchor="end">'+fmt(v)+'</text>';}
  out+=line(L,T,L,T+ph,'stroke="#a7b7b8"')+line(L,T+ph,W-R,T+ph,'stroke="#a7b7b8"');
  for(const s of series){
    const p=s.points.filter(([x,y])=>x>0&&y>0);const list=p.map(([x,y])=>px(x).toFixed(2)+','+py(y).toFixed(2));
    out+='<polyline fill="none" stroke="'+s.color+'" stroke-width="1.75" stroke-linejoin="round" points="'+list.join(' ')+'"/>';
    const stride=Math.max(1,Math.ceil(p.length/75));
    for(let i=0;i<p.length;i+=stride){const [x,y]=p[i];out+='<circle cx="'+px(x)+'" cy="'+py(y)+'" r="2.65" fill="'+s.color+'" stroke="white" stroke-width=".65"><title>'+fmt(x)+', '+fmt(y)+'</title></circle>';}
  }
  if(regression){const f=regression,fy=x=>Math.exp(f.intercept)*x**f.slope;out+=line(px(f.lo),Math.max(T,Math.min(T+ph,py(fy(f.lo)))),px(f.hi),Math.max(T,Math.min(T+ph,py(fy(f.hi)))),'stroke="#c56a42" stroke-width="2" stroke-dasharray="6 4"');}
  out+='<text x="'+(L+pw/2)+'" y="'+(H-4)+'" text-anchor="middle">'+axis.x+'</text><text transform="translate(12 '+(T+ph/2)+') rotate(-90)" text-anchor="middle">'+axis.y.replace('>','&gt;')+'</text>';
  elem.setAttribute('viewBox','0 0 '+W+' '+H);elem.setAttribute('aria-label',axis.y+' versus '+axis.x+', logarithmic axes');elem.innerHTML=out;
}
