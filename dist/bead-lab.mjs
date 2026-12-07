import {mountBeadView} from './bead-view.mjs';
import {mountDiscOptics} from './bead-optics.mjs';
import {mountHopper} from './bead-hopper.mjs';
import {mountBeadShear} from './bead-shear.mjs';
import {mountBeadExperiments} from './bead-experiments.mjs';
import {pullCriteria} from './bead-packing.mjs';
import {sourceLink} from './guide.mjs';
import {icon} from './icons.mjs';

const video='https://www.youtube.com/watch?v=FaxbxdI64UM';
const modes={game:'Removal game',probe:'Point load',optics:'Single-disc squeeze',hopper:'Funnel arch',shear:'Shear and dilation'};
const introductions={
  game:'Which bead can you remove? Switch between ordinary light and polarizing glasses to find the force chains in a compressed tray.',
  probe:'Push on one spot and follow the extra load through the contacts between neighboring beads.',
  optics:'Squeeze a single disc between two polarizers to see how contact forces produce the patterns in the tray.',
  hopper:'Can grains block an opening wider than any one of them? Release the beads and look for an arch at the outlet.',
  shear:'Slide densely packed grains sideways to see how a shear layer opens space for water in wet sand.'
};
const initialConfig={count:48,width:8,mix:.45,seed:11,pressure:1};

function guideMarkup(){
  return `<div class="intro"><div><h1>Force chains in granular matter</h1><p>Field guide</p></div></div>
  <article class="panel bb-guide"><h2>Which bead would you pull?</h2>
  <p>When a piston presses on a tray of two-size rubber discs, some contacts take much more force than others. A loose bead surrounded by loaded neighbors can be pulled free. A heavily loaded bead can also have a second path around it. The game asks you to read the pattern and then test your choice.</p>
  <h3>Play a matched pair</h3><p>Select a bead and pull it in ordinary light. Undo the pull, put on the polarizing glasses and choose again. The tray returns to the exact same packing. A repeated pull on the same bead gives the same result.</p>
  <details><summary>Two pulls to try on the opening tray</summary><p>Start with 48 beads, tray width 8, 45% large beads, seed 11 and pressure 1.00. Pick bead 39, pull it, then undo. Try bead 3. Compare the number of neighbors that move and the distance the piston travels. These bead numbers refer only to this initial packing.</p></details>
  <h3>Read the backbone</h3><p>In polarized light, patterns inside a disc reflect the directions and magnitudes of its contact forces. Turn on <strong>Trace backbone</strong> to follow strong paths from the piston to the floor. Weak contacts beside these paths can brace them against buckling. Trace the changes after a successful pull.</p>
  <h3>Why bridges and hoppers can stand</h3><p>A masonry arch carries compression toward its supports. In a hopper, grains can build their own arch across an opening wider than any single grain. In <strong>Funnel arch</strong>, release the beads through a narrow opening. Once flow stops, widen the opening and watch the same grains drain.</p>
  <h3>Other experiments from the film</h3><p>In <strong>Single-disc squeeze</strong>, rotate the analyzer at zero load, then squeeze the disc. Increasing load brings successive bright and dark bands through the same point. In <strong>Point load</strong>, push a rounded probe into the side of the packed tray. Follow the contacts that brighten as the grains transmit the extra load.</p>
  <p>In <strong>Shear and dilation</strong>, slide one close-packed block over another. Follow a single upper grain as it climbs over its neighbor, opening extra pore space beneath it. The displayed pore fraction is the void area in a repeating cell between the two sliding rows. The film relates this effect to water disappearing from the surface beside a footprint in wet sand.</p>
  <details><summary>What the simulation measures</summary><p>The game uses deformable, frictionless circular discs in two dimensions. Overlapping discs repel in proportion to overlap. A force-controlled piston follows the packing as it rearranges. The solver relaxes the contacts after each change. The animation shows successive configurations during relaxation.</p>
  <p>Bead load sums the magnitudes of its contact forces. The overlay finds descending piston-to-floor paths by their weakest contact and retains paths carrying at least 70% of the strongest such bottleneck. Removing a bead is always a new mechanics calculation.</p>
  <p>A bead counts as moved after a displacement of at least ${pullCriteria.displacement} small diameters. The game calls a pull a collapse when at least ${Math.round(100*pullCriteria.fraction)}% of the remaining beads move that far. These are game thresholds. The workbench reports the underlying measurements so you can apply a different criterion.</p>
  <p>The tray fringes visualize computed contact loads with an illustrative optical scale. The single-disc experiment uses an ideal diametrically loaded disc and linear polarizers. The hopper includes gravity, inelastic contacts and frictional damping. Its bright links use the relative contact corrections in a simulation step.</p></details>
  <h3>Watch the experiments</h3><p><a href="${video}" target="_blank" rel="noopener">Steve Mould · We Can See Forces Now ↗</a> · <a href="${video}&amp;t=116s" target="_blank" rel="noopener">One disc</a> · <a href="${video}&amp;t=500s" target="_blank" rel="noopener">Side supports and point loading</a> · <a href="${video}&amp;t=536s" target="_blank" rel="noopener">Funnel arch</a> · <a href="${video}&amp;t=627s" target="_blank" rel="noopener">Shearing grains</a></p><p>${sourceLink('granularOptics')}</p></article>`;
}

