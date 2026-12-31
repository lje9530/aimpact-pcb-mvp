import {attrs, cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Sidebar — brand, navigation, system status, profile.
 *
 * items   [{id, label, icon, href?, action?, disabled?, note?}]
 *         href → route link (active = aria-current="page") · action → <button data-action> · disabled → "준비 중"
 * status  [{label, state: 'ok'|'warn'|'error', text}] — dot + text, never color alone
 * profile {name, role, href} — the person using this browser (avatar initial, name, role); links to settings
 * states  (nav item) hover · active · focus-visible · disabled
 */
export function Sidebar({brand, subtitle, items = [], active, status = [], profile} = {}) {
  const nav = items.map(item => {
    const content = `${Icon(item.icon, {size: 20})}<span>${escape(item.label)}</span>${item.disabled ? '<small>준비 중</small>' : ''}`;
    const className = cx('ui-nav__item', item.id === active && 'is-active');
    if (item.disabled) return `<span${attrs({class: className, 'aria-disabled': 'true', title: item.note || '준비 중인 메뉴입니다.'})}>${content}</span>`;
    if (item.action) return `<button${attrs({type: 'button', class: className, 'data-action': item.action, title: item.note})}>${content}</button>`;
    return `<a${attrs({class: className, href: item.href, 'aria-current': item.id === active ? 'page' : undefined})}>${content}</a>`;
  }).join('');
  const statusHtml = status.length ? `<div class="ui-sidebar__panel"><h2>시스템 상태</h2><dl>${status.map(row =>
    `<div><dt>${escape(row.label)}</dt><dd class="is-${row.state}"><i aria-hidden="true"></i>${escape(row.text)}</dd></div>`).join('')}</dl></div>` : '';
  return `<div class="ui-sidebar">
    <a class="ui-sidebar__brand" href="#dashboard"><strong>${escape(brand)}</strong><span>${escape(subtitle)}</span></a>
    <nav class="ui-nav" aria-label="주 메뉴">${nav}</nav>
    <div class="ui-sidebar__bottom">${statusHtml}${profile ? `<a class="ui-sidebar__profile" href="${escape(profile.href)}" title="담당자 이름 바꾸기">
      <span class="ui-sidebar__avatar" aria-hidden="true">${escape([...profile.name][0] || '?')}</span>
      <span><strong>${escape(profile.name)}</strong><small>${escape(profile.role)}</small></span></a>` : ''}</div>
  </div>`;
}
