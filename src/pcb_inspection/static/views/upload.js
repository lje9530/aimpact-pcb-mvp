import {
  Badge, Button, Card, Dropzone, Section, Table, Tabs, bindDropzone, escape, setDropzoneSummary, showToast,
} from '../components/ui/index.js';
import {mountImporter, refreshImporter} from './importer.js';
import {api, badgeVariant, confidence, config, displayDate, labels, loadItems, route, state, typeNames} from '../store.js';

// 이미지 업로드: every way data comes in. Tab 1 runs the model on images picked here;
// tab 2 is the CSV·XLSX batch import (importer.js).
// Images only — YOLO judges each one; the older 기준 이미지 비교 model leaves them 판정 보류 for a person.

const $ = selector => document.querySelector(selector);
const ACCEPT = 'image/png,image/jpeg,image/bmp,image/tiff,.png,.jpg,.jpeg,.bmp,.tif,.tiff';
const EXTENSIONS = /\.(png|jpe?g|bmp|tiff?)$/i;
const LIMIT = 48 * 1024 * 1024;
const queue = [];
let running = false;
let mounted = false;
let sequence = 0;

const size = bytes => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function enqueue(test) {
  const problem = !EXTENSIONS.test(test.name) ? 'PNG·JPG·BMP·TIFF 파일만 검사할 수 있습니다.'
    : test.size > LIMIT ? '이미지 크기는 48 MB 이하여야 합니다.' : '';
  queue.push({key: ++sequence, test, preview: URL.createObjectURL(test), status: problem ? 'error' : 'ready', error: problem, result: null});
}

function statusBadge(entry) {
  if (entry.status === 'ready') return Badge({label: '대기', variant: 'neutral', dot: true});
  if (entry.status === 'running') return Badge({label: '검사 중', variant: 'info', dot: true});
  if (entry.status === 'error') return Badge({label: '실패', variant: 'ng', dot: true});
  return Badge({label: '완료', variant: 'ok', dot: true});
}

function renderQueue() {
  const counts = {ready: 0, running: 0, done: 0, error: 0};
  queue.forEach(entry => { counts[entry.status] += 1; });
  $('#upload-summary').textContent = queue.length ? `${queue.length}장 · 대기 ${counts.ready} · 완료 ${counts.done}${counts.error ? ` · 실패 ${counts.error}` : ''}` : '';
  // One tray: empty → the whole tray is the drop area; with files → tiles, the drop area shrinks to the first "추가" tile.
  const tray = $('#upload-tray');
  tray.classList.toggle('is-empty', !queue.length);
  tray.querySelector('.ui-dropzone__text b').textContent = queue.length ? '이미지 추가' : '검사 이미지를 끌어다 놓거나 클릭해서 선택';
  $('#upload-queue').innerHTML = queue.map(entry => {
    const result = entry.result;
    const status = entry.status === 'error' ? `${statusBadge(entry)}<span class="upload-tile__error" title="${escape(entry.error)}">${escape(entry.error)}</span>`
      : result ? `${Badge({label: labels[result.ai_result], variant: badgeVariant(result.ai_result), size: 'sm'})}<span class="upload-tile__types" title="${escape(typeNames(result.ai_types))}">${typeNames(result.ai_types)}</span>`
      : statusBadge(entry);
    const action = result ? Button({label: '열기', variant: 'link', size: 'sm', iconAfter: 'chevron-right', attrs: {'data-action': 'open-item', 'data-id': result.id}})
      : Button({label: '목록에서 빼기', icon: 'close', iconOnly: true, variant: 'secondary', size: 'sm', disabled: entry.status === 'running', className: 'upload-tile__remove', attrs: {'data-remove': entry.key}});
    return `<li class="upload-tile is-${entry.status}">
      <span class="upload-tile__thumb"><img src="${entry.preview}" alt="" onerror="this.hidden=true"></span>
      <span class="upload-tile__name"><b title="${escape(entry.test.name)}">${escape(entry.test.name)}</b><small>${size(entry.test.size)}${result?.score != null ? ` · 신뢰도 ${confidence(result.score)}` : ''}</small></span>
      <span class="upload-tile__status">${status}</span>${action}</li>`;
  }).join('');
  const start = $('#upload-start');
  start.disabled = running || !counts.ready;
  start.querySelector('.ui-button__label').textContent = running ? '검사 중…' : `검사 시작${counts.ready ? ` (${counts.ready}건)` : ''}`;
  $('#upload-clear').disabled = running || !queue.length;
}

async function runQueue() {
  running = true;
  renderQueue();
  let done = 0, failed = 0;
  for (const entry of queue.filter(item => item.status === 'ready')) {
    entry.status = 'running';
    renderQueue();
    try {
      const data = new FormData();
      data.set('image', entry.test);
      const {id} = await api('/api/inspect-image', {method: 'POST', body: data});
      entry.result = await api(route(id));
      entry.status = 'done';
      done += 1;
    } catch (error) {
      entry.status = 'error';
      entry.error = error.message;
      failed += 1;
    }
    renderQueue();
  }
  running = false;
  renderQueue();
  if (done) await loadItems().catch(() => {});
  showToast(`${done}건 검사 완료${failed ? ` · 실패 ${failed}건` : ''}`, {tone: failed && !done ? 'danger' : 'default'});
}

function intake() {
  return Dropzone({id: 'upload-images', label: '검사 이미지를 끌어다 놓거나 클릭해서 선택', hint: 'PNG · JPG · BMP · TIFF, 여러 장 선택 가능', accept: ACCEPT, multiple: true, size: 'lg', icon: 'image'});
}

