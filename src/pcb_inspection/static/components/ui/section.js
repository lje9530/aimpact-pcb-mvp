import {Button} from './button.js';
import {Card} from './card.js';
import {EmptyState} from './empty-state.js';
import {cx, escape} from './html.js';

/**
 * Section — a titled Card: header (title, subtitle, meta, actions, 더보기) + body.
 *
 * variant  'default' (padded body) | 'flush' (body touches the card edge — tables, image stages)
 * state    'ready' | 'loading' (aria-busy + skeleton) | 'empty' (EmptyState with emptyMessage)
 * more     {href, label='더보기'} → link button at the header's right
 *
 * Section({title: '최근 검사 내역', more: {href: '#history'}, body: Table(...), variant: 'flush'})
 */
export function Section({title, subtitle, meta, actions = '', more, body = '', variant = 'default', state = 'ready',
  emptyMessage = '표시할 데이터가 없습니다.', titleTag = 'h2', titleHtml, className, id, attrs: extra = {}} = {}) {
  const right = [
    meta ? `<span class="ui-section__meta">${escape(meta)}</span>` : '',
    actions,
    more ? Button({label: more.label || '더보기', variant: 'link', size: 'sm', href: more.href, iconAfter: 'chevron-right', attrs: more.attrs}) : '',
  ].join('');
  const header = title || titleHtml ? `<header class="ui-section__header">
      <div class="ui-section__heading"><${titleTag} class="ui-section__title">${titleHtml ?? escape(title)}</${titleTag}>${subtitle ? `<div class="ui-section__subtitle">${subtitle}</div>` : ''}</div>
      ${right ? `<div class="ui-section__actions">${right}</div>` : ''}
    </header>` : '';
  const content = state === 'loading' ? '<div class="ui-section__skeleton" aria-hidden="true"><i></i><i></i><i></i></div>'
    : state === 'empty' ? EmptyState({message: emptyMessage}) : body;
  return Card({
    tag: 'section', padding: 'none', className: cx('ui-section', `ui-section--${variant}`, className),
    attrs: {id, 'aria-label': title, 'aria-busy': state === 'loading' ? 'true' : undefined, ...extra},
    body: `${header}<div class="ui-section__body">${content}</div>`,
  });
}
