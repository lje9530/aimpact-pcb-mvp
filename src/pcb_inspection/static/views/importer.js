import {
  Badge, Button, Card, Checkbox, Dropzone, Field, Icon, Input, Section, Select, Stepper, Table,
  bindDropzone, escape, setButtonLoading, setDropzoneSummary, showToast,
} from '../components/ui/index.js';
import {api, config, loadItems, state} from '../store.js';

// 검사 기록 일괄 가져오기 (이미지 업로드 page, second tab): 파일 선택 → 열 매핑 → 검증 후 가져오기.

const $ = selector => document.querySelector(selector);
const steps = [
  {label: '파일 선택', description: '협력사 · 검사 기록 · 이미지'},
  {label: '열 매핑', description: '공통 항목에 연결'},
  {label: '검증 후 가져오기', description: '행마다 확인'},
];
// YOLO judges a single image, so reference images are optional there; the paired model needs them.
const hints = {metadata: 'CSV 또는 XLSX · 첫 행은 열 이름',
  images: config.singleImage ? 'CSV에 적힌 이미지를 모두 선택 · 기준 이미지는 있으면 함께' : '검사 이미지와 기준 이미지를 함께 선택'};
const wizard = {step: 0, preview: null, done: false};
let catalog = {templates: [], fields: {}, required: []};

function setStep(step, {done = false} = {}) {
  wizard.step = step;
  wizard.done = done;
  $('#wizard-steps').innerHTML = Stepper({steps, current: Math.min(step, 2), done});
  document.querySelectorAll('#import-form [data-panel]').forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== step; });
}

function message(text = '') {
  $('#import-message').textContent = text;
}

function resetLaterSteps() {
  wizard.preview = null;
  if (wizard.step > 0) setStep(0);
  message();
}

function currentMapping() {
  return Object.fromEntries([...document.querySelectorAll('#mapping [data-map]')].map(select => [select.dataset.map, select.value]));
}

function renderMapping(preview) {
  $('#mapping-note').innerHTML = `${Badge({label: preview.template ? '저장된 매핑 불러옴' : '열 이름으로 자동 추천', variant: preview.template ? 'info' : 'neutral'})}
    <span>${preview.count}행을 읽었습니다. 각 공통 항목에 맞는 원본 열을 고르세요. 아래 회색 글씨는 첫 행의 값입니다.</span>`;
  $('#mapping').innerHTML = Object.entries(preview.fields).map(([name, label]) => {
    const required = preview.required.includes(name);
    return Field({label, required, hintHtml: `<small class="ui-field__hint" data-sample="${name}">${escape(preview.first[preview.mapping[name]] || '—')}</small>`,
      control: Select({size: 'sm', 'data-map': name, required, value: preview.mapping[name] || '', placeholder: '미지정', options: preview.headers.map(header => ({value: header, label: header}))})});
  }).join('');
}

const DATE = /^(\d{8}|\d{4}[-/]\d{2}[-/]\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?)$/;

