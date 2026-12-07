import {makeTrialPlan, summarizePulls, summarizeCensus, trialsCsv} from './bead-experiments-data.mjs';
import {mountSizeAnalysis} from './bead-experiments-scaling.mjs';

import {pullCriteria} from './bead-packing.mjs';

const pct = value => (100 * value).toFixed(1) + '%';
const num = value => Number(value.toPrecision(3)).toString();

function drawPairs(svg, rows) {
  if (!rows.length || !svg.clientWidth) return;
  const width = Math.max(240, svg.clientWidth), left = 69, right = width-20;
  const pairs = [];
  for (let i = 0; i < rows.length; i += 2) pairs.push({low:rows[i],high:rows[i+1]});
  const height = 41 + pairs.length*24;
  const x = fraction => left + (right-left)*fraction;
  svg.setAttribute('viewBox', '0 0 '+width+' '+height);
  svg.style.height=height+'px';
  let image = '<text x="0" y="13">N / pair</text>';
  let localPair=0;
  for (const tick of [0,.25,.5,.75,1]) {
    image += `<path d="M${x(tick)} 18V${height-10}" stroke="#dce6e3"/>
      <text x="${x(tick)}" y="13" text-anchor="middle">${tick*100}%</text>`;
  }
  for (const [i,{low,high}] of pairs.entries()) {
    if(i===0 || low.count!==pairs[i-1].low.count)localPair=0;
    localPair++;
    const y=31+i*24, a=x(low.fraction), b=x(high.fraction);
    image += `<text x="0" y="${y+4}">${low.count} / ${localPair}</text>
      <line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="#7f9691"/>
      <circle cx="${a}" cy="${y}" r="5.1" fill="white" stroke="#217e74" stroke-width="2"><title>Lowest load, seed ${low.seed}, ${pct(low.fraction)} moved</title></circle>
      <path d="M${b} ${y-3.8}l3.8 3.8 -3.8 3.8 -3.8 -3.8z" fill="#b15231"><title>Highest load, seed ${high.seed}, ${pct(high.fraction)} moved</title></path>`;
  }
  svg.innerHTML=image;
}

function drawCensus(svg, rows) {
  if (!rows.length || !svg.clientWidth) return;
  const width=Math.max(240,svg.clientWidth), height=215, left=43, right=width-18, top=18, bottom=168;
  const maxLoad=Math.max(1,...rows.map(r=>r.load));
  const x=force=>left+(right-left)*force/maxLoad, y=f=>bottom-(bottom-top)*f;
  svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.style.height=height+'px';
  let image='';
  for(const f of [0,.25,.5,.75,1])image+=`<path d="M${left} ${y(f)}H${right}" stroke="#dce6e3"/><text x="${left-5}" y="${y(f)+4}" text-anchor="end">${100*f}%</text>`;
  const thresholdY=y(pullCriteria.fraction);
  image+=`<path d="M${left} ${thresholdY}H${right}" stroke="#7f9691" stroke-dasharray="4 3"/>`;
  for(const f of [0,.25,.5,.75,1])image+=`<text x="${x(f*maxLoad)}" y="${bottom+18}" text-anchor="middle">${num(f*maxLoad)}</text>`;
  image+=`<text x="${(left+right)/2}" y="${height-4}" text-anchor="middle">Bead load before removal (model units)</text>`;
  for(const r of rows){
    const px=x(r.load),py=y(r.fraction);
    const title='<title>Bead #'+r.beadNumber+', seed '+r.seed+', '+pct(r.fraction)+' moved</title>';
    image+=r.onBackbone
      ? `<path d="M${px} ${py-3.4}l3.4 3.4 -3.4 3.4 -3.4 -3.4z" fill="#b15231" opacity=".78">${title}</path>`
      : `<circle cx="${px}" cy="${py}" r="3.2" fill="white" stroke="#217e74" opacity=".78">${title}</circle>`;
  }
  svg.innerHTML=image;
}

