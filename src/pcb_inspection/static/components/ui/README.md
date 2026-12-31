# components/ui

빌드 단계 없이 브라우저에서 바로 쓰는 ES 모듈 컴포넌트입니다. 컴포넌트는 HTML 문자열을 돌려주는 함수이고, 스타일은 같은 이름의 `.css` 파일에 있습니다. 색, 간격, 반경 같은 값은 모두 [tokens.css](tokens.css)에서 가져옵니다.

```js
import {Button, Section, StatCard} from './components/ui/index.js';

root.innerHTML = Section({
  title: '최근 검사 내역',
  more: {href: '#history'},
  body: Button({label: '엑셀 내려받기', icon: 'download', variant: 'secondary', href: '/api/export.xlsx'}),
});
```

- 스타일 로드: `index.css` 하나만 불러오면 토큰과 모든 컴포넌트 CSS가 함께 들어옵니다.
- 이스케이프: 텍스트 prop(`label`, `title`, `message` …)은 컴포넌트 안에서 이스케이프됩니다. `body`, `actions`, `filters`, `control`, `*Html` prop은 신뢰된 마크업으로 그대로 넣습니다.
- 이벤트: 컴포넌트는 리스너를 붙이지 않습니다. 화면 코드가 컨테이너에 이벤트를 위임하고 `data-*` 속성으로 대상을 구분합니다. 예외는 `bindDialog`, `showToast`, `setButtonLoading`처럼 이름이 동작을 드러내는 헬퍼입니다.

## 컴포넌트

| 컴포넌트 | Variant · 옵션 | 상태 |
| --- | --- | --- |
| **Button** | `primary` · `secondary` · `ghost` · `danger` · `link` / size `sm` · `md` / `icon`, `iconAfter`, `iconOnly`, `block`, `href`(→ `<a>`) | hover · active · focus-visible · disabled(`aria-disabled` for links) · loading(`aria-busy` + 스피너, `setButtonLoading`) · pressed(`aria-pressed`, 토글) |
| **Badge** | `ok`(정상) · `ng`(불량) · `wait`(재검토·대기) · `info`(진행 상태) · `neutral` / size `sm` · `md` / `dot` | 정적 표시 |
| **Card** | `default` · `muted` · `outline` / padding `none` · `sm` · `md` · `lg` / `interactive` 또는 `href` | hover(테두리·그림자) · active · focus-visible · selected(`aria-pressed`/`aria-current`) · disabled |
| **Section** | `default` · `flush`(본문 여백 없음, 표·이미지) / `ui-section--divided` 클래스로 헤더 구분선 / `title`, `subtitle`, `meta`, `actions`, `more` | ready · loading(`aria-busy` + 스켈레톤) · empty(EmptyState) |
| **StatCard** | tone `blue` · `green` · `red` · `amber` · `violet` · `neutral` / `delta: {text, direction, sentiment, period}` | ready · loading · 좁은 폭(≤230px)에서 아이콘이 위로 쌓이는 레이아웃 · `href`로 interactive |
| **Tabs** | `pill`(목록 필터) · `segment`(툴바 안) / size `sm` · `md` / 항목별 `count` | hover · selected(`aria-pressed`) · disabled · focus-visible |
| **Chip** | tone `neutral` · `detect`(탐지 박스와 같은 주황) / `icon`, `value` | hover · pressed · disabled · focus-visible |
| **Choice** | `tile`(정상/불량) · `chip`(불량유형) / tone `primary` · `ok` · `ng` / `radio` · `checkbox` | hover · checked · focus-visible · disabled |
| **Field** | layout `stack` · `inline` / `required`(*), `optional`("선택"), `hint` | — (상태는 안의 컨트롤이 가짐) |
| **Input · Textarea · Select** | size `sm` · `md` / Select `placeholder` | hover · focus-visible · disabled · invalid(`aria-invalid`) |
| **Checkbox** | — | checked · focus · disabled (네이티브) |
| **DateRange** | size `md` / `min`, `max` | hover · focus-within |
| **Table** | `default` · `compact` / `minWidth`, `footer`, `empty` | 행 hover · 빈 상태 행 |
| **EmptyState** | `block`(아이콘 포함) · `inline`(한 줄) · `row`(표 행, `colspan`) | — |
| **Dialog** | size `md` · `lg` / `formId`(푸터 submit 연결) · `confirmAction({title, message, confirmLabel, tone})` 공용 확인창 | 열림·닫힘(`showModal`/`close`), Esc·배경 클릭·`[data-dialog-close]`로 닫힘 |
| **Header** | `default`(대시보드 큰 제목) · `compact`(하위 화면) / `filters`, `actions` | — |
| **Footer** | `start`, `end` | — |
| **Sidebar** | 항목 `href`(경로) · `action`(`data-action` 버튼) · `disabled`("준비 중") / 시스템 상태 `ok` · `warn` · `error` / `profile` {name, role, href} | 항목 hover · active(`aria-current="page"`) · focus-visible · disabled / 960px 이하에서 상단 가로 바 |
| **Stepper** | `steps`, `current`, `done` | 단계마다 complete(체크) · current(`aria-current="step"`) · upcoming |
| **Dropzone** | size `md` · `lg` / `multiple`, `accept` | hover · focus-within · dragging(`bindDropzone`) · filled(`setDropzoneSummary`) · disabled |
| **Switch** | size `sm` · `md` | on · off · hover · focus-visible · disabled (`role="switch"`) |
| **Toast** | tone `default` · `danger` | 표시 후 4초 뒤 자동 숨김, `role=status` |
| **Icon** | 이름 26종(`dashboard`, `scan`, `upload`, `results` …) / `size`, `label` | `label`이 없으면 `aria-hidden` |

차트(`components/charts/`)는 UI 컴포넌트와 분리했습니다. `Donut`, `BarList`, `mountLineChart`가 있고, 색은 `--series-*`와 `--trend-*` 토큰을 씁니다. 범주형 7색과 정상·불량·재검토 3색은 색각이상 시뮬레이션 검사를 통과한 값입니다.
