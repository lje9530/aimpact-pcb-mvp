import {
  Badge, Button, Icon, Input, Section, Select, StatCard, Table, confirmAction, escape, showToast,
} from '../components/ui/index.js';
import {api, badgeVariant, dayOf, displayDate, labels, loadItems, state} from '../store.js';

// 데이터 관리: everything already stored — find and clean up records, see suppliers, back up.
// (Bringing data in lives on 이미지 업로드.)

const $ = selector => document.querySelector(selector);
const selected = new Set();
const view = {query: '', supplier: '', review: ''};
const PAGE = 200;
let storage = null;
let mounted = false;

const megabytes = bytes => `${(bytes / 1024 / 1024).toFixed(1)}`;

function filtered() {
  const query = view.query.trim().toLowerCase();
  return state.items.filter(item =>
    (!query || [item.external_id, item.image_file, item.product, item.supplier].some(value => String(value).toLowerCase().includes(query)))
    && (!view.supplier || item.supplier === view.supplier)
    && (!view.review || (view.review === 'done') === Boolean(item.final_result)));
}

function renderStats() {
  const done = state.items.filter(item => item.final_result).length;
  $('#data-stats').innerHTML = [
    StatCard({label: '저장된 검사 기록', value: (storage?.records ?? state.items.length).toLocaleString(), unit: '건', icon: 'database', tone: 'blue',
      sub: `협력사 ${new Set(state.items.map(item => item.supplier)).size}곳`}),
    StatCard({label: '이미지 저장 용량', value: storage ? megabytes(storage.image_bytes) : '—', unit: 'MB', icon: 'image', tone: 'violet',
      sub: storage ? `DB 파일 ${megabytes(storage.db_bytes)} MB` : '', state: storage ? 'ready' : 'loading'}),
    StatCard({label: '판정 이력', value: (storage?.reviews ?? 0).toLocaleString(), unit: '건', icon: 'clipboard', tone: 'green',
      sub: `최종판정 완료 ${done}건 · 미검토 ${state.items.length - done}건`, state: storage ? 'ready' : 'loading'}),
  ].join('');
}

function renderRecords() {
  const rows = filtered();
  const visible = rows.slice(0, PAGE);
  for (const id of [...selected]) if (!state.items.some(item => item.id === id)) selected.delete(id);
  const allChecked = visible.length > 0 && visible.every(item => selected.has(item.id));
  $('#data-count').textContent = `${rows.length.toLocaleString()}건${rows.length > PAGE ? ` 중 ${PAGE}건 표시` : ''}`;
  $('#data-bulk').hidden = !selected.size;
  $('#data-bulk-count').textContent = `${selected.size}건 선택됨`;
  $('#data-records').innerHTML = Table({variant: 'compact', minWidth: 940, caption: '저장된 검사 기록', empty: '조건에 맞는 검사 기록이 없습니다.',
    columns: [{label: ''}, {label: '검사 ID · 제품'}, {label: '협력사 · 출처'}, {label: '검사일시'}, {label: 'AI 판정'}, {label: '최종판정'}, {label: '판정 이력', align: 'end'}, {label: ''}],
    rows: visible.map(item => `<tr class="${selected.has(item.id) ? 'is-selected' : ''}">
      <td class="cell-check"><input type="checkbox" data-select="${item.id}" ${selected.has(item.id) ? 'checked' : ''} aria-label="${escape(item.external_id)} 선택"></td>
      <td><button type="button" class="record-link" data-action="open-item" data-id="${item.id}">${escape(item.external_id)}</button><small>${escape(item.product)} · ${escape(item.image_file)}</small></td>
      <td>${escape(item.supplier)}<small>${escape(item.data_source)}</small></td>
      <td>${displayDate(item.inspected_at)}</td>
      <td>${Badge({label: labels[item.ai_result], variant: badgeVariant(item.ai_result), size: 'sm'})}</td>
      <td>${item.final_result ? Badge({label: labels[item.final_result], variant: badgeVariant(item.final_result), size: 'sm'}) : Badge({label: '미검토', variant: 'neutral', size: 'sm'})}</td>
      <td class="is-end">${item.revision ? `${item.revision}차` : '—'}</td>
      <td class="is-end">${Button({label: '삭제', icon: 'trash', iconOnly: true, variant: 'ghost', size: 'sm', attrs: {'data-delete': item.id}})}</td></tr>`)});
  const head = $('#data-records thead th');
  if (head) head.innerHTML = `<input type="checkbox" data-select-all ${allChecked ? 'checked' : ''} aria-label="보이는 기록 모두 선택">`;
}

function renderSuppliers() {
  const groups = new Map();
  state.items.forEach(item => groups.set(item.supplier, [...(groups.get(item.supplier) || []), item]));
  const rows = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([supplier, items]) => {
    const days = items.map(dayOf).sort();
    const done = items.filter(item => item.final_result).length;
    const share = Math.round(done / items.length * 100);
    return `<tr><td><button type="button" class="record-link" data-supplier="${escape(supplier)}">${escape(supplier)}</button></td><td class="is-end">${items.length}</td>
      <td>${escape(days[0].slice(5))}${days[0] === days[days.length - 1] ? '' : ` ~ ${escape(days[days.length - 1].slice(5))}`}</td>
      <td><span class="progress" title="${done}/${items.length}건"><i style="width:${share}%"></i></span><small>${share}% 검토</small></td>
      <td class="is-end">${Button({label: '엑셀', icon: 'download', variant: 'ghost', size: 'sm', href: `/api/export.xlsx?ids=${items.map(item => item.id).join(',')}`, download: ''})}</td></tr>`;
  });
  $('#data-suppliers').innerHTML = Section({title: '협력사별 데이터', variant: 'flush',
    body: Table({variant: 'compact', rows, empty: '저장된 기록이 없습니다.', caption: '협력사별 현황',
      columns: [{label: '협력사'}, {label: '건수', align: 'end'}, {label: '검사 기간'}, {label: '검토 진행'}, {label: '', align: 'end'}]})});
}

