import {escape} from '../ui/html.js';

/**
 * BarList — ranked horizontal bars with the value and share printed beside each bar.
 * rows [{label, value, color, share?}] · ranked adds a 1..n column · max defaults to the largest value.
 */
export function BarList({rows, ranked = false, showShare = false, max, label}) {
  const top = Math.max(1, max ?? Math.max(0, ...rows.map(row => row.value)));
  return `<ol class="chart-bars${ranked ? ' chart-bars--ranked' : ''}${showShare ? ' chart-bars--share' : ''}" aria-label="${escape(label)}">${rows.map((row, index) => `
    <li>
      ${ranked ? `<span class="chart-bars__rank">${index + 1}</span>` : ''}
      <span class="chart-bars__label"><i style="background:${row.color}" aria-hidden="true"></i>${escape(row.label)}</span>
      <b class="chart-bars__value">${row.value}</b>
      <span class="chart-bars__track" aria-hidden="true"><i style="width:${row.value / top * 100}%;background:${row.color}"></i></span>
      ${showShare ? `<span class="chart-bars__share">${escape(row.share)}</span>` : ''}
    </li>`).join('')}</ol>`;
}
