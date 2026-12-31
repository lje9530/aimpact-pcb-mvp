import {DateRange, Footer, Header, Select, Sidebar, Toast, showToast} from './components/ui/index.js';
import {bindMarkTooltip} from './components/charts/tooltip.js';
import {config, dataRange, filterBounds, loadItems, onItemsChanged, prefs, state} from './store.js';
import {renderAnalytics} from './views/analytics.js';
import {renderDashboard, resizeDashboard} from './views/dashboard.js';
import {bindHistory, renderHistory} from './views/history.js';
import {renderData} from './views/data.js';
import {renderSettings} from './views/settings.js';
import {renderUpload} from './views/upload.js';
import {renderTypes} from './views/types.js';
import {renderModel} from './views/model.js';
import {bindWorkbench, openItem, renderQueue, renderWorkbench, selectItem} from './views/workbench.js';

const $ = selector => document.querySelector(selector);

const views = {
  dashboard: {title: 'AI 기반 반도체·전자부품 외관불량 판정 대시보드', description: 'AI 기반 비전검사 및 검사데이터 정형화 MVP', filters: true, render: renderDashboard},
  workbench: {title: '검사 관리', render: renderWorkbench},
  upload: {title: '이미지 업로드', render: renderUpload},
  history: {title: '검사 결과', render: renderHistory},
  analytics: {title: '통계 분석', filters: true, render: renderAnalytics},
  types: {title: '불량 유형 관리', render: renderTypes},
  model: {title: '모델 관리', render: renderModel},
  data: {title: '데이터 관리', render: renderData},
  settings: {title: '설정', render: renderSettings},
};

const navItems = () => [
  {id: 'dashboard', label: '대시보드', icon: 'dashboard', href: '#dashboard'},
  {id: 'workbench', label: '검사 관리', icon: 'scan', href: '#workbench'},
  {id: 'upload', label: '이미지 업로드', icon: 'upload', href: '#upload'},
  {id: 'history', label: '검사 결과', icon: 'results', href: '#history'},
  {id: 'types', label: '불량 유형 관리', icon: 'tag', href: '#types'},
  {id: 'data', label: '데이터 관리', icon: 'database', href: '#data'},
  {id: 'model', label: '모델 관리', icon: 'cpu', href: '#model'},
  {id: 'analytics', label: '통계 분석', icon: 'chart', href: '#analytics'},
  {id: 'settings', label: '설정', icon: 'settings', href: '#settings'},
];

const healthRow = (label, value) => ({label, state: value === null ? 'warn' : value ? 'ok' : 'error', text: value === null ? '확인 중' : value ? '정상' : '오류'});

function renderSidebar() {
  $('#sidebar').innerHTML = Sidebar({
    brand: 'AIMPACT', subtitle: 'PCB 품질검사 시스템', items: navItems(), active: state.view,
    status: [healthRow('AI 모델 상태', state.health.server === false ? false : Boolean(config.modelVersion)), healthRow('데이터베이스', state.health.database), healthRow('저장소', state.health.database), healthRow('서버 상태', state.health.server)],
    profile: {name: prefs.reviewerName || '담당자 미지정', role: '검사 담당자', href: '#settings'},
  });
}

function renderHeader() {
  const view = views[state.view];
  const range = dataRange();
  const {start, end} = filterBounds();
  const products = [...new Set(state.items.map(item => item.product))].sort();
  const filters = view.filters ? `${DateRange({name: 'period', start, end, min: range.min, max: range.max})}
    ${Select({value: state.filters.product, placeholder: '전체 제품', 'data-filter': 'product', 'aria-label': '제품', options: products.map(product => ({value: product, label: product}))})}` : '';
  $('#page-header').innerHTML = Header({title: view.title, description: view.description, filters, variant: state.view === 'dashboard' ? 'default' : 'compact'});
}

function renderFooter() {
  $('#app-footer').innerHTML = Footer({
    start: '© 2026 AIMPACT Quality Inspection System. All rights reserved.',
    end: `버전 ${config.appVersion || '—'}`,
  });
}

function renderView() {
  views[state.view].render();
}

function showPage() {
  const key = location.hash.slice(1);
  state.view = Object.hasOwn(views, key) ? key : 'dashboard';
  for (const name of Object.keys(views)) $(`#view-${name}`).hidden = name !== state.view;
  document.title = `${views[state.view].title} · AIMPACT`;
  // Sub pages fit the window (panels scroll inside); the dashboard and 설정 scroll as ordinary pages.
  document.body.dataset.view = state.view;
  document.body.toggleAttribute('data-fit', !['dashboard', 'settings'].includes(state.view));
  renderSidebar(); renderHeader(); renderView();
}

function bindShell() {
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'open-item' && target.dataset.id) openItem(Number(target.dataset.id));
  });
  $('#page-header').addEventListener('change', event => {
    const {range, filter} = event.target.dataset;
    if (range === 'period-start') state.filters.start = event.target.value;
    else if (range === 'period-end') state.filters.end = event.target.value;
    else if (filter === 'product') state.filters.product = event.target.value;
    else return;
    renderView();
  });
  $('#view-dashboard').addEventListener('click', event => {
    const tab = event.target.closest('[data-tab="recent"]');
    if (tab) { state.recent = tab.dataset.value; renderDashboard(); }
  });
  $('#view-dashboard').addEventListener('change', event => {
    if ('trend' in event.target.dataset) { state.trendDays = Number(event.target.value); renderDashboard(); }
  });
  bindMarkTooltip($('#view-dashboard'));
  bindWorkbench();
  bindHistory();
  window.addEventListener('hashchange', showPage);
  document.addEventListener('prefs-change', renderSidebar);
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resizeDashboard, 120); });
}

onItemsChanged(() => {
  renderSidebar(); renderHeader(); renderQueue();
  if (state.view !== 'workbench') renderView();
});

document.documentElement.classList.toggle('fixed-scale', !prefs.fluidScale);
$('#toast-region').innerHTML = Toast();
renderFooter();
bindShell();
showPage();
loadItems()
  .then(() => selectItem(state.items.find(item => item.ai_result === 'NG' && !item.final_result)?.id || state.items[0]?.id))
  .catch(error => showToast(error.message, {tone: 'danger'}));
