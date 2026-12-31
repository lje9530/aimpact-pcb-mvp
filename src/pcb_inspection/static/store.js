import {escape} from './components/ui/index.js';

// App state, API access and the domain rules every view shares.

const body = document.body.dataset;
export const config = {singleImage: body.singleImage === 'true', modelVersion: body.modelVersion || '', appVersion: body.appVersion || ''};

/** Per-browser preferences (설정 → 검토 화면 · 화면 표시). Shared rules live on the server instead. */
const PREFS_KEY = 'aimpact-prefs';
const DEFAULT_PREFS = {rememberReviewer: true, reviewerName: '', showBoxes: true, fluidScale: true, trendDays: 7};
export const prefs = (() => {
  try { return {...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')}; } catch (_) { return {...DEFAULT_PREFS}; }
})();
export function savePrefs(changes) {
  Object.assign(prefs, changes);
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  document.dispatchEvent(new CustomEvent('prefs-change'));
}

export const state = {
  items: [], classes: {}, item: null, selected: null, queue: 'all', view: 'dashboard',
  mode: 'inspect', focus: null, zoom: 1, cutoff: .7, autoConfirm: true, autoConfirmClean: false, requireNoteNg: false, showBoxes: prefs.showBoxes,
  filters: {start: '', end: '', product: ''}, recent: 'all', trendDays: prefs.trendDays, historyType: null, uploadTab: 'images',
  health: {database: null, server: null}, loaded: false,
};

export async function api(url, options) {
  let resp;
  try {
    resp = await fetch(url, options);
    state.health.server = true;
  } catch (error) {
    state.health.server = false;
    throw new Error('서버에 연결할 수 없습니다. 로컬 서버가 실행 중인지 확인하세요.');
  }
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || `요청에 실패했습니다. (${resp.status})`);
  return data;
}

export const route = id => `/api/inspections/${id}`;
export const labels = {OK: '정상', NG: '불량', WAIT: '판정 보류'};
export const statusLabels = {OK: '정상', NG: '불량', WAIT: '재검토'};
export const badgeVariant = result => result === 'OK' ? 'ok' : result === 'NG' ? 'ng' : 'wait';

export const percent = value => value === null || value === undefined ? '—' : `${Math.round(value * 100)}%`;
export const percent1 = value => `${(value * 100).toFixed(1)}%`;
export const confidence = value => value === null || value === undefined ? '—' : percent1(value);
export const displayDate = value => escape(value ? value.replace('T', ' ').slice(0, 16) : '—');
export const shortDateTime = value => escape(value ? value.replace('T', ' ').slice(5, 16) : '—');
export const dayOf = item => item.inspected_at.slice(0, 10);
export const defectClasses = () => Object.entries(state.classes).filter(([id]) => id !== '0').map(([id, name]) => [Number(id), name]);
export const typeNames = values => (values ?? []).map(kind => escape(state.classes[kind])).join(', ') || '—';
/** Records the server confirmed on its own (AI 신뢰도 ≥ 재검토 기준); people only review the rest. */
export const AUTO_REVIEWER = 'AI 자동 확정';
export const isAutoConfirmed = item => item.reviewer === AUTO_REVIEWER;
/** Records a person judged — the only ones that say anything about AI accuracy. */
export const humanReviewed = item => Boolean(item.final_result) && !isAutoConfirmed(item) && item.ai_result !== 'WAIT';
export const needsReview = item => !item.final_result && (item.ai_result === 'WAIT' || item.score === null || item.score < state.cutoff);
export const isDetector = item => item.model_version.startsWith('pcb-yolo');
export const currentTypes = item => item.final_result ? item.final_types || [] : item.ai_types || [];

/**
 * One status per record, used by every view:
 * final judgement if reviewed; otherwise 재검토(WAIT) when the AI draft needs a person; otherwise the AI draft.
 */
export function status(item) {
  if (item.final_result) return item.final_result;
  return needsReview(item) ? 'WAIT' : item.ai_result;
}

/** Categorical color per defect type id — fixed slots, so a type keeps its color under every filter. */
export const typeColor = kind => `var(--series-${((Number(kind) - 1) % 7) + 1})`;

/** Items inside the header filters (기간 · 제품). Empty start/end fall back to the data's own range. */
export function dataRange(items = state.items) {
  const days = items.map(dayOf).sort();
  return {min: days[0] || '', max: days[days.length - 1] || ''};
}
export function filterBounds() {
  const range = dataRange();
  return {start: state.filters.start || range.min, end: state.filters.end || range.max};
}
export function filteredItems() {
  const {start, end} = filterBounds();
  const {product} = state.filters;
  return state.items.filter(item => {
    const day = dayOf(item);
    return (!product || item.product === product) && (!start || day >= start) && (!end || day <= end);
  });
}

const listeners = new Set();
export const onItemsChanged = listener => listeners.add(listener);

/** Fetch every record once; dashboard, analytics and history aggregate on the client. */
export async function loadItems() {
  try {
    const data = await api('/api/inspections');
    state.items = data.items;
    state.classes = data.classes;
    state.cutoff = data.settings.review_cutoff;
    state.autoConfirm = data.settings.auto_confirm;
    state.autoConfirmClean = data.settings.auto_confirm_clean;
    state.requireNoteNg = data.settings.require_note_ng;
    state.health.database = true;
    state.loaded = true;
  } catch (error) {
    if (state.health.server !== false) state.health.database = false;
    listeners.forEach(listener => listener());
    throw error;
  }
  listeners.forEach(listener => listener());
}

export function shiftDay(day, delta) {
  if (!day) return '';
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}
