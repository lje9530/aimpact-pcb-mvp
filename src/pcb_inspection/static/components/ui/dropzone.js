import {attrs, cx, escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Dropzone — a file input styled as a drop area. The real <input type=file> covers the zone,
 * so click, keyboard and native drag-and-drop all work and the input still belongs to its form.
 *
 * size     'md' | 'lg'
 * states   hover · focus-within · dragging (.is-dragging, via bindDropzone) · filled (.is-filled) · disabled
 * Read the selection from the input's change event; setDropzoneSummary() shows what was picked.
 */
export function Dropzone({name, id, label, hint, accept, multiple = false, required = false, disabled = false, icon = 'upload', size = 'md', className} = {}) {
  return `<div class="${cx('ui-dropzone', `ui-dropzone--${size}`, disabled && 'is-disabled', className)}">
    <input${attrs({type: 'file', name, id, accept, multiple, required, disabled, 'aria-label': label})}>
    <span class="ui-dropzone__icon">${Icon(icon, {size: size === 'lg' ? 28 : 22})}</span>
    <span class="ui-dropzone__text"><b>${escape(label)}</b><small data-dropzone-summary>${escape(hint || '')}</small></span>
  </div>`;
}

/** Toggle the dragging state while files hover over a mounted dropzone. */
export function bindDropzone(zone) {
  const input = zone.querySelector('input');
  const on = () => zone.classList.add('is-dragging');
  const off = () => zone.classList.remove('is-dragging');
  input.addEventListener('dragenter', on);
  input.addEventListener('dragleave', off);
  input.addEventListener('drop', off);
  input.addEventListener('change', off);
}

/** Show the picked files (or the hint again when empty). */
export function setDropzoneSummary(zone, files, hint) {
  const summary = zone.querySelector('[data-dropzone-summary]');
  const list = [...(files || [])];
  zone.classList.toggle('is-filled', list.length > 0);
  summary.textContent = !list.length ? hint || '' : list.length === 1 ? list[0].name : `${list[0].name} 외 ${list.length - 1}개`;
}
