import {
  Badge, Button, Card, Chip, Choice, EmptyState, Field, Input, Section, Tabs, Textarea, escape, setButtonLoading, showToast,
} from '../components/ui/index.js';
import {
  api, badgeVariant, confidence, prefs, savePrefs, statusLabels, defectClasses, displayDate, isAutoConfirmed, isDetector, labels, loadItems, percent, route, state, status, typeNames,
} from '../store.js';
import {forgetDetail} from './dashboard.js';

// 검사 관리: queue | image viewer | review form — the former 검사 작업대.

const $ = selector => document.querySelector(selector);

function queueItems() {
  if (state.queue === 'pending') return state.items.filter(item => !item.final_result);
  if (state.queue === 'done') return state.items.filter(item => item.final_result);
  return state.items;
}

export function renderQueue() {
  const rows = queueItems();
  const done = state.items.filter(item => item.final_result).length;
  const tabs = Tabs({name: 'queue', value: state.queue, size: 'sm', label: '검토 상태', items: [
    {value: 'all', label: '전체', count: state.items.length},
    {value: 'pending', label: '대기', count: state.items.length - done},
    {value: 'done', label: '완료', count: done}]});
  $('#queue').innerHTML = Section({title: '검사 목록', meta: `${rows.length}건`, variant: 'flush', className: 'queue-section ui-section--divided',
    body: `<div class="queue-filters">${tabs}</div><div class="queue-items">${rows.map(item => {
      const key = status(item);
      // The tag is the judgement itself: 정상 (green) · 불량 (red) · 재검토 (amber, waiting for a person).
      const caption = statusLabels[key];
      return `<button class="queue-row" type="button" data-id="${item.id}" aria-pressed="${state.selected === item.id}">
        <span class="thumb"><img loading="lazy" alt="" src="${route(item.id)}/image/test"></span>
        <span class="queue-text"><strong>${escape(item.product)}</strong><small>${escape(item.external_id)}</small><small>${escape(item.supplier)}</small></span>
        ${Badge({label: caption, variant: badgeVariant(key), size: 'sm'})}</button>`;
    }).join('') || EmptyState({message: '표시할 검사 기록이 없습니다.'})}</div>`});
}

function boxStyle(item, [x1, y1, x2, y2]) {
  return `left:${100 * x1 / item.width}%;top:${100 * y1 / item.height}%;width:${100 * (x2 - x1) / item.width}%;height:${100 * (y2 - y1) / item.height}%`;
}

function plate(item, variant, overlay = false) {
  const region = Number.isInteger(state.focus) ? item.signals[state.focus]?.box : null;
  const anchor = region ? [(region[0] + region[2]) / 2 / item.width, (region[1] + region[3]) / 2 / item.height] : [.5, .5];
  const transform = `transform:scale(${state.zoom});transform-origin:${anchor[0] * 100}% ${anchor[1] * 100}%`;
  const showDetection = variant === 'test' && !overlay && isDetector(item) && state.showBoxes;
  const detections = showDetection ? item.signals.slice(0, 20).map((signal, index) => {
    if (region && state.focus !== index) return '';
    const label = `${state.classes[signal.type]} ${percent(signal.score)}`;
    const y = signal.box[1] / item.height;
    const x = signal.box[0] / item.width;
    return `<button type="button" class="detection-box${y < .08 ? ' inset-label' : ''}${x > .78 ? ' right-label' : ''}" data-signal="${index}" style="${boxStyle(item, signal.box)}" aria-label="${escape(label)} 확대">${state.zoom === 1 ? `<span>${escape(label)}</span>` : ''}</button>`;
  }).join('') : '';
  const marker = region && !showDetection ? `<i class="focus-mark" style="${boxStyle(item, region)}"></i>` : '';
  const title = variant === 'test' ? '검사 이미지' : '기준 이미지';
  const style = `--ratio:${item.width} / ${item.height};--image-width:${item.width / item.height * 100}cqh`;
  return `<figure class="capture"><div class="plate-holder"><div class="plate" style="${style}"><div class="plate-layer" style="${transform}">
    <img src="${route(item.id)}/image/${variant}" alt="PCB ${title}" draggable="false">
    ${overlay ? `<img class="overlay" src="${route(item.id)}/difference" alt="" draggable="false">` : ''}${detections}${marker}
    </div></div></div><figcaption>${title}${overlay ? ' · 이진 차이' : ''}</figcaption></figure>`;
}

