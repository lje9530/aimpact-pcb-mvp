import {Badge, Card, Section, Select, StatCard, Table, Tabs, escape} from '../components/ui/index.js';
import {BarList} from '../components/charts/bar-list.js';
import {Donut} from '../components/charts/donut.js';
import {LineLegend, mountLineChart} from '../components/charts/line-chart.js';
import {
  api, badgeVariant, confidence, currentTypes, humanReviewed, dayOf, filterBounds, filteredItems, percent1, route, shiftDay, shortDateTime,
  state, status, statusLabels, typeColor,
} from '../store.js';

const $ = selector => document.querySelector(selector);
const details = new Map();
const trendSeries = [
  {key: 'OK', label: '정상', color: 'var(--trend-ok)'},
  {key: 'NG', label: '불량', color: 'var(--trend-ng)'},
  {key: 'WAIT', label: '재검토', color: 'var(--trend-wait)'},
];

function metrics(items) {
  const done = items.filter(item => item.final_result);
  const comparable = items.filter(humanReviewed);
  return {
    total: items.length,
    OK: items.filter(item => status(item) === 'OK').length,
    NG: items.filter(item => status(item) === 'NG').length,
    WAIT: items.filter(item => status(item) === 'WAIT').length,
    done: done.length,
    confirmedNg: done.filter(item => item.final_result === 'NG').length,
    pending: items.length - done.length,
    agree: comparable.filter(item => item.final_result === item.ai_result).length,
    comparable: comparable.length,
    suppliers: new Set(items.map(item => item.supplier)).size,
  };
}

/** 전일 대비: the last day of the selected period against the calendar day before it. */
function dayChange(current, previous, upIsGood) {
  if (!previous) return {text: '—', direction: 'flat', sentiment: 'neutral'};
  const change = (current - previous) / previous;
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const sentiment = direction === 'flat' || upIsGood === null ? 'neutral' : (direction === 'up') === upIsGood ? 'good' : 'bad';
  return {text: `${Math.abs(change * 100).toFixed(1)}%`, direction, sentiment};
}

function kpiCards(items) {
  const all = metrics(items);
  const {end} = filterBounds();
  const byProduct = state.items.filter(item => !state.filters.product || item.product === state.filters.product);
  const today = metrics(byProduct.filter(item => dayOf(item) === end));
  const yesterday = metrics(byProduct.filter(item => dayOf(item) === shiftDay(end, -1)));
  const share = count => all.total ? percent1(count / all.total) : '—';
  const rate = value => value.comparable ? value.agree / value.comparable : null;
  const rateDelta = (() => {
    const [now, before] = [rate(today), rate(yesterday)];
    if (now === null || before === null) return {text: '—', direction: 'flat', sentiment: 'neutral'};
    const points = (now - before) * 100;
    const direction = points > 0 ? 'up' : points < 0 ? 'down' : 'flat';
    return {text: `${Math.abs(points).toFixed(1)}%p`, direction, sentiment: direction === 'flat' ? 'neutral' : direction === 'up' ? 'good' : 'bad'};
  })();
  const period = '전일 대비';
  return [
    StatCard({label: '총 검사 건수', value: all.total.toLocaleString(), unit: '건', icon: 'clipboard', tone: 'blue',
      sub: `협력사 ${all.suppliers}곳 · 최종판정 ${all.done}건`, delta: {...dayChange(today.total, yesterday.total, null), period}}),
    StatCard({label: '정상 판정', value: all.OK.toLocaleString(), unit: '건', icon: 'check-circle', tone: 'green',
      sub: share(all.OK), delta: {...dayChange(today.OK, yesterday.OK, true), period}}),
    StatCard({label: '불량 판정', value: all.NG.toLocaleString(), unit: '건', icon: 'x-circle', tone: 'red',
      sub: `${share(all.NG)} · 불량 확정 ${all.confirmedNg}건`, delta: {...dayChange(today.NG, yesterday.NG, false), period}}),
    StatCard({label: '재검토 필요', value: all.WAIT.toLocaleString(), unit: '건', icon: 'alert', tone: 'amber',
      sub: `${share(all.WAIT)} · 검토 대기 ${all.pending}건`, delta: {...dayChange(today.WAIT, yesterday.WAIT, false), period}}),
    StatCard({label: 'AI 평균 정확도', value: all.comparable ? percent1(all.agree / all.comparable).replace('%', '') : '—', unit: all.comparable ? '%' : '', icon: 'target', tone: 'violet',
      sub: `담당자 최종판정 기준 ${all.agree}/${all.comparable}건 일치`, delta: {...rateDelta, period}}),
  ].join('');
}

