import {cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * EmptyState — the single way to say "nothing here".
 *
 * variant  'block' (centered, with icon — panels) | 'inline' (one muted line — lists) | 'row' (a <tr> — tables; pass colspan)
 */
export function EmptyState({message, variant = 'block', icon = 'inbox', colspan = 1, className} = {}) {
  if (variant === 'row') return `<tr class="ui-empty-row"><td colspan="${colspan}">${escape(message)}</td></tr>`;
  if (variant === 'inline') return `<p class="${cx('ui-empty', 'ui-empty--inline', className)}">${escape(message)}</p>`;
  return `<div class="${cx('ui-empty', 'ui-empty--block', className)}">${Icon(icon, {size: 26})}<p>${escape(message)}</p></div>`;
}
