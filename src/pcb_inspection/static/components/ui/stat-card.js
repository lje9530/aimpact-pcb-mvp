import {Card} from './card.js';
import {cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * StatCard — a KPI tile: icon, label, value + unit, sub line, delta.
 *
 * tone   'blue' | 'green' | 'red' | 'amber' | 'violet' | 'neutral' — colors the icon tile only; the value stays in ink
 * delta  {text: '12.4%', direction: 'up'|'down'|'flat', sentiment: 'good'|'bad'|'neutral', period: '전일 대비'}
 *        direction is drawn as ▲/▼/–, so the change never reads by color alone; text '—' means no comparison day
 * state  'ready' | 'loading'
 * href   makes the whole tile an interactive Card (hover/focus states from Card)
 * layout row (icon left) by default; stacks the icon on top by itself when the tile is narrower than 230px
 */
export function StatCard({label, value, unit, sub, icon, tone = 'neutral', delta, state = 'ready', href, className} = {}) {
  const arrow = delta?.text === '—' ? '' : {up: '▲', down: '▼', flat: '–'}[delta?.direction] || '';
  const deltaHtml = delta ? `<div class="ui-stat__delta"><span>${escape(delta.period || '전일 대비')}</span>
      <b class="ui-stat__change ui-stat__change--${delta.sentiment || 'neutral'}">${arrow ? `<span aria-hidden="true">${arrow}</span> ` : ''}${escape(delta.text)}</b></div>` : '';
  const body = `<div class="ui-stat__inner">${icon ? `<span class="ui-stat__icon ui-stat__icon--${tone}">${Icon(icon, {size: 24})}</span>` : ''}
    <div class="ui-stat__content">
      <span class="ui-stat__label">${escape(label)}</span>
      ${state === 'loading' ? '<span class="ui-stat__value ui-stat__value--loading" aria-hidden="true"></span>'
        : `<strong class="ui-stat__value">${escape(value)}${unit ? `<small>${escape(unit)}</small>` : ''}</strong>`}
      ${sub ? `<span class="ui-stat__sub">${escape(sub)}</span>` : ''}
      ${deltaHtml}
    </div></div>`;
  return Card({body, href, padding: 'md', className: cx('ui-stat', className), attrs: {'aria-busy': state === 'loading' ? 'true' : undefined}});
}