function downloadRows(rows) {
  const url=URL.createObjectURL(new Blob([trialsCsv(rows)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url; a.download='force-chain-pulls-seed-'+rows[0].seed+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function mountBeadExperiments(host, getSettings) {
  const css=new URL('./bead-experiments.css', import.meta.url).href;
  if(!Array.from(document.styleSheets).some(s=>s.href===css)) {
    const link=document.createElement('link');link.rel='stylesheet';link.href=css;document.head.append(link);
  }
  const section=document.createElement('section');
  section.className='bead-experiments panel';
  section.innerHTML=`<h2>Bead removal experiments</h2>
    <p>Does removing a bead on the force backbone cause more of the tray to move? Restore the initial packing before every pull to test the effect of each bead.</p>
    <div class="bx-controls"><label>Removals<select data-bx="protocol"><option value="pair">Lowest and highest load</option><option value="census">Every bead independently</option></select></label><label>Tray sizes<select data-bx="sizes"><option value="current">Current tray</option><option value="series">27, 48 and 75 beads</option></select></label>
    <label>Packings per size<select data-bx="repeats"><option>1</option><option>3</option><option>6</option></select></label>
    <button class="primary" data-bx="run">Run paired pulls</button></div>
    <p class="bx-config" data-bx="recipe"></p>
    <p role="status" data-bx="status" hidden></p>
    <div data-bx="results" hidden>
      <h3>Fraction of remaining beads that moved</h3><div class="bx-legend" data-bx="legend"></div>
      <svg data-bx="chart" role="img" aria-label="Paired moved fractions by initial bead count and packing number"></svg>
      <div class="bx-tables"><table><caption>Outcomes by tray size</caption><thead><tr><th>Beads</th><th>Removed bead</th><th>Mean moved</th><th>Collapses / pulls</th></tr></thead><tbody data-bx="summary"></tbody></table></div>
      <details><summary>Inspect individual pulls</summary>
      <div class="bx-tables"><table><thead><tr><th>Beads</th><th>Seed</th><th>Removed bead</th><th>Load</th><th>Moved</th><th>Collapse</th></tr></thead><tbody data-bx="records"></tbody></table></div></details>
      <button class="secondary bx-export" data-bx="export">Download trials CSV</button>
      <section class="bx-scaling" data-bx="scaling" hidden></section>
    </div>
    <details><summary>Measurement protocol</summary><p>Each trial starts from a fresh packing using the studio settings and seed, before any game moves. Load is measured before the pull, with ties broken by bead ID. The packing relaxes under the same pressure after each pull. A bead counts as moved if its center shifts by at least ${pullCriteria.displacement} small-bead diameters. If ${100*pullCriteria.fraction}% or more of the remaining beads move, the trial counts as a collapse. The dashed line in the all-bead plot marks that cutoff.</p><p>The three-size experiment uses widths of 6, 8 and 10 small-bead diameters and holds the ratio of bead count to squared tray width fixed. The same seed sequence is used at each size. An all-bead census probes many beads in one configuration. New seeds give independent initial packings. Compare individual outcomes and repeat with other seeds before interpreting a size trend.</p></details>`;
  host.append(section);
  const el=Object.fromEntries([...section.querySelectorAll('[data-bx]')].map(e=>[e.dataset.bx,e]));
  const scaling=mountSizeAnalysis(el.scaling);
  let rows=[], worker=null, plan=[], recipeKey='', completed=0;
  const census=()=>el.protocol.value==='census';
  function drawChart() { if(census())drawCensus(el.chart,rows);else drawPairs(el.chart,rows); }
  function stop() {
    if(worker) worker.terminate();
    worker=null; el.run.textContent=census()?'Test every bead':'Run paired pulls'; el.protocol.disabled=el.sizes.disabled=el.repeats.disabled=false;
  }
  function status(text) { el.status.hidden=!text; el.status.textContent=text; }
  function render() {
    el.results.hidden=!rows.length;
    el.scaling.hidden=!census() || !rows.length;
    scaling.setRows(census()?rows:[]);
    if (!rows.length) return;
    drawChart();
    el.legend.innerHTML=census()?'<span>○ Off backbone</span><span>◆ On backbone</span>':'<span>○ Lowest load</span><span>◆ Highest load</span>';
    el.chart.setAttribute('aria-label',census()?'Moved fraction versus initial bead load, with on- and off-backbone pulls':'Paired moved fractions by bead count and packing number');
    if(census())el.summary.innerHTML=summarizeCensus(rows).map(g=>
      `<tr><td>${g.count}</td><td>${g.onBackbone?'On backbone':'Off backbone'}</td><td>${pct(g.movedFraction/g.pulls)}</td><td>${g.collapses} / ${g.pulls}</td></tr>`).join('');
    else el.summary.innerHTML=summarizePulls(rows).map(g=>['low','high'].map(group=>
      `<tr><td>${g.count}</td><td>${group==='low'?'Lowest load':'Highest load'}</td><td>${pct(g[group+'Mean'])}</td><td>${g[group+'Collapses']} / ${g.pairs}</td></tr>`).join('')).join('');
    el.records.innerHTML=rows.map(row=>`<tr><td>${row.count}</td><td>${row.seed}</td><td>#${row.beadNumber} · ${census()?(row.onBackbone?'on':'off'):row.group}</td><td>${num(row.load)}</td><td>${row.moved} / ${row.total}</td><td>${row.collapse?'Yes':'No'}</td></tr>`).join('');
  }
  function refresh() {
    const settings=getSettings(), key=JSON.stringify([settings.count,settings.width,settings.pressure,settings.mix,settings.seed,el.protocol.value,el.sizes.value,el.repeats.value]);
    if(key===recipeKey)return;
    recipeKey=key;stop();rows=[];plan=makeTrialPlan(settings,el.sizes.value,+el.repeats.value);
    const summary=el.sizes.value==='current'?settings.count+' beads in a tray '+settings.width+' diameters wide':'27, 48 and 75 beads in three tray widths';
    el.recipe.textContent=summary+' · pressure '+num(settings.pressure)+' · first seed '+settings.seed+' · '+plan.reduce((n,p)=>n+(census()?p.count:2),0)+' pulls'+(census()?'. Choose 6 packings per size to estimate the rearrangement-size exponent.':'');
    status('');render();
  }
  el.protocol.onchange=el.sizes.onchange=el.repeats.onchange=refresh;
  el.run.onclick=()=>{
    if(worker){stop();status('Stopped after '+completed+' of '+plan.length+' packings.');return;}
    refresh(); rows=[];completed=0;render();el.protocol.disabled=el.sizes.disabled=el.repeats.disabled=true;
    el.run.textContent='Stop experiment';status('Preparing the first packing…');
    try {
      const active=new Worker(new URL('./bead-experiments-worker.mjs',import.meta.url),{type:'module'});
      worker=active;
      active.onmessage=({data})=>{
        if(active!==worker)return;
        if(data.type==='packing') {
          rows.push(...data.rows);completed++;render();status(completed+' of '+plan.length+' packings measured.');
        } else if(data.type==='done') {
          stop();status(rows.length+' pulls complete across '+plan.length+(plan.length===1?' packing.':' packings.'));
        } else if(data.type==='error'){stop(); status('Experiment stopped. '+data.message);}
      };
      active.onerror=()=>{if(active===worker){stop();status('Could not finish this packing. Run the experiment again to retry.');}};
      active.postMessage({plan,protocol:el.protocol.value});
    } catch(error){stop();status('Could not start the experiment. '+error.message);}
  };
  el.export.onclick=()=>{if(rows.length)downloadRows(rows);};
  const observer=new ResizeObserver(()=>{drawChart();scaling.redraw();});
  observer.observe(section);refresh();
  return {refresh, destroy(){stop();observer.disconnect();section.remove();}};
}
