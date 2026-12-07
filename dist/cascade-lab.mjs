import {BranchingCascade, MannaPile, branchingPresets} from './cascade-models.mjs';
import {drawNetwork, drawPile} from './cascade-views.mjs';
import {mountCascadeExperiments} from './cascade-experiments.mjs';
import {icon} from './icons.mjs';
import {sourceLink} from './guide.mjs';

const subjects = {
  branching: {
    title:'Branching networks', intro:'Follow a service interruption through a bridge or drainage tree, one generation at a time.',
    figure:'Service dependency tree', icon:'branches',
    guide:[
      ['Read the structure','In the bridge schematic, a pier supports groups of beams that serve deck segments. In the drainage schematic, tributaries depend on a shared outlet. Read either diagram from the common dependency at the bottom toward the terminal services at the top. The links represent service dependencies. Structural stresses, hydraulic flows and rerouting require other models.'],
      ['Measure fragility','Start at the root and follow the double-ringed frontier. Each affected node independently passes its interruption to each of b children with probability m/b. Record how often the last generation is reached and what fraction of terminal services is affected. Repeat with the same depth, then compare a different branching ratio m or geometry.'],
      ['Find the critical point','The mean number of affected children per affected parent is m. In an unlimited tree, cascades die out almost surely at m ≤ 1. Above 1 there is a positive probability of continuing indefinitely. A finite structure always stops. Measure survival to a fixed depth and repeat at increasing depths to distinguish these regimes.'],
      ['Estimate the avalanche exponents','At m = 1 a finite-variance branching process predicts size density proportional to s⁻³ᐟ², duration density proportional to T⁻² and mean size at fixed duration proportional to T². Size and duration survival curves have different slopes from the corresponding densities. Compare both structures, vary fit endpoints and inspect how many events reach the depth limit.']
    ], refs:['branching','branchsize']
  },
  soc: {
    title:'Self-organized criticality', intro:'Add grains slowly and follow the avalanches that carry them to the open boundary.',
    figure:'Stochastic sandpile', icon:'pile',
    guide:[
      ['Separate the two clocks','One drive adds a grain to a randomly chosen site. Let every unstable site topple once per parallel wave until the grid is stable, then drive again. Each toppling releases two grains in independently chosen directions. A grain leaving the square is lost.'],
      ['Trace one avalanche','Size S counts all topplings, area A counts distinct toppled sites and duration T counts parallel waves. One site can topple repeatedly. An addition to an empty site has S = T = A = 0. The outlined square marks the most recent addition.'],
      ['From a transient to a driven steady state','Start from an empty lattice and watch the grain density build up. The warmed start discards four additions per site on average. Over many subsequent additions, compare cumulative grains lost with grains added. In a statistically steady state the two rates balance even though individual avalanches differ greatly in size.'],
      ['Compare finite sizes','Use separate realizations of several lattice sizes. Compare the size, duration and area distributions and the way their cutoffs move with L. A larger system can sustain larger events. Change the fit range and seed to see which conclusions survive the finite observation window.'],
      ['Connect to traffic','Laval’s traffic study examines jam-size scaling in a kinematic-wave model. Here avalanches consist of topplings on a two-dimensional lattice. The traffic interface in Growing interfaces measures fluctuations in cumulative vehicle counts. To compare exponents across these examples, specify the event, observable and spatial dimension in each.']
    ], refs:['manna','socTraffic','traffic']
  }
};

const options=(list,selected)=>list.map(([v,label])=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+label+'</option>').join('');
const field=(id,label,choices,value)=>'<label>'+label+'<select id="c-'+id+'">'+options(choices,value)+'</select></label>';
const legend=(color,label,cls='')=>'<span><i class="'+cls+'" style="--key:'+color+'"></i>'+label+'</span>';

function labMarkup(def,branching) {
  const settings=branching
    ? field('preset','Structure',Object.entries(branchingPresets).map(([k,v])=>[k,v.name]),'bridge')+
      field('mean','Branching ratio, m',[[0,'0 · isolated root'],[0.6,'0.6 · subcritical'],[0.85,'0.85 · subcritical'],[1,'1.0 · critical'],[1.15,'1.15 · supercritical'],[1.6,'1.6 · supercritical'],[2,'2.0 · supercritical']],1)
    : field('start','Initial pile',[['warm','After warm-up'],['empty','Empty lattice']],'warm');
  const length=branching?field('depth','Tree depth',[[2,'2 levels'],[3,'3 levels'],[4,'4 levels'],[5,'5 levels']],4):field('length','Lattice size',[[8,'8 × 8'],[16,'16 × 16'],[24,'24 × 24'],[32,'32 × 32']],16);
  const keys=branching?legend('#a1c6c7','In service')+legend('#ffe076','Active frontier','key-ring')+legend('#f89a5b','Affected'):legend('#28515a','Empty')+legend('#79c2b4','1 grain')+legend('#ffd16a','2 grains')+legend('#fb9161','3+ grains');
  const prop=branching?['Generation','Affected nodes','Terminals affected']:['Grains on grid','Topplings this drive','Waves this drive'];
  const guide=def.guide.map(([name,body],i)=>'<details '+(i===0?'open':'')+'><summary>'+name+'</summary><p>'+body+'</p></details>').join('');
  return `<section id="c-studio"><div class="intro"><div><h1>${def.title}</h1><p class="cascade-page-copy">${def.intro}</p></div></div>
    <div class="cascade-grid"><figure class="panel cascade-figure"><div class="panel-title"><div><span class="head-icon">${icon(def.icon)}</span><h2>${def.figure}</h2></div><span class="status" id="c-status"></span></div>
    <div class="diagram">${branching?'<svg role="img" id="c-image"></svg>':'<canvas role="img" id="c-image"></canvas>'}</div><div class="cascade-key">${keys}</div>
    <dl class="cascade-values">${prop.map((v,i)=>'<div><dt>'+v+'</dt><dd id="c-value-'+i+'">0</dd></div>').join('')}</dl></figure>
    <section class="panel cascade-settings"><div class="panel-title"><div><span class="head-icon">${icon('sliders')}</span><h2>Simulation controls</h2></div></div>
    <div class="cascade-fields">${settings}<div class="pair">${length}<label>Seed<input id="c-seed" type="number" value="13" min="0" max="4294967295" step="1" required></label></div>
    <div class="cascade-actions"><button type="button" class="primary" id="c-play"></button><button type="button" class="secondary" id="c-step"></button></div><button type="button" class="restart" id="c-reset">Restart from seed</button></div></section></div>
    <p class="cascade-instruction" id="c-caption"></p></section><div id="c-experiments"></div>
    <section id="c-guide" hidden><div class="intro"><div><h1>${def.title}</h1><p>Field guide</p></div></div><div class="panel cascade-guide">${guide}<details><summary>Research</summary>${def.refs.map(id=>'<p>'+sourceLink(id)+'</p>').join('')}</details></div></section>`;
}

