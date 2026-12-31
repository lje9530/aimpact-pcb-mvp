# 프론트엔드 인벤토리

리디자인 전에 현재 프론트엔드를 그대로 기록한 문서입니다. 기준 커밋은 `e858d72`이고, 이 문서를 쓰면서 코드는 수정하지 않았습니다.

분석 대상 파일

| 파일 | 줄 수 | 역할 |
| --- | --- | --- |
| [src/pcb_inspection/templates/index.html](../../src/pcb_inspection/templates/index.html) | 68 | 유일한 HTML 템플릿: 앱 셸, 빈 섹션 컨테이너, 가져오기 대화상자 |
| [src/pcb_inspection/static/workbench.js](../../src/pcb_inspection/static/workbench.js) | 358 | 상태 관리, 해시 라우팅, 모든 화면 렌더링, 이벤트 처리 |
| [src/pcb_inspection/static/workbench.css](../../src/pcb_inspection/static/workbench.css) | 247 | 전체 스타일(단일 파일) |
| [src/pcb_inspection/web.py](../../src/pcb_inspection/web.py) | 366 | Flask 앱: 페이지 1개와 JSON/파일 API |

---

## 1. 기술 스택

### 프레임워크

- **서버**: Flask 3(Python). `GET /`에서 Jinja2 템플릿 `index.html` 하나를 렌더링합니다.
- **클라이언트**: 바닐라 JavaScript(ES2022, `'use strict'`)를 씁니다. React·Vue 같은 프레임워크, npm, 번들러, 빌드 단계가 모두 없습니다.
  - 렌더링: 화면마다 함수(`summary()`, `queue()`, `viewer()`, `review()`, `dashboard()`, `history()`)가 템플릿 리터럴로 HTML 문자열을 만든 뒤 컨테이너의 `innerHTML`을 통째로 교체합니다.
  - 상태: 전역 `state` 객체 하나에 모읍니다([workbench.js:12](../../src/pcb_inspection/static/workbench.js#L12)).
    `items, classes, item, selected, queue, view, mode, focus, zoom, cutoff, showBoxes`
  - 이벤트: 컨테이너(`#queue-items`, `#viewer`, `#review` 등)에 이벤트를 위임하고 `data-*` 속성으로 동작을 구분합니다.
  - XSS 방지: 직접 만든 `escape()` 함수로 이스케이프합니다.
  - 외부 스크립트 의존성: 없음.
- **Jinja 조건 분기**: `single_image` 값 하나만 씁니다(YOLO 가중치가 있으면 `true`). 이 값에 따라 세 가지가 달라집니다.
  - `PCB 이미지 검사` 버튼을 표시합니다.
  - `데이터 가져오기` 버튼이 primary에서 secondary로 바뀝니다.
  - 가져오기 대화상자의 ROI 도움말 문구가 바뀝니다.

### 스타일링

- 순수 CSS 파일 하나(`workbench.css`)만 씁니다. Tailwind, CSS Modules, 전처리기는 없습니다.
- **디자인 토큰**: `:root`에 CSS 변수 17개가 있습니다.
  - 기본색: `--ink`, `--muted`, `--line`, `--page`, `--panel`
  - 내비게이션: `--nav`, `--nav-ink`
  - 강조: `--primary`, `--primary-dark`, `--blue-soft`
  - 상태색: `--amber` / `--green` / `--red`와 각각의 `-soft`
- **토큰 밖 하드코딩 값**이 많습니다(아래 6.3 참고).
  - 색상 hex: 62종
  - `font-size` rem: 23종
  - `border-radius`: 10종(1–13px)
- **폰트**: `'Inter', 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui` 순으로 지정되어 있습니다. 웹폰트를 로드하지 않으므로 실제로는 OS 시스템 폰트가 쓰입니다.
- **아이콘**: 아이콘 라이브러리 없이 유니코드 문자를 씁니다(`▤ ▥ ◷ ＋ × ⌖`). 로고는 CSS 의사요소로 그립니다(`.brand i::before/::after`).
- **테마**: 라이트 모드만 있습니다(`color-scheme: light`). 다크 모드는 없습니다.
- **반응형 브레이크포인트** 3개
  - `≤1110px`: 사이드바 158px, 작업대 열 너비 축소
  - `≤875px`: 사이드바가 상단 sticky 가로 바로 바뀌고, 아이콘·푸터·부제가 숨겨짐
  - `≤700px`: 작업대 1열, 요약·이력 필터 2열, 대시보드 1열
- **모션**: `prefers-reduced-motion: no-preference`일 때만 버튼·링크 배경과 테두리에 0.14s 전환을 줍니다.
- **동적 inline style**: 탐지 박스 위치(`left/top/width/height %`), 막대 차트 너비, 영상 비율(`--ratio`, `--image-width` 커스텀 프로퍼티)과 확대 `transform`.

### 라우팅

- **서버 라우트**: 페이지는 `/` 하나뿐이고 나머지는 모두 API입니다.

  | 메서드·경로 | 용도 | 호출 위치 |
  | --- | --- | --- |
  | `GET /` | 앱 셸 HTML | 브라우저 |
  | `GET /api/inspections` | 전체 검사 목록과 결함 클래스 맵 | `loadItems()` |
  | `GET /api/inspections/<id>` | 상세 정보(signals, ground_truth, 판정 이력 포함) | `selectItem()` |
  | `GET /api/inspections/<id>/image/{test,reference}` | PNG 원본 | 대기열 썸네일, 뷰어 |
  | `GET /api/inspections/<id>/difference` | 이진 차이 오버레이 PNG | 뷰어 '차이 보기' |
  | `POST /api/inspections/<id>/review` | 최종판정 저장(낙관적 잠금 `revision`, 충돌 시 409) | 판정 폼 |
  | `POST /api/inspect-image` | 단일 이미지 YOLO 검사(YOLO 모드 전용) | `PCB 이미지 검사` 버튼 |
  | `POST /api/import/preview` | CSV·XLSX 헤더 열 매핑 제안 | 가져오기 대화상자 |
  | `POST /api/import` | 메타데이터와 영상 가져오기 및 분석 | 가져오기 대화상자 |
  | `GET /api/export.xlsx[?ids=]` | 엑셀 내보내기 | 검사 이력 |
  | `GET /api/demo-package.zip` | 업로드 예제 ZIP | 가져오기 대화상자 하단 링크 |

- **클라이언트 라우트**: URL 해시 기반입니다(`showPage()`, [workbench.js:209](../../src/pcb_inspection/static/workbench.js#L209)).
  - `#workbench`(기본값), `#dashboard`, `#history` 세 가지이고, 알 수 없는 해시는 `workbench`로 처리합니다.
  - `hashchange`가 일어나면 세 섹션의 `hidden` 속성을 토글하고 `<h1>`과 설명 문구를 `pages` 맵에서 교체합니다.
  - 해당 화면이 활성일 때만 `dashboard()`, `history()`를 다시 렌더링합니다.
  - 사이드바 링크에는 `aria-current="page"`를 붙입니다.
  - 선택된 검사 ID, 필터, 뷰 모드는 URL에 반영되지 않습니다. 새로고침하면 선택이 초기화되고, 특정 검사 건을 링크로 공유할 수 없습니다.
- **모달**: '데이터 가져오기'는 라우트가 아니라 네이티브 `<dialog>`(`showModal()`)입니다.

### 데이터 흐름

1. 첫 로드: `showPage()`를 호출한 뒤 `loadItems()`로 `/api/inspections` 전체를 한 번에 받습니다. 이어서 판정이 없는 AI 불량 건(없으면 첫 건)을 자동 선택합니다.
2. 대시보드와 이력은 별도 API 없이 클라이언트에서 `state.items`로 집계하고 필터링합니다.
3. 대기열 항목을 선택하면 상세 API를 호출합니다. 판정을 저장하면 목록 전체를 다시 불러옵니다.
4. 브라우저 저장소에는 `localStorage['aimpact-cutoff']`(확인 필수 점수 기준) 하나만 저장합니다.

---

## 2. 화면 구조 한눈에 보기

```
body
├─ aside.sidebar ─ 브랜드 · 내비게이션(3) · 하단 상태
├─ main
│  ├─ header.page-header ─ eyebrow · h1 · 설명 · [PCB 이미지 검사] [데이터 가져오기]
│  ├─ div.summary ─ 지표 카드 4개   ← 세 화면 모두에 표시됨
│  ├─ section#workbench ─ 대기열 | 영상 뷰어 | 판정 검토
│  ├─ section#dashboard[hidden] ─ 2×2 패널
│  └─ section#history[hidden] ─ 필터 + 테이블
├─ dialog#import-dialog ─ 데이터 가져오기
└─ div#toast
```

---

## 3. 페이지별 인벤토리

### 3.0 공통 셸(모든 화면)

| 영역 | 구성 | 데이터와 기능 |
| --- | --- | --- |
| **사이드바** `.sidebar` | 브랜드(로고 + "AIMPACT / PCB 품질검사"), 내비게이션 3개, 하단 `.side-foot` | 링크: 검사 작업대 ▤ / 품질 현황 ▥ / 검사 이력 ◷. 하단 문구 "로컬 PoC · AOI 후 최종판정 보조"와 초록 점은 고정 텍스트이고 실제 상태를 반영하지 않습니다. |
| **페이지 헤더** `.page-header` | eyebrow "PCB · AOI 최종 검사"(고정), `h1#page-title`, `p#page-description` | 제목과 설명은 `pages` 맵에서 교체됩니다. 우측 버튼 두 개는 모든 화면에 같이 나옵니다. |
| **헤더 액션** | `PCB 이미지 검사`(YOLO 모드에만, primary), `＋ 데이터 가져오기` | 이미지 검사: 숨은 file input을 열고 → `POST /api/inspect-image` → 작업대로 이동 → 해당 건 선택 → 토스트. 버튼 문구가 "검사 중…"으로 바뀝니다. 가져오기: 대화상자를 엽니다. |
| **요약 지표** `#summary` | `.metric` 카드 4개 | ① 전체 검사(건, 협력사 수) ② 검토 대기(건, 확인 필수 n건, amber) ③ 최종판정 완료(건, 불량 확정 n건) ④ AI·담당자 일치(%, 일치 a/b건, primary). 대시보드와 이력 화면에도 그대로 나옵니다. |
| **토스트** `#toast` | 우하단 고정, `role=status` | 4초 뒤 자동으로 사라집니다. 일반(남색)과 `.danger`(적색) 두 종류. 저장·가져오기 완료와 모든 API 오류를 표시합니다. |

### 3.1 검사 작업대 `#workbench`

**레이아웃**: 3열 그리드(`.8fr / 2.15fr / 1fr`)이고, 700px 이하에서는 1열이 됩니다.

#### (a) 검사 대기열 `.panel.queue`

| 요소 | 내용 |
| --- | --- |
| 패널 헤더 | "검사 대기열" + 건수(`#queue-count`) |
| 상태 필터 `#queue-filters` | 전체 / 대기 / 완료 토글(`aria-pressed`). 필터를 바꿨을 때 선택된 건이 목록에서 빠지면 첫 건을 자동 선택합니다. |
| 목록 `.queue-row` | 35px 썸네일(검사 영상) · 제품코드 · 검사 ID · 협력사 · 상태 배지. 최대 높이 540px에서 스크롤됩니다. |
| 상태 배지 규칙 | 판정 완료 → "완료"(판정 색) / 확인 필수 → "확인 필수"(amber) / 그 외 → AI 판정("정상"·"불량") |
| 빈 상태 | "표시할 검사 기록이 없습니다." |

#### (b) 영상 뷰어 `.panel.viewer`

| 요소 | 내용 |
| --- | --- |
| 항목 헤더 `.item-header` | 제품코드(h2), 검사 ID · 검사일시, 우측 출처 태그 `.source`(DeepPCB · 연구 샘플 / DeepPCB · 정상 대조군 / 협력사 업로드 / 단일 검사 영상) |
| 툴바 좌측 `.segments` | 검사 영상 / 나란히 비교 / 차이 보기. 기준 영상이 없으면 비교 두 개는 disabled입니다. 기본값은 기준 영상이 있는 paired 모델이면 '차이 보기', 그 외에는 '검사 영상'입니다. |
| 툴바 우측 `.viewer-actions` | `탐지 박스` 토글(YOLO 건에만, 차이 보기에서는 disabled), 확대 `1× → 2× → 3× → 1×` 순환 |
| 영상 영역 `.imaging` | 어두운 배경(#1b2939). `plate()`가 검사 영상(+ 차이 오버레이)을 그리고, 비교 모드에서는 기준 영상을 나란히 붙입니다. 하단 캡션은 "검사 영상 · 이진 차이" 형식입니다. |
| 탐지 박스 `.detection-box` | YOLO 건에서 상위 20개를 주황 테두리와 "유형 점수%" 라벨로 표시합니다. 이미지 위쪽·오른쪽 끝에서는 라벨 위치를 보정합니다(`inset-label`, `right-label`). 클릭하면 해당 박스로 3× 확대됩니다. |
| 포커스 마크 `.focus-mark` | 박스 표시가 꺼졌거나 paired 모델일 때 선택한 후보를 점선으로 표시합니다. |
| 뷰어 하단 `.viewer-foot` | 영상 크기(px), ROI 지정 여부, 선택 위치 좌표 또는 "후보를 선택해 확대" |
| 후보 목록 `.signals` | 제목 "YOLO 검출 결과" 또는 "모델 후보" + 개수. 칩 `⌖ 유형 점수%`(상위 20개, 그 이상이면 안내 문구). 빈 상태: "기준 영상이 없어 후보를 계산하지 않았습니다." / "검출된 후보가 없습니다." |
| 빈 상태 | "검사 대기열에서 영상을 선택하세요." |

#### (c) 판정 검토 `.panel.review`

| 요소 | 내용 |
| --- | --- |
| 패널 헤더 | "판정 검토" + 상태 배지(검토 완료 / 확인 필수 / 검토 대기) |
| AI 카드 `.ai-card` | "YOLO 판정 초안" 또는 "AI 판정 초안" + AI 판정 배지, AI 불량유형 목록, 모델 점수 % · CPU 처리 ms |
| 사실 목록 `dl.facts` | 협력사 판정(+ 유형), 협력사 · 로트 |
| 판정 폼 `#review-form` | 정상/불량 라디오 카드(`.decision`). 불량을 고르면 불량유형 체크 칩(`.type-choices`, 7종)이 펼쳐집니다. 이어서 담당자(필수, 60자), 검토 메모(선택, 500자), `최종판정 저장`(전체 너비 primary)이 있습니다. 초기값은 기존 최종판정, 없으면 AI 판정입니다. |
| 판정 이력 `details.audit` | "판정 이력 n건"을 접고 펼칩니다. 각 항목은 차수 · 판정 · 담당자, UTC 시각, 메모입니다. |
| 저장 흐름 | `revision`을 보내 낙관적 잠금 → 성공 시 목록을 다시 받음 → '대기' 필터에서는 다음 건을 자동 선택 → 토스트. 409이면 "다른 담당자가 먼저 수정했습니다" 토스트를 띄웁니다. |
| 빈 상태 | "선택된 검사 기록이 없습니다." |

### 3.2 품질 현황 `#dashboard`

**레이아웃**: 2×2 패널 그리드(`.dashboard-grid`)이고 700px 이하에서는 1열입니다. 모든 값은 `state.items`에서 클라이언트가 집계합니다.

| 패널 | 표시 형태 | 데이터 |
| --- | --- | --- |
| 확정 불량유형 | CSS 가로 막대 차트(`.chart` / `.track`) | 최종 NG 건의 유형별 건수(한 건에 여러 유형이면 각각 집계). 최댓값 기준 비율로 그립니다. |
| 일자별 검사 현황 | 테이블 | 검사일 · 전체 · 검토 완료 · 불량 확정. 날짜 오름차순입니다. |
| 반복 불량 | 리스트 `.repeat-list` | `제품 · 유형` 조합이 2건 이상인 것을 내림차순으로 보여줍니다. |
| 담당자 확인 기준 | range 슬라이더(30–95%) + `<output>` | 이 점수보다 낮은 미검토 건을 "확인 필수"로 표시합니다. 값을 바꾸면 요약·대기열·검토 화면이 즉시 다시 렌더링되고 localStorage에 저장됩니다. **설정 기능이 대시보드 안에 들어가 있습니다.** |

### 3.3 검사 이력 `#history`

**레이아웃**: 전체 너비 패널 하나(`.history-panel`).

| 요소 | 내용 |
| --- | --- |
| 패널 헤더 | "검사 기록 조회" + `엑셀 내려받기`(secondary 링크). 필터 결과가 전체보다 적으면 `?ids=`를 붙여 조회 결과만 내보냅니다. |
| 필터 `.history-filters` | 제품(select), 시작일 / 종료일(date), 최종 불량유형(select). 4열이고 700px 이하에서는 2열입니다. 입력하는 즉시 필터링합니다. |
| 결과 건수 | "조회 결과 n건" |
| 테이블 | 검사 ID · 제품 / 협력사 / 검사일시 / AI 초안(배지) / 최종판정(배지) / 확정 불량유형 / 담당자. 최소 너비 720px이고 가로 스크롤됩니다. |
| 행 동작 | 검사 ID 링크(`.record-link`)를 누르면 작업대로 이동하고 대기열 필터를 '전체'로 바꾼 뒤 해당 건을 선택합니다. |
| 빈 상태 | 테이블 행 "조건에 맞는 검사 기록이 없습니다." |
| 없는 기능 | 정렬, 페이지네이션, 텍스트 검색, 협력사·판정 필터 |

### 3.4 데이터 가져오기 대화상자 `#import-dialog`

| 단계 | 요소 | 데이터와 기능 |
| --- | --- | --- |
| 헤더 | eyebrow "협력사 검사 데이터", h2, 닫기 × | |
| 1. 입력 | 협력사 이름(필수, 60자), 검사 기록 CSV·XLSX, 검사·기준 영상(여러 개 선택) | 파일이나 협력사 이름을 바꾸면 미리보기가 초기화됩니다. |
| 2. 미리보기 | `열 매핑 불러오기`(secondary) | `POST /api/import/preview` → 행 수와 "저장된 매핑 불러옴" 또는 "공통 항목 매핑" |
| 3. 매핑 | `.mapping-grid` 3열(700px 이하 2열), 공통 항목 9개 | select마다 첫 행 샘플 값(`small`)을 보여줍니다. 필수 항목(제품코드, 검사일시, 검사 영상 파일명)에는 `*`를 붙입니다. |
| 4. 옵션 | 이 협력사의 매핑 저장(체크, 기본값 켜짐), ROI 텍스트 입력 | ROI 형식은 `x, y, w, h`(0–1)입니다. |
| 상태 메시지 | `#import-message`(`role=status`) | 진행 상황과 오류를 대화상자 안에 표시합니다(토스트가 아닙니다). |
| 푸터 | `업로드 예제 ZIP` 링크, `가져오기 및 분석`(primary, 미리보기 전에는 disabled) | 성공하면 대화상자를 닫고 작업대로 이동해 첫 신규 건을 선택한 뒤, "n건 가져오기 완료 · 중복 n건 건너뜀" 토스트를 띄웁니다. |

---

## 4. 재사용 컴포넌트

프레임워크 컴포넌트는 없습니다. 아래는 **JS 헬퍼 함수**와 **공용 CSS 클래스**로 재사용되는 단위입니다.

### 4.1 JS 렌더 헬퍼

| 이름 | 위치 | 쓰이는 곳 |
| --- | --- | --- |
| `badge(result, text)` → `.pill.ok/.ng/.wait` | [workbench.js:35](../../src/pcb_inspection/static/workbench.js#L35) | 대기열 행, 검토 헤더, AI 카드, 이력 테이블(2열) |
| `plate(item, variant, overlay)` | [workbench.js:81](../../src/pcb_inspection/static/workbench.js#L81) | 뷰어 검사 영상·기준 영상 |
| `boxStyle(item, box)` | [workbench.js:77](../../src/pcb_inspection/static/workbench.js#L77) | 탐지 박스, 포커스 마크 |
| `toast(message, danger)` | [workbench.js:26](../../src/pcb_inspection/static/workbench.js#L26) | 모든 비동기 동작 결과 |
| `api(url, options)` | [workbench.js:19](../../src/pcb_inspection/static/workbench.js#L19) | 모든 fetch(오류 메시지 통일) |
| `escape`, `percent`, `displayDate`, `typeNames` | [workbench.js:4](../../src/pcb_inspection/static/workbench.js#L4), [39–41](../../src/pcb_inspection/static/workbench.js#L39-L41) | 포맷팅 전반 |
| `needsReview(item)`, `isDetector(item)` | [workbench.js:42–43](../../src/pcb_inspection/static/workbench.js#L42-L43) | 상태 판단(요약, 대기열, 검토, 뷰어) |

### 4.2 공용 CSS 클래스

| 클래스 | 역할 | 쓰이는 곳 |
| --- | --- | --- |
| `.panel` | 흰 카드(테두리, 11px 반경, 옅은 그림자) | 대기열, 뷰어, 검토, 대시보드 4개, 이력 |
| `.panel-header` | 56px 높이, 제목 + 우측 메타, 하단 구분선 | 위 패널 전부 |
| `.primary` / `.secondary` | 42px 버튼 | 헤더 액션, 저장, 가져오기, 엑셀, 매핑 불러오기 |
| `.subtle` | 투명한 작은 버튼 | 탐지 박스, 확대 |
| `.pill` | 상태 배지 | `badge()` |
| `.metric` | 지표 카드(`neutral`, `attention`, `match` 톤) | 요약 |
| `.muted`, `.small` | 보조 텍스트 | 전반 |
| `.empty` | 빈 상태 | 대기열, 뷰어, 검토 |
| `label > input` 전역 스타일 | 폼 필드(37px, 7px 반경) | 검토 폼, 이력 필터, 가져오기, 매핑 |
| `table` 전역 스타일 | 헤더 배경, 행 구분선 | 일자별 현황, 이력 |
| `.eyebrow` | 파란 소제목 | 페이지 헤더, 대화상자 헤더 |

---

## 5. 중복된 UI 패턴

### 5.1 토글 버튼 그룹: 같은 역할에 스타일 4벌

같은 "눌린 상태 버튼" 패턴이 클래스만 다르게 네 군데 있습니다.

| 위치 | 클래스 | 눌린 상태 스타일 |
| --- | --- | --- |
| 대기열 필터 | `.queue-filters button` | blue-soft 배경 + primary-dark 글자 + 테두리 `#d7e4fd` |
| 뷰어 모드 | `.segments button` | 위와 같은 규칙(선택자를 공유) |
| 탐지 박스 | `.viewer-actions [aria-pressed]` | blue-soft 배경, 테두리 없음 |
| 후보 칩 | `.signal-list button` | 주황 계열(`#ffead0` / `#d68130`) |

체크·라디오 칩도 두 벌입니다. `.decision span`과 `.type-choices span`은 숨긴 input과 span 구조를 공유하지만 크기와 색 규칙은 따로 정의되어 있습니다.

### 5.2 상태 배지 결정 로직이 화면마다 다름

판정 상태를 배지로 바꾸는 규칙이 세 곳에 각각 있습니다.

- **대기열** [workbench.js:70–71](../../src/pcb_inspection/static/workbench.js#L70-L71): 완료 / 확인 필수 / AI 판정
- **검토 헤더** [workbench.js:126](../../src/pcb_inspection/static/workbench.js#L126): `badge('OK', '검토 완료')`. 최종판정이 불량이어도 초록(OK) 배지가 나옵니다. 판정 색과 진행 상태 색이 섞여 있습니다.
- **이력 테이블** [workbench.js:206](../../src/pcb_inspection/static/workbench.js#L206): AI 판정과 최종판정 배지. 값이 없으면 "검토 대기"(amber)가 나옵니다.

"완료" 배지 색도 최종판정에 따라 초록이나 빨강이 되어, 진행 상태와 판정 결과를 배지 하나로 표현하고 있습니다.

### 5.3 빈 상태 표현 5가지

| 형태 | 위치 |
| --- | --- |
| `<div class="empty">` | 뷰어, 검토 |
| `<p class="empty">` | 대기열 |
| `<p class="muted">` | 후보 목록 |
| `<li class="muted">` | 반복 불량 |
| `<tr><td colspan>` | 일자별 현황, 이력 테이블 |

### 5.4 패널 헤더 변형

- `.panel-header`가 기본이고, 높이만 바꾼 변형이 있습니다: `.item-header`(67px), `.history-panel .panel-header`(63px).
- `.signals-head`와 `.ai-card > div:first-child`는 같은 "제목 + 우측 메타" 구조를 별도 규칙으로 다시 만든 것입니다.
- `.dialog-header`도 같은 구조인데 h2 크기만 다릅니다(1.4rem).

### 5.5 반복되는 JS 코드 조각

- 결함 클래스에서 '정상'(0)을 빼는 `Object.entries(state.classes).filter(([id]) => id !== '0')`가 세 번 나옵니다(검토 유형 칩, 대시보드 차트, 이력 필터).
- `item.inspected_at.slice(0, 10)`(날짜 추출)가 세 번 나옵니다(대시보드 2, 이력 1).
- 집계 필터 `state.items.filter(item => item.final_result)`가 `summary()`와 `dashboard()`에 중복됩니다.
- 작업대로 이동한 뒤 특정 건을 선택하는 흐름 `state.queue = 'all'; location.hash = 'workbench'; … await selectItem(...)`이 세 군데 있습니다(이미지 검사, 가져오기, 이력 링크). 앞의 두 곳은 사이에 `await loadItems()`도 호출합니다.
- 모드별 라벨 분기 `isDetector(item) ? 'YOLO …' : 'AI …'/'모델 후보'`가 뷰어와 검토에 흩어져 있습니다.

### 5.6 테이블 래퍼 2종

`.trend-wrap`과 `.table-scroll`은 둘 다 `overflow: auto`인 같은 래퍼입니다. 이력 쪽에만 `min-width: 720px`이 붙어 있습니다.

---

## 6. 리디자인 때 알아둘 점

### 6.1 구조

- **요약 지표 바가 세 화면에 모두 나옵니다.** 대시보드에서는 KPI 역할을 하지만, 이력 화면에서는 필터 결과와 무관한 전체 수치를 보여줍니다.
- **헤더 액션 버튼(검사, 가져오기)이 전역입니다.** 대시보드와 이력에서도 같은 위치에 나옵니다.
- **설정 항목(확인 필수 기준)이 대시보드 패널 안에 있습니다.**
- **eyebrow 문구가 고정입니다.** "PCB · AOI 최종 검사"가 모든 화면에서 같습니다.
- **초기 HTML 설명 문구와 JS `pages.workbench` 설명이 다릅니다.**
  - [index.html:24](../../src/pcb_inspection/templates/index.html#L24): "검사 영상을 비교하고 후보 위치를…"
  - [workbench.js:8](../../src/pcb_inspection/static/workbench.js#L8): "PCB 검사 영상에서 결함 위치와 유형을…"
  - 로드 직후 JS 문구로 덮어씁니다.
- **[docs/workbench.png](../workbench.png) 스크린샷이 현재 UI와 다릅니다.** paired 모델 화면이라 '차이 보기'가 기본으로 선택되어 있고, `PCB 이미지 검사` 버튼과 탐지 박스가 없습니다.

### 6.2 데모 데이터 결합

[workbench.js:134–135](../../src/pcb_inspection/static/workbench.js#L134-L135)는 담당자 `'데모 담당자'`와 메모 `'공개 라벨 기반 시연용 검토 기록'`을 문자열로 비교해 입력칸을 비웁니다. 이 문자열은 [web.py:115](../../src/pcb_inspection/web.py#L115)의 시드 값과 같아야 동작합니다. 출처 태그도 `data_source.startsWith('DeepPCB')`, `external_id.endsWith('-CTRL')`처럼 문자열 규칙에 의존합니다.

### 6.3 디자인 토큰 밖의 값

- **회색·파랑 테두리 계열**이 10종 넘게 하드코딩되어 있습니다: `#e6ebf0`(4회), `#e9edf2`, `#e5eaf0`, `#dce7f5`, `#d5deea`, `#cbd7e5`, `#cbd6e2`, `#d6e1ee` 등. 대부분 `--line` 하나로 합칠 수 있는 값입니다.
- **주황 탐지 계열**(`#ff780c`, `#fc821e`, `#ff721d`, `#ff900c…`, `#fff8ef`, `#ffead0`, `#efd4b5`, `#d68130`)에는 토큰이 없습니다. `--amber`(`#9b4a01`)와도 다른 색입니다.
- **사이드바 전용 색**(`#20354c`, `#2a4465`, `#75a6ff`, `#9abbff`, `#a5b8cd`, `#344457`, `#79cba8`)도 토큰 밖에 있습니다.
- 포커스 링 `#749ef4`가 두 번 하드코딩되어 있습니다.
- 반경은 6/7/8px가 각각 5회씩 섞여 쓰이고, 패널 11px, 지표 카드 10px, 대화상자 13px처럼 컴포넌트마다 다릅니다.

### 6.4 접근성 현황(유지할 것)

- `aria-pressed`(토글), `aria-current="page"`(내비게이션), `role="status"`(토스트, 가져오기 메시지)
- 영역마다 `aria-label`, `:focus-visible` 링, 숨긴 input의 포커스를 span에 전달하는 처리
- 탐지 박스는 `<button>`이고 `aria-label="유형 점수 확대"`가 붙어 있습니다.
- 확인이 필요한 부분
  - 칩 라벨 0.68–0.73rem의 작은 글자 크기
  - 뷰어 캡션 `#d5e0ec`(어두운 배경 위)의 대비
  - `.thumb`(26–35px) 터치 영역

### 6.5 참고: `design/reference/main.png`

저장소에 있는 레퍼런스 대시보드 이미지(Git 미추적 상태로 보임)입니다. 현재 앱과 화면 구성을 비교하면 다음과 같습니다.

| 레퍼런스 요소 | 현재 앱 상태 |
| --- | --- |
| 사이드바 메뉴 9개(대시보드, 검사 관리, 이미지 업로드, 검사 결과, 불량 유형 관리, 데이터 관리, 모델 관리, 통계 분석, 설정) | 3개 화면만 있음 |
| 시스템 상태 패널(AI 모델, DB, 저장소, 서버) | 고정 문구 "로컬 PoC"만 있음 |
| 사용자 프로필·로그아웃 | 인증 없음. 담당자는 이름 텍스트 입력 |
| 기간·제품 전역 필터(헤더) | 이력 화면에만 필터가 있음 |
| KPI 5개 + 아이콘 + 전일 대비 증감 | KPI 4개. 증감 데이터 없음 |
| 최근 검사 결과 이미지 카드(전체/정상/불량/재검토 탭) | 대기열 썸네일(35px)만 있음 |
| 불량 유형 도넛 차트 + 비율 표 | 가로 막대(건수만 표시) |
| 검사 결과 추이 선 차트(7일) | 일자별 표 |
| 불량 유형 TOP 5(순위 · 건수 · 비율 막대) | 확정 불량유형 막대와 비슷하나 비율·순위 없음 |
| 최근 검사 내역 표(AI 신뢰도 열) | 이력 표에 점수 열 없음(엑셀에는 있음) |
| "AI 평균 정확도" | "AI·담당자 일치율"로 대체 가능 |

현재 데이터 모델에 있는 값(판정, 유형, 점수, 일시, 제품, 협력사, 판정 이력)만으로 레퍼런스의 도넛·추이·TOP 5·신뢰도 열은 만들 수 있습니다. 전일 대비 증감, 시스템 상태, 사용자 계정은 새 데이터나 백엔드 작업이 필요합니다.
