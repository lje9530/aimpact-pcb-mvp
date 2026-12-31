import {Button} from './button.js';
import {attrs, cx, escape} from './html.js';

/**
 * Dialog — native <dialog> shell (focus trap, Esc to close, backdrop come from the platform).
 *
 * size   'md' (690px) | 'lg' (880px)
 * form   wraps header/body/footer in <form id=formId> so the footer's submit button submits it
 * Open with element.showModal(); any [data-dialog-close] button closes it.
 */
export function Dialog({id, title, eyebrow, body = '', footer = '', size = 'md', formId} = {}) {
  const titleId = `${id}-title`;
  const inner = `<header class="ui-dialog__header"><div>${eyebrow ? `<p class="ui-dialog__eyebrow">${escape(eyebrow)}</p>` : ''}<h2 id="${titleId}">${escape(title)}</h2></div>
      ${Button({label: '닫기', icon: 'close', iconOnly: true, variant: 'ghost', attrs: {'data-dialog-close': ''}})}</header>
    <div class="ui-dialog__body">${body}</div>
    ${footer ? `<footer class="ui-dialog__footer">${footer}</footer>` : ''}`;
  return `<dialog${attrs({id, class: cx('ui-dialog', `ui-dialog--${size}`), 'aria-labelledby': titleId})}>${formId ? `<form id="${formId}">${inner}</form>` : inner}</dialog>`;
}

/**
 * confirmAction — ask before something destructive. Mounts one shared dialog on first use and
 * resolves true when the person presses the confirm button, false on 취소 / Esc / backdrop.
 */
export function confirmAction({title = '확인', message, confirmLabel = '확인', tone = 'danger'} = {}) {
  let dialog = document.getElementById('confirm-dialog');
  if (!dialog) {
    document.body.insertAdjacentHTML('beforeend', Dialog({id: 'confirm-dialog', title, formId: 'confirm-form',
      body: '<p class="ui-dialog__message" id="confirm-message"></p>',
      footer: `<span class="ui-dialog__buttons">${Button({label: '취소', variant: 'ghost', attrs: {'data-dialog-close': ''}})}${Button({label: confirmLabel, variant: tone, type: 'submit', attrs: {value: 'confirm', id: 'confirm-submit'}})}</span>`}));
    dialog = document.getElementById('confirm-dialog');
    document.getElementById('confirm-form').method = 'dialog';
    bindDialog(dialog);
  }
  dialog.querySelector('h2').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  const submit = document.getElementById('confirm-submit');
  submit.className = submit.className.replace(/ui-button--(danger|primary)/, `ui-button--${tone}`);
  submit.querySelector('.ui-button__label').textContent = confirmLabel;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once: true}));
}

/** Wire [data-dialog-close] buttons and backdrop clicks for a mounted dialog. */
export function bindDialog(dialog) {
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-dialog-close]') || event.target === dialog) dialog.close();
  });
}
