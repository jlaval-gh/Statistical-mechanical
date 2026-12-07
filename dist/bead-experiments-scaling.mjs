// Fit a probability mass function on every integer in [lo, hi], including empty bins.
function powerLaw(tau, lo, hi) {
  // Anchor at the larger endpoint weight to keep the normalization in floating-point range.
  const anchor = tau >= 0 ? lo : hi;
  const weights = Array.from({length:hi-lo+1}, (_,i) => Math.exp(-tau*Math.log((lo+i)/anchor)));
  const sum = weights.reduce((total, weight) => total+weight, 0);
  return weights.map(weight => weight/sum);
}

function exponent(events, logSum, lo, hi) {
  if (!events) return null;
  const mean = logSum/events;
  const modelMean = tau => powerLaw(tau,lo,hi).reduce((sum,p,i) => sum+p*Math.log(lo+i), 0);
  let lower = -64, upper = 64;
  if (mean >= modelMean(lower) || mean <= modelMean(upper)) return null;
  for (let i=0; i<45; i++) {
    const middle = (lower+upper)/2;
    if (modelMean(middle) > mean) lower=middle;
    else upper=middle;
  }
  return (lower+upper)/2;
}

export function analyzeSizes(rows, count, lo, hi) {
  const bins = Array(count).fill(0);
  const packings = new Map();
  const validWindow = Number.isInteger(lo) && Number.isInteger(hi) && lo>=1 && hi<count && lo<hi;
  let events = 0, logSum = 0;
  for (const row of rows) {
    if (row.count!==count || row.group!=='all') continue;
    bins[row.moved]++;
    const seed = packings.get(row.seed) ?? {events:0, logSum:0};
    packings.set(row.seed,seed);
    if (validWindow && row.moved>=lo && row.moved<=hi) {
      events++; seed.events++;
      const logSize = Math.log(row.moved);
      logSum+=logSize; seed.logSum+=logSize;
    }
  }
  const total = bins.reduce((sum,n)=>sum+n,0);
  const participating = [...packings.values()].filter(seed=>seed.events>0);
  const sizes = bins.map((n,s)=>n && s>=lo && s<=hi ? s : 0).filter(Boolean);
  const data = {bins,total,positive:total-bins[0],packings:packings.size,events,
    occupied:sizes.length, contributing:participating.length, lo,hi,fit:null};
  if (!validWindow) return {...data,reason:'Choose integer cutoffs from 1 to '+(count-1)+' with the upper cutoff above the lower one.'};
  if (participating.length<4 || events<50 || sizes.length<5 || sizes.at(-1)<3*sizes[0]) {
    return {...data,reason:'A fit needs 4 independent packings contributing within the window, 50 pulls in that window and 5 occupied sizes spanning at least a factor of 3. Choose 6 packings per size or widen the window.'};
  }
  const tau = exponent(events,logSum,lo,hi);
  // Delete whole packings. Several pulls from the same initial state share its contact network.
  const leaveOneOut = [...packings.values()].map(seed=>exponent(events-seed.events,logSum-seed.logSum,lo,hi));
  if (tau===null || leaveOneOut.includes(null)) return {...data,reason:'The data in this window give an unstable fit when a packing is left out.'};
  const k = leaveOneOut.length;
  const meanTau = leaveOneOut.reduce((sum,t)=>sum+t,0)/k;
  const se = Math.sqrt((k-1)/k*leaveOneOut.reduce((sum,t)=>sum+(t-meanTau)**2,0));
  const mass = powerLaw(tau,lo,hi);
  let difference=0, ks=0;
  for (let i=0;i<mass.length;i++) {
    difference+=bins[lo+i]/events-mass[i];
    ks=Math.max(ks,Math.abs(difference));
  }
  return {...data,fit:{tau,se,ks,mass}};
}

