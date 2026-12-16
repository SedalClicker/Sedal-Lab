# 새달랩(SE:DAL) 클리커 커스텀 — Claude 작업 안내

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
