import {attrs, cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Button — renders <button>, or <a> when `href` is given.
 *
 * variant  'primary' | 'secondary' | 'ghost' | 'danger' | 'link'
 * size     'sm' | 'md'
 * states   hover · active · focus-visible · disabled · loading (aria-busy, spinner) · pressed (aria-pressed, toggles)
 *
 * Button({label: '저장', variant: 'primary', icon: 'download', block: true, attrs: {'data-action': 'save'}})
 */
export function Button({label, variant = 'secondary', size = 'md', icon, iconAfter, iconOnly = false, href, download,
  type = 'button', disabled = false, loading = false, pressed, block = false, className, attrs: extra = {}} = {}) {
  const iconSize = size === 'sm' ? 16 : 18;
  const leading = loading ? '<span class="ui-button__spinner" aria-hidden="true"></span>' : icon ? Icon(icon, {size: iconSize}) : '';
  const content = `${leading}${iconOnly ? '' : `<span class="ui-button__label">${escape(label)}</span>`}${iconAfter ? Icon(iconAfter, {size: iconSize}) : ''}`;
  const common = {
    class: cx('ui-button', `ui-button--${variant}`, `ui-button--${size}`, iconOnly && 'ui-button--icon', block && 'ui-button--block', className),
    'aria-label': iconOnly ? label : undefined,
    title: iconOnly ? label : undefined,
    'aria-busy': loading ? 'true' : undefined,
    ...extra,
  };
  if (href !== undefined) {
    return `<a${attrs({...common, href: disabled ? undefined : href, download, 'aria-disabled': disabled ? 'true' : undefined, role: disabled ? 'link' : undefined})}>${content}</a>`;
  }
  return `<button${attrs({...common, type, disabled: disabled || loading, 'aria-pressed': pressed === undefined ? undefined : String(Boolean(pressed))})}>${content}</button>`;
}

/** Toggle the loading state of a mounted button without re-rendering it. */
export function setButtonLoading(button, loading, label) {
  if (!button) return;
  button.disabled = loading;
  button.toggleAttribute('aria-busy', loading);
  const spinner = button.querySelector('.ui-button__spinner');
  if (loading && !spinner) button.insertAdjacentHTML('afterbegin', '<span class="ui-button__spinner" aria-hidden="true"></span>');
  if (!loading) spinner?.remove();
  button.querySelector('.ui-icon')?.toggleAttribute('hidden', loading);
  if (label) button.querySelector('.ui-button__label').textContent = label;
}