export function renderViewer() {
  const item = state.item;
  if (!item) {
    $('#viewer').innerHTML = Section({title: '검사 이미지', body: EmptyState({message: '검사 대기열에서 이미지를 선택하세요.', icon: 'image'})});
    return;
  }
  const paired = state.mode === 'compare';
  const source = item.data_source.startsWith('DeepPCB') ? (item.external_id.endsWith('-CTRL') ? 'DeepPCB · 정상 기판' : 'DeepPCB · 예제') : item.data_source;
  const selected = Number.isInteger(state.focus) ? item.signals[state.focus] : null;
  const modes = Tabs({name: 'mode', variant: 'segment', value: state.mode, label: '이미지 보기', items: [
    {value: 'inspect', label: '검사 이미지'},
    {value: 'compare', label: '나란히 비교', disabled: !item.reference_file},
    {value: 'difference', label: '차이 보기', disabled: !item.reference_file}]});
  const tools = `${isDetector(item) ? Button({label: '탐지 박스', icon: 'boxes', variant: 'ghost', size: 'sm', pressed: state.showBoxes, disabled: state.mode === 'difference', attrs: {'data-boxes': ''}}) : ''}
    ${Button({label: `${state.zoom}×`, icon: 'zoom', variant: 'secondary', size: 'sm', attrs: {'data-zoom': '', 'aria-label': `확대 ${state.zoom}배, 눌러서 전환`}})}`;
  const signals = item.signals.length
    ? `<div class="signal-list">${item.signals.slice(0, 20).map((signal, index) => Chip({label: state.classes[signal.type], value: percent(signal.score), icon: 'crosshair', tone: 'detect', pressed: state.focus === index, attrs: {'data-signal': index}})).join('')}</div>${item.signals.length > 20 ? '<p class="muted small">점수 상위 20곳 표시</p>' : ''}`
    : EmptyState({variant: 'inline', message: item.ai_result === 'WAIT' ? 'AI가 판정하지 못한 이미지입니다.' : '검출된 결함이 없습니다.'});
  $('#viewer').innerHTML = Section({title: item.product, subtitle: `${escape(item.external_id)} · ${displayDate(item.inspected_at)}`, variant: 'flush', className: 'viewer-section ui-section--divided',
    actions: Badge({label: source, variant: 'neutral'}),
    body: `<div class="viewer-toolbar">${modes}<div class="viewer-actions">${tools}</div></div>
      <div class="imaging ${paired ? 'paired' : ''}">${plate(item, 'test', state.mode === 'difference')}${paired ? plate(item, 'reference') : ''}</div>
      <div class="viewer-foot"><span>${item.width} × ${item.height} px${item.roi ? ' · 검사 영역 지정' : ''}</span><span>${selected ? `선택 위치 (${selected.box[0]}, ${selected.box[1]}) px` : ''}</span></div>
      <div class="signals"><div class="signals-head"><h3>검출된 결함</h3><span class="muted">${item.signals.length}곳</span></div>${signals}</div>`});
}

export function renderReview() {
  const item = state.item;
  if (!item) {
    $('#review').innerHTML = Section({title: '최종 판정', body: EmptyState({message: '선택된 검사 기록이 없습니다.'})});
    return;
  }
  const scoreHelp = item.ai_result === 'WAIT' ? 'AI 판정 없음' : item.score === null ? '검출 결과 없음' : `AI 신뢰도 ${confidence(item.score)}`;
  const startingResult = item.final_result || (item.ai_result === 'WAIT' ? '' : item.ai_result);
  const chosen = item.final_types || item.ai_types;
  const auto = isAutoConfirmed(item);
  const verdict = status(item);
  const progress = Badge({label: statusLabels[verdict], variant: badgeVariant(verdict)});
  const aiCard = Card({variant: 'muted', padding: 'sm', className: 'ai-card', body: `
    <div class="ai-card__head"><h3>AI 판정</h3>${Badge({label: labels[item.ai_result], variant: badgeVariant(item.ai_result)})}</div>
    <strong title="${typeNames(item.ai_types)}">${typeNames(item.ai_types)}</strong><div class="muted small">${scoreHelp}${item.ms === null ? '' : ` · CPU ${item.ms.toFixed(1)} ms`}</div>`});
  const history = `<details class="audit"><summary>판정 이력 ${item.history.length}건</summary>${item.history.length ? `<ul>${item.history.map(entry =>
    `<li><b>${entry.revision}차 · ${labels[entry.result]} · ${escape(entry.reviewer)}</b><br><span>${displayDate(entry.created_at)} UTC</span>${entry.note ? `<p>${escape(entry.note)}</p>` : ''}</li>`).join('')}</ul>` : '<p class="audit__empty">아직 판정하지 않았습니다.</p>'}</details>`;
  $('#review').innerHTML = Section({title: '최종 판정', actions: progress, className: 'review-section ui-section--divided', body: `
    ${aiCard}
    <dl class="facts"><div><dt>협력사 판정</dt><dd>${escape(labels[item.reported_result] || item.reported_result || '—')}${item.reported_type ? ` · ${escape(item.reported_type)}` : ''}</dd></div>
      <div><dt>협력사 · 로트</dt><dd>${escape(item.supplier)} · ${escape(item.batch || '—')}</dd></div></dl>
    ${history}
    <form id="review-form" class="review-form">
      <fieldset><legend>담당자 최종판정</legend><div class="decision">
        ${Choice({type: 'radio', name: 'result', value: 'OK', label: '정상', checked: startingResult === 'OK', required: true, variant: 'tile', tone: 'ok'})}
        ${Choice({type: 'radio', name: 'result', value: 'NG', label: '불량', checked: startingResult === 'NG', required: true, variant: 'tile', tone: 'ng'})}</div></fieldset>
      <fieldset id="review-types" ${startingResult !== 'NG' ? 'disabled' : ''}><legend>불량유형</legend><div class="type-choices">${defectClasses().map(([id, name]) =>
        Choice({name: 'kind', value: id, label: name, checked: chosen.includes(id)})).join('')}</div></fieldset>
      ${Field({label: '담당자', required: true, control: Input({name: 'reviewer', placeholder: '담당자 이름', value: (item.reviewer === '데모 담당자' || auto ? '' : item.reviewer) || (prefs.rememberReviewer ? prefs.reviewerName : ''), required: true, maxlength: 60})})}
      ${Field({label: state.requireNoteNg ? '검토 메모 · 불량 판정 시 필수' : '검토 메모', optional: !state.requireNoteNg, className: 'review-note', control: Textarea({name: 'note', rows: 3, required: state.requireNoteNg && startingResult === 'NG', maxlength: 500, placeholder: '이미지에서 확인한 근거를 기록하세요', value: item.note === '공개 라벨 기반 시연용 검토 기록' || auto ? '' : item.note || ''})})}
      ${Button({label: '최종판정 저장', variant: 'primary', type: 'submit', block: true})}
    </form>`});
}

