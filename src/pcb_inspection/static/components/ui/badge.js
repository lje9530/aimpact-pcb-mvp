import {attrs, cx, escape} from './html.js';

/**
 * Badge — a non-interactive status label.
 *
 * variant  'ok' (정상) | 'ng' (불량) | 'wait' (재검토·대기) | 'info' (진행 상태) | 'neutral'
 * size     'sm' | 'md'
 * dot      leading dot so state never reads by color alone in dense tables
 */
export function Badge({label, variant = 'neutral', size = 'md', dot = false, title, className} = {}) {
  return `<span${attrs({class: cx('ui-badge', `ui-badge--${variant}`, `ui-badge--${size}`, className), title})}>${dot ? '<i class="ui-badge__dot" aria-hidden="true"></i>' : ''}${escape(label)}</span>`;
}
