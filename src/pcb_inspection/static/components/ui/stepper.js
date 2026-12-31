import {escape} from './html.js';
import {Icon} from './icon.js';

/**
 * Stepper — numbered progress for multi-step flows.
 *
 * steps    [{label, description?}]
 * current  index of the active step; steps before it are complete
 * done     true marks every step complete (flow finished)
 * states   complete (check mark) · current (aria-current="step") · upcoming
 */
export function Stepper({steps, current = 0, done = false, label = '진행 단계'} = {}) {
  return `<ol class="ui-stepper" aria-label="${escape(label)}">${steps.map((step, index) => {
    const state = done || index < current ? 'complete' : index === current ? 'current' : 'upcoming';
    return `<li class="ui-stepper__step is-${state}"${state === 'current' ? ' aria-current="step"' : ''}>
      <span class="ui-stepper__marker">${state === 'complete' ? Icon('check', {size: 16}) : index + 1}</span>
      <span class="ui-stepper__text"><b>${escape(step.label)}</b>${step.description ? `<small>${escape(step.description)}</small>` : ''}</span>
    </li>`;
  }).join('')}</ol>`;
}
