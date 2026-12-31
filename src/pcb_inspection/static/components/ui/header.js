import {cx, escape} from './html.js';

/**
 * Header — page title row: title + description on the left; filters and actions on the right.
 *
 * variant  'default' (large dashboard title) | 'compact' (sub pages)
 * filters  trusted markup (DateRange, Select …) — sits before the actions
 * actions  trusted markup (Buttons); the primary action goes last
 */
export function Header({title, description, filters = '', actions = '', variant = 'default', className} = {}) {
  return `<div class="${cx('ui-header', `ui-header--${variant}`, className)}">
    <div class="ui-header__text"><h1>${escape(title)}</h1>${description ? `<p>${escape(description)}</p>` : ''}</div>
    ${filters || actions ? `<div class="ui-header__tools">${filters ? `<div class="ui-header__filters">${filters}</div>` : ''}${actions ? `<div class="ui-header__actions">${actions}</div>` : ''}</div>` : ''}
  </div>`;
}