function trayMarkup(){
  return `<div class="bb-apparatus"><section class="panel bb-instrument">
    <div class="bb-heading"><h2>Compression tray</h2><div class="bb-optical-controls"><div class="bb-light-choice" role="group" aria-label="View the packing">
    <button type="button" data-light="off" aria-pressed="false">Ordinary light</button><button type="button" data-light="on" aria-pressed="true">Polarizing glasses</button></div>
    <label class="bb-check"><input type="checkbox" data-bb="backbone">Trace backbone</label></div></div>
    <div data-bb="tray"></div>
    <div class="bb-tray-foot"><span data-bb="tray-state" aria-live="polite"></span><label class="bb-check" data-bb="traces-control" hidden><input type="checkbox" data-bb="traces">Show last displacement</label></div>
    <p class="bb-trace-key" data-bb="trace-key" hidden>Arrows show displacements of at least ${pullCriteria.displacement} diameters. The × marks the removed bead.</p></section>
    <section class="panel bb-controls"><div data-bb="game-controls"><h2>Pull a bead</h2><p>Select a disc in the tray. How many can you lift out before the packing collapses?</p>
    <label>Choose bead<select data-bb="pick" aria-label="Choose bead"></select></label>
    <label>Your prediction<select data-bb="predict"><option value="">Play without a prediction</option><option value="hold">The packing holds</option><option value="fall">The packing collapses</option></select></label>
    <div class="bb-actions"><button type="button" class="primary" data-bb="pull">Pull selected bead</button><button type="button" class="secondary" data-bb="undo">Undo</button></div></div>
    <div data-bb="round-panel" class="bb-round"><div><span>Beads in tray</span><strong data-bb="remaining">—</strong></div><div><span>Successful pulls</span><strong data-bb="score">0</strong></div>
    <div class="bb-verdict"><span>Last pull</span><strong data-bb="verdict" role="status">Choose a bead to start.</strong></div><button type="button" class="secondary" data-bb="replay">${icon('reset',15)}Replay packing</button></div>
    <div data-bb="probe-controls" hidden><h2>Push on one spot</h2><p>A rounded probe enters from the left while the piston keeps pressing. Watch how contacts carry a local load into the packing.</p>
    <label>Probe height from top <output data-bb="position-out">50%</output><input type="range" data-bb="position" min=".15" max=".85" step=".05" value=".5"></label>
    <label>Probe depth <output data-bb="depth-out">0.00 diameters</output><input type="range" data-bb="depth" min="0" max="1" step=".05" value="0"></label>
    <div class="bb-actions"><button class="primary" type="button" data-bb="push">Push probe</button><button type="button" class="secondary" data-bb="retract">Retract</button></div></div>
    <div class="bb-pressure"><label>Applied pressure <output data-bb="pressure-out">1.00</output><input type="range" aria-label="Applied pressure" data-bb="pressure" min="0" max="2.5" step=".05" value="1"></label>
    <p>Top piston · relative load per unit width</p></div></section></div>`;
}

