import {attrs, cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Chip — a small toggle button carrying a label and an optional value (e.g. "단락 92%").
 *
 * tone    'neutral' | 'detect' (orange, matches the detection boxes on the image)
 * states  hover · pressed (aria-pressed) · disabled · focus-visible
 */
export function Chip({label, value, icon, tone = 'neutral', pressed, disabled = false, className, attrs: extra = {}} = {}) {
  return `<button${attrs({type: 'button', class: cx('ui-chip', `ui-chip--${tone}`, className), 'aria-pressed': pressed === undefined ? undefined : String(Boolean(pressed)), disabled, ...extra})}>${icon ? Icon(icon, {size: 15}) : ''}<b>${escape(label)}</b>${value === undefined ? '' : `<span>${escape(value)}</span>`}</button>`;
}

/**
 * Choice — a radio/checkbox styled as a selectable tile. The native input stays in the DOM (visually hidden) for forms and keyboard use.
 *
 * type     'radio' | 'checkbox'
 * variant  'tile' (large, 정상/불량) | 'chip' (compact, 불량유형)
 * tone     'primary' | 'ok' | 'ng' — the checked color
 * states   hover · checked · focus-visible · disabled
 */
export function Choice({type = 'checkbox', name, value, label, checked = false, required = false, disabled = false, variant = 'chip', tone = 'primary'} = {}) {
  return `<label class="${cx('ui-choice', `ui-choice--${variant}`, `ui-choice--${tone}`)}"><input${attrs({type, name, value, checked, required, disabled})}><span>${escape(label)}</span></label>`;
}