function guide() {
  const method = config.singleImage
    ? ['YOLO 단일 이미지 탐지', '이미지 한 장에서 결함 위치, 유형, 점수를 함께 찾습니다. 기준 이미지는 필요 없습니다.']
    : ['기준 이미지 비교 (예전 모델)', '이 모델은 이미지 한 장으로는 판정하지 못해 담당자 검토로 넘어갑니다. YOLO 모델로 실행하면 바로 판정합니다.'];
  return `<dl class="guide-list">
      <div><dt>검사 방식</dt><dd><b>${method[0]}</b>${method[1]}</dd></div>
      <div><dt>지원 형식</dt><dd>PNG · JPG · BMP · TIFF</dd></div>
      <div><dt>파일 크기</dt><dd>한 장 48 MB 이하</dd></div>
    </dl>
    ${Card({variant: 'muted', padding: 'sm', className: 'guide-tips', body: `<h3>정확한 결과를 위해</h3><ul>
      <li>박스나 마킹을 그리지 않은 원본 이미지를 올리세요.</li>
      <li>보드 전체가 보이고 기울어지지 않은 이미지가 좋습니다.</li>
      <li>제품코드·로트 같은 정보와 함께 여러 건을 등록하려면 CSV·엑셀로 가져오기 탭을 이용하세요.</li></ul>`})}
    <div class="guide-actions">${Button({label: 'CSV·엑셀로 가져오기', variant: 'secondary', iconAfter: 'chevron-right', attrs: {'data-tab': 'upload', 'data-value': 'import'}})}
      ${Button({label: '예제 이미지 받기 (ZIP)', variant: 'link', icon: 'download', href: '/api/demo-package.zip'})}</div>`;
}

function renderRecent() {
  const rows = state.items.filter(item => item.supplier === '직접 검사').slice(0, 8).map(item => `<tr>
    <td><button type="button" class="record-link" data-action="open-item" data-id="${item.id}">${escape(item.image_file)}</button><small>${escape(item.external_id)}</small></td>
    <td>${displayDate(item.inspected_at)}</td>
    <td>${Badge({label: labels[item.ai_result], variant: badgeVariant(item.ai_result), size: 'sm'})}</td>
    <td>${typeNames(item.ai_types)}</td><td class="is-end">${confidence(item.score)}</td>
    <td>${item.final_result ? Badge({label: `최종 ${labels[item.final_result]}`, variant: badgeVariant(item.final_result), size: 'sm'}) : Badge({label: '검토 대기', variant: 'neutral', size: 'sm'})}</td></tr>`);
  $('#upload-recent').innerHTML = Section({title: '최근 올린 이미지', more: {href: '#history', label: '검사 결과 전체'}, variant: 'flush',
    body: Table({variant: 'compact', rows, empty: '아직 직접 올린 검사 이미지가 없습니다.', caption: '최근 업로드 검사',
      columns: [{label: '파일 · 검사 ID'}, {label: '검사 일시'}, {label: 'AI 판정'}, {label: '불량 유형'}, {label: 'AI 신뢰도', align: 'end'}, {label: '담당자 판정'}]})});
}

function renderTabs() {
  $('#upload-tabs').innerHTML = Tabs({name: 'upload', value: state.uploadTab, label: '업로드 방식', items: [
    {value: 'images', label: '이미지로 바로 검사'}, {value: 'import', label: 'CSV·엑셀로 가져오기'}]});
  $('#upload-images-panel').hidden = state.uploadTab !== 'images';
  $('#upload-import-panel').hidden = state.uploadTab !== 'import';
}

function mount() {
  $('#view-upload').innerHTML = `<div id="upload-tabs" class="page-tabs"></div><div id="upload-images-panel" class="view"><div class="page-grid page-grid--aside">
      ${Section({title: '이미지 올리기', className: 'upload-main',
        actions: '<span class="upload-summary" id="upload-summary"></span>',
        body: `<div class="upload-tray is-empty" id="upload-tray">${intake()}<ul id="upload-queue" class="upload-queue" aria-label="선택한 이미지"></ul></div>
          <div class="form-actions">${Button({label: '목록 비우기', variant: 'ghost', attrs: {id: 'upload-clear'}})}${Button({label: '검사 시작', icon: 'scan', variant: 'primary', attrs: {id: 'upload-start'}})}</div>`})}
      ${Section({title: '올리기 전 확인 사항', body: guide()})}
    </div><div id="upload-recent"></div></div><div id="upload-import-panel" hidden></div>`;
  mountImporter($('#upload-import-panel'));
  document.querySelectorAll('#view-upload .ui-dropzone').forEach(bindDropzone);
  const root = $('#view-upload');
  root.addEventListener('change', event => {
    const input = event.target;
    if (input.id === 'upload-images') {
      [...input.files].forEach(file => enqueue(file));
      input.value = '';
      renderQueue();
    }
  });
  root.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.tab === 'upload') { state.uploadTab = target.dataset.value; renderTabs(); return; }
    if (target.dataset.remove) {
      const index = queue.findIndex(entry => entry.key === Number(target.dataset.remove));
      if (index >= 0) URL.revokeObjectURL(queue.splice(index, 1)[0].preview);
      renderQueue();
    }
    if (target.id === 'upload-clear') {
      queue.splice(0).forEach(entry => URL.revokeObjectURL(entry.preview));
      renderQueue();
    }
    if (target.id === 'upload-start' && !running) runQueue();
  });
  mounted = true;
}

export function renderUpload() {
  if (!mounted) mount();
  renderTabs();
  renderQueue();
  renderRecent();
  refreshImporter();
}
