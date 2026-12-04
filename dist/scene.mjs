import {generator, statistics} from './simulation.mjs';
const alpine=new Image();alpine.src='assets/alpine-night.jpg';
const rnd=generator(3128);
const flakes=Array.from({length:190},()=>({x:rnd(),y:rnd(),z:.2+.8*rnd(),phase:rnd()*2*Math.PI}));
const dots=Array.from({length:1100},()=>[rnd(),rnd(),rnd()]);
const colors={ballistic:['#123543','#254d59','#edbe88'],traffic:['#172c43','#375569','#85dec3'],rsos:['#263548','#394c58','#c8b2e7'],terrace:['#193e46','#30585d','#9fe4d1'],relaxation:['#293d43','#54665d','#c2dcc1'],random:['#313846','#534e49','#e7b68e']};
export function paintScene(canvas,s,opts,clock){
  const ctx=canvas.getContext('2d'),box=canvas.getBoundingClientRect(),w=Math.round(box.width),h=Math.round(box.height);
  if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const n=s.length,model=s.model,snow=model==='snow',traffic=model==='traffic',{mean}=statistics(s.h);
  const scale=Math.min(2.6,Math.max(.85,w/n))*(traffic?2.4:model==='rsos'||model==='terrace'?2:1);
  const maxH=Math.max(...s.h),minH=Math.min(...s.h),zoom=Math.min(scale,h*.53/Math.max(1,maxH-minH));
  const base=h*.94+Math.max(0,mean*zoom-h*.20);
  const y=v=>base-v*zoom,dx=w/n;
  if(snow&&alpine.complete&&alpine.naturalWidth){const iw=alpine.naturalWidth,ih=alpine.naturalHeight;
    const factor=Math.max(w/iw,h/ih),sh=h/factor,sw=w/factor;
    ctx.drawImage(alpine,(iw-sw)/2,Math.min(ih-sh,ih*.055),sw,sh,0,0,w,h);ctx.fillStyle='rgba(7,37,54,.11)';ctx.fillRect(0,0,w,h);}
  else{
    const c=colors[model]||['#173e52','#59758a','#b5e6db'];const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,c[0]);grad.addColorStop(1,c[1]);ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#b9e5e415';ctx.lineWidth=.6;ctx.beginPath();for(let x=0;x<w;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,h);}for(let t=0;t<h;t+=32){ctx.moveTo(0,t);ctx.lineTo(w,t);}ctx.stroke();
  }
  function profile(a){ctx.beginPath();ctx.moveTo(0,y(a[0]));for(let i=0;i<n;i++){const yy=y(a[i]);ctx.lineTo(i*dx,yy);ctx.lineTo((i+1)*dx,yy);}}
  const surface=model==='ballistic'?'#e5b68d':snow?'#93efdd':(colors[model]?.[2]||'#a8dace');
  if(model==='ballistic'){
    const unit=Math.max(.7,zoom*.88);for(const [i,v,t] of s.grains){const yy=y(v);if(yy>h||yy<0)continue;const col=['#a67d60','#c59b76','#e1bc91','#bc957d','#eaca9f'];ctx.fillStyle=col[(Math.floor(t/4)+Math.floor(i*.02))%col.length];ctx.fillRect(i*dx,yy,Math.max(.7,dx-.3),unit);}
  }else{
    profile(s.h);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();
    const fill=ctx.createLinearGradient(0,h*.59,0,h);fill.addColorStop(0,snow?'#f0f7fa':surface);fill.addColorStop(.53,snow?'#ccdee7':surface);fill.addColorStop(1,snow?'#749bae':'#4b8187');ctx.fillStyle=fill;ctx.fill();
    ctx.save();ctx.clip();
    for(let j=0;j<s.layers.length-1;j++){const a=s.layers[j];if(y(Math.max(...a))>h)continue;profile(a);ctx.lineWidth=snow?1.2:1.5;ctx.strokeStyle=snow?'#719eae66':'#144a5966';ctx.stroke();}
    if(snow){for(const [x0,y0,k] of dots){ctx.fillStyle=k>.55?'#5f909c45':'#f7fffc70';ctx.fillRect(x0*w,h*.32+y0*h*.68,1+k*1.4,1);}}
    ctx.restore();
  }
  if(opts.outline){profile(s.h);ctx.strokeStyle='#185a62';ctx.lineWidth=3.7;ctx.stroke();ctx.strokeStyle=surface;ctx.lineWidth=1.9;ctx.stroke();}
  if(snow||model==='ballistic'){
    // Peek at upcoming deposition sites without consuming the simulation's random stream.
    const peek=s.rng.copy(),horizon=2*n,attempt=s.time*n+s.partial;
    const stride=Math.max(1,Math.ceil(horizon/(snow?140:40)));
    for(let j=0;j<horizon;j++){
      const site=Math.floor(peek()*n),id=attempt+j;
      if(id%stride!==0)continue;
      const f=flakes[Math.floor(id/stride)%flakes.length],remaining=j/horizon;
      const target=y(Math.max(s.h[(site+n-1)%n],s.h[site]+1,s.h[(site+1)%n]));
      const fy=target-remaining*h*1.14,fx=(site+.5)*dx+(snow?Math.sin(remaining*6+f.phase)*remaining*12:0);
      if(fy<0)continue;
      if(snow){
        const radius=.65+1.55*f.z;ctx.fillStyle='rgba(243,252,255,'+(.38+f.z*.57)+')';
        ctx.beginPath();ctx.arc(fx,fy,radius,0,2*Math.PI);ctx.fill();
        if(f.z>.925){ctx.strokeStyle='#f3fffd88';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(fx-3,fy);ctx.lineTo(fx+3,fy);ctx.moveTo(fx,fy-3);ctx.lineTo(fx,fy+3);ctx.stroke();}
      }else{ctx.fillStyle=surface;ctx.fillRect(fx-dx/2,fy,Math.max(1,dx-.5),Math.max(1,zoom));}
    }
  }else if(traffic){
    const roadY=h*.35,cells=Math.min(24,n),cw=w/cells,bodyW=Math.min(cw*.79,47),bodyH=Math.min(17,bodyW*.46);
    ctx.fillStyle='#142b36';ctx.fillRect(0,roadY-18,w,40);
    ctx.fillStyle='#87a0a7';ctx.fillRect(0,roadY-20,w,1.5);ctx.fillRect(0,roadY+23,w,1.5);
    ctx.fillStyle='#b4a776';ctx.fillRect(0,roadY+18,w,1.3);
    ctx.fillStyle='#c4cfc46b';for(let i=0;i<cells;i++)ctx.fillRect(i*cw,roadY-13,cw*.52,1.3);
    const palette=['#eac588','#82d3ba','#d99c83','#a8bfe5','#e2e9df'];
    for(let i=0;i<=cells;i++){
      const j=i%n;if(!s.sites[j])continue;
      const phase=Math.min(1,(s.time+s.partial/n-s.hopped[j])/.32),x=(i+.5)*cw-cw*(1-phase)**2-bodyW/2;
      ctx.fillStyle='#091d2d85';ctx.beginPath();ctx.roundRect(x+1,roadY-bodyH/2+3,bodyW,bodyH,bodyH/3);ctx.fill();
      ctx.fillStyle=palette[s.carIds[j]%palette.length];ctx.beginPath();ctx.roundRect(x,roadY-bodyH/2,bodyW,bodyH,bodyH/3);ctx.fill();
      ctx.fillStyle='#32566a';ctx.fillRect(x+bodyW*.23,roadY-bodyH*.37,bodyW*.14,bodyH*.74);ctx.fillRect(x+bodyW*.59,roadY-bodyH*.37,bodyW*.13,bodyH*.74);
      ctx.fillStyle='#fff3c4';ctx.fillRect(x+bodyW*.92,roadY-bodyH*.31,bodyW*.07,bodyH*.18);ctx.fillRect(x+bodyW*.92,roadY+bodyH*.14,bodyW*.07,bodyH*.18);
    }
    ctx.font='12px "Instrument Sans",sans-serif';ctx.fillStyle='#e0ecec';ctx.fillText('Road detail · sites 0–'+(cells-1)+' · travel →',13,roadY-28);

  }else if(model==='ballistic'||model==='random'||model==='rsos'||model==='relaxation'){
    for(const f of flakes.slice(0,26)){const i=Math.floor(f.x*n),v=((f.y+clock*(.12+.12*f.z))%1)*h;if(v>y(s.h[i])-4)continue;ctx.fillStyle=surface+'b0';ctx.fillRect(i*dx,v,Math.max(1.8,dx),Math.max(2,zoom));}
  }
  if(opts.window){
    const spans=[[opts.start,Math.min(n,opts.start+opts.length)]];if(opts.start+opts.length>n)spans.push([0,opts.start+opts.length-n]);
    for(const [a,b] of spans){ctx.fillStyle='#f2b96330';ctx.fillRect(a*dx,0,(b-a)*dx,h);ctx.strokeStyle='#ffd17f';ctx.lineWidth=1.4;ctx.setLineDash([4,4]);ctx.strokeRect(a*dx,1,(b-a)*dx,h);ctx.setLineDash([]);}
    const tx=Math.min(w-74,opts.start*dx+5);ctx.fillStyle='#163c45';ctx.fillRect(tx,h-25,69,18);ctx.fillStyle='#ffe5ae';ctx.font='12px "Instrument Sans",sans-serif';ctx.fillText(opts.length+' sites',tx+7,h-12);
  }
  if(opts.probe!=null){
    const px=(opts.probe+.5)*dx,py=y(s.h[opts.probe]);ctx.strokeStyle='#ebc880';ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(px,py,3.7,0,Math.PI*2);ctx.fillStyle='#ffe6aa';ctx.fill();ctx.strokeStyle='#365059';ctx.stroke();
  }
  const span=n/8,bar=span*dx,bx=w-bar-14,by=h-9;
  ctx.fillStyle='rgba(16,47,60,.75)';ctx.fillRect(bx-6,by-23,bar+12,29);ctx.strokeStyle='#e9f8f8';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(bx,by-4);ctx.lineTo(bx,by);ctx.lineTo(bx+bar,by);ctx.lineTo(bx+bar,by-4);ctx.stroke();
  ctx.fillStyle='#f2fbfa';ctx.textAlign='center';ctx.font='11px "Instrument Sans",sans-serif';ctx.fillText(span+' sites',bx+bar/2,by-8);ctx.textAlign='left';

}