/** Check every row against the mapping and the attached images before anything is written. */
function validate() {
  const {preview} = wizard;
  const mapping = currentMapping();
  const form = $('#import-form');
  const supplier = form.elements.supplier.value.trim();
  const images = new Set([...form.elements.images.files].map(file => file.name));
  const existing = new Set(state.items.filter(item => item.supplier === supplier).map(item => item.external_id));
  const used = new Set();
  const rows = preview.rows.map(({line, values}) => {
    const value = key => (mapping[key] ? values[mapping[key]] || '' : '');
    const problems = [], warnings = [];
    preview.required.forEach(key => { if (!value(key)) problems.push(`${preview.fields[key]} 비어 있음`); });
    if (value('image_file')) {
      used.add(value('image_file'));
      if (!images.has(value('image_file'))) problems.push('검사 이미지 파일 없음');
    }
    if (value('reference_file')) {
      used.add(value('reference_file'));
      if (!images.has(value('reference_file'))) problems.push('기준 이미지 파일 없음');
    }
    if (value('inspected_at') && !DATE.test(value('inspected_at').trim())) warnings.push('검사일시 형식 확인');
    if (value('external_id') && existing.has(value('external_id'))) warnings.push('이미 등록됨 · 건너뜀');
    return {line, product: value('product'), date: value('inspected_at'), image: value('image_file'), reference: value('reference_file'), problems, warnings};
  });
  const blocked = rows.filter(row => row.problems.length).length;
  const warned = rows.filter(row => !row.problems.length && row.warnings.length).length;
  const unused = [...images].filter(name => !used.has(name)).length;
  const stat = (label, value, tone = '') => `<div class="mini-stat ${tone}"><span>${label}</span><b>${value}</b></div>`;
  $('#validation-summary').innerHTML = `<div class="mini-stats">${stat('전체 행', rows.length)}${stat('준비됨', rows.length - blocked - warned, 'is-ok')}
    ${stat('확인 권장', warned, warned ? 'is-wait' : '')}${stat('수정 필요', blocked, blocked ? 'is-ng' : '')}${stat('쓰이지 않는 이미지', unused)}</div>
    ${blocked ? `<p class="callout callout--ng">${Icon('alert', {size: 18})}수정 필요 행이 있으면 가져올 수 없습니다. 빠진 이미지 파일을 1단계에서 추가하거나 CSV를 고친 뒤 다시 불러오세요.</p>` : ''}`;
  $('#validation-table').innerHTML = Table({variant: 'compact', caption: '행별 검증 결과', className: 'validation-table',
    columns: [{label: '행'}, {label: '제품코드'}, {label: '검사일시'}, {label: '검사 이미지'}, {label: '기준 이미지'}, {label: '상태'}],
    rows: rows.map(row => `<tr><td>${row.line}</td><td>${escape(row.product || '—')}</td><td>${escape(row.date || '—')}</td><td>${escape(row.image || '—')}</td><td>${escape(row.reference || '—')}</td>
      <td>${row.problems.length ? Badge({label: '수정 필요', variant: 'ng', size: 'sm', dot: true}) : row.warnings.length ? Badge({label: '확인 권장', variant: 'wait', size: 'sm', dot: true}) : Badge({label: '준비됨', variant: 'ok', size: 'sm', dot: true})}
        ${[...row.problems, ...row.warnings].length ? `<small>${escape([...row.problems, ...row.warnings].join(' · '))}</small>` : ''}</td></tr>`)});
  const submit = $('#submit-import');
  submit.disabled = blocked > 0;
  submit.querySelector('.ui-button__label').textContent = `가져오기 및 분석 (${rows.length - blocked}행)`;
}

async function loadPreview(button) {
  const form = $('#import-form');
  const supplier = form.elements.supplier.value.trim();
  const file = form.elements.metadata.files[0];
  if (!supplier) return message('협력사 이름을 입력하세요.');
  if (!file) return message('검사 기록 CSV 또는 XLSX 파일을 선택하세요.');
  if (!form.elements.images.files.length) return message('검사 이미지 파일을 선택하세요.');
  message();
  setButtonLoading(button, true, '불러오는 중…');
  try {
    const data = new FormData();
    data.set('metadata', file);
    data.set('supplier', supplier);
    const preview = await api('/api/import/preview', {method: 'POST', body: data});
    if (form.elements.metadata.files[0] !== file || form.elements.supplier.value.trim() !== supplier) return;
    wizard.preview = preview;
    renderMapping(preview);
    setStep(1);
  } catch (error) { message(error.message); }
  finally { setButtonLoading(button, false, '다음: 열 매핑'); }
}

