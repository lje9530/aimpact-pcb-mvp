import {escape} from '../ui/html.js';

const BASE_PAD = {top: 16, right: 18, bottom: 30, left: 38};

function niceStep(max) {
  const raw = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= raw);
  return Math.max(1, step);
}

/**
 * LineChart — counts over time on one y-axis. Measures its container, so call after mounting.
 * data {labels: ['11-16', …], series: [{key, label, color, values: [n…]}], caption,
 *       format?: value → tooltip text (default 'n건'), marker?: index of a highlighted x (e.g. the chosen threshold)}
 * Hover/keyboard: a crosshair snaps to the nearest day and one tooltip lists every series.
 */
export function mountLineChart(container, data) {
  const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  const PAD = Object.fromEntries(Object.entries(BASE_PAD).map(([key, value]) => [key, value * unit]));
  const width = Math.max(container.clientWidth, 280);
  const height = Math.max(container.clientHeight, 220);
  const {labels, series} = data;
  const format = data.format || (value => `${value}건`);
  const max = Math.max(0, ...series.flatMap(line => line.values));
  const ratio = max <= 1 && series.some(line => line.values.some(value => !Number.isInteger(value)));
  const step = ratio ? .25 : niceStep(max);
  const top = ratio ? 1 : Math.ceil(Math.max(max, 1) / step) * step;
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const x = index => PAD.left + (labels.length === 1 ? innerW / 2 : index * innerW / (labels.length - 1));
  const y = value => PAD.top + innerH - value / top * innerH;
  const ticks = Array.from({length: Math.round(top / step) + 1}, (_, index) => index * step);
  const tickText = tick => ratio ? `${Math.round(tick * 100)}%` : tick;
  const labelEvery = Math.ceil(labels.length / Math.max(2, Math.floor(innerW / (56 * unit))));

  const grid = ticks.map(tick => `<line x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(tick)}" y2="${y(tick)}" class="${tick === 0 ? 'chart-line__base' : 'chart-line__grid'}"/>
    <text x="${PAD.left - 8 * unit}" y="${y(tick)}" class="chart-line__tick" text-anchor="end" dominant-baseline="middle">${tickText(tick)}</text>`).join('');
  const xLabels = labels.map((label, index) => (index % labelEvery === 0 || index === labels.length - 1)
    ? `<text x="${x(index)}" y="${height - 8 * unit}" class="chart-line__tick" text-anchor="middle">${escape(label)}</text>` : '').join('');
  const lines = series.map(line => `<polyline fill="none" stroke="${line.color}" stroke-width="${2 * unit}" stroke-linejoin="round" stroke-linecap="round"
      points="${line.values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}"/>
    ${line.values.map((value, index) => `<circle cx="${x(index)}" cy="${y(value)}" r="${4 * unit}" fill="${line.color}" stroke="var(--color-surface)" stroke-width="${2 * unit}"/>`).join('')}`).join('');

  container.innerHTML = `<svg class="chart-line__svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      ${grid}${xLabels}${Number.isInteger(data.marker) && data.marker >= 0 ? `<line class="chart-line__marker" x1="${x(data.marker)}" x2="${x(data.marker)}" y1="${PAD.top}" y2="${PAD.top + innerH}"/><text class="chart-line__marker-label" x="${x(data.marker) + 6 * unit}" y="${PAD.top + 10 * unit}">선택</text>` : ''}<line class="chart-line__cross" y1="${PAD.top}" y2="${PAD.top + innerH}" x1="0" x2="0" hidden/>${lines}
    </svg>
    <div class="chart-line__hit" tabindex="0" role="img" aria-label="${escape(data.caption)} — 좌우 화살표로 날짜 이동" style="left:${PAD.left - 12 * unit}px;top:${PAD.top}px;width:${innerW + 24 * unit}px;height:${innerH}px"></div>
    <div class="chart-tooltip" hidden></div>
    <div class="sr-only"><table><caption>${escape(data.caption)}</caption><thead><tr><th>날짜</th>${series.map(line => `<th>${escape(line.label)}</th>`).join('')}</tr></thead>
      <tbody>${labels.map((label, index) => `<tr><th>${escape(label)}</th>${series.map(line => `<td>${escape(format(line.values[index]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  const hit = container.querySelector('.chart-line__hit');
  const cross = container.querySelector('.chart-line__cross');
  const tooltip = container.querySelector('.chart-tooltip');
  let current = labels.length - 1;
  const show = index => {
    current = index;
    cross.setAttribute('x1', x(index));
    cross.setAttribute('x2', x(index));
    cross.hidden = false;
    tooltip.replaceChildren();
    const title = document.createElement('div');
    title.className = 'chart-tooltip__title';
    title.textContent = labels[index];
    tooltip.append(title);
    for (const line of series) {
      const row = document.createElement('div');
      row.className = 'chart-tooltip__row';
      const key = document.createElement('i');
      key.style.background = line.color;
      const value = document.createElement('b');
      value.textContent = format(line.values[index]);
      const name = document.createElement('span');
      name.textContent = line.label;
      row.append(key, value, name);
      tooltip.append(row);
    }
    tooltip.hidden = false;
    const gap = 12 * unit;
    const left = x(index) + gap + tooltip.offsetWidth > width ? x(index) - tooltip.offsetWidth - gap : x(index) + gap;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${PAD.top}px`;
  };
  const hide = () => { cross.hidden = true; tooltip.hidden = true; };
  const nearest = clientX => {
    const box = hit.getBoundingClientRect();
    const offset = clientX - box.left - 12 * unit;
    return labels.length === 1 ? 0 : Math.min(labels.length - 1, Math.max(0, Math.round(offset / innerW * (labels.length - 1))));
  };
  hit.addEventListener('pointermove', event => show(nearest(event.clientX)));
  hit.addEventListener('pointerleave', hide);
  hit.addEventListener('focus', () => show(current));
  hit.addEventListener('blur', hide);
  hit.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { show(Math.max(0, current - 1)); event.preventDefault(); }
    if (event.key === 'ArrowRight') { show(Math.min(labels.length - 1, current + 1)); event.preventDefault(); }
  });
}

/** Legend with line keys (mirrors the mark), placed above the plot. */
export function LineLegend(series) {
  return `<ul class="chart-legend">${series.map(line => `<li><i class="chart-legend__line" style="background:${line.color}"></i>${escape(line.label)}</li>`).join('')}</ul>`;
}
