// A cell spans the upstream and downstream detector. h[i] belongs to the
// downstream detector, so the slope across cell i encodes its occupancy.
export function trafficWindow(sim, first, count) {
  return Array.from({length: Math.min(count, sim.length)}, (_, offset) => {
    const i = (first + offset) % sim.length;
    return {
      site: i, car: sim.carIds[i], left: sim.h[(i + sim.length - 1) % sim.length],
      right: sim.h[i], crossed: sim.hopped[(i + 1) % sim.length]
    };
  });
}

export function advanceOneHop(sim) {
  // The periodic, half-filled exclusion model always has an eligible car.
  let site;
  do { site = sim.advanceDrops(1); } while (site < 0);
  const next = (site + 1) % sim.length;
  return {site, next, car: sim.carIds[next], before: sim.h[site] - 1, after: sim.h[site]};
}

export function mountTrafficMap(root, invalidate) {
  const canvas = root.querySelector('canvas');
  const firstControl = root.querySelector('[data-map-first]');
  const spanControl = root.querySelector('[data-map-span]');
  const info = root.querySelector('[data-map-info]');
  const stepResult = root.querySelector('[data-map-result]');
  let first = 0, count = 16, n = 0, probe = null, hop = null;
  const left = 45, right = 15;
  const carColors = ['#a5dfca', '#ecc493', '#c1bde5', '#8ecada', '#e2ac99'];

  function pan(value) {
    first = (value + n) % n;
    firstControl.value = first;
  }
  function locate(site) {
    if ((site - first + n) % n >= count) pan(site - Math.floor(count / 2));
  }
  function clearHop() {
    hop = null;
    stepResult.textContent = '';
  }
  function selectCell(event) {
    const rect = canvas.getBoundingClientRect();
    const offset = Math.floor((event.clientX - rect.left - left) / (rect.width - left - right) * count);
    probe = offset >= 0 && offset < count ? (first + offset) % n : null;
    invalidate();
  }
  canvas.addEventListener('pointermove', selectCell);
  canvas.addEventListener('pointerdown', selectCell);
  canvas.addEventListener('pointerleave', () => { probe = null; invalidate(); });
  canvas.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    probe = ((probe ?? first) + (event.key === 'ArrowRight' ? 1 : -1) + n) % n;
    locate(probe);
    invalidate();
  });
  firstControl.addEventListener('input', () => {
    if (firstControl.value === '' || !firstControl.validity.valid) return;
    first = firstControl.valueAsNumber;
    probe = null;
    invalidate();
  });
  firstControl.addEventListener('change', () => { firstControl.value = first; });
  spanControl.addEventListener('change', () => {
    count = spanControl.value === 'all' ? n : Number(spanControl.value);
    probe = null;
    invalidate();
  });

  function draw(sim, options) {
    const ctx = canvas.getContext('2d');
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(width * dpr), ph = Math.round(height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw; canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '13px "Instrument Sans", sans-serif';
    ctx.lineJoin = 'round';
    const cells = trafficWindow(sim, first, count);
    const dx = (width - left - right) / count, x = j => left + j * dx;
    const roadY = 46, plotTop = 95, bottom = height - 28;
    let lo = cells[0].left, hi = lo;
    for (const cell of cells) {
      lo = Math.min(lo, cell.right); hi = Math.max(hi, cell.right);
      if (cell.site === hop?.site) lo = Math.min(lo, hop.before);
    }
    lo = Math.floor(lo) - 1; hi = Math.max(Math.ceil(hi) + 1, lo + 4);
    const y = v => bottom - (v - lo) / (hi - lo) * (bottom - plotTop);
    const now = sim.time + sim.partial / n;
    const target = probe ?? hop?.site;
    const labelStride = Math.max(1, 2 ** Math.ceil(Math.log2(35 / dx)));

    ctx.textAlign = 'left'; ctx.fillStyle = '#d7e6e7';
    ctx.fillText('Road cells   →', left, 19);
    ctx.fillText('Height (counts)', left, plotTop - 8);
    ctx.fillStyle = '#243e4c';
    ctx.fillRect(left, roadY - 14, count * dx, 28);
    if (options.window) {
      ctx.fillStyle = '#f7c56a29';
      cells.forEach((cell, j) => {
        if ((cell.site - options.start + n) % n < options.length)
          ctx.fillRect(x(j), roadY - 14, dx, bottom - roadY + 14);
      });
    }
    function line(x1, y1, x2, y2, color, weight = 1) {
      ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = weight;
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.textAlign = 'right';
    const tick = Math.max(1, Math.ceil((hi - lo) / 5));
    for (let value = Math.ceil(lo / tick) * tick; value <= hi; value += tick) {
      line(left, y(value), x(count), y(value), '#49616f');
      ctx.fillStyle = '#cad9dc'; ctx.fillText(String(value), left - 8, y(value) + 4);
    }
    const marker = cells.findIndex(cell => cell.site === target);
    if (marker >= 0) {
      ctx.fillStyle = '#d5e8e51a'; ctx.fillRect(x(marker), roadY - 14, dx, bottom - roadY + 14);
    }
    cells.forEach((cell, j) => {
      const X = x(j), mid = X + dx / 2;
      if (dx >= 10 || j % labelStride === 0 || cell.site === 0) {
        line(X, roadY - 14, X, roadY + 15, '#70848b');
        line(X, plotTop, X, bottom, '#3a515f');
      }
      if (j % labelStride === 0) {
        ctx.textAlign = 'center'; ctx.fillStyle = '#e1e9ea';
        ctx.fillText(String(cell.site), mid, bottom + 17);
      }
      if (cell.car || hop?.site === cell.site) {
        const w = Math.min(44, dx * .8), h = Math.min(15, Math.max(7, w * .5));
        ctx.beginPath(); ctx.roundRect(mid - w / 2, roadY - h / 2, w, h, Math.min(w / 4, h / 3));
        if (cell.car) {
          ctx.fillStyle = carColors[cell.car % carColors.length]; ctx.fill();
        } else {
          ctx.strokeStyle = '#ffc268'; ctx.lineWidth = 1.3;
          ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
        }
        if (cell.car && w > 11) {
          ctx.fillStyle = '#28586a';
          ctx.fillRect(mid - w * .24, roadY - h * .37, w * .16, h * .74);
          ctx.fillRect(mid + w * .12, roadY - h * .37, w * .15, h * .74);
        }
      }
      if (options.outline) {
        line(X, y(cell.left), x(j + 1), y(cell.right), cell.car ? '#97ebce' : '#a8bed5', dx > 4 ? 2.6 : 1);
      }
      const recent = cell.crossed >= 0 && now - cell.crossed <= .38;
      if (hop?.site === cell.site || (dx >= 5 && recent)) {
        const detector = x(j + 1);
        line(detector, roadY + 14, detector, roadY + 19, '#ffc268', 2);
        if (options.outline) {
          ctx.fillStyle = '#ffc268';
          ctx.beginPath(); ctx.arc(detector, y(cell.right), dx >= 5 ? 3.3 : 1.7, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    if (hop && options.outline) {
      const j = cells.findIndex(cell => cell.site === hop.site);
      if (j !== -1) {
        const detector = x(j + 1), prev = y(hop.before), curr = y(hop.after);
        ctx.setLineDash([4, 3]);
        line(x(j), y(cells[j].left), detector, prev, '#ffc268', 1.5);
        if (j + 1 < count) line(detector, prev, x(j + 2), y(cells[j + 1].right), '#ffc268', 1.5);
        ctx.setLineDash([]);
        line(detector, prev, detector, curr, '#ffc268', 2);
      }
    }
    const selected = cells[marker];
    info.textContent = selected
      ? 'Cell ' + selected.site + ' · ' + (selected.car ? 'car ' + selected.car : 'empty') +
        ' · h(left) = ' + selected.left + ' · h(right) = ' + selected.right
      : 'Cell ' + first + ' to ' + cells.at(-1).site + ' of ' + n + ' · Road position (cells)';
  }
  return {
    configure(sim) {
      root.hidden = sim.model !== 'traffic';
      if (root.hidden) return;
      n = sim.length;
      count = spanControl.value === 'all' ? n : Number(spanControl.value);
      pan(0); firstControl.max = n - 1;
      probe = null; clearHop();
    },
    showHop(event) {
      hop = event; probe = null;
      const offset = (hop.site - first + n) % n;
      if (offset >= count - 1) pan(hop.site - Math.floor(count / 2));
      stepResult.textContent = 'Car ' + hop.car + ' moved from cell ' + hop.site + ' to ' + hop.next +
        '. Detector ' + hop.site + ' rose from ' + hop.before + ' to ' + hop.after + ' counts.';
    },
    clearHop, draw
  };
}
