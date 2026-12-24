# 가계부 구글시트 연결

가계부 숫자는 이 저장소에 올리지 않아요. 본인 구글 드라이브의 **비공개** 시트에 두고, 앱이 그 기기에서만 읽어 와요.

## 1. 시트에 Apps Script 붙이기
1. 가계부 시트를 열고 **확장 프로그램 → Apps Script**를 눌러요.
2. 기본 코드를 지우고 아래 코드를 붙여 넣은 뒤, `KEY` 값을 남이 짐작 못 할 긴 문자열로 바꿔요.
3. **배포 → 새 배포 → 유형: 웹 앱**
   - 다음 사용자 인증 정보로 실행: **나**
   - 액세스 권한이 있는 사용자: **모든 사용자** (키가 맞아야만 데이터가 나가요)
4. 권한 허용 뒤 나오는 **웹 앱 URL**(`https://script.google.com/macros/s/…/exec`)을 복사해요.

```js
// 가계부 (QQQ 앱 연결) 시트를 차곡 앱으로 보내는 웹 앱. 시트는 읽기만 해요.
const KEY = '여기에-긴-비밀-문자열';
const SHEET_ID = '가계부-시트-ID(주소의 /d/ 와 /edit 사이)';

function doGet(e) {
  if (!e || !e.parameter || e.parameter.key !== KEY) return out({ error: 'unauthorized' });
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const tz = ss.getSpreadsheetTimeZone();
  const sheets = ss.getSheets()
    .filter(s => !s.isSheetHidden() && !s.getName().startsWith('_'))
    .map(s => ({
      name: s.getName(),
      values: s.getDataRange().getValues().map(r => r.map(v =>
        v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v)),
    }));
  return out({ title: ss.getName(), updated: new Date().toISOString(), sheets });
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// 편집기에서 이 함수를 한 번 실행하면 권한 허용 창이 떠요.
function test() { Logger.log(doGet({ parameter: { key: KEY } }).getContent().slice(0, 300)); }
```

## 2. 앱에 연결
앱 오른쪽 위 **설정(⚙) → 구글시트 연결**에 웹 앱 URL과 KEY를 넣고 **저장하고 연결 확인**. 또는 `https://syntech-3rror.github.io/ch4-9ok/#budget?u=<URL 인코딩한 웹 앱 URL>&k=<KEY>` 링크를 한 번 열면 자동으로 저장돼요(# 뒤는 서버로 전송되지 않음). 둘 다 그 기기 브라우저에만 저장돼요.

## 앱에서 시트에 쓰기(doPost)
읽기(doGet)만 있어도 앱은 동작해요. 아래를 붙이면 앱에서 바꾼 분류와 내역 메모가 시트에도 저장돼 다른 기기에서도 보여요. 붙이기 전에는 그 기기에만 저장돼요.
- `action=recat`(날짜 ds, 금액 amt, 메모 memo, 결제수단 pay, 새 분류 cat, 범위 scope=one/shop) → `분류 변경` 탭에 한 줄 추가
- `action=note`(ds, amt, memo, pay, 내 메모 note) → `내역 메모` 탭에 한 줄 추가. 같은 건은 마지막 줄이 이기고, note가 비면 메모를 지운 걸로 봐요

```js
function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.key !== KEY) return out({ error: 'unauthorized' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (p.action === 'recat') return out(addRow('분류 변경', ['날짜', '금액(원)', '메모', '결제수단', '새 분류', '범위(이 건/이 가게)', '바꾼 때'],
      p.ds && p.cat ? [String(p.cat).slice(0, 30), p.scope === 'shop' ? '이 가게' : '이 건'] : null, p));
    if (p.action === 'note') return out(addRow('내역 메모', ['날짜', '금액(원)', '메모', '결제수단', '내 메모', '적은 때'],
      p.ds ? [String(p.note || '').slice(0, 200)] : null, p));
    return out({ error: 'unknown action' });
  } finally { lock.releaseLock(); }
}
function addRow(name, head, extra, p) {
  if (!extra) return { error: 'bad request' };
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  sh.appendRow(["'" + String(p.ds).slice(0, 10), Number(p.amt) || 0, String(p.memo || '').slice(0, 80), String(p.pay || '').slice(0, 60), ...extra.map(v => "'" + v), new Date()]);
  return { ok: true };
}
```

## 코드를 바꾼 뒤 다시 배포
배포 → 배포 관리 → 연필(수정) → 버전: **새 버전** → 배포. 웹 앱 주소는 그대로라 앱 설정은 안 바꿔도 돼요.

## 시트 모양
- 앱이 알아보는 탭: `예산`(분류, 월 예산(원)), `지출`(날짜, 분류, 금액(원), 메모, 결제수단 — 뱅크샐러드 내보내기로 채움, 최근 1년), `지난 지출`(지출 탭과 같은 열 — 1년 넘은 예전 내역. 지출 탭에서 지운 줄을 여기 맨 위로 옮겨 쌓음), `고정지출`(이름, 매월(일), 금액(원), 구분(지출/수입), 계좌), `목표`(목표, 시작(만원), 지금(만원), 목표(만원), 기한), `보유`(종목, 수량, 평가액(만원), 산 돈(만원), 계좌), `순자산`(날짜, 항목들…, 순자산), `월별 생활비`. 다른 탭은 표로 보여 줘요.
- `고정지출` 메모에 '앞당김'이라고 적은 줄(월급 등)은 그날이 주말·공휴일이면 직전 평일 날짜로 보여요.
- `적립 계산` 탭 설정 줄 `표 끝`: 끝 열에 연-월(예: 2028-12)을 넣으면 자산 탭 '달마다 갚을 돈·투자할 돈' 표를 거기까지 보여 줘요. 없으면 2년 뒤 12월까지.
- `주식 판 돈` 탭(날짜, 금액(원), 확인, 메모): 주식을 팔아 통장으로 돌아온 돈. 확인이 O인 줄만 그 달 '받은 돈'에 넣어요. 판 뒤 증권 계좌에 남은 돈은 적지 않아요.
- `주식 월말 잔액` 탭(날짜, 증권사, 종목, 산 돈(원), 평가금액(원), 메모): 지난달 화면의 'N월 말 주식 잔액'에 써요. 그 달 말에 가장 가까운 날짜(말일 뒤 7일까지) 줄을 더해요. 종목을 모르면 종목 칸에 `합계`로 한 줄만 적어요.
- `연말정산` 탭 설정 줄 `귀속`: 절세 열에 연도를 넣으면 그 해로 계산해요. 없으면 1~2월은 작년, 3월부터는 올해. 설정 줄 `세율`(%)이 없으면 16.5%로 쳐요.
- 탭마다 첫 줄은 제목, 첫 칸은 날짜나 월이에요. 숫자 칸은 앱에서 표와 그래프로 보여 줘요.
- 이름이 `_`로 시작하거나 숨긴 탭은 앱에 안 보내요(메모용).
- 시트를 고친 뒤 앱에서 **새로 불러오기**를 누르면 바로 반영돼요.