function setupMarkup(){
  return `<section class="panel bb-setup"><h2>Packing settings</h2><form data-bb="setup"><label>Bead count<input name="count" type="number" min="12" max="112" value="48" step="1" required></label>
    <label>Tray width <small>(small diameters)</small><input name="width" type="number" min="5" max="12" value="8" step=".25" required></label>
    <label>Large beads <small>(%)</small><input name="mix" type="number" min="0" max="100" value="45" step="1" required></label>
    <label>Packing seed<input name="seed" type="number" min="0" max="4294967295" value="11" step="1" required></label>
    <button class="secondary" type="submit">Build packing</button><button class="secondary" type="button" data-bb="shuffle">New seed</button></form>
    <p>Count, tray width and the two-size mixture set the initial packing. The seed lets you rebuild it for a comparison.</p></section>`;
}

export function createBeadLab(root){
  root.innerHTML=`<div class="bb-lab"><div data-bb="intro" class="intro"><div><h1>Branching networks</h1><p data-bb="lead"></p></div><a class="bb-video" href="${video}" target="_blank" rel="noopener">${icon('play',14)}Watch the experiment</a></div>
    <section data-bb="studio"><div class="bb-modes" role="group" aria-label="Granular experiment">${Object.entries(modes).map(([id,name])=>'<button type="button" data-mode="'+id+'">'+name+'</button>').join('')}</div>
    <div data-bb="tray-lab">${trayMarkup()}</div><div data-bb="optics" hidden></div><div data-bb="hopper" hidden></div><div data-bb="shear" hidden></div>
    <p data-bb="notice" class="bb-notice" role="status"></p><div data-bb="setup-wrap">${setupMarkup()}</div>
    <div class="bb-analysis-link"><a href="#analysis/branching">Compare removals across packings →</a></div></section>
    <section data-bb="analysis" hidden></section><section data-bb="guide" hidden>${guideMarkup()}</section></div>`;
  const get=key=>root.querySelector('[data-bb="'+key+'"]');
  let config={...initialConfig},packing=null,initial=null,selected=null,score=0,gameOver=false,history=[];
  let page,mode='game',glasses=true,worker=null,animating=false,destroyed=false;
  let optics=null,hopper=null,bench=null;
  const readSettings=()=>({...config});
  const beforePull=()=>mode==='game'&&get('traces').checked&&!worker&&!animating?history.at(-1)?.packing:null;
  const viewOptions=()=>({glasses,backbone:glasses&&get('backbone').checked,selectedId:selected,locked:!!worker||animating,previousPacking:beforePull()});
  const tray=mountBeadView(get('tray'),{onSelect:selectBead});
  const verdict=message=>{get('verdict').textContent=message;};
  function selectBead(id){
    if(worker||animating||!packing)return;
    selected=id;get('pick').value=id==null?'':String(id);update();
  }
  function update(){
    const busy=!!worker||animating,blocked=busy||!packing;
    get('pull').disabled=blocked||selected===null||gameOver||packing?.beads.length<2;
    get('pick').disabled=get('predict').disabled=blocked||gameOver;
    get('undo').disabled=busy||!history.length;
    get('pressure').disabled=get('push').disabled=get('depth').disabled=get('position').disabled=blocked;
    get('retract').disabled=blocked||!packing?.probe;
    get('backbone').disabled=!glasses||busy;
    get('traces-control').hidden=mode!=='game'||!history.length;
    get('traces').disabled=busy;get('trace-key').hidden=!beforePull();
    for(const b of root.querySelectorAll('[data-light]')){b.disabled=busy;b.setAttribute('aria-pressed',String((b.dataset.light==='on')===glasses));}
    get('remaining').textContent=packing?.beads.length??'—';get('score').textContent=score;
    if(packing&&!animating)tray.render(packing,viewOptions());
    if(!busy)get('tray-state').textContent=gameOver?'Round finished':packing?.probe?'Point load applied':config.pressure===0?'Piston released':'Under compression';
  }
  function picker(){
    get('pick').innerHTML='<option value="">Select a bead</option>'+packing.beads.map(b=>'<option value="'+b.id+'">Bead '+(b.id+1)+'</option>').join('');
    get('pick').value=selected===null?'':String(selected);
  }
  function stopMotion(){
    if(worker){worker.terminate();worker=null;}animating=false;
    if(packing)tray.render(packing,viewOptions());
  }
  function solve(data,ready){
    stopMotion();get('notice').textContent='';
    const active=new Worker(new URL('./bead-studio-worker.mjs',import.meta.url),{type:'module'});
    worker=active;get('tray-state').textContent=data.action==='build'?'Packing the tray…':'Solving contacts…';update();
    function end(){active.terminate();if(worker===active)worker=null;}
    function fail(message){end();get('notice').textContent='Tray calculation stopped. '+message;update();}
    active.onerror=()=>fail('Build the packing to try again.');
    active.onmessage=({data:reply})=>{
      if(worker!==active||destroyed)return;
      if(reply.error){fail(reply.error);return;}
      end();packing=reply.packing;ready(reply);
      picker();
      if(reply.frames?.length>1&&page==='studio'&&['probe','game'].includes(mode)){
        animating=true;get('tray-state').textContent='Settling…';update();
        tray.animate(reply.frames,{...viewOptions(),locked:false,onComplete(){animating=false;update();}});
      }else update();
    };
    active.postMessage({...data,frames:matchMedia('(prefers-reduced-motion: reduce)').matches?0:20});
  }
  function cleanRound(){
    selected=null;score=0;gameOver=false;history=[];get('traces').checked=false;
    get('depth').value=0;get('position').value=.5;rangeLabels();verdict('Choose a bead to start.');
  }
  function setConfigUI(){
    const form=get('setup');
    for(const k of ['count','width','seed'])form.elements[k].value=config[k];
    form.elements.mix.value=Math.round(100*config.mix);
    get('pressure').value=config.pressure;rangeLabels();
  }
  function build(next){
    cleanRound();config=next;setConfigUI();bench?.refresh();hopper?.reset();
    solve({action:'build',config},()=>{initial=packing;});
  }
  function replay(){
    if(!initial||worker){build({...config});return;}
    stopMotion();packing=initial;config={...initial.config};cleanRound();setConfigUI();picker();update();bench?.refresh();
    get('notice').textContent='Initial arrangement restored.';
  }
  function changeLoad(data){
    if(!packing||worker||animating)return;
    solve({...data,packing},()=>{
      config={...packing.config};setConfigUI();history=[];selected=null;bench?.refresh();
      if(data.action==='probe'){get('depth').value=data.depth;get('position').value=data.position;rangeLabels();}
      get('notice').textContent='The packing has relaxed under the new load.';
    });
  }
  function pull(){
    if(get('pull').disabled)return;
    const saved={packing,selected,score,gameOver,verdict:get('verdict').textContent};
    const prediction=get('predict').value;
    solve({action:'pull',packing,id:selected},({result:r})=>{
      history.push(saved);selected=null;gameOver=r.collapse||packing.beads.length===1;
      if(!r.collapse)score++;
      const feedback=prediction?(prediction===(r.collapse?'fall':'hold')?' Prediction matched.':' Prediction missed.'):'';
      verdict((r.collapse?'Collapse':'Packing held')+' · '+r.moved+' of '+r.total+' beads moved.'+feedback);
      get('notice').textContent='Bead '+(r.beadId+1)+(r.onBackbone?' was on':' was outside')+' the traced backbone before removal. Largest displacement '+r.maxDisplacement.toFixed(2)+' diameters. Piston travel '+r.pistonTravel.toFixed(2)+' diameters.';
    });
  }
  function undo(){
    if(!history.length||worker||animating)return;
    const old=history.pop();({packing,selected,score,gameOver}=old);verdict(old.verdict);
    picker();update();get('notice').textContent='Pull undone. The same beads and contact forces are back in place.';
  }
  function rangeLabels(){
    get('pressure-out').value=(+get('pressure').value).toFixed(2);
    get('depth-out').value=(+get('depth').value).toFixed(2)+' diameters';
    get('position-out').value=Math.round(100*get('position').value)+'%';
    for(const input of [get('pressure'),get('depth'),get('position')])input.style.setProperty('--progress',100*(input.value-input.min)/(input.max-input.min)+'%');
  }
  function setMode(id){
    mode=id;hopper?.pause();
    get('lead').textContent=introductions[id];
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    const trayMode=mode==='game'||mode==='probe';get('tray-lab').hidden=!trayMode;
    get('game-controls').hidden=mode!=='game';get('round-panel').hidden=mode!=='game';
    get('probe-controls').hidden=mode!=='probe';get('optics').hidden=mode!=='optics';get('hopper').hidden=mode!=='hopper';
    get('shear').hidden=mode!=='shear';
    get('setup-wrap').hidden=mode==='optics'||mode==='shear';get('notice').textContent='';
    if(mode==='optics'){optics??=mountDiscOptics(get('optics'));optics.refresh();}
    if(mode==='hopper'){hopper??=mountHopper(get('hopper'),readSettings);hopper.refresh();}
    if(mode==='shear'&&!get('shear').firstChild)mountBeadShear(get('shear'));
    if(trayMode&&packing&&!worker){animating=false;update();}
  }
  for(const b of root.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
  for(const b of root.querySelectorAll('[data-light]'))b.onclick=()=>{glasses=b.dataset.light==='on';update();};
  get('backbone').onchange=update;
  get('traces').onchange=update;
  get('pick').onchange=e=>selectBead(e.target.value===''?null:+e.target.value);
  get('pull').onclick=pull;get('undo').onclick=undo;get('replay').onclick=replay;
  for(const name of ['pressure','depth','position'])get(name).oninput=rangeLabels;
  get('pressure').onchange=()=>changeLoad({action:'press',pressure:+get('pressure').value});
  get('push').onclick=()=>{
    if(+get('depth').value===0)get('depth').value=.5;
    rangeLabels();changeLoad({action:'probe',depth:+get('depth').value,position:+get('position').value});
  };
  get('retract').onclick=()=>changeLoad({action:'probe',depth:0,position:+get('position').value});
  get('setup').onsubmit=e=>{
    e.preventDefault();const f=e.currentTarget.elements;
    build({count:+f.count.value,width:+f.width.value,mix:+f.mix.value/100,seed:+f.seed.value,pressure:config.pressure});
  };
  get('shuffle').onclick=()=>{const form=get('setup');form.elements.seed.value=crypto.getRandomValues(new Uint32Array(1))[0];form.requestSubmit();};
  rangeLabels();
  return {
    view(id){
      page=id;get('studio').hidden=id!=='studio';get('analysis').hidden=id!=='analysis';get('guide').hidden=id!=='guide';get('intro').hidden=id==='guide';
      if(id==='analysis')get('lead').textContent='Test which contacts predict a collapse by repeating removals from identical packings.';
      if(id==='studio'){setMode(mode);if(!packing&&!worker)build(config);}
      else{hopper?.pause();if(id==='analysis'){bench??=mountBeadExperiments(get('analysis'),readSettings);bench.refresh();}}
    },
    destroy(){destroyed=true;stopMotion();tray.destroy();optics?.destroy();hopper?.destroy();bench?.destroy();root.replaceChildren();}
  };
}
