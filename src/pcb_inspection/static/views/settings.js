import {Badge, Button, Icon, Input, Select, Switch, confirmAction, escape, setButtonLoading, showToast} from '../components/ui/index.js';
import {api, config, loadItems, percent, prefs, savePrefs, state} from '../store.js';

// 설정: plain rows on the page background (name · control), grouped under headings; 시스템 정보 as a light aside.
// 판정 기준 and 데이터 apply to everyone (server); 검토 화면 and 화면 표시 are this browser's preferences.

const $ = selector => document.querySelector(selector);
let model = null;
let mounted = false;

const row = (key, label, control) => `<div class="setting-row" data-row="${key}">
    <span class="setting-row__label">${escape(label)}</span>
    <div class="setting-row__control"><span class="setting-saved" aria-live="polite"></span>${control}</div></div>`;

const group = (title, scope, body, className = '') => `<section class="setting-group ${className}">
    <header><h2>${escape(title)}</h2>${scope ? Badge({label: scope, variant: 'info', size: 'sm'}) : ''}</header>${body}</section>`;

function render() {
  const auto = state.autoConfirm;
  const judgement = group('판정 기준', '모든 사용자', [
    row('cutoff', 'AI 신뢰도 기준', `<div class="setting-range"><input type="range" id="cutoff" min="30" max="95" step="5" value="${Math.round(state.cutoff * 100)}" aria-label="AI 신뢰도 기준" style="--fill:${(state.cutoff * 100 - 30) / 65 * 100}%"><output id="cutoff-value" for="cutoff">${percent(state.cutoff)}</output></div>`),
    row('auto_confirm', 'AI 판정 자동 확정', Switch({id: 'auto_confirm', checked: auto, label: 'AI 판정 자동 확정'})),
    row('auto_confirm_clean', '결함이 없는 이미지도 자동 확정', Switch({id: 'auto_confirm_clean', checked: state.autoConfirmClean, disabled: !auto, label: '결함이 없는 이미지도 자동 확정'})),
    row('require_note_ng', '불량 판정 시 메모 필수', Switch({id: 'require_note_ng', checked: state.requireNoteNg, label: '불량 판정 시 메모 필수'})),
  ].join(''));
  const review = group('검토 화면', '이 브라우저', [
    row('pref-name', '담당자 이름', Input({id: 'pref-name', size: 'sm', value: prefs.reviewerName, placeholder: '이름 입력', maxlength: 60, autocomplete: 'name', 'aria-label': '담당자 이름', className: 'setting-input'})),
    row('pref-remember', '판정할 때 이름 자동 입력', Switch({id: 'pref-remember', checked: prefs.rememberReviewer, label: '판정할 때 이름 자동 입력'})),
    row('pref-boxes', '탐지 박스 기본 표시', Switch({id: 'pref-boxes', checked: prefs.showBoxes, label: '탐지 박스 기본 표시'})),
  ].join(''));
  const display = group('화면 표시', '이 브라우저', [
    row('pref-scale', '큰 화면에서 글자 자동 확대', Switch({id: 'pref-scale', checked: prefs.fluidScale, label: '큰 화면에서 글자 자동 확대'})),
    row('pref-trend', '대시보드 추이 기본 기간', Select({id: 'pref-trend', size: 'sm', value: prefs.trendDays, 'aria-label': '대시보드 추이 기본 기간',
      options: [{value: 7, label: '최근 7일'}, {value: 14, label: '최근 14일'}, {value: 30, label: '최근 30일'}]})),
  ].join(''));
  const data = group('데이터', '모든 사용자', [
    row('backup', '전체 DB 백업', Button({label: '백업 받기', icon: 'download', variant: 'secondary', size: 'sm', href: '/api/backup.sqlite3', download: ''})),
    row('reset', '데모 데이터로 초기화', Button({label: '초기화', variant: 'danger', size: 'sm', attrs: {id: 'reset-demo'}})),
  ].join(''));
  const info = [['앱 버전', config.appVersion || '—'], ['AI 모델', model?.version || config.modelVersion || '—'], ['실행 장치', model?.device || '—']];
  const about = `<aside class="settings-about" aria-label="시스템 정보"><h2>시스템 정보</h2><dl>${info.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl></aside>`;
  // Settings in one column on the left; read-only 시스템 정보 sits quietly in the space on the right.
  $('#view-settings').innerHTML = `<div class="settings-page"><div class="settings-col">${judgement}${review}${display}${data}</div>${about}</div>`;
}

/** Show a short "저장됨" next to the control that changed. */
function flash(key) {
  const slot = document.querySelector(`[data-row="${key}"] .setting-saved`);
  if (!slot) return;
  slot.innerHTML = `${Icon('check', {size: 14})}저장됨`;
  slot.classList.add('is-visible');
  setTimeout(() => slot.classList.remove('is-visible'), 1600);
}

async function saveServer(key, changes) {
  try {
    const result = await api('/api/settings', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(changes)});
    await loadItems();
    flash(key);
    if (result.confirmed) showToast(`${result.confirmed}건을 AI 판정으로 확정했습니다.`);
  } catch (error) { showToast(error.message, {tone: 'danger'}); render(); }
}

function savePref(key, changes) {
  savePrefs(changes);
  if ('showBoxes' in changes) state.showBoxes = changes.showBoxes;
  if ('trendDays' in changes) state.trendDays = changes.trendDays;
  if ('fluidScale' in changes) document.documentElement.classList.toggle('fixed-scale', !changes.fluidScale);
  render();
  flash(key);
}

async function resetDemo(button) {
  if (!await confirmAction({title: '데모 데이터로 초기화', message: '모든 검사 기록과 판정 이력을 지우고 DeepPCB 예제 12건으로 되돌립니다. 되돌릴 수 없습니다.', confirmLabel: '초기화'})) return;
  setButtonLoading(button, true, '초기화 중…');
  try {
    const {records} = await api('/api/reset-demo', {method: 'POST'});
    state.selected = null; state.item = null;
    await loadItems();
    showToast(`예제 ${records}건으로 초기화했습니다.`);
  } catch (error) { showToast(error.message, {tone: 'danger'}); }
  finally { if (button.isConnected) setButtonLoading(button, false, '초기화'); }
}

function mount() {
  const root = $('#view-settings');
  root.addEventListener('input', event => {
    if (event.target.id !== 'cutoff') return;
    const value = Number(event.target.value) / 100;
    $('#cutoff-value').textContent = percent(value);
    event.target.style.setProperty('--fill', `${(value * 100 - 30) / 65 * 100}%`);
  });
  root.addEventListener('change', event => {
    const {id, checked, value} = event.target;
    if (id === 'cutoff') saveServer('cutoff', {review_cutoff: Number(value) / 100});
    if (['auto_confirm', 'auto_confirm_clean', 'require_note_ng'].includes(id)) saveServer(id, {[id]: checked});
    if (id === 'pref-name') savePref(id, {reviewerName: value.trim()});
    if (id === 'pref-remember') savePref(id, {rememberReviewer: checked});
    if (id === 'pref-boxes') savePref(id, {showBoxes: checked});
    if (id === 'pref-scale') savePref(id, {fluidScale: checked});
    if (id === 'pref-trend') savePref(id, {trendDays: Number(value)});
  });
  root.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (target?.id === 'reset-demo') resetDemo(target);
  });
  mounted = true;
}

export async function renderSettings() {
  if (!mounted) mount();
  render();
  if (!model) {
    try { model = await api('/api/model'); render(); } catch (_) { /* 시스템 정보 shows — */ }
  }
}