function recentCard(item) {
  const key = status(item);
  const kinds = currentTypes(item);
  const head = key === 'NG' && kinds.length ? `불량 - ${state.classes[kinds[0]]}${kinds.length > 1 ? ` 외 ${kinds.length - 1}` : ''}` : statusLabels[key];
  return Card({interactive: true, padding: 'none', className: 'recent-card', attrs: {'data-action': 'open-item', 'data-id': item.id, 'aria-label': `${item.external_id} ${head} — 검사 관리에서 열기`},
    body: `<span class="recent-card__head recent-card__head--${badgeVariant(key)}">${escape(head)}${item.final_result ? '<small>확정</small>' : ''}</span>
      <span class="recent-card__frame"><span class="recent-card__plate" style="--ratio:${item.width} / ${item.height};--image-width:${item.width / item.height * 100}cqh">
        <img loading="lazy" alt="" src="${route(item.id)}/image/test"><span class="recent-card__marks" data-marks="${item.id}"></span></span></span>
      <span class="recent-card__meta"><strong>${escape(item.external_id)}</strong><span>${shortDateTime(item.inspected_at)}</span>
        <span>신뢰도 <b>${confidence(item.score)}</b></span></span>`});
}

/** Invisible cards that keep the five slots (and so the row height) when a tab has fewer results. */
function placeholderCards(count) {
  return Array.from({length: count}, () => `<div class="ui-card recent-card recent-card--placeholder" aria-hidden="true">
    <span class="recent-card__head">&nbsp;</span><span class="recent-card__frame"></span>
    <span class="recent-card__meta"><strong>&nbsp;</strong><span>&nbsp;</span><span>&nbsp;</span></span></div>`).join('');
}

/** Draw the top detections on each recent card once its detail arrives (cached per record). */
async function paintMarks() {
  for (const layer of document.querySelectorAll('#view-dashboard [data-marks]')) {
    const id = Number(layer.dataset.marks);
    try {
      if (!details.has(id)) details.set(id, api(route(id)));
      const item = await details.get(id);
      layer.innerHTML = item.signals.slice(0, 3).map(signal => {
        const [x1, y1, x2, y2] = signal.box;
        return `<i style="left:${100 * x1 / item.width}%;top:${100 * y1 / item.height}%;width:${100 * (x2 - x1) / item.width}%;height:${100 * (y2 - y1) / item.height}%"></i>`;
      }).join('');
    } catch (_) {
      details.delete(id);
    }
  }
}

function defectTotals(items) {
  const confirmed = items.filter(item => item.final_result === 'NG');
  const rows = Object.entries(state.classes).filter(([id]) => id !== '0').map(([id, name]) => ({
    key: Number(id), label: name, color: typeColor(id), value: confirmed.filter(item => item.final_types.includes(Number(id))).length,
  }));
  return {confirmed: confirmed.length, rows, sum: rows.reduce((total, row) => total + row.value, 0)};
}

function distribution(totals) {
  const ranked = totals.rows.filter(row => row.value > 0).sort((a, b) => b.value - a.value || a.key - b.key);
  const slices = ranked.length > 6 ? [...ranked.slice(0, 5), {key: 'other', label: '기타', color: 'var(--color-ink-muted)', value: ranked.slice(5).reduce((n, row) => n + row.value, 0)}] : ranked;
  const legend = Table({variant: 'compact', caption: '불량 유형별 건수와 비율',
    columns: [{label: '불량 유형'}, {label: '건수', align: 'end'}, {label: '비율', align: 'end'}],
    rows: slices.map(row => `<tr><td><span class="legend-key"><i style="background:${row.color}"></i>${escape(row.label)}</span></td><td class="is-end">${row.value}</td><td class="is-end">${percent1(row.value / totals.sum)}</td></tr>`),
    footer: `<tr><td>합계</td><td class="is-end">${totals.sum}</td><td class="is-end">100%</td></tr>`});
  return Section({title: '불량 유형별 분포', subtitle: `최종판정 불량 ${totals.confirmed}건 · 복수 유형 집계`, more: {href: '#analytics'}, className: 'dash-distribution',
    state: totals.sum ? 'ready' : 'empty', emptyMessage: '선택한 기간에 확정된 불량이 없습니다.',
    body: `<div class="distribution">${Donut({segments: slices, centerLabel: '불량 건수', centerValue: totals.sum.toLocaleString(), centerUnit: '건', label: '불량 유형별 분포'})}${legend}</div>`});
}

function topFive(totals) {
  const top = totals.rows.filter(row => row.value > 0).sort((a, b) => b.value - a.value || a.key - b.key).slice(0, 5)
    .map(row => ({...row, share: percent1(row.value / totals.sum)}));
  return Section({title: '불량 유형 TOP 5', subtitle: '최종판정 기준', more: {href: '#analytics'}, state: top.length ? 'ready' : 'empty', emptyMessage: '확정된 불량유형이 없습니다.',
    body: `<div class="bars-head"><span>순위</span><span>불량 유형</span><span>건수</span><span>비율</span></div>${BarList({rows: top, ranked: true, showShare: true, label: '불량 유형 상위 5개'})}<div class="bars-total"><span>합계</span><b>${totals.sum}</b><span>100%</span></div>`});
}