export async function selectItem(id) {
  state.selected = id;
  renderQueue();
  if (!id) { state.item = null; renderViewer(); renderReview(); return; }
  try {
    const item = await api(route(id));
    if (state.selected !== id) return;
    state.item = item;
    state.mode = item.reference_file && !isDetector(item) ? 'difference' : 'inspect';
    state.focus = null;
    state.zoom = 1;
    state.showBoxes = prefs.showBoxes;
    renderViewer(); renderReview();
  } catch (error) { showToast(error.message, {tone: 'danger'}); }
}

/** Jump from any page to one record in 검사 관리. */
export async function openItem(id) {
  state.queue = 'all';
  if (location.hash !== '#workbench') location.hash = 'workbench';
  await selectItem(id);
}

export function renderWorkbench() {
  renderQueue(); renderViewer(); renderReview();
}

export function bindWorkbench() {
  $('#queue').addEventListener('click', event => {
    const tab = event.target.closest('[data-tab="queue"]');
    if (tab) {
      state.queue = tab.dataset.value;
      renderQueue();
      const rows = queueItems();
      if (!rows.some(item => item.id === state.selected)) selectItem(rows[0]?.id);
      return;
    }
    const row = event.target.closest('[data-id]');
    if (row) selectItem(Number(row.dataset.id));
  });
  $('#viewer').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !state.item) return;
    if (button.dataset.tab === 'mode') { state.mode = button.dataset.value; state.focus = null; state.zoom = 1; }
    if ('boxes' in button.dataset) { state.showBoxes = !state.showBoxes; state.focus = null; state.zoom = 1; }
    if ('zoom' in button.dataset) { if (state.zoom === 3) state.focus = null; state.zoom = state.zoom === 1 ? 2 : state.zoom === 2 ? 3 : 1; }
    if ('signal' in button.dataset) { state.focus = Number(button.dataset.signal); state.zoom = 3; }
    renderViewer();
  });
  $('#review').addEventListener('change', event => {
    if (event.target.name !== 'result') return;
    const show = event.target.value === 'NG';
    $('#review-types').disabled = !show;
    $('#review-form').elements.note.required = show && state.requireNoteNg;
  });
  $('#review').addEventListener('submit', async event => {
    if (event.target.id !== 'review-form' || !state.item) return;
    event.preventDefault();
    const data = new FormData(event.target), submit = event.submitter;
    const itemId = state.item.id;
    setButtonLoading(submit, true, '저장 중…');
    try {
      const updated = await api(`${route(itemId)}/review`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
        result: data.get('result'), types: data.getAll('kind').map(Number), reviewer: data.get('reviewer'), note: data.get('note'), revision: state.item.revision || 0,
      })});
      forgetDetail(itemId);
      if (prefs.rememberReviewer) savePrefs({reviewerName: String(data.get('reviewer')).trim()});
      if (state.selected === itemId) { state.item = updated; renderReview(); }
      await loadItems();
      if (state.queue === 'pending' && state.selected === itemId) await selectItem(queueItems()[0]?.id);
      showToast('최종판정이 저장되었습니다.');
    } catch (error) { showToast(error.message, {tone: 'danger'}); }
    finally { if (submit.isConnected) setButtonLoading(submit, false, '최종판정 저장'); }
  });
}
