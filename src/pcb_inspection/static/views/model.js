import {Badge, EmptyState, Section, Table, escape} from '../components/ui/index.js';
import {api, humanReviewed, needsReview, percent1, state, typeColor} from '../store.js';

// 모델 관리: the model that is loaded right now, how it scored on the held-out test, and how it is doing here.

const $ = selector => document.querySelector(selector);
let card = null;
let failed = false;

const rate = ([hit, total]) => `${percent1(hit / total)}`;
const fraction = ([hit, total]) => `${hit.toLocaleString()}/${total.toLocaleString()}`;

function info() {
  const rows = [
    ['모델 버전', `<b>${escape(card.version)}</b>`],
    ['방식', escape(card.method)],
    ['입력', escape(card.input)],
    ['실행 장치', escape(card.device)],
    ['학습 데이터', card.dataset ? `DeepPCB · 학습 ${card.dataset.train.toLocaleString()} · 검증 ${card.dataset.validation.toLocaleString()} · 테스트 ${card.dataset.test.toLocaleString()}` : '—'],
    ['가중치 파일', card.weights ? `${escape(card.weights.file)} · ${(card.weights.bytes / 1024 / 1024).toFixed(1)} MB` : '—'],
  ];
  return Section({title: '사용 중인 모델', actions: Badge({label: card.mode === 'yolo' ? '단일 이미지 탐지' : '기준 이미지 비교', variant: 'info'}),
    body: `<dl class="info-list">${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`});
}

function operations() {
  const items = state.items;
  const timed = items.filter(item => item.ms !== null && item.ms !== undefined);
  const done = items.filter(humanReviewed);
  const agree = done.filter(item => item.final_result === item.ai_result).length;
  const stat = (label, value) => `<div class="mini-stat"><span>${label}</span><b>${value}</b></div>`;
  return Section({title: '사용 현황', className: 'ops-section',
    body: `<div class="mini-stats mini-stats--2">
      ${stat('AI 처리 건수', items.length.toLocaleString())}
      ${stat('평균 추론 시간', timed.length ? `${(timed.reduce((sum, item) => sum + item.ms, 0) / timed.length).toFixed(1)} ms` : '—')}
      ${stat('AI 평균 정확도', done.length ? percent1(agree / done.length) : '—')}
      ${stat('재검토 필요', items.filter(needsReview).length.toLocaleString())}
    </div>`});
}

function testMetrics() {
  const evaluation = card.evaluation;
  if (!evaluation) {
    return Section({title: '성능 평가 결과', body: EmptyState({message: '이 가중치의 평가 결과가 없습니다. scripts/evaluate_detector.py로 평가하면 여기에 표시됩니다.', icon: 'chart'})});
  }
  const s = evaluation.summary;
  const tile = (label, value) => `<div class="metric-tile"><span>${label}</span><b>${value}</b></div>`;
  const tiles = evaluation.kind === 'detection' ? [
    tile('결함 위치를 찾은 비율', rate(s.location_recall)),
    tile('위치·유형까지 맞춘 비율', rate(s.type_recall)),
    tile('검출 중 맞은 비율', percent1(s.precision)),
    tile('종합 점수', s.f1.toFixed(3)),
    tile('박스 위치 정확도', percent1(s.map50)),
    tile('정상 기판 오검출', `${fraction(s.controls_flagged)}장`),
  ] : [
    tile('불량 기판을 찾은 비율', percent1(s.recall)),
    tile('불량 판정 중 맞은 비율', percent1(s.precision)),
    tile('종합 점수', s.f1.toFixed(3)),
    tile('추론 시간', s.cpu_ms_median ? `${s.cpu_ms_median} ms` : '—'),
  ];
  return Section({title: '성능 평가 결과', body: `<div class="metric-tiles">${tiles.join('')}</div>`});
}

function byType() {
  const evaluation = card.evaluation;
  if (!evaluation) return '';
  const rows = evaluation.by_type.map(row => {
    const recall = row.tp / (row.tp + row.fn || 1), precision = row.tp / (row.tp + row.fp || 1);
    const bar = value => `<span class="progress progress--inline"><i style="width:${value * 100}%;background:${typeColor(row.id)}"></i></span>${percent1(value)}`;
    return `<tr><td><span class="legend-key"><i style="background:${typeColor(row.id)}"></i>${escape(state.classes[row.id] || row.id)}</span></td>
      <td class="is-end">${row.tp}</td><td class="is-end">${row.fp}</td><td class="is-end">${row.fn}</td><td>${bar(recall)}</td><td>${bar(precision)}</td></tr>`;
  });
  return Section({title: '불량 유형별 정확도', className: 'model-types', variant: 'flush',
    body: Table({variant: 'compact', rows, minWidth: 560, caption: '유형별 테스트 성능',
      columns: [{label: '불량 유형'}, {label: '맞게 찾음', align: 'end'}, {label: '잘못 찾음', align: 'end'}, {label: '놓침', align: 'end'}, {label: '찾은 비율'}, {label: '맞은 비율'}]})});
}

export async function renderModel() {
  const root = $('#view-model');
  if (!card && !failed) {
    root.innerHTML = `<div class="page-grid page-grid--half">${Section({title: '사용 중인 모델', state: 'loading'})}${Section({title: '사용 현황', state: 'loading'})}</div>`;
    try { card = await api('/api/model'); } catch (error) { failed = true; root.innerHTML = Section({title: '사용 중인 모델', body: EmptyState({message: error.message})}); return; }
  }
  if (!card) return;
  root.innerHTML = `<div class="page-grid page-grid--half">${info()}${operations()}</div>
    ${testMetrics()}
    ${byType()}`;
}