function renderBackup() {
  $('#data-backup').innerHTML = Section({title: '백업 및 내보내기', body: `
    <div class="export-row">${Icon('file', {size: 28})}<div><b>검사 기록 엑셀</b><small>${state.items.length}건 · 협력사·AI·최종판정, 담당자, 검토 차수 등 19개 열</small></div>
      ${Button({label: '내려받기', icon: 'download', variant: 'secondary', href: '/api/export.xlsx', download: ''})}</div>
    <div class="export-row">${Icon('database', {size: 28})}<div><b>전체 DB 백업</b><small>이미지·판정 이력·매핑을 포함한 SQLite 파일${storage ? ` · ${megabytes(storage.db_bytes)} MB` : ''}</small></div>
      ${Button({label: '백업 받기', icon: 'download', variant: 'secondary', href: '/api/backup.sqlite3', download: ''})}</div>`});
}

async function refreshMeta() {
  try { storage = await api('/api/storage'); } catch (_) { /* keep last values */ }
  renderStats(); renderBackup();
}

async function deleteRecords(ids) {
  if (!ids.length || !await confirmAction({title: '기록 삭제', message: `검사 기록 ${ids.length}건과 판정 이력을 삭제합니다. 삭제한 기록은 되돌릴 수 없습니다.`, confirmLabel: '삭제'})) return;
  try {
    const {deleted} = await api('/api/inspections/delete', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ids})});
    ids.forEach(id => selected.delete(id));
    if (ids.includes(state.selected)) { state.selected = null; state.item = null; }
    await loadItems();
    await refreshMeta();
    showToast(`${deleted}건을 삭제했습니다.`);
  } catch (error) { showToast(error.message, {tone: 'danger'}); }
}

function mount() {
  $('#view-data').innerHTML = `<div class="data-stats" id="data-stats"></div>
    ${Section({title: '저장된 검사 기록', variant: 'flush', className: 'ui-section--divided', body: `
      <div class="data-toolbar">
        <label class="search-field">${Icon('zoom', {size: 18})}${Input({id: 'data-query', type: 'search', placeholder: '검사 ID, 파일명, 제품, 협력사 검색', 'aria-label': '검색'})}</label>
        <span id="data-supplier-filter"></span>
        ${Select({id: 'data-review', 'aria-label': '검토 상태', placeholder: '전체 검토 상태', options: [{value: 'pending', label: '미검토'}, {value: 'done', label: '검토 완료'}]})}
      </div>
      <div class="data-listbar"><span class="table-count" id="data-count"></span>
        <span class="data-bulk" id="data-bulk" hidden><b id="data-bulk-count"></b>
          ${Button({label: '엑셀로 내보내기', icon: 'download', variant: 'secondary', size: 'sm', href: '#', attrs: {id: 'data-export-selected', download: ''}})}
          ${Button({label: '선택 삭제', icon: 'trash', variant: 'danger', size: 'sm', attrs: {id: 'data-delete-selected'}})}
          ${Button({label: '선택 해제', variant: 'ghost', size: 'sm', attrs: {id: 'data-clear-selection'}})}</span></div>
      <div id="data-records" class="data-records"></div>`})}
    <div class="page-grid page-grid--half"><div id="data-suppliers"></div><div id="data-backup"></div></div>`;

  const root = $('#view-data');
  root.addEventListener('input', event => {
    if (event.target.id === 'data-query') { view.query = event.target.value; renderRecords(); }
  });
  root.addEventListener('change', event => {
    const target = event.target;
    if (target.id === 'data-review') view.review = target.value;
    else if (target.id === 'data-supplier') view.supplier = target.value;
    else if (target.dataset.select) target.checked ? selected.add(Number(target.dataset.select)) : selected.delete(Number(target.dataset.select));
    else if ('selectAll' in target.dataset) filtered().slice(0, PAGE).forEach(item => target.checked ? selected.add(item.id) : selected.delete(item.id));
    else return;
    renderRecords();
  });
  root.addEventListener('click', event => {
    const target = event.target.closest('button, a');
    if (!target) return;
    if (target.dataset.supplier) { view.supplier = target.dataset.supplier; renderSupplierFilter(); renderRecords(); }
    if (target.dataset.delete) deleteRecords([Number(target.dataset.delete)]);
    if (target.id === 'data-delete-selected') deleteRecords([...selected]);
    if (target.id === 'data-clear-selection') { selected.clear(); renderRecords(); }
    if (target.id === 'data-export-selected') target.href = `/api/export.xlsx?ids=${[...selected].join(',')}`;
  });
  mounted = true;
}

function renderSupplierFilter() {
  const suppliers = [...new Set(state.items.map(item => item.supplier))].sort();
  $('#data-supplier-filter').innerHTML = Select({id: 'data-supplier', value: view.supplier, 'aria-label': '협력사', placeholder: '전체 협력사', options: suppliers.map(name => ({value: name, label: name}))});
}

export function renderData() {
  if (!mounted) mount();
  renderSupplierFilter();
  renderStats(); renderRecords(); renderSuppliers(); renderBackup();
  refreshMeta();
}