function drawDistribution(svg,data) {
  if (!data || !svg.clientWidth) return;
  const {bins,positive,events,lo,fit}=data;
  if (!positive) { svg.replaceChildren();svg.style.height='0';return; }
  const width=svg.clientWidth, height=196, left=45, right=width-16, top=20, bottom=153;
  const largest=bins.length-1;
  const ticks=Array.from({length:Math.ceil(Math.log10(largest))+1},(_,i)=>[1,2,5].map(k=>k*10**i)).flat().filter(v=>v<=largest);
  const x=s=>left+(right-left)*Math.log(s)/Math.log(largest);
  const measured=bins.map(n=>n/positive);
  const fitted=fit?.mass.map(p=>p*events/positive) ?? [];
  const lowPower=Math.floor(Math.log10(Math.min(...measured.slice(1).filter(p=>p>0),...fitted)));
  const y=p=>top+(bottom-top)*Math.log10(p)/Math.min(-1,lowPower);
  svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.style.height=height+'px';
  let image='';
  for (let i=0;i>=Math.min(-1,lowPower);i--) {
    const p=10**i;
    image+=`<path d="M${left} ${y(p)}H${right}" stroke="#dae3e2"/><text x="${left-6}" y="${y(p)+4}" text-anchor="end">10<tspan dy="-4" font-size="9">${i}</tspan></text>`;
  }
  for (const s of ticks) image+=`<text x="${x(s)}" y="${bottom+17}" text-anchor="middle">${s}</text>`;
  if(fit) image+=`<polyline fill="none" stroke="#a44b2d" stroke-width="2" points="${fitted.map((p,i)=>x(lo+i)+','+y(p)).join(' ')}"/>`;
  for(let s=1;s<bins.length;s++) if(bins[s]) image+=`<circle cx="${x(s)}" cy="${y(measured[s])}" r="3.3" fill="#28796f"><title>${s} moved · ${bins[s]} pulls · ${(100*measured[s]).toFixed(1)}% of positive pulls</title></circle>`;
  svg.innerHTML=image+`<text x="${(left+right)/2}" y="${height-3}" text-anchor="middle">Rearrangement size S (beads moved)</text>`;
}

export function mountSizeAnalysis(host) {
  host.innerHTML=`<h3>Rearrangement size distribution</h3>
    <p>Use the number of surviving beads that moved, S, as an avalanche-size proxy. The points show the probability of each size among pulls with S &gt; 0. Both axes use logarithmic scales.</p>
    <div class="bx-controls"><label>Beads per tray<select data-size="tray"></select></label>
    <label>Minimum S<input data-size="lo" type="number" min="1" step="1" value="2"></label>
    <label>Maximum S<input data-size="hi" type="number" min="2" step="1"></label></div>
    <p data-size="counts"></p><p data-size="fit" aria-live="polite"></p>
    <svg data-size="plot" role="img" aria-label="Probability of each positive rearrangement size and fitted power law when available"></svg>
    <details><summary>How the exponent is estimated</summary><p>For one tray size and the selected integer window, fit P(S) ∝ S<sup>−τ</sup> by maximum likelihood. The model sums over every integer between the two cutoffs, including sizes with zero observations. The line shows the fitted probabilities scaled to the fraction of positive pulls inside the window. The error is one jackknife standard error obtained by leaving out each entire packing. D is the largest difference between the empirical and fitted cumulative probabilities in the window.</p><p>Change the cutoffs and repeat the census at other tray sizes to see how stable τ is. Establishing a critical exponent also requires locating a critical regime and testing finite-size scaling and alternative distributions.</p></details>`;
  const el=Object.fromEntries([...host.querySelectorAll('[data-size]')].map(e=>[e.dataset.size,e]));
  let rows=[], data=null, previousCount=0;
  function update() {
    const count=Number(el.tray.value);
    if (!count) return;
    if (count!==previousCount) {
      el.lo.value=2;el.hi.value=count-1;
      el.lo.max=count-2;el.hi.max=count-1;previousCount=count;
    }
    data=analyzeSizes(rows,count,el.lo.valueAsNumber,el.hi.valueAsNumber);
    const {bins,total,packings,events,occupied,contributing,fit}=data;
    el.counts.textContent=`${bins[0]} of ${total} pulls moved zero beads. The fit window contains ${events} pulls at ${occupied} distinct sizes from ${contributing} of ${packings} packings.`;
    el.fit.textContent=fit?`τ = ${fit.tau.toFixed(2)} ± ${fit.se.toFixed(2)} (one packing-level SE) · D = ${fit.ks.toFixed(3)}.`:data.reason;
    drawDistribution(el.plot,data);
  }
  el.tray.onchange=el.lo.oninput=el.hi.oninput=update;
  return {
    setRows(nextRows) {
      rows=nextRows;
      const counts=[...new Set(rows.map(row=>row.count))];
      const selection=el.tray.value;
      el.tray.replaceChildren(...counts.map(count=>new Option(count,count)));
      if (counts.includes(Number(selection)))el.tray.value=selection;
      if (!counts.length) {previousCount=0;data=null;return;}
      update();
    },
    redraw(){drawDistribution(el.plot,data);}
  };
}
