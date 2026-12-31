import {EmptyState, Section, Table, escape} from '../components/ui/index.js';
import {BarList} from '../components/charts/bar-list.js';
import {dayOf, defectClasses, filteredItems, state, typeColor} from '../store.js';

// 통계 분석: the former 품질 현황 panels, scoped by the header's 기간 · 제품 filters.

export function renderAnalytics() {
  if (!state.loaded) {
    document.querySelector('#view-analytics').innerHTML = `<div class="analytics-grid">${['불량 유형별 건수', '반복해서 나온 불량', '날짜별 검사 현황'].map(title => Section({title, state: 'loading'})).join('')}</div>`;
    return;
  }
  const items = filteredItems();
  const done = items.filter(item => item.final_result);
  const confirmedNg = done.filter(item => item.final_result === 'NG');
  const types = defectClasses().map(([id, name]) => ({label: name, color: typeColor(id), value: confirmedNg.filter(item => item.final_types.includes(id)).length}));
  const days = [...new Set(items.map(dayOf))].sort();
  const repeats = new Map();
  confirmedNg.forEach(item => item.final_types.forEach(type => {
    const key = `${item.product} · ${state.classes[type]}`;
    repeats.set(key, (repeats.get(key) || 0) + 1);
  }));
  const repeated = [...repeats.entries()].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]);

  document.querySelector('#view-analytics').innerHTML = `<div class="analytics-grid">
    ${Section({title: '불량 유형별 건수', body: BarList({rows: types, label: '확정 불량유형별 건수'})})}
    ${Section({title: '반복해서 나온 불량', body: repeated.length
      ? `<ul class="repeat-list">${repeated.map(([name, count]) => `<li><span>${escape(name)}</span><b>${count}건</b></li>`).join('')}</ul>`
      : EmptyState({variant: 'inline', message: '반복 확정된 유형이 없습니다.'})})}
    ${Section({title: '날짜별 검사 현황', variant: 'flush', className: 'analytics-wide', body: Table({caption: '일자별 검사 현황', empty: '검사 기록 없음',
      columns: [{label: '검사일'}, {label: '전체', align: 'end'}, {label: '검토 완료', align: 'end'}, {label: '불량 확정', align: 'end'}],
      rows: days.map(day => {
        const rows = items.filter(item => dayOf(item) === day);
        return `<tr><td>${escape(day)}</td><td class="is-end">${rows.length}</td><td class="is-end">${rows.filter(item => item.final_result).length}</td><td class="is-end">${rows.filter(item => item.final_result === 'NG').length}</td></tr>`;
      })})})}
  </div>`;
}