function trendData(items) {
  const {end} = filterBounds();
  const days = Array.from({length: state.trendDays}, (_, index) => shiftDay(end, index - state.trendDays + 1));
  return {
    caption: `최근 ${state.trendDays}일 검사 결과 추이`,
    labels: days.map(day => day.slice(5)),
    series: trendSeries.map(line => ({...line, values: days.map(day => items.filter(item => dayOf(item) === day && status(item) === line.key).length)})),
  };
}

function recentTable(items) {
  const rows = items.slice(0, 5).map(item => {
    const key = status(item);
    const kinds = currentTypes(item);
    const label = key === 'NG' && kinds.length ? `불량(${state.classes[kinds[0]]}${kinds.length > 1 ? ` 외 ${kinds.length - 1}` : ''})` : statusLabels[key];
    return `<tr><td><button type="button" class="record-link" data-action="open-item" data-id="${item.id}">${escape(item.external_id)}</button></td>
      <td>${escape(item.product)}</td><td>${shortDateTime(item.inspected_at)}</td><td>${Badge({label, variant: badgeVariant(key), size: 'sm'})}</td><td class="is-end">${confidence(item.score)}</td></tr>`;
  });
  return Table({variant: 'compact', rows, empty: '검사 기록이 없습니다.', caption: '최근 검사 내역',
    columns: [{label: '검사 ID'}, {label: '제품'}, {label: '검사 일시'}, {label: '판정 결과'}, {label: 'AI 신뢰도', align: 'end'}]});
}

function renderLoading(root) {
  const loading = title => Section({title, state: 'loading'});
  root.innerHTML = `<div class="dash-kpis">${['총 검사 건수', '정상 판정', '불량 판정', '재검토 필요', 'AI 평균 정확도'].map(label => StatCard({label, state: 'loading'})).join('')}</div>
    <div class="dash-row dash-row--main">${loading('최근 검사 결과')}${loading('불량 유형별 분포')}</div>
    <div class="dash-row dash-row--detail">${loading('검사 결과 추이')}${loading('불량 유형 TOP 5')}${loading('최근 검사 내역')}</div>`;
}

export function renderDashboard() {
  const root = $('#view-dashboard');
  if (!state.loaded) { renderLoading(root); return; }
  const items = filteredItems();
  const totals = defectTotals(items);
  const counts = {all: items.length, OK: 0, NG: 0, WAIT: 0};
  items.forEach(item => { counts[status(item)] += 1; });
  const recent = items.filter(item => state.recent === 'all' || status(item) === state.recent).slice(0, 5);
  const tabs = Tabs({name: 'recent', value: state.recent, size: 'sm', label: '판정 필터', items: [
    {value: 'all', label: '전체', count: counts.all}, {value: 'OK', label: '정상', count: counts.OK},
    {value: 'NG', label: '불량', count: counts.NG}, {value: 'WAIT', label: '재검토', count: counts.WAIT}]});
  const trend = trendData(items);
  const trendSelect = Select({size: 'sm', value: state.trendDays, 'data-trend': '', 'aria-label': '추이 기간',
    options: [{value: 7, label: '7일'}, {value: 14, label: '14일'}, {value: 30, label: '30일'}]});

  root.innerHTML = `
    <div class="dash-kpis">${kpiCards(items)}</div>
    <div class="dash-row dash-row--main">
      ${Section({title: '최근 검사 결과', more: {href: '#workbench'}, className: 'dash-recent',
        body: `${tabs}<div class="recent-grid">${recent.map(recentCard).join('')}${placeholderCards(5 - recent.length)}${recent.length ? '' : '<p class="recent-grid__empty">조건에 맞는 검사 결과가 없습니다.</p>'}</div>`})}
      ${distribution(totals)}
    </div>
    <div class="dash-row dash-row--detail">
      ${Section({title: '검사 결과 추이', actions: trendSelect, body: `${LineLegend(trend.series)}<div class="chart-line" id="trend-chart"></div>`})}
      ${topFive(totals)}
      ${Section({title: '최근 검사 내역', more: {href: '#history'}, variant: 'flush', body: recentTable(items)})}
    </div>`;
  mountLineChart($('#trend-chart'), trend);
  paintMarks();
}

/** Re-measure the line chart when the layout width changes. */
export function resizeDashboard() {
  const chart = $('#trend-chart');
  if (chart && state.loaded && !$('#view-dashboard').hidden) mountLineChart(chart, trendData(filteredItems()));
}

export function forgetDetail(id) {
  details.delete(id);
}
