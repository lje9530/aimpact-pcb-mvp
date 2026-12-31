import {attrs, cx} from './html.js';

/**
 * Switch — an on/off setting. A real checkbox with role="switch" underneath, so forms and keyboards work.
 * The visible name lives next to it (e.g. a settings row); `label` is what screen readers announce.
 *
 * size    'md' | 'sm'
 * states  on (checked) · off · hover · focus-visible · disabled
 */
export function Switch({id, name, checked = false, disabled = false, label, size = 'md', className, attrs: extra = {}} = {}) {
  return `<label class="${cx('ui-switch', `ui-switch--${size}`, className)}"><input${attrs({type: 'checkbox', role: 'switch', id, name, checked, disabled, 'aria-label': label, ...extra})}>`
    + '<span class="ui-switch__track" aria-hidden="true"><span class="ui-switch__thumb"></span></span></label>';
}
