import {
  Badge, Button, Card, Dialog, EmptyState, Field, Input, Section, Textarea, bindDialog, escape, setButtonLoading, showToast,
} from '../components/ui/index.js';
import {api, currentTypes, loadItems, route, state, typeColor} from '../store.js';

// 불량 유형 관리: what each model class means, how often it shows up, and the name people see on screen.

const $ = selector => document.querySelector(selector);
const details = new Map();
let types = [];
let mounted = false;

function stats(kind) {
  const detected = state.items.filter(item => item.ai_types.includes(kind));
  const confirmed = state.items.filter(item => item.final_result === 'NG' && item.final_types.includes(kind));
  const reviewed = detected.filter(item => item.final_result);
  const agreed = reviewed.filter(item => item.final_result === 'NG' && item.final_types.includes(kind));
  const latest = state.items.find(item => item.final_result === 'NG' && item.final_types.includes(kind))
    || state.items.find(item => currentTypes(item).includes(kind));
  return {detected: detected.length, confirmed: confirmed.length, reviewed: reviewed.length, agreed: agreed.length, latest};
}

function typeCard(type) {
  const count = stats(type.id);
  const rate = count.reviewed ? Math.round(count.agreed / count.reviewed * 100) : null;
  return Card({className: 'type-card', padding: 'none', body: `
    <div class="type-card__sample" ${count.latest ? `data-sample="${count.latest.id}" data-kind="${type.id}"` : ''}>
      ${count.latest ? '' : '<span class="type-card__empty">아직 검출 사례가 없습니다</span>'}</div>
    <div class="type-card__body">
      <div class="type-card__head"><i style="background:${typeColor(type.id)}" aria-hidden="true"></i><h3>${escape(type.name)}</h3>
        ${type.customized ? Badge({label: '이름 변경됨', variant: 'info', size: 'sm'}) : ''}</div>
      <p class="type-card__code">모델 클래스 <code>${escape(type.code)}</code>${type.customized ? ` · 원래 이름 ${escape(type.default_name)}` : ''}</p>
      <p class="type-card__desc">${escape(type.description)}</p>
      <dl class="type-card__stats">
        <div><dt>AI 검출</dt><dd>${count.detected}건</dd></div>
        <div><dt>불량 확정</dt><dd>${count.confirmed}건</dd></div>
        <div><dt>AI 유형 일치율</dt><dd title="담당자가 검토한 AI 검출 ${count.reviewed}건 중 같은 유형으로 확정된 비율">${rate === null ? '—' : `${rate}%`}<small>${count.reviewed ? ` (${count.agreed}/${count.reviewed})` : ''}</small></dd></div>
      </dl>
      <div class="type-card__actions">
        ${Button({label: '검사 결과 보기', variant: 'link', size: 'sm', iconAfter: 'chevron-right', attrs: {'data-filter-type': type.id}})}
        ${Button({label: '편집', variant: 'secondary', size: 'sm', attrs: {'data-edit-type': type.id}})}
      </div>
    </div>`});
}

/** Zoom each card's sample onto the defect box of its type (detail fetched once per record). */
async function paintSamples() {
  for (const frame of document.querySelectorAll('#view-types [data-sample]')) {
    const id = Number(frame.dataset.sample), kind = Number(frame.dataset.kind);
    try {
      if (!details.has(id)) details.set(id, api(route(id)));
      const item = await details.get(id);
      const signal = item.signals.find(entry => entry.type === kind);
      const [x1, y1, x2, y2] = signal ? signal.box : [0, 0, item.width, item.height];
      // Crop a 16:9 window (same shape as the frame) around the box, about three times its size.
      const width = Math.min(Math.max((x2 - x1) * 3, (y2 - y1) * 3 * 16 / 9, 96), item.width, item.height * 16 / 9);
      const height = width * 9 / 16;
      const left = Math.min(Math.max((x1 + x2) / 2 - width / 2, 0), item.width - width);
      const top = Math.min(Math.max((y1 + y2) / 2 - height / 2, 0), item.height - height);
      const px = value => `${value / width * 100}%`, py = value => `${value / height * 100}%`;
      frame.innerHTML = `<img src="${route(id)}/image/test" alt="" style="width:${px(item.width)};left:${px(-left)};top:${py(-top)}">
        ${signal ? `<span class="type-card__box" style="left:${px(x1 - left)};top:${py(y1 - top)};width:${px(x2 - x1)};height:${py(y2 - y1)}"></span>` : ''}
        <button type="button" class="type-card__open" data-action="open-item" data-id="${id}">${escape(item.external_id)} 열기</button>`;
    } catch (_) { details.delete(id); }
  }
}

