# 새달랩(SE:DAL) 클리커 커스텀 — Claude 작업 안내

@bible.md

## 작업 방식 (How we work)

매 세션 시작에 위 바이블을 읽고, 결정이 생기면 바이블을 고칩니다. 스킬은 `.claude/skills/`에 있습니다.

- **핵심 먼저**: 쓸모 있는 부분부터 만들고 다듬기는 나중에. 핵심에 필요 없는 건 건너뜁니다.
- **빠른 확인**: 사용자가 바로 눌러 볼 수 있는 결과(로컬 화면, 스크린샷, 미리보기 링크)를 주고, 작동하는 버전이 나오면 "써 보니 어때요?" 하나만 묻습니다.
- **고르게 하기**: 새 기능 전에 방법 3가지를 제안하고 사용자가 고르게 합니다. 화면 모양이 걸리면 `prototypes` 스킬로 시안 여러 개.
- **이해 확인**: 요청이 모호하면 "X와 비슷한 거죠?"처럼 잘 알려진 예로 다시 말해 확인합니다.
- **긴 말은 정리**: 길고 두서없는 요청은 `rewrite` 스킬로 정리해 확인받고 진행합니다.
- **전문 용어**: 사용자가 설명한 걸 전문 용어 한 줄로 알려 주고 바이블 glossary에 추가합니다.
- **참고 자료 우선**: 스크린샷·링크·이미지가 오면 그게 기준입니다(`match-reference`).
- **잘못됐을 때**: 원했던 것과 만든 것을 나란히 비교해 차이를 먼저 밝히고 고칩니다.
- **취향 반영**: 반응은 좋든 나쁘든 바이블 taste에 적고 따릅니다. 같은 수정을 두 번 하게 되면 `lessons`.
- **수치 조절**: 크기·색·간격처럼 체감으로 정하는 값은 `tweak-panel`로 조절 패널을 만들어 줍니다.
- **영상**: 화면 녹화가 오면 `video-notes`.
- **나눠서**: 서로 의존하지 않는 일(독립 시안 등)은 서브에이전트로 나란히, 의존하는 일은 순서대로.
- **솔직한 한계**: 확인 못 한 것(막힌 CDN, 없는 키·서버)은 그렇다고 말하고, 대안을 제안합니다.
- **배포 금지**: `main` 병합·PR 병합은 사용자가 말할 때만. 작업은 작업 브랜치에.

