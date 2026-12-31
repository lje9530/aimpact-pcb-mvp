import {escape} from './html.js';

/**
 * Footer — one quiet line at the bottom of the content column.
 * start / end  plain text (copyright · data source on the left, version on the right)
 */
export function Footer({start = '', end = ''} = {}) {
  return `<div class="ui-footer"><span>${escape(start)}</span><span>${escape(end)}</span></div>`;
}