export function createCascadeLab(root, subject) {
  const def=subjects[subject], branching=subject==='branching';
  root.innerHTML=labMarkup(def,branching);
  const el=id=>root.querySelector('#c-'+id);
  let page='studio',timer=null,simulation,removeExperiments;
  function render() {
    const s=simulation, playing=timer!==null;
    el('play').innerHTML=icon(playing?'pause':'play',15)+(playing?'Pause':branching&&s.done?'Next cascade':branching?'Run cascade':'Run pile');
    el('step').textContent=branching?(s.done?'New root':'Step generation'):(s.active.length?'Step wave':'Add grain');
    const status=branching?(s.done?'Complete':playing?'Running':'Paused'):(s.active.length?'Relaxing':'Stable');
    el('status').textContent=status; el('status').classList.toggle('paused',!playing);
    if (branching) {
      drawNetwork(el('image'),s);
      const object=s.preset==='bridge'?'deck segments':'catchments';
      const direction=s.preset==='bridge'?'support service from a pier to the deck':'loss of drainage service from an outlet toward its tributaries';
      el('caption').textContent='Follow '+direction+' from bottom to top. Each dependent node is affected with probability '+(s.mean/s.children).toFixed(2)+'. '+s.terminalCount+' of '+s.leafCount+' '+object+' affected.';
    } else {
      drawPile(el('image'),s);
      el('caption').textContent='The white outline marks the latest grain. '+s.added.toLocaleString()+' grains added − '+s.lost.toLocaleString()+' lost = '+s.mass+' on the grid. The current drive has toppled '+(s.event?.area??0)+' distinct sites.';
    }
    const values=branching?[s.generation,s.size,s.terminalCount+' / '+s.leafCount]:[s.mass,s.event?.size??0,s.event?.duration??0];
    values.forEach((v,i)=>el('value-'+i).textContent=v);
  }
  function stop() {
    if(timer!==null){clearInterval(timer);timer=null;}
  }
  function reset() {
    stop();
    if(!el('seed').reportValidity()){if(simulation)render();return;}
    const seed=Number(el('seed').value);
    if(branching) simulation=new BranchingCascade({preset:el('preset').value,mean:+el('mean').value,depth:+el('depth').value,seed});
    else{
      simulation=new MannaPile(+el('length').value,seed);
      if(el('start').value==='warm')simulation.warmup();
    }
    render();
  }
  function tick() {
    if(branching) {
      if(simulation.done)simulation.reset();else simulation.step();
      if(simulation.done)stop();
    } else if(simulation.active.length) simulation.step(); else simulation.drive();
    render();
  }
  function mountExperiments() {
    removeExperiments?.();
    removeExperiments=mountCascadeExperiments(el('experiments'),{subject,preset:branching?el('preset').value:undefined});
  }
  el('step').onclick=()=>{stop();tick();};
  el('play').onclick=()=>{
    if(timer!==null){stop();render();return;}
    if(branching&&simulation.done)simulation.reset();
    timer=setInterval(()=>{if(!document.hidden&&!document.querySelector('dialog[open]'))tick();},branching?700:200);
    tick();
  };
  el('reset').onclick=reset;
  for(const input of root.querySelectorAll('.cascade-fields select,.cascade-fields input'))input.onchange=()=>{reset();if(input===el('preset'))mountExperiments();};
  reset();
  mountExperiments();
  const resize=new ResizeObserver(()=>{if(page==='studio'&&!branching)drawPile(el('image'),simulation);});
  resize.observe(el('image'));
  return {
    view(next) {
      page=next;el('studio').hidden=page!=='studio';el('experiments').hidden=page==='guide';el('guide').hidden=page!=='guide';
      if(page!=='studio')stop();
      render();
    },
    destroy() {stop();resize.disconnect();removeExperiments?.();root.replaceChildren();}
  };
}
