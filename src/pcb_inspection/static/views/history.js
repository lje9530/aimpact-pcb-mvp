import {Badge, Button, Field, Input, Section, Select, Table, EmptyState, escape} from '../components/ui/index.js';
import {badgeVariant, confidence, dayOf, defectClasses, displayDate, labels, state, typeNames} from '../store.js';

// 검사 결과: filterable record table + Excel export (the former 검사 이력).

const $ = selector => document.querySelector(selector);
const columns = [{label: '검사 ID · 제품'}, {label: '협력사'}, {label: '검사일시'}, {label: 'AI 초안'}, {label: 'AI 신뢰도', align: 'end'},
  {label: '최종판정'}, {label: '확정 불량유형'}, {label: '담당자'}];

export function renderHistory() {
  const products = [...new Set(state.items.map(item => item.product))].sort();
  const filters = `<div class="history-filters">
    ${Field({label: '제품', control: Select({id: 'filter-product', placeholder: '전체 제품', options: products.map(product => ({value: product, label: product}))})})}
    ${Field({label: '시작일', control: Input({id: 'filter-start', type: 'date'})})}
    ${Field({label: '종료일', control: Input({id: 'filter-end', type: 'date'})})}
    ${Field({label: '최종 불량유형', control: Select({id: 'filter-type', placeholder: '전체 유형', options: defectClasses().map(([id, name]) => ({value: id, label: name}))})})}
  </div>`;
  $('#view-history').innerHTML = Section({title: '검사 기록 찾기', variant: 'flush', className: 'history-section ui-section--divided',
    actions: Button({label: '엑셀 내려받기', icon: 'download', variant: 'secondary', href: '/api/export.xlsx', download: '', attrs: {id: 'export'}}),
    body: `${filters}<p class="table-count" id="history-count"></p>${Table({columns, minWidth: 820, bodyId: 'history-rows', caption: '검사 기록'})}`});
  if (state.historyType) { $('#filter-type').value = state.historyType; state.historyType = null; }
  historyRows();
}

function historyRows() {
  const product = $('#filter-product').value, kind = $('#filter-type').value;
  const start = $('#filter-start').value, end = $('#filter-end').value;
  const matches = state.items.filter(item => {
    const date = dayOf(item);
    return (!product || product === item.product) && (!start || start <= date) && (!end || end >= date) && (!kind || item.final_types?.includes(Number(kind)));
  });
  $('#history-count').textContent = `조회 결과 ${matches.length}건`;
  $('#export').href = matches.length === state.items.length ? '/api/export.xlsx' : `/api/export.xlsx?ids=${matches.map(item => item.id).join(',')}`;
  $('#history-rows').innerHTML = matches.map(item => `<tr>
      <td><button type="button" class="record-link" data-action="open-item" data-id="${item.id}">${escape(item.external_id)}</button><small>${escape(item.product)}</small></td>
      <td>${escape(item.supplier)}</td><td>${displayDate(item.inspected_at)}</td>
      <td>${Badge({label: labels[item.ai_result], variant: badgeVariant(item.ai_result), size: 'sm'})}</td>
      <td class="is-end">${confidence(item.score)}</td>
      <td>${item.final_result ? Badge({label: labels[item.final_result], variant: badgeVariant(item.final_result), size: 'sm'}) : Badge({label: '검토 대기', variant: 'neutral', size: 'sm'})}</td>
      <td>${typeNames(item.final_types)}</td><td>${escape(item.reviewer || '—')}</td></tr>`).join('')
    || EmptyState({variant: 'row', colspan: columns.length, message: '조건에 맞는 검사 기록이 없습니다.'});
}

export function bindHistory() {
  $('#view-history').addEventListener('input', event => { if (event.target.id?.startsWith('filter-')) historyRows(); });
}
