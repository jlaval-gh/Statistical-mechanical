import {renderEnsemble} from './ensemble-view.mjs';
import {appendEnsembleExport} from './ensemble-fits.mjs';
import {createCityMemoryLab} from './city-memory-lab.mjs';
import {createBeadLab} from './bead-lab.mjs';
import {createCascadeLab} from './cascade-lab.mjs';
import {models,Surface,statistics,measurement,fit} from './simulation.mjs';
import {icon,brand} from './icons.mjs';
import {paintScene} from './scene.mjs';
import {mountTrafficMap,advanceOneHop} from './traffic-mapping.mjs';
import {autoRange,drawPlot,measures,fmt} from './charts.mjs';
import {library,guide,sourceLink} from './guide.mjs';
const $=id=>document.getElementById(id);
const subjects={interfaces:['Growing interfaces','waves'],city:['The viscoelastic city','city'],branching:['Branching networks','branches'],soc:['Self-organized criticality','pile']};
const subjectLabs={city:createCityMemoryLab,branching:createBeadLab,soc:createCascadeLab};
let subject='interfaces', subjectLab=null, interfaceReady=false;
const pages={studio:['Simulation studio','lab'],analysis:['Analysis tools','chart'],guide:['Field guide','book']};
const speeds=[.25,.5,1,2,4,16];
let page='studio',sim=new Surface(),running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let clock=0,carry=0,last=0,lastStats=0,sceneDirty=true,tabDirty=true,worker=null,comparison=null;
let windowLength=32,start=45,seed=42,probe=null;
const trafficMap=mountTrafficMap($('traffic-map'),()=>{sceneDirty=true;});
const cards=[
 {title:'Survival probability',desc:'How often a threshold is exceeded.',icon:'chart',choices:['persistence','deviation','difference'],key:'persistence'},
 {title:'Roughness scaling',desc:'How interface width depends on scale.',icon:'ruler',choices:['width','growth','increment'],key:'width'}
];
for(const e of document.querySelectorAll('[data-icon]'))e.innerHTML=icon(e.dataset.icon,17);
$('mark').innerHTML=brand;
$('guide-page').innerHTML=guide();
function nav(){
 $('subjects').innerHTML=Object.entries(subjects).map(([id,[name,glyph]])=>'<button class="navitem subject-item '+(subject===id?'active':'')+'" data-subject="'+id+'" aria-pressed="'+(subject===id)+'">'+icon(glyph)+'<span>'+name+'</span></button>').join('');
 $('interface-models').hidden=subject!=='interfaces';
 $('pages').innerHTML=Object.entries(pages).map(([id,[name,glyph]])=>'<button class="navitem '+(page===id?'active':'')+'" data-page="'+id+'" '+(page===id?'aria-current="page"':'')+'>'+icon(glyph)+'<span>'+name+'</span></button>').join('');
 $('models').innerHTML=Object.entries(models).map(([id,m])=>'<button class="navitem modelitem '+(sim.model===id?'active':'')+'" data-model="'+id+'" aria-pressed="'+(sim.model===id)+'">'+icon(m.icon)+'<span>'+m.name+'</span></button>').join('');
}
function buildCharts(){
 $('charts').innerHTML=cards.map((c,i)=>'<article class="panel chart-card"><div class="chart-heading"><div>'+icon(c.icon,19)+'</div><div><h3>'+c.title+'</h3><p class="chart-summary">'+c.desc+'</p></div></div><div class="chart-options"><select id="select-'+i+'" aria-label="'+c.title+' variable">'+c.choices.map(key=>'<option value="'+key+'">'+measures[key].name+'</option>').join('')+'</select><span class="axis-note">Log–log axes</span></div><svg class="plot" id="plot-'+i+'" role="img"></svg><div class="legend"><span><i></i>Measured data</span><span><i class="fit-line"></i>Linear fit</span></div><details class="fit-details"><summary><span>Fit range '+icon('down',14)+'</span><b id="slope-'+i+'"></b></summary><div class="fit-editor"><label>From <input id="from-'+i+'" type="number" step="any" min=".000001"></label><label>To <input id="to-'+i+'" type="number" step="any" min=".000001"></label><button class="secondary" data-auto="'+i+'">Find linear range</button><p id="fit-'+i+'" class="fit-help"></p><p class="fit-help" id="explain-'+i+'"></p></div></details></article>').join('');
 cards.forEach((c,i)=>{
   $('select-'+i).value=c.key;
   $('select-'+i).onchange=e=>{c.key=e.target.value;c.manual=false;refresh();};
   for(const field of ['from','to'])$(field+'-'+i).onchange=()=>{c.manual=true;refresh();};
 });
}
function refreshChart(c,i){
 const pts=measurement(sim,c.key,windowLength);
 const from=$('from-'+i),to=$('to-'+i);
 let f,limits;
 if(c.manual){limits={lo:Number(from.value),hi:Number(to.value)};f=fit(pts,limits.lo,limits.hi);}
 else{limits=autoRange(pts,c.key,sim.length);f=limits.line;from.value=+limits.lo.toPrecision(7);to.value=+limits.hi.toPrecision(7);}
 c.data=pts;c.f=f;c.limits=limits;
 $('slope-'+i).textContent=f?'Slope '+(f.slope<0?'−':'')+Math.abs(f.slope).toFixed(2):'No clear fit';
 $('fit-'+i).textContent=f?(c.manual?'Selected':'Automatic')+' range '+fmt(f.lo)+' to '+fmt(f.hi)+' · '+f.n+' points · R² '+f.r2.toFixed(3)+'.':(c.manual?'Choose ordered limits containing at least three positive points with changing values.':'No interval meets the automatic fit criteria. Advance the run or set limits for an exploratory fit.');
 $('explain-'+i).textContent=measures[c.key].help;
 drawPlot($('plot-'+i),[{points:pts,color:'#1a8b7a'}],measures[c.key],f);
}
function refresh(){
 const m=models[sim.model],stats=statistics(sim.h);
 $('time').textContent=(sim.time+sim.partial/sim.length).toLocaleString('en-US',{maximumFractionDigits:sim.model==='traffic'?3:1});$('height').textContent=stats.mean.toFixed(1);$('spread').textContent=stats.width.toFixed(2);
 for(const elem of document.querySelectorAll('.unit'))elem.textContent=m.unit;
 $('quick-out').textContent=$('window-out').textContent=windowLength+' sites';$('start-out').textContent=start;
 const sample=Array.from({length:windowLength},(_,i)=>sim.h[(start+i)%sim.length]);
 $('window-stats').textContent='Local width '+statistics(sample).width.toFixed(2)+' '+m.unit;
 if(page!=='guide'){cards.forEach(refreshChart);if($('age-panel').open)ageChart();}
 tabDirty=false;
}
function range(el){el.style.setProperty('--progress',((el.value-el.min)/(el.max-el.min)*100)+'%');}
function transport(){
 $('map-run').textContent=running?'Pause':'Resume';
 $('status').textContent=running?'Running':'Paused';$('status').classList.toggle('paused',!running);
 $('run').innerHTML=icon(running?'pause':'play',16)+(running?'Pause':'Resume');
}
function view(id,scroll=true){
 page=id;const isInterface=subject==='interfaces';document.body.classList.toggle('analysis-only',id==='analysis');
 $('studio').hidden=!isInterface||id!=='studio';$('analytics').hidden=!isInterface||id==='guide';$('guide-page').hidden=!isInterface||id!=='guide';
 $('cascade-page').hidden=isInterface;subjectLab?.view(id);
 $('place').textContent=pages[id][0];document.title=(isInterface?models[sim.model].name:subjects[subject][0])+' · '+pages[id][0]+' · Strata Lab';
 menu(false);nav();if(scroll)window.scrollTo(0,0);sceneDirty=tabDirty=true;if(isInterface){refresh();if(comparison)renderComparison();}
}
function cancelComparison(){
 if(worker)worker.terminate();worker=null;comparison=null;$('ensemble-result').innerHTML='';$('ensemble-status').textContent='';
 document.querySelector('[data-action="ensemble"]').disabled=false;
}
function initialize(model,warm=false){
 interfaceReady=true;
 cancelComparison();sim=new Surface(model,Number($('size').value),seed);if(warm)sim.step(32);
 trafficMap.configure(sim);$('scene').hidden=model==='traffic';
 $('viewport').classList.toggle('traffic-mode',model==='traffic');$('viewport-title').textContent=model==='traffic'?'Traffic and height':'Simulation viewport';
 $('model-name').textContent=models[model].name;$('description').textContent=models[model].description;
 $('scene-label').textContent=model==='snow'?'Snow interface':model==='traffic'?'Vehicle-count interface':'Surface interface';
 $('quick-length').max=$('window-size').max=sim.length/2;$('window-start').max=sim.length-1;
 windowLength=Math.min(windowLength,sim.length/2);start=Math.min(start,sim.length-1);$('quick-length').value=$('window-size').value=windowLength;$('window-start').value=start;
 document.querySelectorAll('input[type=range]').forEach(range);cards.forEach(c=>c.manual=false);
 probe=null;$('profile-tip').hidden=true;$('age-mode').disabled=model==='random';if(model==='random')$('age-mode').value='raw';
 carry=0;clock=0;sceneDirty=tabDirty=true;nav();transport();refresh();
}
function dialog(title,html){$('dialog-title').textContent=title;$('dialog-body').innerHTML=html;$('dialog').showModal();}
function menu(open){document.body.classList.toggle('menu-open',open);$('backdrop').hidden=!open;}
function notify(msg){$('toast').textContent=msg;$('toast').classList.add('on');clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').classList.remove('on'),3000);}
function step(t){
 trafficMap.clearHop();
 if(sim.model==='snow'||sim.model==='ballistic'||sim.model==='traffic')sim.advanceDrops(t*sim.length);
 else sim.step(t);
 sceneDirty=tabDirty=true;
}
function download(){
 refresh();
 const rows=[['model','seed','system_size','completed_steps','partial_attempts','window_start','window_length','series','x','y','fit_slope','fit_min','fit_max','fit_r_squared','fit_points']];
 const add=(key,points,f=null)=>{for(const [x,y] of points)rows.push([sim.model,sim.seed,sim.length,sim.time,sim.partial,start,windowLength,key,x,y,f?.slope??'',f?.lo??'',f?.hi??'',f?.r2??'',f?.n??'']);};
 add('height',Array.from(sim.h,(y,x)=>[x,y]));
 for(const key of Object.keys(measures)){const c=cards.find(c=>c.key===key);add(key,measurement(sim,key,windowLength),c?.f);}
 for(const snap of sim.snapshots.slice(-4))add('profile_at_step_'+snap.time,Array.from(snap.h,(y,x)=>[x,y]));
 if(sim.model==='traffic')add('road_occupancy',Array.from(sim.sites,(y,x)=>[x,y]));
 if(comparison)appendEnsembleExport(rows,add,comparison,sim.model);
 const blob=new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='strata-'+sim.model+'-L'+sim.length+'-seed'+sim.seed+'-t'+sim.time+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Current profile and measurements exported');
}
function startComparison(){
 cancelComparison();const button=document.querySelector('[data-action="ensemble"]');button.disabled=true;
 $('ensemble-status').textContent='Starting independent runs…';worker=new Worker('ensemble.mjs',{type:'module'});
 worker.onmessage=({data})=>{
   if(data.curves){comparison=data;worker.terminate();worker=null;button.disabled=false;$('ensemble-status').textContent='36 runs complete. The comparison is shown below.';renderComparison();$('ensemble-result').scrollIntoView({block:'nearest'});}
   else $('ensemble-status').textContent='Measuring independent runs · '+Math.round(data.progress*100)+'%';
 };
 worker.onerror=()=>{cancelComparison();$('ensemble-status').textContent='The comparison stopped. Run it again to retry.';};
 worker.postMessage({model:sim.model,seed,length:sim.length,steps:Number($('ensemble-steps').value)});
}
function renderComparison(){
 if(comparison)renderEnsemble($('ensemble-result'),comparison,sim.model);
}
function ageChart(){
 const saved=sim.snapshots.slice(-4),key=$('age-measure').value,scaled=$('age-mode').value==='scaled'&&sim.model!=='random';
 const beta=sim.model==='relaxation'?.25:1/3,z=sim.model==='relaxation'?2:1.5,colors=['#486cb4','#bc773c','#916590','#147e6b'];
 const lines=saved.map(({time,h},i)=>({color:colors[i],points:measurement({h},key,windowLength).map(([x,y])=>scaled?[x/time**(1/z),y/time**beta]:[x,y])}));
 $('age-status').textContent=saved.length<2?'Advance to step 4 to compare two saved profiles.':sim.model==='random'?'Independent columns have no lateral correlation length. Compare their unscaled widths.':scaled?'A collapse would align these curves with β = '+(beta===.25?'¼':'⅓')+' and z = '+z+'.':'Profiles are saved when the elapsed time doubles. Each curve uses the same realization.';
 drawPlot($('age-plot'),lines,{x:scaled?'Scaled length, ℓ / t¹ᐟᶻ':measures[key].x,y:scaled?'Scaled roughness / tᵝ':measures[key].y});
 $('age-legend').innerHTML=saved.map((s,i)=>'<span style="--line:'+colors[i]+'">t = '+s.time+'</span>').join('');
}
$('age-panel').ontoggle=()=>{if($('age-panel').open)ageChart();};
$('age-mode').onchange=$('age-measure').onchange=ageChart;
function showProbe(site){
 probe=site;$('profile-tip').hidden=site===null;sceneDirty=true;
 if(site!==null)$('profile-tip').textContent='Site '+site+' · Height '+fmt(sim.h[site])+' '+models[sim.model].unit;
}
$('landscape').onpointermove=e=>{if(e.pointerType==='touch')return;const r=e.target.getBoundingClientRect();showProbe(Math.min(sim.length-1,Math.max(0,Math.floor((e.clientX-r.left)/r.width*sim.length))));};
$('landscape').onpointerleave=()=>showProbe(null);
$('landscape').onblur=()=>showProbe(null);
$('landscape').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();showProbe(((probe??0)+(e.key==='ArrowRight'?1:-1)+sim.length)%sim.length);}else if(e.key==='Escape')showProbe(null);};
function navigate(p,m=subject==='interfaces'?sim.model:subject){
 const target='#'+p+'/'+m;
 if(location.hash===target){view(p);return;}
 history.pushState(null,'',target);followLocation();
}
function followLocation(first=false){
 if($('viewport').classList.contains('expanded'))document.querySelector('[data-action="expand"]').click();
 const [rawPage,rawModel]=location.hash.slice(1).split('/');
 const model=Object.hasOwn(models,rawModel)?rawModel:'snow',dest=Object.hasOwn(pages,rawPage)?rawPage:'studio';
 const nextSubject=Object.hasOwn(subjectLabs,rawModel)?rawModel:'interfaces';
 const changed=nextSubject!==subject;
 if(changed){
   cancelComparison();
   subjectLab?.destroy();subjectLab=null;subject=nextSubject;
   if(subject!=='interfaces')subjectLab=subjectLabs[subject]($('cascade-page'),subject);
 }
 if(subject==='interfaces'&&(!interfaceReady||model!==sim.model))initialize(model,true);
 view(dest,!first);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.subject){navigate('studio',b.dataset.subject==='interfaces'?sim.model:b.dataset.subject);return;}
 if(b.dataset.model){navigate('studio',b.dataset.model);return;}
 if(b.dataset.page){navigate(b.dataset.page);return;}
 if(b.dataset.auto!==undefined){cards[Number(b.dataset.auto)].manual=false;refresh();return;}
 switch(b.dataset.action){
   case 'traffic-hop':{
     if(sim.model!=='traffic')break;
     running=false;carry=0;trafficMap.showHop(advanceOneHop(sim));sceneDirty=tabDirty=true;refresh();transport();break;
   }
   case 'traffic-run':
   case 'run':running=!running;if(running)trafficMap.clearHop();transport();sceneDirty=true;break;
   case 'reset':running=false;initialize(sim.model);notify('Reset to the starting profile');break;
   case 'step':running=false;step(1);refresh();transport();break;
   case 'advance':running=false;step(1000);refresh();transport();notify('Advanced 1,000 simulation steps');break;
   case 'menu':menu(!document.body.classList.contains('menu-open'));break;
   case 'guide':navigate('guide');break;
   case 'model':{
     const m=models[sim.model];dialog(m.name,'<h3 style="margin-top:0">'+m.family+'</h3><p>'+m.rule+'</p><h3>Read the view</h3><p>'+(sim.model==='snow'?'The dots show a sample of incoming flakes. Each visible flake is headed to its simulated landing column. The upper edge follows the measured snow surface, and lines underneath trace earlier profiles. The mountain scenery provides a visual reference. This one-dimensional transect represents calm snowfall. Wind transport, compaction and melting are outside this model.':sim.model==='traffic'?'The road and height profile share one cell grid. The height at the downstream edge of cell i counts crossings there plus its initial offset. Across each occupied cell the line falls half a count. Across an empty cell it rises half a count. Use Next hop to pause at a crossing and see its previous height as a dashed line. Cell zero follows the last cell around the ring.':'The upper edge shows the measured height of each column. Periodic ends connect the last site to the first.')+'</p><h3>Time and scale</h3><p>Experiments open after 32 simulated steps. Reset returns to the initial profile. One step is '+(sim.model==='terrace'?'one simultaneous update of all sites.':'one attempted update per site on average.')+' Lengths and heights use model units. A change in playback speed changes only how fast the clock runs.</p><h3>Research</h3><p>'+sourceLink(m.ref)+'</p>'+(sim.model==='traffic'?'<p>'+sourceLink('fluid')+'</p><p>'+sourceLink('road')+'</p>':''));break;}
   case 'sources':menu(false);dialog('Research library',library());break;
   case 'expand':{const open=$('viewport').classList.toggle('expanded');b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'Exit expanded simulation':'Expand simulation');b.innerHTML=icon(open?'close':'expand',17);document.body.classList.toggle('has-expanded',open);sceneDirty=true;break;}
   case 'close':$('dialog').close();break;
   case 'export':download();break;
   case 'ensemble':startComparison();break;
   case 'seed':{const input=$('seed');if(input.value===''||!input.reportValidity())return;seed=Number(input.value);running=false;initialize(sim.model);notify('Starting profile restored with seed '+seed);break;}
 }
});
$('backdrop').onclick=()=>menu(false);
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('viewport').classList.contains('expanded'))document.querySelector('[data-action="expand"]').click();menu(false);}});
$('size').onchange=()=>{running=false;initialize(sim.model);notify('System size changed. The experiment is ready.');};
$('speed').oninput=e=>{range(e.target);$('speed-out').textContent=speeds[Number(e.target.value)]+'×';};
for(const id of ['trace','show-window'])$(id).onchange=()=>{sceneDirty=true;};
function changeWindow(){
 windowLength=Number($('window-size').value);start=Number($('window-start').value);$('show-window').checked=true;
 $('quick-length').value=windowLength;range($('quick-length'));range($('window-start'));range($('window-size'));sceneDirty=true;refresh();
}
$('quick-length').oninput=()=>{$('window-size').value=$('quick-length').value;changeWindow();};
$('window-size').oninput=changeWindow;$('window-start').oninput=changeWindow;
$('landscape').onclick=e=>{if(!$('show-window').checked)return;const b=e.target.getBoundingClientRect();$('window-start').value=Math.floor((e.clientX-b.left)/b.width*sim.length);changeWindow();};
buildCharts();
for(let i=0;i<cards.length;i++)for(const id of ['from','to'])$(id+'-'+i).oninput=()=>{cards[i].manual=true;refresh();};
followLocation(true);window.addEventListener('hashchange',()=>followLocation());
new ResizeObserver(()=>{sceneDirty=tabDirty=true;if(comparison)renderComparison();}).observe($('main'));
function loop(now){
 const dt=last?Math.min((now-last)/1000,.075):0;last=now;
 if(subject==='interfaces'&&!document.hidden&&page!=='guide'&&!$('dialog').open){
   if(running){
     const factor=speeds[Number($('speed').value)],drops=sim.model==='snow'||sim.model==='ballistic'||sim.model==='traffic';
     clock+=dt*factor;carry+=dt*factor*(drops?1.5:4)*(drops?sim.length:1);
     const k=Math.floor(carry);
     if(k>0){if(drops)sim.advanceDrops(k);else sim.step(k);carry-=k;tabDirty=true;}
     sceneDirty=true;
   }
   if(page==='studio'&&sceneDirty){
     if(probe!==null)showProbe(probe);
     const options={outline:$('trace').checked,window:$('show-window').checked,length:windowLength,start,probe};
     if(sim.model==='traffic')trafficMap.draw(sim,options);else paintScene($('landscape'),sim,options,clock);
     sceneDirty=false;
   }
   if(tabDirty&&now-lastStats>440){refresh();lastStats=now;}
 }
 requestAnimationFrame(loop);
}
document.fonts.ready.then(()=>{tabDirty=sceneDirty=true;});
window.addEventListener('load',()=>{sceneDirty=true;});
requestAnimationFrame(loop);