async function submitImport(event) {
  event.preventDefault();
  const form = event.target;
  const submit = $('#submit-import');
  const data = new FormData(form);
  data.set('supplier', String(data.get('supplier')).trim());
  data.set('mapping', JSON.stringify(currentMapping()));
  const roi = String(data.get('roi') || '').trim();
  data.set('roi', roi ? JSON.stringify(roi.split(',').map(value => value.trim() ? Number(value.trim()) : null)) : 'null');
  setButtonLoading(submit, true, '이미지 분석 중…');
  message('이미지를 분석하고 검사 기록을 저장하고 있습니다. 행이 많으면 몇 분 걸릴 수 있습니다.');
  try {
    const result = await api('/api/import', {method: 'POST', body: data});
    message();
    $('#import-result').innerHTML = Card({variant: 'muted', padding: 'lg', className: 'import-result', body: `
      <span class="import-result__icon">${Icon('check-circle', {size: 32})}</span>
      <h3>가져오기 완료</h3>
      <p>${result.imported}건을 추가했습니다${result.duplicates ? ` · 이미 있던 ${result.duplicates}건은 건너뛰었습니다` : ''}.</p>
      <div class="form-actions form-actions--center">
        ${Button({label: '새로 가져오기', variant: 'secondary', attrs: {'data-wizard-reset': ''}})}
        ${Button({label: '검사 관리에서 보기', variant: 'primary', iconAfter: 'chevron-right', disabled: !result.ids.length, attrs: {'data-action': 'open-item', 'data-id': result.ids[0] || ''}})}
      </div>`});
    setStep(3, {done: true});
    await Promise.all([loadItems(), loadCatalog()]);
    showToast(`${result.imported}건 가져오기 완료${result.duplicates ? ` · 중복 ${result.duplicates}건 건너뜀` : ''}`);
  } catch (error) { message(error.message); }
  finally { setButtonLoading(submit, false, '가져오기 및 분석'); if (wizard.step === 2) validate(); }
}

function resetWizard() {
  const form = $('#import-form');
  form.reset();
  form.querySelectorAll('.ui-dropzone').forEach(zone => setDropzoneSummary(zone, [], hints[zone.querySelector('input').name]));
  wizard.preview = null;
  message();
  setStep(0);
}

function guide() {
  const required = (catalog.required || []).map(key => catalog.fields[key] || key).join(', ');
  return `<dl class="guide-list">
      <div><dt>필수 열</dt><dd>${escape(required)}</dd></div>
      <div><dt>파일</dt><dd>CSV(UTF-8, CP949) 또는 XLSX · 첫 행은 열 이름 · 최대 500행, 80열</dd></div>
      <div><dt>검사일시</dt><dd>YYYY-MM-DD, YYYY-MM-DD HH:MM:SS, YYYYMMDD</dd></div>
      <div><dt>이미지</dt><dd>CSV에 적힌 파일명과 같은 이름의 PNG·JPG·BMP·TIFF · 한 번에 48 MB 이하</dd></div>
      <div><dt>중복</dt><dd>같은 협력사의 같은 검사 ID는 다시 저장하지 않습니다.</dd></div>
    </dl>
    ${Button({label: '업로드 예제 ZIP 받기', icon: 'download', variant: 'secondary', href: '/api/demo-package.zip', block: true})}`;
}

function renderSuppliers() {
  $('#supplier-options').innerHTML = [...new Set([...catalog.templates.map(template => template.supplier), ...state.items.map(item => item.supplier)])]
    .filter(name => name !== '직접 검사').map(name => `<option value="${escape(name)}"></option>`).join('');
}

async function loadCatalog() {
  try {
    catalog = await api('/api/templates');
  } catch (_) { return; }
  $('#import-guide').innerHTML = guide();
  renderSuppliers();
}

