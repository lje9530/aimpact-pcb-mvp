import {EmptyState} from './empty-state.js';
import {attrs, cx, escape} from './html.js';

/**
 * Table — scroll wrapper + header + rows. Rows are trusted <tr> markup built by the caller.
 *
 * variant   'default' | 'compact' (denser rows for dashboard cards)
 * columns   [{label, align: 'start'|'end', className}]
 * empty     message shown as an EmptyState row when rows is empty
 * minWidth  forces horizontal scroll below this width (px at the 16px base; scales with rem)
 * footer    trusted <tr> markup for a totals row
 */
export function Table({columns, rows = [], empty = '표시할 데이터가 없습니다.', variant = 'default', minWidth, caption, footer = '', bodyId, className} = {}) {
  const head = columns.map(column => `<th${attrs({scope: 'col', class: cx(column.align === 'end' && 'is-end', column.className)})}>${escape(column.label)}</th>`).join('');
  const body = rows.length ? rows.join('') : EmptyState({message: empty, variant: 'row', colspan: columns.length});
  return `<div class="${cx('ui-table', `ui-table--${variant}`, className)}"><table${attrs({style: minWidth ? `min-width:${minWidth / 16}rem` : undefined})}>
    ${caption ? `<caption class="sr-only">${escape(caption)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody${attrs({id: bodyId})}>${body}</tbody>${footer ? `<tfoot>${footer}</tfoot>` : ''}</table></div>`;
}
