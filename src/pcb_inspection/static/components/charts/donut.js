import {escape} from '../ui/html.js';

/**
 * Donut — part-to-whole for ≤ 6 slices (the caller folds the tail into "기타").
 * segments [{key, label, value, color}] · color follows the entity, never its rank.
 * Each slice is focusable and carries data-tip-* for the shared tooltip; the legend table beside it holds every value.
 */
export function Donut({segments, centerLabel, centerValue, centerUnit = '', size = 208, thickness = 30, label}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const visible = segments.filter(segment => segment.value > 0);
  const gap = visible.length > 1 ? 2 : 0;
  let offset = 0;
  const arcs = visible.map(segment => {
    const length = segment.value / total * circumference;
    const dash = Math.max(length - gap, .5);
    const share = `${(segment.value / total * 100).toFixed(1)}%`;
    const arc = `<circle class="chart-donut__slice" cx="${center}" cy="${center}" r="${radius}" stroke="${segment.color}" stroke-width="${thickness}"
      stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${center} ${center})"
      tabindex="0" aria-label="${escape(`${segment.label} ${segment.value}건 (${share})`)}" data-tip-title="${escape(segment.label)}" data-tip-value="${escape(`${segment.value}건 · ${share}`)}"></circle>`;
    offset += length;
    return arc;
  }).join('');
  return `<div class="chart-donut" style="width:${size / 16}rem;height:${size / 16}rem">
    <svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" role="group" aria-label="${escape(label)}">
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--color-surface-sunken)" stroke-width="${thickness}"></circle>${arcs}
    </svg>
    <div class="chart-donut__center"><span>${escape(centerLabel)}</span><strong>${escape(centerValue)}<small>${escape(centerUnit)}</small></strong></div>
  </div>`;
}