/** Render the wizard and its guide into `root` once. */
export function mountImporter(root) {
  root.innerHTML = `<div class="page-grid page-grid--aside">
      ${Section({title: '검사 기록 가져오기', body: `
        <div id="wizard-steps"></div>
        <form id="import-form" class="wizard">
          <div data-panel="0" class="wizard-panel">
            ${Field({label: '협력사 이름', required: true,
              control: Input({name: 'supplier', placeholder: '예: 파트너 A', required: true, maxlength: 60, list: 'supplier-options', autocomplete: 'off'})})}
            <datalist id="supplier-options"></datalist>
            <div class="upload-grid">
              ${Dropzone({name: 'metadata', label: '검사 기록 파일', hint: hints.metadata, accept: '.csv,.xlsx', required: true, icon: 'file', size: 'lg'})}
              ${Dropzone({name: 'images', label: config.singleImage ? '검사 이미지' : '검사 이미지 · 기준 이미지', hint: hints.images, accept: 'image/png,image/jpeg,image/bmp,image/tiff,.bmp,.tif,.tiff', multiple: true, required: true, icon: 'image', size: 'lg'})}
            </div>
            <div class="form-actions">${Button({label: '다음: 열 매핑', variant: 'primary', iconAfter: 'chevron-right', attrs: {id: 'wizard-preview'}})}</div>
          </div>
          <div data-panel="1" class="wizard-panel" hidden>
            <p class="wizard-note" id="mapping-note"></p>
            <div class="mapping-grid" id="mapping"></div>
            <div class="form-actions">${Button({label: '이전', variant: 'ghost', attrs: {'data-goto': '0'}})}${Button({label: '다음: 검증', variant: 'primary', iconAfter: 'chevron-right', attrs: {'data-goto': '2'}})}</div>
          </div>
          <div data-panel="2" class="wizard-panel" hidden>
            <div id="validation-summary"></div>
            <div id="validation-table"></div>
            <div class="wizard-options">
              ${Checkbox({label: '이 협력사의 매핑 저장', name: 'save_template', value: '1', checked: true})}
              ${Field({label: '검사 영역', optional: true, control: Input({name: 'roi', placeholder: '예: 0.1, 0.1, 0.8, 0.8', autocomplete: 'off'})})}
            </div>
            <div class="form-actions">${Button({label: '이전', variant: 'ghost', attrs: {'data-goto': '1'}})}${Button({label: '가져오기 및 분석', variant: 'primary', type: 'submit', attrs: {id: 'submit-import'}})}</div>
          </div>
          <div data-panel="3" class="wizard-panel" id="import-result" hidden></div>
          <p id="import-message" class="form-message" role="status"></p>
        </form>`})}
      ${Section({title: '파일 준비 안내', body: '<div id="import-guide"></div>'})}
    </div>`;

  const form = $('#import-form');
  form.querySelectorAll('.ui-dropzone').forEach(bindDropzone);
  form.addEventListener('change', event => {
    const {name} = event.target;
    if (name === 'metadata' || name === 'images') setDropzoneSummary(event.target.closest('.ui-dropzone'), event.target.files, hints[name]);
    if (['metadata', 'supplier', 'images'].includes(name) && wizard.step > 0 && !wizard.done) resetLaterSteps();
    if (event.target.matches('#mapping select')) {
      const sample = form.querySelector(`[data-sample="${event.target.dataset.map}"]`);
      sample.textContent = wizard.preview.first[event.target.value] || '—';
    }
  });
  form.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.id === 'wizard-preview') loadPreview(target);
    if (target.dataset.goto) {
      const step = Number(target.dataset.goto);
      if (step === 2) {
        const missing = wizard.preview.required.filter(key => !currentMapping()[key]);
        if (missing.length) return message(`필수 항목을 연결하세요: ${missing.map(key => wizard.preview.fields[key]).join(', ')}`);
        validate();
      }
      message();
      setStep(step);
    }
    if ('wizardReset' in target.dataset) resetWizard();
  });
  form.addEventListener('submit', submitImport);
  setStep(0);
  loadCatalog();
}

export function refreshImporter() {
  if ($('#supplier-options')) renderSuppliers();
}
