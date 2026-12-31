import {attrs, cx, escape} from './html.js';

/**
 * Tabs — a single-choice toggle group (filters, view modes). Buttons carry aria-pressed.
 *
 * variant  'pill' (filled blue chip — list filters) | 'segment' (quiet, inside toolbars)
 * size     'sm' | 'md'
 * items    [{value, label, count?, disabled?, title?}]
 * states   hover · selected (aria-pressed) · disabled · focus-visible
 *
 * Clicks are handled by the caller: listen for [data-tab="<name>"] and read dataset.value.
 */
export function Tabs({name, items, value, variant = 'pill', size = 'md', label, className} = {}) {
  return `<div${attrs({class: cx('ui-tabs', `ui-tabs--${variant}`, `ui-tabs--${size}`, className), role: 'group', 'aria-label': label})}>${items.map(item =>
    `<button${attrs({type: 'button', class: 'ui-tabs__item', 'data-tab': name, 'data-value': item.value, 'aria-pressed': String(item.value === value), disabled: item.disabled, title: item.title})}>${escape(item.label)}${item.count === undefined ? '' : `<span class="ui-tabs__count">${escape(item.count)}</span>`}</button>`).join('')}</div>`;
}