빌드 도구 없는 정적 사이트입니다. `main` 브랜치가 GitHub Pages로 그대로 배포됩니다(https://sedalclicker.github.io/Sedal-Lab/). 실제 고객 주문에 쓰이는 사이트라서 가격·주문 코드·스토어 주소는 틀리면 바로 손해가 납니다.

## 파일 지도

| 파일 | 역할 |
|---|---|
| `index.html` | 초콜릿 클리커(8구) 커스텀 페이지. 색·모양·축을 고르고 주문 코드를 만듦 |
| `check.html` | 주문 코드 확인 페이지(`check.html#c=코드`). `index.html`에서 갈라진 복사본 + `window.SEDAL` |
| `xmas/index.html`, `xmas/check.html` | 크리스마스 클리커(8구·4구 정사각·4구 세로). 코드가 `크`로 시작 |
| `orders.html` | 사장님 전용 주문 관리(엑셀 가져오기, Supabase 동기화, 매출·재고). 고객은 안 씀 |
| `view3d.js` | three.js 3D 미리보기. `index.html`과 `xmas/index.html`이 함께 씀 |
| `about/index.html` | 브랜드 소개 페이지 |
| `sw.js`, `xmas/sw.js` | 서비스 워커. HTML은 네트워크 우선, 나머지는 캐시 우선 |
| `gc-count.js` | GoatCounter 방문 통계(외부 코드, 고치지 않음) |

## 큰 파일 읽는 법 (토큰 아끼기)

HTML 다섯 개가 각각 13만~15만 자(약 4만~5만 토큰)이고 한 줄이 수백~수천 자입니다. **통째로 Read 하지 말 것.**

1. 먼저 Grep으로 이름을 찾고(`-n`, 필요하면 `-o`로 일부만), 그 줄 주변만 `offset`/`limit`으로 읽습니다.
2. 줄이 길어서 Grep 결과가 커지면 Bash에서 `grep -n '이름' 파일 | cut -c1-300`처럼 잘라서 봅니다.
3. 줄 번호는 자주 바뀌니 아래 이름으로 찾습니다.

`index.html` / `check.html` / `xmas/*.html` 공통 구조: `<style>` → 본문 HTML → 큰 `<script>` 하나.

| 찾을 것 | Grep 할 이름 |
|---|---|
| 색·모양·축·테두리 목록 | `const COLORS=`, `const SHAPES=`, `const SW=`, `const RIMS=` |
| 가격 | `const PRICE=`, `customPrice`, `altPrice`, `total()`, `breakdown` (크리스마스는 `const KINDS=`의 `base`·`rim`) |
| 스토어 주소 | `ORDER_URL`, `BASIC_URL` (크리스마스는 `KINDS`의 `url`) |
| 추천 조합 | `const PRESETS=` |
| 현재 선택 상태 | `let S=`, `load()`, `save()` (localStorage `sedal-choco-v3`) |
| 실물 치수·그림 | `const M=`, `drawView`, `draw(`, `VIEWS` |
| 오른쪽 선택 패널 | `renderPanel`, `swatchGrid`, `accGrid`, `STEPS` |
| 클릭 처리 | `t.dataset.` , `t.id===` (한 군데의 큰 click 핸들러) |
| 주문 코드 만들기·읽기 | `function code(`, `code7`, `decode7`, `parseCode`, `parseShort`, `extractCode` |
| 코드 확인 창·미리보기 그림 | `runVerify`, `snapImage`, `makerRows` |
| 주문 관리 연동 | `window.SEDAL=` (`check.html`, `xmas/check.html`만) |

`orders.html`은 `// ---- 제목 ----` 주석으로 구역이 나뉘어 있습니다: `grep -n '^// ----' orders.html`.

## 꼭 지킬 규칙

- **캐시 버전 올리기**: 루트 쪽 파일(`index.html`, `check.html`, `view3d.js` 등)을 바꾸면 `sw.js`의 `CACHE`를, `xmas/` 파일을 바꾸면 `xmas/sw.js`의 `CACHE`를 1 올립니다. `view3d.js`를 바꾸면 두 페이지의 `view3d.js?v=N`도 올리고 두 `CACHE`를 모두 올립니다.
- **짝 파일 같이 고치기**: 색·모양·축·가격·코드 규칙은 `index.html`↔`check.html`, `xmas/index.html`↔`xmas/check.html` 양쪽에 따로 들어 있습니다. 한쪽만 고치면 고객이 본 가격과 주문 관리가 읽는 가격이 달라집니다. 고친 뒤 `diff index.html check.html | cut -c1-200`으로 의도한 차이만 남았는지 확인합니다. 두 파일의 화면(UI) 차이는 일부러 둔 것이니 맞추려고 하지 않습니다.
- **`window.SEDAL` 계약**: `orders.html`은 `check.html`과 `xmas/check.html`을 숨은 iframe으로 열어 `SEDAL.cat()`, `SEDAL.dec(raw)`, `SEDAL.img(raw, cb, logoSide)`만 씁니다. 이 세 함수의 이름과 돌려주는 모양을 바꾸지 않습니다. 이 구조 때문에 check 페이지의 스크립트를 바깥 파일로 떼어 내면 안 됩니다.
- **주문 코드는 되돌릴 수 없는 약속**: 이미 발급된 코드가 계속 같은 디자인으로 읽혀야 합니다. `COLORS`·`SHAPES`·`SW`의 순서와 id를 바꾸거나 중간에 끼워 넣지 말고, 새 항목은 기존 코드가 깨지지 않는지 확인한 뒤 추가합니다. 스마트스토어 입력란 때문에 코드는 최대 20자입니다.
- **`orders.html`은 개인정보를 다룹니다**: CSP와 CDN `integrity` 값을 느슨하게 하지 않습니다. 실제 주문 데이터나 Supabase 키를 저장소에 넣지 않습니다.
- 코드 주석과 화면 문구는 한국어 해요체/합니다체를 그대로 따릅니다. 커밋 메시지도 한국어로 `영역: 바꾼 내용` 형식입니다(예: `크리스마스: 4구 기본 가격 변경`).
- 기존 코드는 한 줄에 여러 문장을 붙여 쓰는 스타일입니다. 고칠 때 줄을 다시 정리(포매팅)하지 않습니다. diff가 커지고 짝 파일 비교가 어려워집니다.

## 확인 방법

```bash
node .claude/smoke.js        # 여섯 페이지 열기 + 스크립트 오류 + SEDAL.dec 가격 확인 (약 10초)
```

- 화면을 직접 볼 때는 `python3 -m http.server 8765` 후 Playwright로 `http://localhost:8765/…`를 엽니다. `localhost`에서는 `orders.html`이 로컬 `check.html`을 읽습니다.
- 서비스 워커가 예전 파일을 줄 수 있으니 Playwright 컨텍스트는 `serviceWorkers: 'block'`으로 엽니다.
- 클라우드 세션에서는 `cdnjs.cloudflare.com`(three.js), `cdn.sheetjs.com`, `cdn.jsdelivr.net`이 막혀 있을 수 있습니다. 그때 3D 미리보기는 SVG 그림으로 대신 나오고(정상 동작), `orders.html`의 엑셀·동기화는 확인할 수 없습니다. 확인 못 한 부분은 그렇게 말합니다.
- 가격·코드 규칙을 건드렸으면 `PRESETS`의 코드 몇 개를 고치기 전후로 `SEDAL.dec`에 넣어 가격이 같은지 비교합니다.

## 참고 (실측, 2026-12)

- 전송 크기는 gzip 기준 페이지당 약 43~49KB, 시작 스크립트 실행은 약 0.1초, `render()` 한 번에 7~13ms입니다. 파일을 쪼개거나 압축(minify)해도 얻는 것이 거의 없고 위 계약만 위험해지니 하지 않습니다.
- `about/`의 이미지는 이미 webp·크기 지정·지연 로딩이 되어 있습니다.