function render() {
  const custom = types.filter(type => type.customized).length;
  $('#types-list').innerHTML = Section({title: '유형별 정의와 현황',
    meta: `${types.length}개 유형${custom ? ` · 이름 변경 ${custom}개` : ''}`,
    body: types.length ? `<div class="type-grid">${types.map(typeCard).join('')}</div>` : EmptyState({message: '유형 정보를 불러오지 못했습니다.'})});
  paintSamples();
}

function openEditor(kind) {
  const type = types.find(entry => entry.id === kind);
  const form = $('#type-form');
  form.dataset.kind = kind;
  form.elements.name.value = type.name;
  form.elements.description.value = type.description;
  $('#type-dialog-origin').textContent = `모델 클래스 ${type.code} · 원래 이름 ${type.default_name}`;
  $('#type-reset').hidden = !type.customized;
  $('#type-message').textContent = '';
  $('#type-dialog').showModal();
  form.elements.name.focus();
}

async function save(event) {
  event.preventDefault();
  const form = event.target, kind = Number(form.dataset.kind), submit = form.querySelector('[type=submit]');
  setButtonLoading(submit, true, '저장 중…');
  try {
    ({types} = await api(`/api/defect-types/${kind}`, {method: 'PUT', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name: form.elements.name.value, description: form.elements.description.value})}));
    $('#type-dialog').close();
    await loadItems();
    showToast('불량 유형을 저장했습니다.');
  } catch (error) { $('#type-message').textContent = error.message; }
  finally { setButtonLoading(submit, false, '저장'); }
}

async function reset() {
  const kind = Number($('#type-form').dataset.kind);
  try {
    ({types} = await api(`/api/defect-types/${kind}`, {method: 'DELETE'}));
    $('#type-dialog').close();
    await loadItems();
    showToast('기본 이름과 설명으로 되돌렸습니다.');
  } catch (error) { $('#type-message').textContent = error.message; }
}

function mount() {
  $('#view-types').innerHTML = '<div id="types-list"></div>';
  document.body.insertAdjacentHTML('beforeend', Dialog({id: 'type-dialog', title: '불량 유형 편집', formId: 'type-form', body: `
      <p class="dialog-origin" id="type-dialog-origin"></p>
      ${Field({label: '표시 이름', required: true, control: Input({name: 'name', required: true, maxlength: 30, autocomplete: 'off'})})}
      ${Field({label: '설명', optional: true, control: Textarea({name: 'description', rows: 3, maxlength: 200})})}
      <p class="form-message" id="type-message" role="status"></p>`,
    footer: `${Button({label: '기본값으로 되돌리기', variant: 'link', attrs: {id: 'type-reset'}})}
      <span class="dialog-buttons">${Button({label: '취소', variant: 'ghost', attrs: {'data-dialog-close': ''}})}${Button({label: '저장', variant: 'primary', type: 'submit'})}</span>`}));
  bindDialog($('#type-dialog'));
  $('#type-form').addEventListener('submit', save);
  $('#type-reset').addEventListener('click', reset);
  $('#view-types').addEventListener('click', event => {
    const edit = event.target.closest('[data-edit-type]');
    if (edit) openEditor(Number(edit.dataset.editType));
    const filter = event.target.closest('[data-filter-type]');
    if (filter) { state.historyType = filter.dataset.filterType; location.hash = 'history'; }
  });
  mounted = true;
}

export async function renderTypes() {
  if (!mounted) mount();
  if (!types.length) {
    $('#types-list').innerHTML = Section({title: '유형별 정의와 현황', state: 'loading'});
    try { ({types} = await api('/api/defect-types')); } catch (error) { showToast(error.message, {tone: 'danger'}); }
  }
  render();
}
