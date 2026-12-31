import {attrs, cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Field — label + control + hint. Wrapping <label> keeps the label clickable without ids.
 *
 * layout  'stack' (label above) | 'inline' (label left, control right)
 * flags   required (adds *) · optional (adds "선택")
 * states  (on the control) hover · focus · disabled · invalid (aria-invalid)
 */
export function Field({label, control, hint, hintHtml, required = false, optional = false, layout = 'stack', className, as = 'label'} = {}) {
  const marker = required ? '<span class="ui-field__required" aria-hidden="true">*</span>' : optional ? '<span class="ui-field__optional">선택</span>' : '';
  return `<${as} class="${cx('ui-field', `ui-field--${layout}`, className)}"><span class="ui-field__label">${escape(label)}${marker}</span>${control}${hintHtml ?? (hint ? `<small class="ui-field__hint">${escape(hint)}</small>` : '')}</${as}>`;
}

export function Input({type = 'text', invalid = false, size = 'md', className, ...rest} = {}) {
  return `<input${attrs({type, class: cx('ui-control', `ui-control--${size}`, className), 'aria-invalid': invalid ? 'true' : undefined, ...rest})}>`;
}

export function Textarea({value = '', invalid = false, className, ...rest} = {}) {
  return `<textarea${attrs({class: cx('ui-control', 'ui-control--textarea', className), 'aria-invalid': invalid ? 'true' : undefined, ...rest})}>${escape(value)}</textarea>`;
}

/** Select({options: [{value, label}], value, placeholder}) */
export function Select({options = [], value = '', placeholder, size = 'md', invalid = false, className, ...rest} = {}) {
  const list = (placeholder === undefined ? [] : [{value: '', label: placeholder}]).concat(options);
  return `<span class="ui-select ui-select--${size}"><select${attrs({class: cx('ui-control', `ui-control--${size}`, className), 'aria-invalid': invalid ? 'true' : undefined, ...rest})}>${list.map(option =>
    `<option${attrs({value: option.value, selected: String(option.value) === String(value)})}>${escape(option.label)}</option>`).join('')}</select>${Icon('chevron-down', {size: 16})}</span>`;
}

/** Checkbox with its label on the right. */
export function Checkbox({label, ...rest} = {}) {
  return `<label class="ui-checkbox"><input${attrs({type: 'checkbox', ...rest})}><span>${escape(label)}</span></label>`;
}

/** DateRange — two native date inputs in one control (시작 ~ 종료); each keeps the browser's own date picker. */
export function DateRange({name = 'range', start = '', end = '', min, max, size = 'md', label = '조회 기간'} = {}) {
  return `<div class="ui-daterange ui-daterange--${size}" role="group" aria-label="${escape(label)}">
    <input${attrs({type: 'date', 'data-range': `${name}-start`, value: start, min, max, 'aria-label': '시작일'})}>
    <span aria-hidden="true">~</span>
    <input${attrs({type: 'date', 'data-range': `${name}-end`, value: end, min, max, 'aria-label': '종료일'})}>
  </div>`;
}
