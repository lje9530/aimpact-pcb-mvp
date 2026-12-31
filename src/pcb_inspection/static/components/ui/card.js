import {attrs, cx} from './html.js';

/**
 * Card — the white surface every panel sits on.
 *
 * variant      'default' (bordered surface) | 'muted' (tinted, for nested summaries) | 'outline' (no fill)
 * padding      'none' | 'sm' | 'md' | 'lg'
 * interactive  renders <a> (href) or <button> with hover lift and focus ring
 * states       hover · focus-visible · selected (aria-pressed / aria-current) · disabled
 */
export function Card({body = '', variant = 'default', padding = 'md', href, interactive = false, selected, disabled = false,
  tag = 'div', className, attrs: extra = {}} = {}) {
  const classes = cx('ui-card', `ui-card--${variant}`, `ui-card--pad-${padding}`, (interactive || href) && 'ui-card--interactive', className);
  if (href) return `<a${attrs({class: classes, href, 'aria-current': selected ? 'true' : undefined, 'aria-disabled': disabled ? 'true' : undefined, ...extra})}>${body}</a>`;
  if (interactive) return `<button${attrs({type: 'button', class: classes, 'aria-pressed': selected === undefined ? undefined : String(Boolean(selected)), disabled, ...extra})}>${body}</button>`;
  return `<${tag}${attrs({class: classes, ...extra})}>${body}</${tag}>`;
}
