// 가계부: 사용자의 비공개 구글시트(Apps Script 웹앱)를 이 기기에서만 읽는다(쓰기 없음). 지출은 뱅크샐러드 내보내기 + 카드 승인 메일(Apps Script가 지메일을 읽어 '알림 지출' 탭에 적음)으로 시트에 채운다.
// 연결 주소·키·받아 둔 데이터는 이 기기 localStorage에만 있다. 공개 저장소에는 가계부 숫자가 없다.
{
const $=id=>document.getElementById(id);
const LS={url:'budget.url',key:'budget.key',cache:'budget.cache',start:'budget.startDay'};
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{if(typeof v==='number')return v;if(typeof v!=='string')return NaN;const t=v.replace(/[,\s원만$]/g,'');return t!==''&&!isNaN(+t)?+t:NaN};
const krw=v=>{v=Math.round(v);const a=Math.abs(v),s=v<0?'−':'';if(a>=1e8){const e=Math.floor(a/1e8),m=Math.round(a%1e8/1e4);return s+e+'억'+(m?' '+m.toLocaleString('ko-KR')+'만':'')}if(a>=1e4)return s+Math.round(a/1e4).toLocaleString('ko-KR')+'만';return s+a.toLocaleString('ko-KR')+'원'};
const man=v=>krw(v*1e4);
const won=v=>Math.round(v).toLocaleString('ko-KR')+'원';
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>{const m=String(s).match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);return m?new Date(+m[1],+m[2]-1,+m[3]):null};
window.fmtKRW=krw;window.fmtMan=man;
let data=null,offset=0;

const setStatus=(t,err)=>{for(const id of ['bst','sst']){const s=$(id);if(s){s.textContent=t||'';s.className='note'+(err?' err':'')}}};
// 제목 줄 연결 칩: off(연결 안 됨) · load · ok(불러온 때) · err. 연결 안 됨이면 body.noconn
let connSt='off',lastUp=null;
function conn(st,t){connSt=st;if(t!==undefined)lastUp=t||null;document.body.classList.toggle('noconn',st==='off'||(st==='err'&&!data));const c=$('conn');if(!c)return;
  const d=lastUp?new Date(lastUp):null,ok=d&&!isNaN(d);let ago='';
  if(ok){const n=new Date(),hm=d.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}),days=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);
    ago=days<=0?`오늘 ${hm}`:days===1?`어제 ${hm}`:`${days}일 전`}
  const old=ok&&Date.now()-d>2*864e5;
  const [cls,txt]=st==='off'?['warn','연결 안 됨']:st==='load'?['load','불러오는 중…']:st==='err'?['bad',ago?`못 불러옴 · ${ago} 값`:'못 불러옴']:[old?'warn':'',`${ago||'방금'} 불러옴`];
  c.className='conn '+cls;c.querySelector('span').textContent=txt;c.hidden=false;
  c.setAttribute('aria-label',st==='off'?'연결 안 됨. 눌러서 연결하기':txt+'. 눌러서 새로 불러오기')}
const sheet=name=>{const s=(data?.sheets||[]).find(x=>x.name===name);if(!s)return null;const v=(s.values||[]).filter(r=>r.some(c=>c!==''&&c!=null));return v.length?{head:v[0],rows:v.slice(1)}:null};
const col=(t,re)=>t.head.findIndex(h=>re.test(String(h)));
const startDay=()=>Math.min(28,Math.max(1,+localStorage.getItem(LS.start)||1));

function api(params){
  const url=localStorage.getItem(LS.url),key=localStorage.getItem(LS.key);
  const u=new URL(url);u.searchParams.set('key',key);for(const k in params)u.searchParams.set(k,params[k]);u.searchParams.set('t',Date.now());
  return fetch(u,{redirect:'follow'}).then(r=>r.json()).then(j=>{if(j.error)throw new Error(j.error==='unauthorized'?'키가 맞지 않아요':j.error);return j});
}
// 불러오기: 5분 안에 받은 적 있으면 다시 안 물어봄. 받은 ver를 같이 보내서 시트가 그대로면 짧은 답({same})만 받음. force=true(새로고침)면 시트를 새로 읽게 함(fresh=1)
const AT='budget.at',FRESH_MS=5*60e3;
const upTxt=u=>`${new Date(u).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}에 불러옴`;
async function load(force){
  force=force===true||rsDue().length>0; // 시트에 아직 없는 분류·메모가 있으면 시트를 새로 읽어 확인한 뒤 다시 보냄
  if(!localStorage.getItem(LS.url)||!localStorage.getItem(LS.key)){conn('off');$('bview').hidden=true;document.body.classList.toggle('nodata',!data);setStatus('구글시트를 아직 연결하지 않았어요. 오른쪽 위 설정(⚙)에서 연결해 주세요.');return}
  if(!force&&data&&Date.now()-(+localStorage.getItem(AT)||0)<FRESH_MS){conn('ok',data.updated);setStatus(upTxt(data.updated));render();window.renderSpendList&&renderSpendList();return}
  setStatus('구글시트에서 불러오는 중…');conn('load');
  try{const j=await api(force?{fresh:1}:data&&data.ver?{ver:data.ver}:{});
    if(j.same&&data){data.updated=j.updated||data.updated}else{data=j;localStorage.setItem(LS.cache,JSON.stringify(j))}
    localStorage.setItem(AT,Date.now());conn('ok',data.updated||new Date().toISOString());setStatus(upTxt(data.updated));setTimeout(rsSend,0)}
  catch(e){if(!data){const c=localStorage.getItem(LS.cache);if(c)data=JSON.parse(c)}setStatus(`불러오지 못했어요(${e.message}).`+(data?' 마지막으로 받은 내용이에요.':''),true);conn('err',data?.updated)}
  render();window.renderSpendList&&renderSpendList();
}

// 한 달 기간: 설정의 한 달 시작일 기준
function period(off){
  const sd=startDay(),t=new Date();let y=t.getFullYear(),m=t.getMonth();if(t.getDate()<sd)m--;m+=off;
  const s=new Date(y,m,sd),e=new Date(y,m+1,sd-1);return {s,e,label:sd===1?`${s.getFullYear()}년 ${s.getMonth()+1}월`:`${s.getMonth()+1}/${s.getDate()} ~ ${e.getMonth()+1}/${e.getDate()}`};
}

// ── 분류 변경: 시트 '분류 변경' 탭 + 이 기기(localStorage)에 저장. 이 건(날짜·금액·메모·결제수단) 또는 이 가게(메모) 단위 ──
const RCK='budget.recat',RESET='(원래대로)';
const rcNorm=t=>String(t||'').replace(/\(주\)|㈜|주식회사|\(.*?\)|\s|[^가-힣A-Za-z0-9]/g,'').toLowerCase();
const rcPay=p=>String(p||'').replace(/ · 알림$/,'').trim();
// 분류 이름 바꾸기(뱅샐 이름 → 앱 이름). 뱅샐·시트에 옛 이름으로 들어와도 앱에선 새 이름으로 봐요
// '현금 인출'은 분류를 없애고 '기타'로 합침(사용자 12/28)
const CAT_RENAME={'식사':'외식','기타 생활(이체 결제)':'기타','결혼 준비(예식장 등)':'결혼','현금 인출':'기타'},catN=c=>CAT_RENAME[c]||c;
// 생활비와 따로 보는 분류(세금·과태료 등): 사용한 금액·생활비 비교에서 빼고 따로 표시
const SEP_CATS=new Set(['세금']),sepCat=c=>SEP_CATS.has(c);
const rcKey=x=>[x.ds,Math.round(x.amt0??x.amt),String(x.memo||'').trim(),rcPay(x.pay)].join('|');
const rcLocal=()=>{try{return JSON.parse(localStorage.getItem(RCK)||'[]').map(o=>o&&o.cat?{...o,cat:catN(o.cat)}:o)}catch(e){return []}};
function rcSheet(){const t=sheet('분류 변경');if(!t)return [];const d=col(t,/날짜/),a=col(t,/금액/),m=col(t,/메모/),p=col(t,/결제/),c=col(t,/새 분류|분류/),r=col(t,/범위/);
  return t.rows.map(x=>({ds:String(x[d]).slice(0,10),amt:num(x[a]),memo:String(x[m]??'').trim(),pay:rcPay(x[p]),cat:catN(String(x[c]||'').trim()),scope:/가게/.test(String(x[r]))?'shop':'one'})).filter(x=>x.cat)}
const rcSame=(a,b)=>a.ds===b.ds&&Math.round(a.amt)===Math.round(b.amt)&&a.memo===b.memo&&a.pay===b.pay&&a.cat===b.cat&&a.scope===b.scope;
const rcK=o=>o.scope+'#'+(o.scope==='shop'?rcNorm(o.memo):rcKey(o));
// 기기 기록 정리: 같은 대상(rcK)의 기기 기록 중 마지막 것만 의미가 있음. 시트의 그 대상 마지막 기록이 같고, 시트가 그 뒤에 불러온 것이면 묶음째 지움
function rcPrune(loc,sh){const up=Date.parse(data?.updated||''),g={};loc.forEach(l=>{(g[rcK(l)]=g[rcK(l)]||[]).push(l)});const keep=new Set();
  for(const k in g){const L=g[k],l=L[L.length-1],same=sh.filter(x=>rcK(x)===k);if(same.length&&rcSame(same[same.length-1],l)&&(!l.t||(!isNaN(up)&&up>l.t)))continue;keep.add(l)}
  return loc.filter(l=>keep.has(l))}
let SR={d:null,v:-1,rows:null},rcVer=0;
// ── 내역 메모: 시트 '내역 메모' 탭 + 이 기기(localStorage 'budget.note'). 같은 건(날짜·금액·메모·결제수단)의 마지막 기록이 이김, 빈 메모 = 지움 ──
const NTK='budget.note';
const ntLocal=()=>{try{return JSON.parse(localStorage.getItem(NTK)||'[]')}catch(e){return []}};
function ntSheet(){const t=sheet('내역 메모');if(!t)return [];const d=col(t,/날짜/),a=col(t,/금액/),m=col(t,/^메모|가게/),p=col(t,/결제/),n=col(t,/내역? 메모/);if(n<0)return [];
  return t.rows.map(x=>({ds:String(x[d]).replace(/^'/,'').slice(0,10),amt:num(x[a]),memo:String(x[m]??'').trim(),pay:rcPay(x[p]),note:String(x[n]??'').trim()})).filter(x=>x.ds)}
function ntPrune(loc,sh){const up=Date.parse(data?.updated||''),g={};loc.forEach(l=>{(g[rcKey(l)]=g[rcKey(l)]||[]).push(l)});const keep=new Set();
  for(const k in g){const L=g[k],l=L[L.length-1],same=sh.filter(x=>rcKey(x)===k),s=same[same.length-1];if(s&&sideNorm(s.note)===sideNorm(l.note)&&(!l.t||(!isNaN(up)&&up>l.t)))continue;keep.add(l)}
  return loc.filter(l=>keep.has(l))}
function setNote(x,note){note=String(note||'').trim().slice(0,200);const e={ds:x.ds,amt:Math.round(x.amt0??x.amt),memo:String(x.memo||'').trim(),pay:rcPay(x.pay),note,t:Date.now()};
  const L=ntLocal();L.push(e);localStorage.setItem(NTK,JSON.stringify(L));rcVer++;
  postRec(NTK,e).catch(()=>{}); // 못 들어가면 다음에 열 때 rsSend가 다시 보냄
  render();window.renderSpendList&&renderSpendList()}
// 시트 '자동 분류'(가게 키워드 → 분류, 예: 구독)와 '빼는 결제'(법인카드·회사 식대처럼 본인 돈이 아닌 결제)
let EXC={n:0,amt:0};
// 키워드 끝에 '@2026-01~'(그 달부터)·'@~2026-11'(그 달까지)·'@2026-01~2026-06'을 붙이면 그 기간 결제에만 맞음
const kwRange=t0=>{const m=String(t0).match(/^(.*?)\s*@\s*(\d{4}-\d{2})?\s*~\s*(\d{4}-\d{2})?\s*$/);return m&&(m[2]||m[3])?{t:m[1],f:m[2]||'',u:m[3]||''}:{t:t0,f:'',u:''}};
const kwMatch=(toks,v,ds)=>{const n=rcNorm(v),raw=String(v||'').trim(),ym=ds?String(ds).slice(0,7):'';return toks.some(t0=>{const {t,f,u}=kwRange(t0);if((f||u)&&(!ym||f&&ym<f||u&&ym>u))return false;return t[0]==='='?raw===t.slice(1).trim():(rcNorm(t).length>=2&&n.includes(rcNorm(t)))})};
const ruleHit=(r,x)=>(!r.memo.length||kwMatch(r.memo,x.memo,x.ds))&&(!r.pay.length||kwMatch(r.pay,rcPay(x.pay).replace(/ · 알림$/,''),x.ds));
function autoRules(){const t=sheet('자동 분류');if(!t)return [];const k=col(t,/키워드/),f=col(t,/원래/),c=t.head.findIndex((h,i)=>i!==f&&/분류/.test(String(h))),p=col(t,/결제/),sp=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
  // 선택 열 '원래 분류': 뱅샐 분류가 이 중 하나일 때만 바꿈(예: 쿠팡이 미분류일 때만)
  return t.rows.map(r=>({memo:sp(r[k]),cat:catN(String(r[c]||'').trim()),pay:p>=0?sp(r[p]):[],from:f>=0?sp(r[f]).map(catN):[]})).filter(r=>r.cat&&r.memo.length)}
function exclRules(){const t=sheet('빼는 결제');if(!t)return [];const g=col(t,/구분/),k=col(t,/키워드/),sp=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
  return t.rows.map(r=>{const toks=sp(r[k]),pay=/결제/.test(String(r[g]||''));return toks.length?{memo:pay?[]:toks,pay:pay?toks:[]}:null}).filter(Boolean)}
function spendRows(){if(SR.d===data&&SR.v===rcVer&&SR.rows)return SR.rows;
  const AR=autoRules(),XR=exclRules();EXC={n:0,amt:0};
  const rows=rawSpend().filter(x=>{if(XR.some(r=>ruleHit(r,x))){EXC.n++;EXC.amt+=x.amt;return false}return true}),sh=rcSheet(),loc=rcPrune(rcLocal(),sh);
  for(const x of rows){const r=AR.find(r=>ruleHit(r,x)&&(!r.from.length||r.from.includes(x.cat)));if(r){x.catB=x.cat;x.cat=r.cat}}
  if(loc.length!==rcLocal().length)localStorage.setItem(RCK,JSON.stringify(loc)); // 시트에 들어간 건 기기에서 정리
  const one={},shop={};[...sh,...loc].forEach((o,i)=>{const m=o.scope==='shop'?shop:one,k=o.scope==='shop'?rcNorm(o.memo):rcKey(o);if(!k)return;if(o.cat===RESET)delete m[k];else m[k]={cat:o.cat,i,local:!sh.includes(o)}});
  const ns=ntSheet(),nl=ntPrune(ntLocal(),ns);if(nl.length!==ntLocal().length)localStorage.setItem(NTK,JSON.stringify(nl));
  const notes={};[...ns,...nl].forEach(o=>{notes[rcKey(o)]=o.note});
  for(const x of rows){x.note=notes[rcKey(x)]||'';x.cat0=x.cat;const a=one[rcKey(x)],b=shop[rcNorm(x.memo)],w=a&&b?(a.i>b.i?a:b):(a||b);if(w){x.cat=w.cat;x.recat=true;x.rcLocal=w.local}}
  const raw=voidPairs(rows),out=instMerge(raw);out.forEach((x,i)=>x.id=i);SR={d:data,v:rcVer,rows:out,raw};return out}
// 할부는 결제한 달에 전액(사용자 12/15). 뱅샐은 할부를 매달 회차로 적는데, 회차마다 처음 결제 시각(분까지)이 그대로 찍힘
// → 같은 가게·같은 금액·같은 시각·같은 결제수단이 달마다 한 번씩 이어지면 할부로 보고, 첫 회차(=결제한 날)에 회차 합을 넣고 나머지 회차는 뺌.
// 아직 끝나지 않은 할부는 지금까지 나온 회차 합(새 회차가 오면 결제한 달 금액이 늘어남). 통신·구독은 제외. 카드값 추정은 회차 그대로(billRows)
// 할부 탭으로 아직 안 나온 회차까지 미리 넣은 금액(합계 점검에서 더함)
let INST={extra:0,n:0};
function instMerge(rows){INST={extra:0,n:0};const g={},ym=x=>x.ds.slice(0,7),mi=s=>{const [y,m]=s.split('-').map(Number);return y*12+m};
  for(const x of rows){if(x.live||!x.time||!(x.amt>=1e4)||/구독|주거\/통신/.test(x.cat))continue;const k=[rcNorm(x.memo),x.amt,x.time,rcPay(x.pay).replace(/\s*\(.*?\)\s*$/,'')].join('|');(g[k]=g[k]||[]).push(x)}
  const drop=new Set(),rep=new Map(),IT=(()=>{const t=sheet('할부');if(!t)return [];const ki=col(t,/가게|키워드/),ai=col(t,/금액/),mi=col(t,/개월/);return t.rows.map(r=>({k:rcNorm(r[ki]),per:num(r[ai]),m:num(r[mi])})).filter(x=>x.k&&x.m>0)})();
  // 시트 '할부' 탭(가게 키워드·회당 금액·개월): 개월을 알면 결제한 달에 회당×개월 전액(첫 회차 하나만 있어도)
  for(const k in g){const S=g[k].sort((a,b)=>a.date-b.date),T=IT.find(t=>rcNorm(S[0].memo).includes(t.k)&&(isNaN(t.per)||!t.per||Math.round(t.per)===Math.round(S[0].amt)));if(S.length<2&&!T)continue;const M=S.map(x=>mi(ym(x)));
    if(new Set(M).size!==S.length||M.some((m,i)=>i&&m-M[i-1]!==1))continue;const d0=S[0].date.getDate(),dim=x=>new Date(x.date.getFullYear(),x.date.getMonth()+1,0).getDate();if(S.some(x=>x.date.getDate()!==Math.min(d0,dim(x))))continue; // 회차는 결제한 날짜(일)와 같음(그 달에 없는 날이면 말일)
    const f=S[0],per=f.amt,cur=new Date(),cm=cur.getFullYear()*12+cur.getMonth()+1;
    // 첫 회차는 복사본으로 바꿈(원래 줄은 카드값 추정용 billRows에 회차 그대로 남김). amt0=회당 금액이라 메모·분류 바꾸기 키가 원래 줄과 같음
    if(T){const ex=per*T.m-S.reduce((a,x)=>a+x.amt,0);if(Math.abs(ex)>=1){INST.extra+=ex;INST.n++}}
    rep.set(f,{...f,amt:T?per*T.m:S.reduce((a,x)=>a+x.amt,0),amt0:f.amt0??per,inst:{n:S.length,per,m:T?T.m:0,last:S[S.length-1].ds,on:T?S.length<T.m:cm-M[M.length-1]<=1}});for(const x of S.slice(1))drop.add(x)}
  return rep.size?rows.filter(x=>!drop.has(x)).map(x=>rep.get(x)||x):rows}
const billRows=()=>{spendRows();return SR.raw||SR.rows};
const instTag=x=>!x.inst?'':x.inst.m?` · 할부 ${x.inst.m}개월 전액(회당 ${won(x.inst.per)}${x.inst.on?`, ${x.inst.n}회 나감`:''})`:` · 할부 ${x.inst.n}회${x.inst.on?'째까지(진행 중, 회차 오면 늘어남)':''} 합계(회당 ${won(x.inst.per)})`;
// 승인 취소 정리: 마이너스 건(취소)을 원래 결제와 짝지어 둘 다 뺌(주유소 15만 가승인→취소→실제 금액 재승인 등).
// 금액이 같은 짝이 없으면 '부분 취소'로 보고 같은 결제수단의 30일 안 결제에서 그만큼 줄임. 합계는 그대로, 건수·사용처·반복 결제·카드 월별 실적이 맞아짐
let VOID={pairs:0,part:0,dup:0,dupAmt:0,amt:0,left:[]};
function voidPairs(rows){VOID={pairs:0,part:0,dup:0,dupAmt:0,amt:0,left:[]};const D=x=>x.date?x.date.getTime():Date.parse(x.ds),drop=new Set(),k=x=>rcPay(x.pay).replace(/ · 알림$/,'').replace(/\s*\(.*?\)\s*$/,'').trim(),ym=x=>x.ds.slice(0,7);
  const same=(p,q)=>p.length>=2&&q.length>=2&&(p===q||p.includes(q)||q.includes(p)),near=(p,q)=>Math.abs(D(p)-D(q));
  const neg=rows.filter(x=>x.amt<0).sort((a,b)=>D(a)-D(b)),left=new Set(neg),paired=[];
  const pick=(n,f)=>rows.filter(y=>y.amt>0&&!drop.has(y)&&ym(y)===ym(n)&&D(y)<=D(n)+864e5&&D(n)-D(y)<=45*864e5&&f(y)).sort((p,q)=>near(n,p)-near(n,q))[0];
  // 1) 같은 결제수단·같은 금액·비슷한 가게 이름, 같은 달 안에서만(달을 넘는 취소는 카드사도 취소한 달에 빼는 경우가 있어 둘 다 둠)
  for(const n of neg){if(/부분\s*취소/.test(n.memo))continue;const nm=rcNorm(n.memo),y=pick(n,y=>k(y)===k(n)&&Math.round(y.amt)===Math.round(-n.amt)&&same(nm,rcNorm(y.memo)));
    if(y){drop.add(y);drop.add(n);left.delete(n);paired.push(n);VOID.pairs++;VOID.amt-=n.amt}}
  // 2) 결제수단이 달라도(페이로 내고 카드 줄로 환불 등) 같은 금액·비슷한 이름이면 짝
  for(const n of neg){if(!left.has(n)||/부분\s*취소/.test(n.memo))continue;const nm=rcNorm(n.memo),y=pick(n,y=>Math.round(y.amt)===Math.round(-n.amt)&&same(nm,rcNorm(y.memo)));
    if(y){drop.add(y);drop.add(n);left.delete(n);paired.push(n);VOID.pairs++;VOID.amt-=n.amt}}
  // 4) 부분 취소: 같은 결제수단, 같은 달, 지난 30일 안, 금액이 더 큰 결제(이름이 같거나 '부분 취소' 표시면 후보가 하나일 때만)
  for(const n of neg){if(!left.has(n))continue;const a=-n.amt,t=D(n),nm=rcNorm(n.memo),part=/부분\s*취소/.test(n.memo);
    const c=rows.filter(y=>y.amt>a&&!drop.has(y)&&k(y)===k(n)&&ym(y)===ym(n)&&D(y)<=t&&t-D(y)<=30*864e5&&(part||same(nm,rcNorm(y.memo))));
    const y=part?(c.length===1?c[0]:null):c.sort((p,q)=>near(n,p)-near(n,q))[0];
    if(y){if(y.amt0==null)y.amt0=y.amt;y.amt-=a;y.partCut=(y.partCut||0)+a;drop.add(n);left.delete(n);paired.push(n);VOID.part++;VOID.amt+=a}}
  // 3) 같은 환불이 페이 줄과 카드 줄에 두 번 찍힌 것: 3일 안에 같은 금액 취소가 이미 짝지어졌거나(부분 취소 포함) 짝 없는 같은 금액 취소가 먼저 있으면 중복으로 빼서 합계에서도 제외
  const twin=(o,n)=>o!==n&&Math.round(o.amt)===Math.round(n.amt)&&near(o,n)<=3*864e5&&k(o)!==k(n)&&(same(rcNorm(o.memo),rcNorm(n.memo))||/페이/.test(k(o)+k(n)));
  for(const n of neg){if(!left.has(n))continue;if(paired.some(o=>twin(o,n))){drop.add(n);left.delete(n);VOID.dup++;VOID.dupAmt-=n.amt;continue}
    const f=neg.find(o=>left.has(o)&&D(o)<=D(n)&&neg.indexOf(o)<neg.indexOf(n)&&twin(o,n));if(f){drop.add(n);left.delete(n);VOID.dup++;VOID.dupAmt-=n.amt}}
  VOID.left=neg.filter(n=>left.has(n));
  return rows.filter(x=>!drop.has(x))}
function recat(x,cat,scope){const e={ds:x.ds,amt:Math.round(x.amt0??x.amt),memo:String(x.memo||'').trim(),pay:rcPay(x.pay),cat,scope,t:Date.now()};
  const L=rcLocal();L.push(e);localStorage.setItem(RCK,JSON.stringify(L));rcVer++;
  // 시트에도 저장. 응답은 못 읽으니 다음 불러오기 때 시트에 있으면 기기 쪽을 지우고, 없으면 rsSend가 다시 보냄
  postRec(RCK,e).catch(()=>{});
  render();window.renderSpendList&&renderSpendList();window.renderHome&&renderHome()}
// ── 시트에 못 들어간 분류·메모 다시 보내기: 불러온 시트에 없는 기기 기록만 순서대로 한 건씩 보내고, 시트를 새로 읽어 들어갔는지 확인 ──
// 기록의 s=마지막으로 보낸 때, n=다시 보낸 횟수. 같은 줄이 여러 번 쌓이지 않게 보낼 때마다 더 오래 쉬고 RS_MAX번까지만 보냄
const RS_GAP=[1,5,30,120,720,1440].map(m=>m*60e3),RS_MAX=10;let rsBusy=false;
const rsLast=o=>Math.max(o.t||0,o.s||0);
// 숫자뿐이거나 =,+,-로 시작하는 가게 이름은 앞에 '를 붙여 시트가 숫자·수식으로 바꾸지 않게 함(바뀌면 앱이 같은 건인지 못 알아봄)
const rsText=v=>/^([=+\-]|[\d\s.,:\/\-%]+$)/.test(v)?"'"+v:v;
function postRec(store,o){const url=localStorage.getItem(LS.url),key=localStorage.getItem(LS.key);if(!url||!key)return Promise.reject(new Error('연결 안 됨'));
  const b={key,ds:o.ds,amt:o.amt,memo:rsText(o.memo),pay:o.pay,...(store===RCK?{action:'recat',cat:o.cat,scope:o.scope}:{action:'note',note:o.note})};
  return fetch(url,{method:'POST',mode:'no-cors',keepalive:true,body:new URLSearchParams(b)})}
function rsDue(){if(!data)return [];const now=Date.now(),ok=o=>(o.n||0)<RS_MAX&&now-rsLast(o)>=RS_GAP[Math.min(o.n||0,RS_GAP.length-1)];
  return [...rcPrune(rcLocal(),rcSheet()).filter(ok).map(o=>[RCK,o]),...ntPrune(ntLocal(),ntSheet()).filter(ok).map(o=>[NTK,o])]}
// 저장소를 다시 읽어 그 기록에만 표시(보내는 동안 새로 바꾼 기록을 덮지 않게)
function rsMark(store,o,f){const get=store===RCK?rcLocal:ntLocal,k=x=>JSON.stringify([x.ds,x.amt,x.memo,x.pay,x.cat,x.scope,x.note,x.t]),L=get(),x=L.find(y=>k(y)===k(o));if(!x)return false;f(x);localStorage.setItem(store,JSON.stringify(L));return true}
async function rsSend(){if(rsBusy)return;const up=Date.parse(data?.updated||'');if(isNaN(up))return;
  const Q=rsDue().filter(([,o])=>up>rsLast(o));if(!Q.length)return; // 마지막으로 보낸 뒤에 읽은 시트에도 없을 때만
  rsBusy=true;let sent=0;
  try{for(const [store,o] of Q){if(!rsMark(store,o,x=>{x.s=Date.now()}))continue;await postRec(store,o);rsMark(store,o,x=>{x.n=(x.n||0)+1});sent++}}catch(e){}finally{rsBusy=false}
  if(sent){await load(true);window.renderHome&&renderHome()}}
function allCats(){const c=[...budgets().map(b=>b.cat),...[...SEP_CATS].filter(k=>!budgets().some(b=>b.cat===k))];for(const x of spendRows())if(!c.includes(x.cat0))c.push(x.cat0);for(const x of spendRows())if(!c.includes(x.cat))c.push(x.cat);return c.filter(Boolean)}
// ── 경조사 쪽 나누기(사용자 12/28): 엄마 쪽·와이프 쪽·그 외. 내역 메모 맨 앞의 '엄마 쪽'·'와이프 쪽'으로 알아봄(시트 새 탭 없이 메모로 저장), 없으면 그 외 ──
const SIDE_CAT='경조사',SIDES=['엄마 쪽','와이프 쪽','그 외'],SIDE_RE=/^(엄마 쪽|와이프 쪽|그 외)(?=$|[\s·,:\/(\[-])/;
// 시트 메모를 쪽 s와 글 t로 나눔. '그 외 (글)'처럼 손으로 적은 것은 앞 부호와 감싼 괄호를 떼고 글만
function sideParts(note){note=String(note||'').trim();const m=note.match(SIDE_RE);if(!m)return {s:'',t:note};const r=note.slice(m[0].length);if(r.startsWith(' · '))return {s:m[1],t:r.slice(3).trim()};
  const t=r.replace(/^[\s·,:\/-]+/,'').trim(),w=t.match(/^[(\[]([^()\[\]]*)[)\]]$/);return {s:m[1],t:w?w[1].trim():t}}
const sideNorm=note=>{const p=sideParts(note);return sideNote(p.t,p.s)};
const sideOf=x=>sideParts(x.note).s||'그 외';
// 목록에 보일 메모 글과 분류 옆 쪽 이름(경조사만)
const noteText=x=>x.cat===SIDE_CAT?sideParts(x.note).t:x.note||'',sideTag=x=>x.cat===SIDE_CAT?sideOf(x):'';
// 저장할 때만 쪽을 메모 앞에 붙이고, 창에서는 쪽(버튼)과 메모(글 칸)를 나눠 보여 줌(사용자 12/28)
const sideNote=(text,s)=>[s,text].filter(Boolean).join(' · ');
// 분석 탭에서 경조사를 펼치면 맨 위에 쪽별 합계: 고른 기간 | 그 해 전체
function sideHTML(rows,y,span){const all=spendRows().filter(x=>x.cat===SIDE_CAT&&x.date.getFullYear()===y),sum=(L,s)=>L.reduce((a,x)=>a+(!s||sideOf(x)===s?x.amt:0),0);
  return `<table class="an-side"><thead><tr><th>쪽</th><th>${esc(span||'고른 기간')}</th><th>${y}년</th></tr></thead><tbody>${[...SIDES,''].map(s=>`<tr${s?'':' class="t"'}><th>${s||'합계'}</th><td>${won(sum(rows,s))}</td><td>${won(sum(all,s))}</td></tr>`).join('')}</tbody></table>`}
// 분류 바꾸기 시트(아래에서 올라오는 창)
function openRecat(x,re){if(typeof x==='number')x=spendRows()[x];if(!x)return;const box=$('rcsheet'),gj=x.cat===SIDE_CAT,note0=re?re.note:x.note||'',cats=allCats(),gi=cats.indexOf(SIDE_CAT),same=spendRows().filter(y=>rcNorm(y.memo)&&rcNorm(y.memo)===rcNorm(x.memo)).length;
  const sp0=gj?sideParts(note0):{s:'',t:note0};let side=sp0.s;
  // 쪽 버튼은 '경조사'가 있는 줄 바로 아래에 작게
  const sideBtns=gj?`<div class="rc-side c${gi%3}" role="group" aria-label="어느 쪽 경조사인지">${SIDES.map(s=>`<button type="button" data-side="${s}" class="${(side||'그 외')===s?'on':''}" aria-pressed="${(side||'그 외')===s}">${s}</button>`).join('')}</div>`:'',sideAt=Math.min(cats.length-1,gi-gi%3+2);
  box.innerHTML=`<div class="rc-in" role="dialog" aria-modal="true" aria-label="분류 바꾸기"><div class="rc-grab"></div>
   <div class="rc-h"><b>${esc(x.memo||x.cat)}</b><span>${x.date.getMonth()+1}월 ${x.date.getDate()}일${x.time?' '+x.time:''} · ${won(x.amt)}${x.pay?' · '+esc(rcPay(x.pay)):''}${instTag(x)}</span></div>
   ${same>1?`<label class="rc-all"><input type="checkbox" id="rcall"> '${esc(String(x.memo).slice(0,18))}' 결제 ${same}건 모두 바꾸기<small>앞으로 들어올 결제에도 적용돼요</small></label>`:''}
   <div class="rc-note"><textarea id="rcnote" rows="1" maxlength="${gj?190:200}" enterkeyhint="done" placeholder="이 내역 메모 (예: 누구랑, 왜 샀는지)" autocomplete="off">${esc(sp0.t)}</textarea><button class="btn ghost" id="rcnsave" type="button">메모 저장</button></div>
   <div class="rc-grid">${cats.map((c,i)=>`<button data-c="${esc(c)}" class="${c===x.cat?'on':''}">${esc(c)}</button>${i===sideAt?sideBtns:''}`).join('')}</div>
   <div class="rc-f">${x.recat?`<button class="btn ghost" id="rcreset">원래대로(${esc(x.cat0)})</button>`:''}<button class="btn ghost" id="rcclose">닫기</button></div></div>`;
  box.hidden=false;document.body.classList.add('rc-open');
  // 뒤로 가기 = 창만 닫기: 열 때 기록을 하나 쌓고, 닫을 때 그 기록을 지움
  if(!(history.state&&history.state.rc))history.pushState({rc:1},'');
  const shut=()=>{if(!box.hidden&&window.__rcSave)window.__rcSave();box.hidden=true;document.body.classList.remove('rc-open')};
  const close=()=>{shut();if(history.state&&history.state.rc)history.back()};
  window.__rcShut=shut;
  // 위쪽(손잡이·제목)을 잡고 아래로 끌면 닫힘
  const pane=box.querySelector('.rc-in');if(re){pane.style.animation='none';pane.scrollTop=re.top}let y0=null,dy=0;
  box.querySelectorAll('.rc-grab,.rc-h').forEach(el=>{
    el.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;dy=0;pane.style.transition='none'},{passive:true});
    el.addEventListener('touchmove',e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);pane.style.transform=`translateY(${dy}px)`;e.preventDefault()},{passive:false});
    el.addEventListener('touchend',()=>{if(y0==null)return;y0=null;pane.style.transition='transform .18s ease-out';
      if(dy>80){pane.style.transform='translateY(100%)';setTimeout(()=>{pane.style.transform='';close()},170)}else pane.style.transform=''})});
  box.onclick=e=>{if(e.target===box)close()};$('rcclose').onclick=close;
  let nDone=false;const nIn=$('rcnote'),full=()=>{const t=nIn.value.trim();return gj?sideNote(t,side||(SIDE_RE.test(t)?'그 외':'')):t},nSave=()=>{if(nDone)return;nDone=true;const t=full();if(t!==(gj?sideNorm(x.note):x.note||''))setNote(x,t)};window.__rcSave=nSave;
  $('rcnsave').onclick=()=>{nSave();close()};$('rcclose').onclick=()=>{nSave();close()};box.onclick=e=>{if(e.target===box){nSave();close()}};nIn.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();nSave();close()}};
  // 한 줄 칸처럼: 줄바꿈은 빈칸으로, 자판의 완료(줄바꿈 입력)는 저장
  nIn.oninput=e=>{if(!/\n/.test(nIn.value))return;const done=e.inputType==='insertLineBreak';nIn.value=nIn.value.replace(/\s*\n\s*/g,' ').trim();if(done){nSave();close()}};
  // 경조사에서 다른 분류로 바꾸면 메모 글만 남기고 쪽은 뗌
  const offSide=c=>{if(gj&&c!==SIDE_CAT)side=''};
  box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const all=$('rcall')?.checked,c=b.dataset.c;
    // 경조사는 창을 닫지 않고 바로 아래에 쪽 버튼을 보여 줌(적던 메모는 그대로)
    if(c===SIDE_CAT){if(gj&&!all)return;const note=full(),top=pane.scrollTop;recat(x,c,all?'shop':'one');const L=spendRows().filter(y=>rcKey(y)===rcKey(x));openRecat(L.find(y=>y.id===x.id)||L[0],{note,top});return}
    offSide(c);nSave();close();if(c!==x.cat||all)recat(x,c,all?'shop':'one')});
  // 쪽은 고르기만 하고, 창을 닫을 때 메모와 함께 저장
  box.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{side=b.dataset.side;box.querySelectorAll('[data-side]').forEach(y=>{const on=y===b;y.classList.toggle('on',on);y.setAttribute('aria-pressed',on)})});
  if($('rcreset'))$('rcreset').onclick=()=>{offSide(x.cat0);close();recat(x,RESET,'one');if(rcNorm(x.memo))recat(x,RESET,'shop')}}
window.openRecat=x=>openRecat(x);
window.addEventListener('popstate',()=>{const b=$('rcsheet');if(b&&!b.hidden&&window.__rcShut)window.__rcShut()});
// ── 사용내역 목록 화면(#spend) ──
const SL={q:'',cat:'',m:'',n:150};
// 숨어 있으면 바로 그리지 않고, 가계부 탭을 보는 중이면 한가할 때 미리 그려 둠(밀어서 넘길 때 바로 보이게)
let slOld=true,slT=0;
const slWarm=()=>{clearTimeout(slT);if($('tab-budget').hidden&&$('tab-analysis').hidden)return;slT=setTimeout(()=>{if(window.swiping&&swiping())slWarm();else readySpend()},400)};
window.readySpend=()=>{if(slOld)renderSpendList(true)};
window.renderSpendList=force=>{const box=$('slist');if(!box)return;if(force!==true&&$('tab-spend').hidden){slOld=true;slWarm();return}slOld=false;
  if(!data){box.innerHTML='<p class="note">설정(⚙)에서 구글시트를 연결하면 보여요.</p>';return}
  const all=spendRows().slice().sort((a,b)=>b.date-a.date||(b.time||'').localeCompare(a.time||'')||b.row-a.row),months=[...new Set(all.map(x=>x.ds.slice(0,7)))];
  const cats=allCats();
  const yrs=[...new Set(months.map(m=>m.slice(0,4)))];
  $('sl-m').innerHTML=`<option value="">전체 기간</option><option value="1y" ${SL.m==='1y'?'selected':''}>최근 1년</option>`+yrs.map(y=>`<option value="y${y}" ${SL.m==='y'+y?'selected':''}>${y}년 전체</option>`).join('')+months.map(m=>`<option value="${m}" ${SL.m===m?'selected':''}>${m.slice(0,4)}년 ${+m.slice(5)}월</option>`).join('');
  $('sl-c').innerHTML=`<option value="">전체 분류</option>`+cats.map(c=>`<option ${SL.cat===c?'selected':''}>${esc(c)}</option>`).join('');
  const q=SL.q.trim().toLowerCase();
  const T1=new Date(),y1=`${T1.getFullYear()-1}-${String(T1.getMonth()+1).padStart(2,'0')}-${String(T1.getDate()).padStart(2,'0')}`; // 최근 1년 = 1년 전 다음 날부터
  const inM=x=>!SL.m||(SL.m==='1y'?x.ds>y1:SL.m[0]==='y'?x.ds.startsWith(SL.m.slice(1)):x.ds.startsWith(SL.m));
  const L=all.filter(x=>inM(x)&&(!SL.cat||x.cat===SL.cat)&&(!q||(String(x.memo)+' '+x.pay+' '+x.cat+' '+(x.note||'')).toLowerCase().includes(q)));
  const tot=L.reduce((a,x)=>a+x.amt,0),rc=all.filter(x=>x.recat).length,pend=[[rcLocal().length,'분류'],[ntLocal().length,'메모']].filter(p=>p[0]).map(([n,t])=>`바꾼 ${t} ${n}건`).join(', ');
  const filt=SL.m||SL.cat||q,refund=L.filter(x=>x.amt<0).reduce((a,x)=>a+x.amt,0);
  $('sl-sum').innerHTML=`${filt?'찾은 내역 ':''}<b>${L.length.toLocaleString('ko-KR')}건</b> · 합계 <b>${won(tot)}</b>${refund?` (환불 ${won(-refund)} 뺀 금액)`:''}${rc?` · 분류 바꾼 내역 ${rc}건`:''}${pend?`<small>${pend}은 아직 시트에 저장되지 않았어요. ${[...rcLocal(),...ntLocal()].some(o=>o.n>=RS_MAX)?`${RS_MAX}번 다시 보내도 안 들어간 기록이 있어요. Claude에게 확인을 맡겨 주세요.`:'앱을 열 때 자동으로 다시 보내고, 저장이 확인되면 이 문구가 사라져요.'}</small>`:''}`;
  // 날마다 막대 하나(색 = 분류, 길이 = 그날 쓴 돈의 제곱근 눈금). 그날 내역은 바로 아래에
  const shown=L.slice(0,SL.n),W='일월화수목금토',col=catColor(all),dayTot={},G=[];
  for(const x of L)dayTot[x.ds]=(dayTot[x.ds]||0)+x.amt;
  for(const x of shown){let g=G[G.length-1];if(!g||g.ds!==x.ds)G.push(g={ds:x.ds,date:x.date,R:[]});g.R.push(x)}
  const mx=Math.max(1,...G.map(g=>dayTot[g.ds]));
  const F=G.map(g=>{const t=dayTot[g.ds],n=L.filter(x=>x.ds===g.ds).length;return ['sl:'+g.ds,{fig:'mini',head:1,w:Math.sqrt(Math.max(0,t)/mx),n:`${g.date.getMonth()+1}월 ${g.date.getDate()}일 (${W[g.date.getDay()]})`,s:`${n}건 · ${won(t)}`,
    items:g.R.map(x=>({c:col(x.cat),v:Math.max(0,x.amt),k:x.id??x.row,n:esc(x.memo||x.cat),s:`${x.time?`<span class="sl-tm">${x.time}</span> · `:''}<i class="sl-cat${x.recat?' rcd':''}">${esc(x.cat)}</i>${sideTag(x)?' · '+sideTag(x):''}${x.pay?' · '+esc(rcPay(x.pay)):''}${x.live?(x.mail?' · 메일':' · 알림'):''}${x.partCut?` · 부분 취소 −${krw(x.partCut)} 반영`:''}${instTag(x)}`,
      tag:noteText(x)?`<small class="sl-note">${esc(noteText(x))}</small>`:'',t:`<i class="${x.amt<0?'up':''}">${won(x.amt)}</i>`,tap:()=>openRecat(x)}))}]});
  Fig.many(box,F,EXC.n||VOID.pairs?`<p class="note">${EXC.n?`법인카드·회사 식대 ${EXC.n}건(${krw(EXC.amt)})은 본인 돈이 아니라 뺐어요(시트 '빼는 결제' 탭). `:''}${VOID.pairs?`승인 후 취소된 ${VOID.pairs}쌍도 뺐어요.`:''}</p>`:'',
    (F.length?'':'<p class="note">맞는 내역이 없어요.</p>')+(L.length>SL.n?`<button class="btn ghost sl-more" id="sl-more">더 보기 (${(L.length-SL.n).toLocaleString('ko-KR')}건 남음)</button>`:''));
  if($('sl-more'))$('sl-more').onclick=()=>{SL.n+=300;renderSpendList()}};
window.openSpend=()=>{if(!loaded){loaded=true;load()}if(!window.swiped)renderSpendList()}; // 밀어서 왔으면 readySpend가 이미 그려 둠
// 뱅샐(지출 탭) + 카드 승인 메일·폰 알림(알림 지출 탭, 출처 'mail…'이면 '메일'로 표시). 알림은 뱅샐 마지막 날짜 이후 것만, 마지막 날은 같은 금액이 없을 때만 더함
function rawSpend(){const b=bankRows(),last=b.reduce((a,x)=>x.ds>a?x.ds:a,''),t=sheet('알림 지출');if(!t)return b;
  const di=col(t,/날짜/),ci=col(t,/분류/),ai=col(t,/금액/),mi=col(t,/메모/),pi=col(t,/결제/),ti=col(t,/시각/),si=col(t,/출처/);
  const lastAmt=b.filter(x=>x.ds===last).map(x=>x.amt);
  const L=t.rows.map((r,i)=>({row:1e6+i,date:pd(r[di]),ds:String(r[di]).slice(0,10),cat:catN(String(r[ci]||'미분류')),amt:num(r[ai]),memo:r[mi]??'',pay:(r[pi]?r[pi]+' · ':'')+'알림',live:true,mail:si>=0&&/^mail/i.test(String(r[si]||'')),time:ti>=0?hmOf(r[ti]):''}))
    .filter(x=>x.date&&!isNaN(x.amt)&&x.ds>=last).filter(x=>{if(x.ds>last)return true;const k=lastAmt.indexOf(x.amt);if(k<0)return true;lastAmt.splice(k,1);return false});
  return b.concat(L)}
// 결제 시각: 'HH:MM' 글자, 시트가 시간으로 바꾼 0~1 숫자(Apps Script가 화면값으로 보내면 '0.4625' 글자), '…T11:06…' 모두 받음. 없으면 ''
const hmOf=v=>{if(v==null||v==='')return '';if(typeof v==='string'&&v.trim()!==''&&isFinite(+v)&&+v>=0&&+v<1)v=+v;if(typeof v==='number'){if(v<0||v>=1)return '';const m=Math.min(1439,Math.floor(v*1440+.01));return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}const x=/(?:^|T|\s)(\d{1,2}):(\d{2})/.exec(String(v).replace(/^'/,''));if(!x||+x[1]>=24||+x[2]>=60)return '';let h=+x[1];const sv=String(v);if(h<12&&/오후|PM/i.test(sv))h+=12;else if(h===12&&/오전|AM/i.test(sv))h=0;return String(h).padStart(2,'0')+':'+x[2]};
// 지출 탭(뱅샐 최근 1년) + '지난 지출' 탭(1년 넘은 예전 내역, 갱신 때 지우지 않고 쌓음). 지난 지출은 지출 탭 첫 날보다 앞선 줄만 써서 겹치지 않게 함
function tabRows(t,base){if(!t)return [];const di=col(t,/날짜/),ci=col(t,/분류/),ai=col(t,/금액/),mi=col(t,/메모/),pi=col(t,/결제/),ti=col(t,/시간|시각/);
  return t.rows.map((r,i)=>({row:base+i,date:pd(r[di]),ds:String(r[di]).slice(0,10),cat:catN(String(r[ci]||'기타')),amt:num(r[ai]),memo:r[mi]??'',pay:r[pi]??'',time:ti>=0?hmOf(r[ti]):''})).filter(x=>x.date&&!isNaN(x.amt))}
const BK={};
function bankRows(){if(BK.d===data&&BK.rows)return BK.rows.map(x=>({...x}));const b=tabRows(sheet('지출'),2),old=tabRows(sheet('지난 지출'),-1e6);
  const first=b.reduce((a,x)=>!a||x.ds<a?x.ds:a,''),o=first?old.filter(x=>x.ds<first):old,oldLast=o.reduce((a,x)=>x.ds>a?x.ds:a,'');
  BK.d=data;BK.rows=b.concat(o);BK.gap=oldLast&&first?Math.round((pd(first)-pd(oldLast))/864e5):0;BK.oldLast=oldLast;BK.first=first;return BK.rows.map(x=>({...x}))}
// '고정' 열(사용자 12/21: 필수 분류는 최근 3개월 평균 그대로)에 값(O 등)이 있으면 비중으로 안 나누고 B열 금액 그대로 씀
function budgets(){const t=sheet('예산');if(!t)return [];const ci=col(t,/분류/),ai=col(t,/예산/),fi=col(t,/고정/),hi=col(t,/미리\s*빼기/);return t.rows.map(r=>({cat:catN(String(r[ci])),amt:num(r[ai]),hold:hi>=0&&/^(o|ㅇ|○|●|y|yes|true|1|✓|v)$/i.test(String(r[hi]??'').trim()),fixed:fi>=0&&/^(o|ㅇ|○|●|y|yes|true|고정|필수|1|✓|v)$/i.test(String(r[fi]??'').trim())})).filter(x=>x.cat&&!isNaN(x.amt))}
// 고정지출 탭. 선택 열: 기준월(명세서)=금액이 몇 월 청구분인지, 자동 추정='카드:키워드'(지출 탭으로 청구액 추정), 기록 키워드=지출 탭에도 찍히는 고정비(이중 계산 방지), 더하기(원)=지출 탭에 안 찍히는 할부 등
function fixed(){const t=sheet('고정지출');if(!t)return [];const ni=col(t,/이름/),di=col(t,/일\)?$/),ai=col(t,/금액/),ki=col(t,/구분/),ci=col(t,/계좌/),mi=col(t,/기준월/),ui=col(t,/자동/),wi=col(t,/기록 키워드/),pi=col(t,/더하기/),xi=col(t,/확인 키워드/),mm=col(t,/메모/);
  const g=(r,i)=>i>=0?String(r[i]??'').trim():'';
  return t.rows.map(r=>({name:String(r[ni]||''),day:num(r[di]),amt:num(r[ai]),kind:String(r[ki]||'지출'),acct:r[ci]??'',memo:g(r,mm),asOf:g(r,mi).slice(0,7),auto:g(r,ui),kws:g(r,wi).split(',').map(x=>x.trim()).filter(Boolean),plus:num(g(r,pi))||0,chk:g(r,xi)})).filter(x=>x.name&&!isNaN(x.day))}
// 카드값: 결제월 = 기준월이면 명세서 값, 아니면 '카드:키워드'로 전월 1일~말일 지출 기록 합(+더하기)을 추정, 둘 다 없으면 지난 값(오래됨 표시)
// 이용기간(전월 1일~말일) 뱅샐 기록이 끝까지 있고 매칭이 1건 이상일 때만 추정. 진행 중인 달은 추정 안 함
function billEst(f,dd,force){if(!/^카드:/.test(f.auto))return null;const toks=f.auto.slice(3).split(',').map(t=>t.trim()).filter(Boolean),s=new Date(dd.getFullYear(),dd.getMonth()-1,1),e=new Date(dd.getFullYear(),dd.getMonth(),0);
  const rows=billRows(),lastB=rows.filter(x=>!x.live).reduce((a,x)=>x.ds>a?x.ds:a,''),m=rows.filter(x=>x.date>=s&&x.date<=e&&cardHit(toks,x.pay,x.ds));
  if(!force&&(!m.length||!lastB||pd(lastB)<e))return null;return {amt:Math.max(0,m.reduce((a,x)=>a+x.amt,0))+f.plus,from:s,to:e,n:m.length}}
function billFor(f,dd){if(f.kind!=='지출'||(!f.auto&&!f.asOf))return {...f,src:''};const ym=ymOf(dd),E=billEst(f,dd,f.asOf===ym);
  if(f.asOf===ym)return {...f,src:'명세서',est:E};
  // 지난 명세서 달에 기록 추정이 30% 넘게 어긋났으면(할부·선결제 등) 추정 대신 지난 값 + 경고
  let trust=true;if(E&&f.asOf&&/^\d{4}-\d{2}$/.test(f.asOf)){const [y,mo]=f.asOf.split('-').map(Number),P=billEst(f,new Date(y,mo-1,Math.min(f.day,28)),true);if(P&&f.amt>0&&Math.abs(P.amt-f.amt)/f.amt>.3)trust=false}
  if(E&&trust)return {...f,amt:E.amt,sheetAmt:f.amt,src:'추정',est:E};
  return {...f,src:f.asOf&&f.asOf<ym?'지난 값':'',stale:!!(f.asOf&&f.asOf<ym)}}
const srcTag=f=>f.src==='명세서'?' · 명세서':f.src==='추정'?` · 추정(${f.est.from.getMonth()+1}월 사용분)`:f.src==='지난 값'?` · ⚠ ${+f.asOf.slice(5)}월 값`:'';
// 메모에 '앞당김'이 있는 줄(월급)은 그날이 주말·공휴일이면 항상 직전 평일로 봄(사용자 12/24). 앞당겨지면 전달로 넘어갈 수 있어 e 다음 달까지 봄
const payDay=(f,d,H)=>/앞당/.test(f.memo)?prevBiz(d,H):d;
function fixedIn(s,e){const out=[],H=holSet();for(const f of fixed()){for(let d=new Date(s.getFullYear(),s.getMonth(),1),z=new Date(e.getFullYear(),e.getMonth()+1,1);d<=z;d=new Date(d.getFullYear(),d.getMonth()+1,1)){
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),dd=payDay(f,new Date(d.getFullYear(),d.getMonth(),Math.min(f.day,last)),H);if(dd>=s&&dd<=e)out.push({...billFor(f,dd),date:dd})}}
  return out.sort((a,b)=>a.date-b.date)}
// ── 결제 일정 실제 확인: 시트 '입출금' 탭(뱅샐 계좌 입출금 기록)에서 고정지출 탭 '확인 키워드'로 찾음 ──
// 키워드: ','=또는, 공백=그리고. 단어=내용에 포함, @X=결제수단에 X 포함, @=X=결제수단이 X, -X=내용·결제수단에 X 있으면 뺌,
// +=입금 줄(구분 '수입'이면 자동), #X=타입이 X, >N·<N=금액 크기(쉼표 없이), ~N=결제일 N일 전부터 찾기(기본 14). 조건 토큰만 있는 칸은 모든 기록에 맞으니 단어나 @를 같이 써요
// 공휴일(평일만): 2026·2027 + 시트 '휴일' 탭(A열 날짜)
const HOL=new Set(['2026-01-01','2026-02-16','2026-02-17','2026-02-18','2026-03-02','2026-05-01','2026-05-05','2026-05-25','2026-06-03','2026-07-17','2026-08-17','2026-09-24','2026-09-25','2026-10-05','2026-10-09','2026-12-25',
  '2027-01-01','2027-02-08','2027-02-09','2027-03-01','2027-05-05','2027-05-13','2027-08-16','2027-09-14','2027-09-15','2027-09-16','2027-10-04','2027-10-11','2027-12-27']);
const dsOf=d=>`${ymOf(d)}-${String(d.getDate()).padStart(2,'0')}`,addD=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const holSet=()=>{const t=sheet('휴일'),s=new Set(HOL);if(t)for(const r of t.rows){const d=pd(r[0]);if(d)s.add(dsOf(d))}return s};
const bizDay=(d,H)=>{let x=new Date(d);while(x.getDay()===0||x.getDay()===6||H.has(dsOf(x)))x=addD(x,1);return x};
const prevBiz=(d,H)=>{let x=new Date(d);while(x.getDay()===0||x.getDay()===6||H.has(dsOf(x)))x=addD(x,-1);return x};
function bankLog(){const t=sheet('입출금');if(!t)return null;const di=col(t,/날짜/),ti=col(t,/시간/),yi=col(t,/타입/),xi=col(t,/내용/),ai=col(t,/금액/),pi=col(t,/결제/),ei=col(t,/내보낸/);
  const mk=(t,di,ti,yi,xi,ai,pi)=>t.rows.map(r=>({date:pd(r[di]),typ:String(r[yi]??''),txt:String(r[xi]??''),amt:num(r[ai]),pay:String(r[pi]??'').trim(),tm:ti>=0?hmOf(r[ti]):''})).filter(x=>x.date&&!isNaN(x.amt)&&x.amt);
  const rows=mk(t,di,ti,yi,xi,ai,pi);
  // '지난 입출금' 탭: 120일이 지나 입출금 탭에서 빠진 기록 중 고정비·주식·받은 돈 줄만 쌓아 둔 것(겹치지 않게 입출금 탭 첫 날보다 앞선 줄만 씀)
  const o=sheet('지난 입출금');if(o&&rows.length){const f0=rows.reduce((a,x)=>x.date<a?x.date:a,rows[0].date),c=re=>col(o,re);rows.push(...mk(o,c(/날짜/),c(/시간/),c(/타입/),c(/내용/),c(/금액/),c(/결제/)).filter(x=>x.date<f0))}
  const ex=ei>=0?t.rows.map(r=>pd(r[ei])).find(Boolean):null,first=rows.reduce((a,x)=>!a||x.date<a?x.date:a,null),last=rows.reduce((a,x)=>!a||x.date>a?x.date:a,null);
  return {rows,first,ex:ex||last}}
const parseRule=(s,inc)=>{let back=14;const alts=String(s||'').split(',').map(a=>a.trim()).filter(Boolean).map(a=>{const o={w:[],p:[],pe:[],no:[],ty:[],gt:null,lt:null,inc};
  for(const t of a.split(/\s+/)){if(t==='+')o.inc=true;else if(/^~\d+$/.test(t))back=+t.slice(1);else if(/^>\d+$/.test(t))o.gt=+t.slice(1);else if(/^<\d+$/.test(t))o.lt=+t.slice(1);
    else if(t.startsWith('@='))o.pe.push(t.slice(2));else if(t[0]==='@')o.p.push(t.slice(1));else if(t[0]==='-'&&t.length>1)o.no.push(t.slice(1));else if(t[0]==='#')o.ty.push(t.slice(1));else o.w.push(t)}return o});
  return {alts,back}};
const ruleHitX=(o,x)=>(o.inc?x.amt>0:x.amt<0)&&o.w.every(w=>x.txt.includes(w))&&o.p.every(p=>x.pay.includes(p))&&o.pe.every(p=>x.pay===p)&&!o.no.some(n=>x.txt.includes(n)||x.pay.includes(n))&&o.ty.every(y=>x.typ===y)&&(o.gt==null||Math.abs(x.amt)>o.gt)&&(o.lt==null||Math.abs(x.amt)<o.lt);
// 기간 [s,e] 결제 일정에 st(상태)를 붙임. 지난달부터 날짜순으로 기록을 나눠 씀(한 기록 금액은 예정액만큼만 쓰고 남은 건 다음 항목이)
function paidCheck(list,s,e){const L=bankLog(),H=holSet(),now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()),ft=sheet('고정지출');
  const on=!!(L&&ft&&col(ft,/확인 키워드/)>=0);if(!on)return {on,ex:L&&L.ex};
  const a0=new Date(t0.getFullYear(),t0.getMonth()-2,1),s0=new Date(s.getFullYear(),s.getMonth()-1,1);
  const occ=fixedIn(s0<a0?s0:a0,e).filter(f=>f.chk),left=L.rows.map(x=>Math.abs(x.amt)),lastU={},res=new Map(),key=f=>f.name+'|'+f.date.getTime();
  for(const f of occ){if(f.date>t0)continue;const R=parseRule(f.chk,f.kind==='수입'),g=bizDay(f.date,H),lo=addD(f.date,-R.back),hiD=addD(f.date,15),hi=hiD<t0?hiD:t0;
    const st={g,wait:g>f.date,ex:L.ex};res.set(key(f),st);
    // 카드값은 그 달 명세서 값일 때만 금액을 믿음(지난달 카드는 이번 명세서 금액과 비교하면 안 됨). 못 믿으면 기록 1건이면 완료
    const need=f.amt>0?f.amt:0,trust=(f.auto||f.asOf)?f.src==='명세서':f.src==='',minLeft=need?Math.max(1000,need*.05):1;
    const cand=L.rows.map((x,i)=>({x,i})).filter(({x,i})=>left[i]>0&&(left[i]===Math.abs(x.amt)||left[i]>=minLeft)&&x.date>=lo&&x.date<=hi&&R.alts.some(o=>ruleHitX(o,x)))
      // 앞 항목이 나눠 쓰고 남은 기록(원금·이자를 한 번에 낸 것)을 먼저 씀. 안 그러면 다음 달 기록을 끌어와 두 달에 겹쳐 셈
      .sort((a,b)=>(left[a.i]<Math.abs(a.x.amt)?0:1)-(left[b.i]<Math.abs(b.x.amt)?0:1)||Math.abs(a.x.date-f.date)-Math.abs(b.x.date-f.date)||(Math.abs(a.x.amt)===need?0:1)-(Math.abs(b.x.amt)===need?0:1));
    // 믿는 금액이면 예정액만큼만 쓰되, 기록이 남은 예정액의 1.1배 안이면 통째로(이자가 조금 다른 달 등). 합친 상환처럼 큰 기록은 나눠 씀
    let got=0,real=0;const used=[];for(const {x,i} of cand){if(need&&got>=need&&trust)break;const r=need-got,take=need&&trust&&left[i]>r*1.1?r:left[i];left[i]-=take;got+=take;real+=take;used.push(x);lastU[i]=st}
    st.got=got;st.real=real;st.used=used.sort((a,b)=>a.date-b.date);
    if(used.length&&(!need||!trust||got>=need*.5)){st.k='done';st.on=used[used.length-1].date;st.late=!used.some(x=>x.date<=g)}
    else if(lo<L.first&&!used.length)st.k='range';
    else if(t0<=g)st.k=t0.getTime()===f.date.getTime()&&!used.length?'today':'wait';
    else if(!L.ex||L.ex<=g)st.k='pend';
    else st.k=used.length?'part':'late'}
  // 원금·이자를 한 번에 낸 기록을 나눠 쓰고 남은 금액(예정보다 더 낸 이자 등)은 마지막으로 쓴 항목에 더함 → 실제 금액 합이 기록과 맞음. 들어온 돈은 월급+PI처럼 훨씬 커도 한 번에 들어온 것이라 다 더함
  for(const i in lastU)if(left[i]>0&&left[i]<Math.abs(L.rows[i].amt)&&lastU[i].k==='done'&&(L.rows[i].amt>0||left[i]<=lastU[i].got*.5))lastU[i].real+=left[i];
  for(const f of list){if(!f.chk||f.date>t0)continue;f.st=res.get(key(f))}
  return {on,ex:L.ex}}
const md=d=>`${d.getMonth()+1}/${d.getDate()}`,dow=d=>'일월화수목금토'[d.getDay()];
// 결제 일정 줄 상태 글(작은 글씨)과 줄 class. on=false(입출금 탭·확인 키워드 열 없음)면 예전처럼 날짜 지나면 흐리게만
function paidTag(f,on){if(!on)return '';const io=f.kind==='수입'?'들어옴':f.kind==='이체'?'옮김':'나감',no=f.kind==='수입'?'안 들어옴':f.kind==='이체'?'안 옮김':'안 나감',s=f.st;
  if(!s)return f.chk||f.date>new Date()?'':`<small class="st-mut">확인 키워드 없음</small>`;
  const sofar=s.used&&s.used.length?` · 지금까지 ${won(s.real)}`:'';
  if(s.k==='done')return `<small class="st-ok">✓ ${md(s.on)} ${io}${s.late?' · 늦게':''}${Math.abs(s.real-f.amt)>=1?` · 실제 ${won(s.real)}`:''}${s.used.length>1?` · ${s.used.length}건`:''}</small>`;
  if(s.k==='part')return `<small class="st-late">⚠ 일부만 ${io} ${won(s.real)} · ${md(s.g)}(${dow(s.g)}) 지남</small>`;
  if(s.k==='today')return `<small class="st-wait">오늘 예정 · 아직 기록 없음</small>`;
  if(s.k==='wait')return `<small class="st-wait">${s.wait?(f.date.getDay()%6===0?'주말이라 ':'공휴일이라 '):''}${md(s.g)}(${dow(s.g)})까지 기다려요${sofar}</small>`;
  if(s.k==='pend')return `<small class="st-wait">아직 확인 전 · 뱅샐을 ${md(addD(s.g,1))} 이후에 다시 내보내면 확인돼요${sofar}</small>`;
  if(s.k==='range')return `<small class="st-mut">입출금 기록이 없는 때라 확인 못 함</small>`;
  return `<small class="st-late">⚠ 아직 ${no} · ${md(s.g)}(${dow(s.g)}) 지남</small>`}
const paidCls=(f,on,t0)=>!on?(f.date<t0?'past':''):f.st?(f.st.k==='done'?'past':f.st.k==='late'||f.st.k==='part'?'late':''):'';
// 지출 탭에도 찍히는 고정비(기록 키워드) → 생활비·변동비에서 빼서 이중으로 안 셈
const fixedKw=()=>fixed().flatMap(f=>f.kws);
const isFixedRow=(x,kw)=>kw.length&&kw.some(k=>String(x.memo||'').includes(k));
function netWorth(){const t=sheet('순자산');if(!t)return null;const ni=col(t,/^순자산/);if(ni<0)return null;
  const rows=t.rows.filter(r=>!isNaN(num(r[ni])));if(!rows.length)return null;const L=rows[rows.length-1],P=rows[rows.length-2];
  return {head:t.head,rows,ni,last:L,prev:P,val:num(L[ni]),diff:P?num(L[ni])-num(P[ni]):null}}
function goals(){const t=sheet('목표');if(!t)return [];const n=col(t,/^목표$/),s=col(t,/시작/),c=col(t,/지금/),g=col(t,/^목표\(/),d=col(t,/기한/);
  return t.rows.map(r=>{const st=num(r[s]),cu=num(r[c]),go=num(r[g]);return {name:r[n],st,cu,go,due:r[d],p:Math.max(0,Math.min(1,(cu-st)/((go-st)||1)))}}).filter(x=>x.name&&!isNaN(x.cu))}
// 보유 종목 평가액 = 수량 × 공개 시세(data.json: 야후 종가·환율, BTC는 업비트 공개 시세) — 증권사 로그인 없음
// 기준(수량·산 돈)은 두 곳 중 날짜가 늦은 쪽: ① '보유' 탭 수량(기준일 있는 줄) ② '보유 기록' 탭(뱅샐 메일) 최신 날짜 → 수량 = 평가금액 ÷ 그날 시세
// 기준일 뒤 '주식모으기' 탭 일정대로 산 회차를 수량·산 돈에 더함. 미국 주식은 한국 날짜 d 밤 정규장 체결 → 다음 날부터 더함(기준일 당일 회차 포함), 코인은 d 아침 8시 체결 → 기준일 다음 날부터
const DOW={'일':0,'월':1,'화':2,'수':3,'목':4,'금':5,'토':6},COIN=/^(BTC|ETH|XRP|SOL)$/,COIN_PREM=1.02; // 업비트 체결가가 야후 BTC 시세보다 평균 약 2% 높았음(2026-11~12)
const ALIAS={'엔비디아':'NVDA','S&P 500 뱅가드 ETF':'VOO','뱅가드 S&P500':'VOO','비트코인':'BTC','예수금':'CASH','원화':'CASH'};
const symOf=n=>{const t=String(n||'').replace(/\(.*?\)/g,'').trim();if(/^원화|예수금|현금/.test(t))return 'CASH';return (ALIAS[t]||t).toUpperCase()};
const brk=a=>String(a||'').replace(/\s/g,'').slice(0,2); // 토스증권·토스 → 토스, 키움증권·키움 → 키움
function stackBuys(sym,from,acct,accts=[acct],now=new Date()){const t=sheet('주식모으기');if(!t||!from)return [];const s=col(t,/종목/),p=col(t,/주기/),a=col(t,/금액/),w=col(t,/요일|날짜/),ac=col(t,/계좌|증권/),me=col(t,/메모/);
  const coin=COIN.test(sym),out=[],H=window.MARKET?.hist?.[sym],hk=H?Object.keys(H).sort():[],hLast=hk[hk.length-1]||'';
  t.rows.filter(r=>symOf(r[s])===sym&&!isNaN(num(r[a]))).forEach(r=>{
    // 모으기 계좌(계좌 열, 없으면 메모 앞머리)가 이 줄 계좌와 다르면 안 더함(예: 키움 NVDA에 토스 모으기를 더하지 않게)
    // 메모 첫 단어는 실제 보유 계좌 이름일 때만 계좌로 봄. 계좌를 모르면 그 종목을 한 계좌에만 갖고 있을 때만 더함
    const m1=me>=0?String(r[me]||'').trim().split(/[.\s]/)[0]:'',ra=ac>=0&&r[ac]?r[ac]:(accts.some(x=>brk(x)===brk(m1))?m1:'');
    if(ra?brk(ra)!==brk(acct):new Set(accts.map(brk)).size>1)return;
    const cyc=String(r[p]||'매일').trim(),each=num(r[a]),wd=String(r[w]??'').trim();
    const st=new Date(from+'T12:00:00');if(isNaN(st))return;
    for(const d=new Date(st.getTime()+(coin?864e5:0));ymd(d)<=ymd(now);d.setDate(d.getDate()+1)){
      if(coin){if(ymd(d)===ymd(now)&&now.getHours()<9)break} // 그날 아침 매수(8시대)가 끝난 뒤부터
      else if(ymd(d)>=ymd(now))break; // 미국 정규장(한국 밤) 체결 → 다음 날부터
      const day=d.getDay();let hit=false;
      if(cyc==='매주')hit=day===(DOW[wd.slice(0,1)]??st.getDay());
      else if(cyc==='매월')hit=d.getDate()===(parseInt(wd)||st.getDate());
      else hit=coin||day%6!==0;
      if(hit&&!coin&&H&&ymd(d)<=hLast&&!(ymd(d) in H))hit=false; // 종가가 없는 날 = 미국 휴장
      if(hit)out.push({d:ymd(d),each})}});
  return out}
// 날짜 d의 원화 시세. 주식: d 이하 마지막 종가(at='close') 또는 d 전 마지막 종가(at='prev', 한국 낮에 본 평가액) × 환율. 코인: 전날 종가 × 업비트 차이
function priceKRW(sym,d,live,at='close'){const M=window.MARKET?.hist||{},h=M[sym];if(!h)return live;const day=new Date(d+'T12:00:00');
  const pick=(o,lim,strict)=>{const k=Object.keys(o).filter(x=>strict?x<lim:x<=lim).sort().pop();return k&&(day-new Date(k+'T12:00:00'))/864e5<=5?o[k]:NaN};
  if(COIN.test(sym)){const v=pick(h,d,true);return v>0?v*COIN_PREM:live}
  const px=pick(h,d,at==='prev'),fx=M.FX?pick(M.FX,d,false):NaN;return px>0&&fx>0?px*fx:live}
function lastSnap(){const t=sheet('보유 기록');if(!t)return null;const d=col(t,/날짜/),b=col(t,/증권/),s=col(t,/종목/),c=col(t,/원금/),v=col(t,/평가/),qn=col(t,/수량/),o=col(t,/출처/);if([d,s,v].some(i=>i<0))return null;
  // 증권사마다(현금·종목 따로) 가장 최근 날짜 묶음. 그 날짜에 토스 API 줄(출처 API, 정확한 수량)이 있으면 같은 증권사의 뱅샐 종목 줄은 뺌
  const day=r=>String(r[d]||'').slice(0,10),api=r=>o>=0&&String(r[o]).trim()==='API',g=r=>brk(r[b])+(symOf(r[s])==='CASH'?'$':''),last={},hasApi={};
  t.rows.forEach(r=>{const x=day(r),k=g(r);if(/^\d{4}-\d\d-\d\d$/.test(x)&&!(last[k]>=x))last[k]=x});
  t.rows.forEach(r=>{if(api(r)&&day(r)===last[g(r)])hasApi[g(r)]=1});
  return t.rows.filter(r=>day(r)&&day(r)===last[g(r)]&&(!hasApi[g(r)]||api(r))).map(r=>({date:day(r),name:String(r[s]),sym:symOf(r[s]),acct:String(r[b]??''),cost:num(r[c]),val:num(r[v]),qty:qn>=0?num(r[qn]):NaN,api:api(r)})).filter(x=>!isNaN(x.val))}
function holdings(){const t=sheet('보유'),S=lastSnap()||[];if(!t&&!S.length)return null;const q=window.MARKET?.quotes||{},fx=q['KRW=X']?.price||0,up=window.UPBIT||{};
  const zl=window.ZLIVE||{},live=sym=>{if(COIN.test(sym)){if(window.UPBIT?.[sym])return window.UPBIT[sym];const c=q[sym+'-USD'];return c&&fx?c.price*fx*COIN_PREM:NaN}const L=zl[sym],c=L&&L.price>0&&L.time>(q[sym]?.time||'')?L:q[sym];return c&&fx?c.price*fx:NaN}; // 주식은 현재가(Z 탭과 같은 시세 받기)가 있으면 그 값
  const chgOf=sym=>(q[sym]||q[sym+'-USD'])?.chg??null;
  const bases=new Map(),key=(acct,sym)=>brk(acct)+'|'+sym,snapB=new Set(S.map(x=>brk(x.acct)));
  const acctsOf=sym=>{const a=S.filter(x=>x.sym===sym).map(x=>x.acct);if(t){const ni=col(t,/종목/),ai=col(t,/계좌/);t.rows.forEach(r=>{if(r[ni]&&symOf(r[ni])===sym)a.push(r[ai]??'')})}return a};
  // ② 보유 기록(뱅샐) 최신 날짜
  S.forEach(x=>{const px=x.sym==='CASH'?NaN:priceKRW(x.sym,x.date,live(x.sym),'prev'),k=key(x.acct,x.sym),o=bases.get(k),q=x.qty>0?x.qty:px>0?x.val/px:NaN;
    if(o){o.val+=x.val;o.cost=(o.cost||0)+(x.cost||0);o.qty=(o.qty||0)+(q||0);return} // 같은 증권사에 같은 종목 줄이 둘이면 합침
    bases.set(k,{name:x.sym==='CASH'?x.name:x.sym,sym:x.sym,acct:x.acct,base:x.date,qty:q,cost:isNaN(x.cost)?NaN:x.cost,val:x.val,src:x.api?'토스 API':'뱅샐',exact:x.qty>0})});
  // ① 보유 탭: 기록보다 같거나 늦은 기준일이 있는 수량 줄, 또는 기록에 없는 줄
  if(t){const ni=col(t,/종목/),qi=col(t,/수량/),vi=col(t,/평가액/),bi=col(t,/산 돈/),ai=col(t,/계좌/),di=col(t,/기준일/);
    t.rows.filter(r=>r[ni]).forEach(r=>{const sym=symOf(r[ni]),acct=r[ai]??'',k=key(acct,sym),old=bases.get(k);
      const base=(()=>{const x=di>=0?String(r[di]??'').trim():'';if(/T.*Z$/.test(x))return ymd(new Date(x));const d=pd(x.replace(/\s/g,''));return d?ymd(d):''})();
      const qty=num(r[qi]),val=num(r[vi])*1e4,cost=num(r[bi])*1e4;
      if(old&&!(base&&base>=old.base&&!isNaN(qty)))return;
      if(!old&&!base&&sym!=='CASH'&&snapB.has(brk(acct)))return; // 뱅샐 기록이 있는 증권사의 기준일 없는 줄은 이름이 달라도 겹칠 수 있어 뺌
      // 시트에 산 돈이 비었으면 뱅샐 원금 + 그 사이 모으기 금액을 이어받음
      const c2=!isNaN(cost)?cost:old&&!isNaN(old.cost)?old.cost+(old.base<base?stackBuys(sym,old.base,acct,acctsOf(sym)).filter(x=>x.d<base||(COIN.test(sym)&&x.d===base)).reduce((a,x)=>a+x.each,0):0):NaN;
      bases.set(k,{name:sym==='CASH'?String(r[ni]):sym,sym,acct,base,qty,cost:c2,val,src:'시트',exact:!isNaN(qty)})})}
  const items=[...bases.values()].map(b=>{let qty=b.qty,cost=b.cost;const lp=b.sym==='CASH'?NaN:live(b.sym);
    const buys=!isNaN(qty)&&/^\d{4}-\d\d-\d\d$/.test(b.base)?stackBuys(b.sym,b.base,b.acct,acctsOf(b.sym)):[];
    let addV=0;buys.forEach(x=>{const px=priceKRW(b.sym,x.d,lp);if(px>0)qty+=x.each/px;else addV+=x.each;if(!isNaN(cost))cost+=x.each});
    const autoSum=buys.reduce((a,x)=>a+x.each,0);let v=b.val+autoSum,isLive=false;
    if(!isNaN(qty)&&lp>0){v=qty*lp+addV;isLive=true}
    return {name:b.name,sym:b.sym,v,cost,live:isLive,chg:isLive?chgOf(b.sym):null,acct:b.acct,qty:isLive?qty:NaN,avg:isLive&&cost>0?cost/qty:NaN,px:lp,src:b.src,exact:b.exact,auto:buys.length,autoSum,base:b.base}}).filter(x=>!isNaN(x.v)&&x.v!==0);
  const total=items.reduce((a,x)=>a+x.v,0),withCost=items.filter(x=>!isNaN(x.cost)&&x.sym!=='CASH');
  return {items:items.sort((a,b)=>b.v-a.v),total,cost:withCost.reduce((a,x)=>a+x.cost,0),costV:withCost.reduce((a,x)=>a+x.v,0),fx,snap:S.map(x=>x.date).sort().pop()||''}}
// 업비트 공개 시세(로그인 없음): 앱을 열 때 지금 값을 받아 BTC 평가에 씀. 실패하면 data.json(야후) 값
window.UPBIT={};fetch('https://api.upbit.com/v1/ticker?markets=KRW-BTC',{cache:'no-store'}).then(r=>r.json()).then(j=>{const p=j?.[0]?.trade_price;if(p>0){window.UPBIT.BTC=p;window.renderHold&&window.renderHold();window.renderHome&&data&&window.renderHome()}}).catch(()=>{});
window.holdings=()=>data&&holdings();
function overdraft(){const t=sheet('마통');if(!t)return null;const n=col(t,/이름/),l=col(t,/한도/),u=col(t,/사용/),r=col(t,/금리/),o=col(t,/순서/);
  const L=t.rows.filter(x=>x[n]).map((x,i)=>({name:String(x[n]),limit:num(x[l]),used:Math.max(0,num(x[u])||0),rate:num(x[r]),ord:isNaN(num(x[o]))?99+i:num(x[o])})).sort((a,b)=>a.ord-b.ord);
  return {list:L,used:L.reduce((a,x)=>a+x.used,0)}}
window.overdraft=()=>data&&overdraft();

// ── 적립 계산(시트 '적립 계산' 탭) + 자주 보는 것 ──
const ymOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const ymAdd=(ym,k)=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m-1+k,1);return ymOf(d)};
function planRows(){const t=sheet('적립 계산');if(!t)return null;const k=col(t,/구분/),n=col(t,/항목/),a=col(t,/금액/),s=col(t,/시작/),e=col(t,/끝/),r=col(t,/반복/),c=col(t,/확인 키워드/);
  let L=t.rows.filter(x=>x[k]&&x[n]).map(x=>({kind:String(x[k]).trim(),name:String(x[n]),amt:num(x[a]),start:String(x[s]||'').slice(0,7),end:String(x[e]||'').slice(0,7),rep:String(x[r]||''),chk:c>=0?String(x[c]??'').trim():''}));
  const K=stack();if(K)L=L.filter(x=>x.kind!=='투자').concat([{kind:'투자',name:'주식모으기(시트)',amt:K.month/1e4,start:'',end:'',rep:'매달'}]);return L}
function planAt(R,ym){let inc=0,exp=0,slack=0,lump=0,auto=0;const lumps=[];
  for(const x of R){if(isNaN(x.amt))continue;if(x.start&&ym<x.start)continue;if(x.end&&ym>x.end)continue;
    if(x.kind==='목돈'){const hit=/매년/.test(x.rep)?ym.slice(5)===(x.start||ym).slice(5):ym===x.start;if(hit){lump+=x.amt;lumps.push(x)}continue}
    if(x.kind==='수입')inc+=x.amt;else if(x.kind==='지출')exp+=x.amt;else if(x.kind==='여유')slack+=x.amt;else if(x.kind==='투자')auto+=x.amt}
  return {inc,exp,slack,lump,lumps,auto,surplus:inc-exp-slack-auto}}
function savingPlan(){
  const R=planRows();if(!R)return null;const set=nm=>{const x=R.find(r=>r.kind==='설정'&&r.name.includes(nm));return x?x.amt:NaN};
  const ym=ymOf(new Date()),now=planAt(R,ym),auto=Math.max(0,Math.floor(now.surplus/10)*10);
  const ret=isNaN(set('수익률'))?5:set('수익률'),birth=set('출생'),rAge=isNaN(set('은퇴'))?60:set('은퇴');
  const G=goals().find(g=>/은퇴|금융자산/.test(g.name)),goal=G?G.go:NaN,P0=G?G.cu:NaN;
  const O=overdraft(),HUR=7;
  // 달마다: 남는 돈(+목돈) → 마통 규칙대로 갚고 나머지 투자, 모자라면 마통이 늘어남
  let P=isNaN(P0)?0:P0;const D=(O?O.list:[]).map(x=>({...x}));const r=Math.pow(1+ret/100,1/12)-1;
  let eta=null,free=D.every(x=>!x.used)?ym:null;const path=[];
  // 달마다 표를 어디까지 보여 줄지: 적립 계산 탭 설정 '표 끝'(끝 열 연-월), 없으면 2년 뒤 12월
  const TE=R.find(r=>r.kind==='설정'&&/표 끝/.test(r.name)),tEnd=TE&&/^\d{4}-\d{2}$/.test(TE.end||TE.start)?(TE.end||TE.start):`${+ym.slice(0,4)+2}-12`;
  for(let i=0;i<600;i++){const m=ymAdd(ym,i),A=planAt(R,m);
    D.forEach(d=>{d.used*=1+(isNaN(d.rate)?0:d.rate)/1200});P*=1+r;
    let s=A.surplus,l=A.lump,rep=0,short=0,auto=A.auto,paused=0;
    for(const d of D){if(l<=0)break;const p=Math.min(d.used,l);d.used-=p;l-=p;rep+=p}
    if(s<0){let need=-s;for(const d of D.slice().reverse()){const room=(isNaN(d.limit)?0:d.limit)-d.used;const t=Math.min(need,Math.max(0,room));d.used+=t;need-=t}
      // 마통 한도가 다 차서 못 빌리는 달은 주식모으기를 쉼(사용자 12/14): 모을 돈으로 먼저 메우고, 그래도 모자라면 투자금에서 꺼냄
      if(need>0&&auto>0){paused=Math.min(need,auto);auto-=paused;need-=paused}
      P-=need;short=need;s=0}
    for(const d of D){if(s<=0||d.used<=0)continue;const hi=d.rate>=HUR||d.rate>Math.min(...D.map(x=>x.rate));const p=Math.min(d.used,hi?s:s/2);d.used-=p;s-=p;rep+=p;if(!hi)break}
    P+=s+l+auto;const debt=D.reduce((a,d)=>a+d.used,0);if(!free&&debt<1)free=m;
    path.push([m,P,debt,s+l+auto,rep,short,paused]);if(!eta&&!isNaN(goal)&&P>=goal)eta=m;if(eta&&m>=tEnd)break}
  let need=null,needPure=null,retYM=null;
  if(!isNaN(birth)&&!isNaN(goal)){retYM=`${birth+rAge}-12`;const n=(birth+rAge-new Date().getFullYear())*12+(12-new Date().getMonth());const f=Math.pow(1+r,n);const lumpY=R.filter(x=>x.kind==='목돈'&&/매년/.test(x.rep)&&!x.end&&!isNaN(x.amt)).reduce((s,x)=>s+x.amt,0);needPure=n>0?Math.max(0,(goal-(P0||0)*f)*r/(f-1)):null;need=needPure==null?null:Math.max(0,needPure-lumpY/12)}
  const target=set('목표 월 적립');
  return {R,ym,tEnd,now,auto,target:isNaN(target)?null:target,ret,birth,rAge,goal,P0,eta,free,path,need,needPure,retYM,next12:Array.from({length:12},(_,i)=>{const m=ymAdd(ym,i),A=planAt(R,m);return [m,A.surplus,A.lump]})};
}
window.savingPlan=()=>data&&savingPlan();

// 적립 계획 한눈에(사용자 12/14 'A+B'): 결론 한 줄 → 계좌 총 잔고·투자 막대그래프 → 단계별 흐름. 달마다 표는 아래에 접어 둠
function planStory(S){
  const rows=S.path.filter(r=>r[0]<=S.tEnd).map(r=>{const A=planAt(S.R,r[0]);return {m:r[0],A,inv:r[3]||0,rep:r[4]||0,debt:r[2],short:r[5]||0,paused:r[6]||0}});
  if(!rows.length)return '';
  const OD=overdraft(),lim=OD?OD.list.reduce((a,x)=>a+(isNaN(x.limit)?0:x.limit),0):0,used0=OD?OD.used:0;
  const f=v=>Math.round(v).toLocaleString('ko-KR'),ymT=m=>`${m.slice(0,4)}년 ${+m.slice(5)}월`,sm=m=>m.slice(2).replace('-','.');
  const sg=v=>{const r=Math.round(v);return (r>0?'+':r<0?'−':'')+Math.abs(r).toLocaleString('ko-KR')+'만'};
  const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0};
  // 마통을 다 갚는 달: 계산 경로 전체에서 마지막으로 빚이 남은 달의 다음 달(표 끝 뒤일 수도 있음)
  let lastP=-1;S.path.forEach((r,i)=>{if(r[2]>=1)lastP=i});
  const hasDebt=used0>=1||lastP>=0,freeM=!hasDebt?null:lastP<0?S.path[0][0]:lastP<S.path.length-1?S.path[lastP+1][0]:null;
  const after=S.path.filter(r=>r[0]>=(freeM||S.ym)&&r[2]<1&&!planAt(S.R,r[0]).lump).slice(0,12).map(r=>r[3]||0);
  let invAfter=Math.round(after.length?med(after):(()=>{const A=planAt(S.R,freeM||S.ym);return Math.max(0,A.surplus+A.auto)})());
  let pk={m:null,debt:used0};rows.forEach(x=>{if(x.debt>pk.debt)pk=x});
  const full=rows.filter(x=>x.short>0.5||x.paused>0.5),shT=rows.reduce((a,x)=>a+x.short,0),pzT=rows.reduce((a,x)=>a+x.paused,0);
  const em=v=>`<em>${v}</em>`,thenInv=invAfter>0?`,<br>그 뒤로 ${em(`매달 ${f(invAfter)}만`)}씩 투자해요.`:'아요.';
  let big,sub='';
  if(!hasDebt)big=shT>0.5?`<span class="red">매달 모자라서 투자금에서 꺼내 써요.</span>`:`마통 없이 ${em(`매달 ${f(invAfter)}만`)}씩 투자해요.`;
  else if(freeM)big=`${em(freeM===S.ym?'이번 달':ymT(freeM))}에 마통을 다 갚${invAfter>0?'고':''}${thenInv}`;
  else big=`<span class="red">${ymT(S.tEnd)}까지 마통을 다 못 갚아요.</span>`;
  const lumpB=rows.filter(x=>x.A.lump>0&&x.rep>0.5).reduce((a,x)=>a+Math.min(x.A.lump,x.rep),0);
  if(hasDebt)sub=`${lumpB?`${freeM?'그때까지':ymT(S.tEnd)+'까지'} 성과급 같은 목돈 중 ${f(lumpB)}만으로 마통을 갚아요. `:''}계좌 총 잔고가 가장 낮을 때는 ${pk.m?ymT(pk.m):'지금'} <b class="red">−${f(pk.debt)}만</b>${lim?`(마통 한도 ${f(lim)}만)`:''}이에요.`;
  let h=`<span class="ps-tag">한 줄 결론</span><p class="ps-big">${big}</p>${sub?`<p class="ps-sub">${sub}</p>`:''}`;
  if(full.length)h+=`<p class="warnbox">⚠ ${ymT(full[0].m)}${lim?'에 마통 한도가 다 차요':OD&&OD.list.length?'부터 더 빌릴 수 없어요(마통 탭 한도가 비어 있어요)':'부터 모자라는 돈을 빌릴 마통이 없어요'}. ${pzT>0.5?`주식모으기를 ${rows.filter(x=>x.paused>0.5).length}달 쉬는 걸로(모두 약 ${f(pzT)}만) `:''}${shT>0.5?`${pzT>0.5?'그래도 ':''}모자라는 약 ${f(shT)}만은 투자금에서 꺼내는 걸로 `:''}계산했어요.</p>`;
  if(hasDebt)h+=`<div class="ps-mini"><div><span>마통 다 갚는 달</span><b class="grn">${freeM?`${freeM.slice(2,4)}년 ${+freeM.slice(5)}월`:'—'}</b></div><div><span>계좌 잔고 가장 낮을 때</span><b class="red">−${f(pk.debt)}만</b></div></div>`;
  // 그래프: 위로 빨강 = 그 달 말 계좌 총 잔고(마이너스), 아래로 초록 = 그 달 투자, 주황 점 = 목돈 달
  // 위로 초록 = 그 달 투자, 아래로 빨강 = 그 달 말 계좌 총 잔고(마이너스), 주황 점 = 목돈 달 (사용자 12/14: 빚은 0선 아래)
  const W=344,H=250,pt=14,mid=112,n=rows.length,bw=W/n,dMax=Math.max(lim,pk.debt,1),iMax=Math.max(...rows.map(x=>x.inv),1);
  const ys=v=>v/dMax*(H-mid-34),yi=v=>v/iMax*(mid-pt-12);
  let s=`<svg class="ps-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="달마다 투자와 계좌 총 잔고">`;
  if(lim&&hasDebt)s+=`<line x1="0" x2="${W}" y1="${mid+ys(lim)}" y2="${mid+ys(lim)}" class="ps-lim"/><text x="2" y="${mid+ys(lim)+12}" class="ps-t red">마통 한도 −${f(lim)}만</text>`;
  rows.forEach((x,i)=>{const X=i*bw+bw*.12,w=bw*.76,ih=x.inv>0.5?Math.max(1,yi(x.inv)):0;
    if(x.debt>=1)s+=`<rect x="${X}" y="${mid+1}" width="${w}" height="${ys(x.debt)}" rx="1.5" class="ps-d"/>`;
    if(ih)s+=`<rect x="${X}" y="${mid-1-ih}" width="${w}" height="${ih}" rx="1.5" class="ps-i${x.debt>=1?' dim':''}"/>`;
    if(x.A.lump>0)s+=`<circle cx="${X+w/2}" cy="${mid-1-ih-7}" r="2.8" class="ps-l"/>`});
  const step=Math.ceil(n/6);rows.forEach((x,i)=>{if(i%step)return;const X=i*bw+1,end=X>W-30;s+=`<text x="${end?W:X}" y="${H-2}" text-anchor="${end?'end':'start'}" class="ps-t">${sm(x.m)}</text>`});
  s+=`<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" class="ps-ax"/>`;
  if(pk.m){const pi=rows.indexOf(pk),px=pi*bw+bw/2,pa=px>W-24?'end':px<24?'start':'middle';s+=`<text x="${pa==='end'?W:pa==='start'?0:px}" y="${mid+ys(pk.debt)+12}" text-anchor="${pa}" class="ps-t red b">−${f(pk.debt)}</text>`}
  const fi=freeM?rows.findIndex(x=>x.m===freeM):-1;
  if(fi>0){const fx=fi*bw,right=fx<W*.6;s+=`<line x1="${fx}" x2="${fx}" y1="${pt}" y2="${H-14}" class="ps-free"/><text x="${right?fx+4:fx-4}" y="${pt+8}" text-anchor="${right?'start':'end'}" class="ps-t grn b">${sm(freeM)} 마통 0원</text>`}
  s+=`</svg>`;
  h+=`<div class="ps-leg">${hasDebt?'<span><i class="d"></i>계좌 총 잔고(아래, 마이너스)</span>':''}<span><i class="i"></i>그 달 투자(위)</span><span><i class="l"></i>목돈 달</span></div>${s}`;
  // 단계: 달마다 종류를 정하고 같은 종류끼리 모음
  const cat=x=>x.short>0.5||x.paused>0.5?'full':x.debt<1&&x.rep<0.5?'inv':x.A.lump>0&&x.rep>0.5?'lump':x.A.surplus<-50?'short':x.A.surplus>50?'pay':'tight';
  const segs=[];rows.forEach(x=>{const c=cat(x),L=segs[segs.length-1];if(L&&L.c===c)L.x.push(x);else segs.push({c,x:[x]})});
  const why=m=>{const nm=S.R.filter(r=>r.start===m&&(r.kind==='수입'||r.kind==='지출')&&!isNaN(r.amt)).map(r=>esc(r.name.replace(/\(.*?\)/g,'').trim()));return nm.length?` · ${nm.join(', ')}`:''};
  const rng=g=>{const a=g.x[0].m,b=g.x[g.x.length-1].m;return (a===S.ym?'지금':sm(a))+(a===b?'':` ~ ${sm(b)}`)+why(a)};
  const ord=[];segs.forEach(g=>{if(!ord.includes(g.c))ord.push(g.c)});if(ord.includes('lump')){ord.splice(ord.indexOf('lump'),1);ord.splice(ord.includes('inv')?ord.indexOf('inv'):ord.length,0,'lump')}
  const items=ord.map(c=>{const G=segs.filter(g=>g.c===c),X=G.flatMap(g=>g.x),su=X.map(x=>x.A.surplus),mn=Math.min(...su),mx=Math.max(...su),au=med(X.map(x=>x.A.auto)),when=G.map(rng).join(', ');
    const sgc=v=>Math.round(v)<0?`<span class="red">${sg(v)}</span>`:sg(v),same=Math.round(mn)===Math.round(mx),spanC=same?`매달 ${sgc(mn)}`:`매달 ${sgc(mn)} ~ ${sgc(mx)}`;
    if(c==='full'){const st=X.reduce((a,x)=>a+x.short,0),pz=X.reduce((a,x)=>a+x.paused,0);
      return {k:'r',when,what:`${spanC} 모자라요`,why:`${lim?'마통 한도가 다 차서':OD&&OD.list.length?'마통 한도가 비어 있어 더 못 빌려서':'빌릴 마통이 없어서'} ${pz>0.5?`주식모으기를 쉬고(모두 약 ${f(pz)}만)`:''}${st>0.5?`${pz>0.5?' ':''}투자금에서 모두 약 ${f(st)}만 꺼내요`:''}.`}}
    if(c==='short'){const b0=rows.indexOf(G[0].x[0]),d0=b0>0?rows[b0-1].debt:used0,d1=Math.max(...X.map(x=>x.debt));
      return {k:'r',when,what:`${spanC} 모자라요`,why:`모자란 만큼 마통을 더 써서 계좌 총 잔고가 줄어요${G.length===1?`(−${f(d0)}만 → <b class="red">−${f(d1)}만</b>)`:''}.`}}
    if(c==='tight')return {k:'r',when,what:`빠듯해요: ${spanC}`,why:`수입과 지출이 거의 같아서 계좌 총 잔고가 크게 바뀌지 않아요.${au?` 주식모으기 월 ${f(au)}만은 계속해요.`:''}`};
    if(c==='pay')return {k:'r',when,what:`${spanC} 남아서 마통을 갚아요`,why:`남는 돈은 마통 규칙대로 갚고(금리 높은 마통부터), 남으면 투자해요.`};
    if(c==='lump')return {k:'y',when:'목돈 달',what:'목돈은 마통 갚기부터',why:`${X.map(x=>`${sm(x.m)} ${esc(x.A.lumps.map(l=>l.name.replace(/\(.*?\).*/,'').trim()).join('+'))} ${f(x.A.lump)}만`).join(' · ')}. 이 달들에 마통을 모두 ${f(X.reduce((a,x)=>a+x.rep,0))}만 갚아요(그 달 남는 돈 포함).`};
    const ms=med(su),iv=Math.round(med((X.filter(x=>!x.A.lump).length?X.filter(x=>!x.A.lump):X).map(x=>x.inv)));return {k:'g',when,what:`${hasDebt?'<span><i class="d"></i>계좌 총 잔고(아래, 마이너스)</span>마통 0원, ':''}매달 <span class="grn">${f(iv)}만</span> 투자`,why:`${ms>0.5?`남는 돈 ${f(ms)}만`:''}${au?`${ms>0.5?' + ':''}주식모으기 ${f(au)}만`:''}을 모두 투자해요.${X.some(x=>x.A.lump>0)?' 목돈 달엔 목돈도 투자해요.':''}`}});
  h+=`<h3 class="ps-h">${items.length>1?`앞으로 ${items.length}단계로 보면`:'앞으로는'}</h3><ul class="ps-steps">${items.map(o=>`<li><span class="dot ${o.k}"></span><div class="when">${o.when}</div><div class="what">${o.what}</div><div class="why">${o.why}</div></li>`).join('')}</ul>`;
  return h}
function payday(){const f=fixed().find(x=>/월급/.test(x.name)&&x.kind==='수입');return f?f.day:25}
function acctFlows(){
  const t=new Date(),t0=new Date(t.getFullYear(),t.getMonth(),t.getDate()),pd=payday();
  let e=new Date(t.getFullYear(),t.getMonth(),pd);if(e<=t0)e=new Date(t.getFullYear(),t.getMonth()+1,pd);
  const L=fixedIn(t0,new Date(e.getFullYear(),e.getMonth(),e.getDate()-1)).filter(f=>!(/월급/.test(f.name)&&f.kind==='수입')),A={};
  const g=k=>A[k]=A[k]||{name:k,out:0,inn:0,items:[]};
  for(const f of L){if(f.kind==='이체'){const [a,b]=String(f.acct).split(/→|->/).map(s=>s.trim());if(a){g(a).out+=f.amt;g(a).items.push(f)}if(b){g(b).inn+=f.amt;g(b).items.push(f)}}
    else if(f.kind==='수입'){g(f.acct||'기타').inn+=f.amt;g(f.acct||'기타').items.push(f)}else{g(f.acct||'기타').out+=f.amt;g(f.acct||'기타').items.push(f)}}
  const bt=sheet('계좌'),bal={};if(bt){const n=col(bt,/이름/),b=col(bt,/잔고/),d=col(bt,/기준/);bt.rows.forEach(r=>{if(r[n]&&!isNaN(num(r[b])))bal[String(r[n]).trim()]={v:num(r[b]),d:r[d]}})}
  return {end:e,list:Object.values(A).map(x=>({...x,bal:bal[x.name]})).sort((a,b)=>(b.out-b.inn)-(a.out-a.inn))}}
function momStatus(){const t=sheet('순자산');if(!t)return null;const i=col(t,/받을 돈/);if(i<0)return null;
  const rows=t.rows.filter(r=>!isNaN(num(r[i]))).map(r=>[String(r[0]).slice(0,10),num(r[i])]);const lab=String(t.head[i]).replace(/받을 돈/,'').trim(),f=fixed().find(x=>lab&&x.name.includes(lab)&&x.kind==='수입');
  // 달마다 하나: 그 달 마지막 기록(말일에 가장 가까운 날). 날짜 순으로 정렬해서 묶음
  const byM=new Map();const iso=x=>{const d=pd(x);return d&&!isNaN(d)?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''};
  rows.map(r=>[iso(r[0]),r[1]]).filter(r=>r[0]).sort((a,b)=>a[0].localeCompare(b[0])).forEach(r=>byM.set(r[0].slice(0,7),r));
  const months=[...byM.entries()].map(([m,r])=>({m,d:r[0],v:r[1]}));
  return {rows,months,last:rows[rows.length-1],prev:rows[rows.length-2],fixed:f,head:String(t.head[i])}}
function renderFaq(){
  const box=$('bfaq');if(!box)return;let h='';
  const F=acctFlows();
  const CL=['#eda90f','#2b72d8','#17b592','#f0803c','#ec86b4','var(--l3)','var(--g3)'],out=F.list.filter(a=>a.out-a.inn>0);
  h+=`<div data-ff="acct"></div><p class="note">고정지출 탭 기준. 카드값은 명세서 금액(기준월 열)이 그 달 것이면 그대로, 아니면 지난달 카드 사용 기록으로 추정해요. 계좌 탭에 잔고를 넣으면 채울 금액까지 계산해요.</p>`;
  const FF={acct:{fig:'mini',head:1,n:`월급(${F.end.getMonth()+1}/${F.end.getDate()}) 전까지 나갈 돈`,s:`${out.length}개 통장 · ${krw(out.reduce((a,x)=>a+x.out-x.inn,0))}${F.list.some(a=>a.bal&&a.out-a.inn>a.bal.v)?' · <b class="warn">채우기 필요</b>':''}`,items:F.list.map((a,i)=>{const net=a.out-a.inn,need=a.bal?Math.max(0,net-a.bal.v):0;return {c:CL[i%7],v:Math.max(0,net),n:esc(a.name),s:a.items.map(f=>`${f.date.getMonth()+1}/${f.date.getDate()} ${esc(f.name)}${f.src==='추정'?'(추정)':f.stale?'(⚠지난 값)':''}`).join(', '),t:`<i class="${net>0?'':'up'}">${net>0?'−':'+'}${krw(Math.abs(net))}</i>`,u:a.bal?(need>0?`잔고 ${krw(a.bal.v)} · <b class="warn">${krw(need)} 채우기</b>`:`잔고 ${krw(a.bal.v)} · 충분`):'잔고는 계좌 탭에'}})}};
  const M=momStatus();
  if(M&&M.last)h+=`<section class="card"><h3>${esc(M.head.replace(/받을 돈/,'').trim()||'받을 돈')} 정산</h3>${(()=>{const L=M.months,a=L[L.length-1],b=L[L.length-2];if(!a)return '';const T=new Date(),curM=`${T.getFullYear()}-${String(T.getMonth()+1).padStart(2,'0')}`,dv=a&&b?a.v-b.v:0;return `<div class="ch"><b>받을 돈 ${man(a.v)}</b><span>${a.d} 기록${b?` · ${+b.m.slice(5)}월 마지막 기록 대비 ${dv?(dv>0?'+':'')+man(dv):'변화 없음'}`:''}</span></div>
   <ul class="list">${L.slice(-6).reverse().map((o,k)=>{const end=new Date(+o.m.slice(0,4),+o.m.slice(5),0).getDate(),isEnd=+o.d.slice(8,10)===end;return `<li><span class="n">${o.m}<small>${o.m===curM&&!isEnd?`지금(${+o.d.slice(5,7)}/${+o.d.slice(8,10)} 기록)`:isEnd?'말일 기록':`말일 전 마지막 기록 ${+o.d.slice(5,7)}/${+o.d.slice(8,10)}`}</small></span><span class="r"><b>${man(o.v)}</b></span></li>`}).join('')}</ul>`})()}
   <p class="note">${M.fixed?`매달 ${M.fixed.day}일 ${krw(M.fixed.amt)} 들어오는 걸로 잡혀 있어요. `:''}순자산 탭 '${esc(M.head)}' 열 기준, 달마다 그 달 마지막 기록이에요.</p></section>`;
  const S=savingPlan();
  if(S){const n=S.now;h+=`<section class="card"><div data-ff="save"></div>
   <details><summary class="note">생활비 ${man(budgets().reduce((a,x)=>a+x.amt,0)/1e4)} 항목별(1년 평균)</summary><ul class="list">${budgets().map(x=>`<li><span class="n">${esc(x.cat)}</span><span class="r"><b>−${krw(x.amt)}</b></span></li>`).join('')}</ul></details>
   </section><section class="card ps">${planStory(S)}
   <details class="ps-tbl"><summary>${S.tEnd.slice(0,4)}년 ${+S.tEnd.slice(5)}월까지 달마다 자세히 보기 (표, 만원)</summary>
   ${(()=>{const rows=S.path.filter(r=>r[0]<=S.tEnd).map(r=>{const A=planAt(S.R,r[0]);const kind=A.lumps.length?A.lumps.map(x=>x.name.replace(/\(세후\).*/,'')).join('+')+' 달':'일반 달';return {m:r[0],A,kind,rep:r[4]||0,inv:r[3]||0,debt:r[2],short:r[5]||0,paused:r[6]||0}});
     const grp={};rows.forEach(x=>{const k=x.kind+(x.paused>0.5?' (모으기 쉼)':x.A.surplus<0?' (적자)':'');(grp[k]=grp[k]||[]).push(x)});
     const OD=overdraft(),lim=OD?OD.list.reduce((a,x)=>a+(isNaN(x.limit)?0:x.limit),0):0,over=lim?rows.filter(x=>x.debt>lim+0.5):[],ym=m=>`${m.slice(0,4)}년 ${+m.slice(5)}월`;
     const sh=rows.filter(x=>x.short>0.5),shT=sh.reduce((a,x)=>a+x.short,0),fmt=v=>Math.round(v).toLocaleString('ko-KR');
     const pz=rows.filter(x=>x.paused>0.5),pzT=pz.reduce((a,x)=>a+x.paused,0),full=rows.filter(x=>x.paused>0.5||x.short>0.5);
     return `${full.length?`<p class="warnbox">⚠ ${ym(full[0].m)}에 마이너스 통장 한도 ${fmt(lim)}만이 다 차요. ${full.length>1?`${ym(full[full.length-1].m)}까지 `:''}${pzT>0.5?`${pz.length}달 동안은 주식모으기를 쉬는 걸로 계산했어요(모두 약 ${fmt(pzT)}만).`:''}${shT>0.5?` ${pzT>0.5?'그래도 ':''}모자라는 약 ${fmt(shT)}만은 모아 둔 투자금에서 꺼내 써요.`:''}${over.length?` 한도보다 조금 많게 나오는 건 그동안 붙는 이자예요. 한도를 넘는 달은 표에 굵게 표시했어요.`:''}</p>`:over.length?`<p class="warnbox">⚠ ${ym(over[0].m)}부터 ${over.length}달 동안 마이너스 통장이 한도 ${fmt(lim)}만을 넘어요. 표에 굵게 표시했어요.</p>`:''}<ul class="list">${Object.entries(grp).map(([k,v])=>`<li><span class="n">${k}<small>${v.map(x=>x.m.slice(2).replace('-','.')).join(', ')}</small></span><span class="r"><b>상환 ${Math.round(v[0].rep)} · 투자 ${Math.round(v[0].inv)}</b><small>첫 달 기준</small></span></li>`).join('')}</ul>
     <div class="scroll"><table class="fc plan"><thead><tr><th>달</th><th>종류</th><th>남는 돈</th><th>목돈</th><th>마통 상환</th><th>투자</th><th>계좌 총 잔고</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.m.slice(2).replace('-','.')}</td><td>${x.kind.replace(' 달','')}</td><td class="${Math.round(x.A.surplus)<0?'odneg':''}">${x.A.surplus>=0?'+':''}${Math.round(x.A.surplus)}</td><td>${x.A.lump?'+'+Math.round(x.A.lump):''}</td><td>${x.rep?Math.round(x.rep):''}</td><td>${x.inv?Math.round(x.inv):x.paused>0.5?'<small>쉼</small>':''}</td><td class="${Math.round(x.debt)>0?'odneg':''}${lim&&x.debt>lim+0.5?' odover':''}">${Math.round(x.debt)>0?'−'+Math.round(x.debt).toLocaleString('ko-KR'):'0'}</td></tr>`).join('')}</tbody></table></div>${lim?`<p class="note">'계좌 총 잔고'는 그 달 말 통장 잔고를 모두 더한 값이에요(마통에서 빌려 쓴 만큼 −). 남는 돈은 그달에 바로 투자로 옮기는 걸로 쳐서, 마통을 다 갚은 뒤에는 0이에요. 마통 한도는 ${OD.list.filter(x=>!isNaN(x.limit)).map(x=>`${esc(x.name.replace(/\s*마통/,''))} ${Math.round(x.limit).toLocaleString('ko-KR')}`).join(' + ')} = ${Math.round(lim).toLocaleString('ko-KR')}만이에요. 굵게 표시한 달은 한도를 넘어요.</p>`:''}`})()}
   <p class="note">남는 돈 = 수입 − 생활비(항목별 1년 평균) − 대출·할부·관리비·보험${n.slack?` − 여유 ${man(n.slack)}`:''} + 목돈. 남으면 마통 규칙대로 갚고 나머지를 적립, 모자라면 마통이 늘어나요(한도가 차면 주식모으기를 쉬고, 그래도 모자라면 투자금에서 꺼내 써요).</p>
   </details>
   <p class="note">적립 계산 탭에서 고쳐요. 모자라는 달은 마통이 늘어나는 걸로(한도가 차면 주식모으기를 쉬고, 그래도 모자라면 투자금에서 꺼내는 걸로), 목돈(성과급 등)은 마통부터 갚는 걸로 계산해요.</p></section>`}
  if(S){const L=S.R.filter(x=>['수입','지출','여유','투자'].includes(x.kind)&&!isNaN(x.amt)&&(!x.start||S.ym>=x.start)&&(!x.end||S.ym<=x.end)),io=x=>x.kind==='수입',got=L.filter(io).reduce((a,x)=>a+x.amt,0);
    FF.save={fig:'mini',head:1,max:got,n:'이번 달 적립 가능액',s:`${man(S.auto)}${S.now.surplus<0?` · 매달 ${man(-S.now.surplus)} 모자라요`:` · 들어오는 돈 ${man(got)}`}`,items:[{c:'var(--q)',v:S.auto,k:'auto',n:'적립 가능',s:'남는 돈',t:man(S.auto)},...L.map((x,i)=>({c:io(x)?'var(--g3)':CL[i%7],v:io(x)?0:x.amt,k:i+x.name,n:esc(x.name),s:x.kind,t:`<i class="${io(x)?'up':''}">${io(x)?'+':'−'}${man(x.amt)}</i>`}))]}}
  box.innerHTML=h;box.querySelectorAll('[data-ff]').forEach(e=>Fig.put(e,'ff:'+e.dataset.ff,FF[e.dataset.ff]));
}


// ── 연말정산(시트 '연말정산' 탭) + 카드 소득공제는 지출 탭으로 계산 ──
const taxYear=set=>{const v=set(/귀속/);if(v>=2000&&v<2100)return v;const d=new Date();return d.getMonth()<2?d.getFullYear()-1:d.getFullYear()};
function taxCard(gross,mr,extra,yr){const past=yr<new Date().getFullYear();
  const y=String(yr),sp=spendRows().filter(x=>x.ds.startsWith(y)),last=sp.reduce((a,x)=>x.ds>a?x.ds:a,'');
  const isDeb=p=>/체크|통장|예금/.test(p),skip=p=>/포인트/.test(p);
  let C=0,K=0;sp.forEach(x=>{if(skip(x.pay)||sepCat(x.cat))return; // 세금·과태료 카드 납부는 카드 소득공제 대상 아님
  if(isDeb(x.pay))K+=x.amt;else C+=x.amt});
  const T=gross*0.25,lim=(gross>7000e4?250e4:300e4)+extra;
  let ded=0;if(C+K>T){ded=C>=T?(C-T)*0.15+K*0.3:(K-(T-C))*0.3}const capped=Math.min(ded,lim);
  const tip=C+K<T?`문턱까지 ${krw(T-C-K)} 더 써야 공제가 시작돼요. 남은 달은 어떤 카드든 같아요.`:capped>=lim?'공제 한도를 다 채웠어요. 남은 달은 혜택 큰 신용카드를 써도 돼요.':`문턱을 넘었으니 남은 달은 체크카드(30%)가 신용카드(15%)보다 2배 유리해요. 체크로 100만 쓰면 약 ${krw(30e4*mr)} 돌려받아요.`;
  return {C,K,T,lim,ded:capped,save:capped*mr,tip:past?`${yr}년 사용분 최종 계산이에요.`:tip,last}}
function renderTax(){
  const box=$('btax'),t=sheet('연말정산');if(!box)return;if(!t){box.innerHTML='<p class="note">시트에 \'연말정산\' 탭을 만들면 보여요.</p>';return}
  const k=col(t,/구분/),n=col(t,/항목/),s=col(t,/절세/),d=col(t,/마감/),w=col(t,/할 일/),m=col(t,/조건|메모/);
  const set=re=>{const r=t.rows.find(x=>x[k]==='설정'&&re.test(String(x[n])));return r?num(r[s]):NaN};
  const yr=taxYear(set);if($('btaxh'))$('btaxh').textContent=`연말정산 (${yr}년 귀속)`;const gross=set(/총급여/)*1e4,mr=(set(/세율/)||16.5)/100,extra=(set(/추가한도/)||0)*1e4;
  let h='';
  if(!isNaN(gross)){const c=taxCard(gross,mr,extra,yr);
    h+=`<section class="card"><h3>카드 소득공제 (${c.last||yr+'년 기록 없음'}${c.last?'까지':''})</h3><div class="ch"><b>공제 ${krw(c.ded)} · 약 ${krw(c.save)} 환급</b><span>한도 ${krw(c.lim)}</span></div>
     ${bar(Math.min(1,(c.C+c.K)/c.T))}<p class="note">쓴 돈 ${krw(c.C+c.K)}(신용 ${krw(c.C)} · 체크·현금 ${krw(c.K)}) / 문턱 총급여 25% ${krw(c.T)}</p><p>${c.tip}</p></section>`}
  const today=ymOf(new Date())+'-'+String(new Date().getDate()).padStart(2,'0');
  const rows=t.rows.filter(x=>x[k]==='할일'&&x[n]);
  h+=`<section class="card"><h3>할 일</h3><ul class="list">${rows.map(x=>{const due=String(x[d]||''),soon=due&&due<='9999'&&due.slice(0,7)===today.slice(0,7);
    return `<li><span class="n"><b>${esc(x[n])}</b><small>${esc(x[w]||'')}${x[m]?' · '+esc(x[m]):''}</small></span><span class="r"><b class="up">${esc(x[s]||'')}${/^\d+(\.\d+)?$/.test(String(x[s]||'').trim())?'만':''}</b><small class="${soon?'warn':''}">${esc(due)}</small></span></li>`}).join('')}</ul>
   <p class="note">${t.rows.filter(x=>x[k]==='참고').map(x=>`${esc(x[n])}: ${esc(x[m]||'')}`).join(' · ')}</p></section>`;
  box.innerHTML=h;
}


// ── 주식모으기(시트 '주식모으기' 탭) 판단: 일 금액 올리기/내리기, 종목 바꾸기, 일회성 매수 ──
const SYM={'엔비디아':'NVDA','S&P 500 뱅가드 ETF':'VOO','애플':'AAPL','테슬라':'TSLA','마이크로소프트':'MSFT'};
function stackEstimate(){const t=sheet('보유 기록');if(!t)return null;const d=col(t,/날짜/),b=col(t,/증권/),s=col(t,/종목/),p=col(t,/원금/);
  const dates=[...new Set(t.rows.map(r=>String(r[d]).slice(0,10)).filter(Boolean))].sort();if(dates.length<2)return null;
  const d1=dates[dates.length-2],d2=dates[dates.length-1],get=dt=>{const m={};t.rows.filter(r=>String(r[d]).slice(0,10)===dt).forEach(r=>{m[r[b]+'|'+r[s]]=num(r[p])});return m};
  const A=get(d1),B=get(d2);let n=0;for(let x=new Date(d1+'T12:00:00');x<new Date(d2+'T12:00:00');x.setDate(x.getDate()+1))if(x.getDay()%6)n++;if(!n)return null;
  const rel=Object.keys(B).filter(k=>A[k]).map(k=>(B[k]-A[k])/A[k]).filter(v=>Math.abs(v)<0.01).sort((x,y)=>x-y),drift=rel.length?rel[Math.floor(rel.length/2)]:0;
  const L=Object.keys(B).map(k=>{const prev=A[k]||0,buy=(B[k]-prev-prev*drift)/n,each=Math.round(buy/1000)*1000;const nm=k.split('|')[1];return {sym:(SYM[nm]||nm).toUpperCase(),broker:k.split('|')[0],cycle:'매일',each,n:21,month:each*21}}).filter(x=>x.each>=1000);
  return L.length?{list:L,month:L.reduce((x,y)=>x+y.month,0),est:{d1,d2,days:n,drift}}:null}
function stack(){const t=sheet('주식모으기');if(!t)return stackEstimate();const s=col(t,/종목/),p=col(t,/주기/),a=col(t,/금액/);
  const per={매일:21,매주:4.35,매월:1};
  const L=t.rows.filter(r=>r[s]&&!isNaN(num(r[a]))).map(r=>{const k=String(r[p]||'매일').trim(),n=per[k]||21;return {sym:String(r[s]).trim().toUpperCase(),cycle:k,each:num(r[a]),n,month:num(r[a])*n}});
  return L.length?{list:L,month:L.reduce((x,y)=>x+y.month,0)}:stackEstimate()}
window.stackPlan=()=>data&&stack();
function dcaAdvice(){
  const K=stack(),S=window.signalInfo&&window.signalInfo(),SP=savingPlan();if(!S)return null;
  const out=[];const per=21;
  if(!K){out.push({k:'ask',t:"시트 '주식모으기' 탭에 종목·주기·1회 금액을 적어 주면 올릴지 내릴지 판단해 드려요."});return {K,out}}
  const man=K.month/1e4,sig=S.name,debt=SP&&SP.path.length?SP.path[0][2]:0,sur=SP?SP.now.surplus:0;
  // 1) 종목: 200·1000일선 신호와 맞는지
  const wrong=K.list.filter(x=>['QQQ','QLD','TQQQ'].includes(x.sym)&&x.sym!==sig);
  if(wrong.length)out.push({k:'swap',t:`지금 신호는 ${sig}예요. ${wrong.map(x=>x.sym).join(', ')} 모으기를 ${sig}로 바꾸는 게 전략과 맞아요.`});
  // 2) 금액: 남는 돈(모으기 뺀 뒤)과 마통 기준
  if(sur<0&&debt>0){const cut=Math.min(man,-sur);out.push({k:'down',t:`모으기 월 ${Math.round(man)}만 중 ${Math.round(cut)}만은 마통으로 사는 셈이에요(매달 ${Math.round(-sur)}만 모자람). ${man-cut<=0?'마통을 갚을 때까지 모으기를 멈추거나 최소 금액만 남기는 걸 권해요.':`마통을 갚을 때까지 하루 ${Math.round((man-cut)*1e4/per/1000)*1000}원 정도로 줄이는 걸 권해요.`}`})}
  else if(sur>0){const add=debt>0?sur/2:sur;out.push({k:'up',t:`모으기 말고도 매달 ${Math.round(sur)}만이 남아요. ${debt>0?'절반은 마통을 갚고 ':''}하루 금액을 ${Math.round((man+add)*1e4/per/1000)*1000}원으로 올려도 돼요.`})}
  else out.push({k:'keep',t:`지금 금액(월 ${Math.round(man)}만)이 남는 돈과 맞아요. 그대로 두세요.`});
  // 3) 일회성: 하락장 신호·QLD 주봉 진입·목돈 달
  const BP=window.buyPlan&&window.buyPlan();const ex=BP?BP.L.filter(x=>x.id!=='ma'):[];
  if(ex.length)out.push({k:'once',t:`일회성 추가 매수 신호: ${ex.map(x=>`${x.why} ${x.sym} ${Math.round(x.man)}만`).join(', ')}. 모으기 금액은 그대로 두고 한 번에 사세요.`});
  const A=SP?planAt(SP.R,SP.ym):null;if(A&&A.lump&&debt<=0)out.push({k:'once',t:`이번 달 목돈(${A.lumps.map(x=>x.name).join(', ')}) ${Math.round(A.lump)}만은 모으기에 나눠 넣지 말고 ${sig}로 한 번에 사는 게 계획과 같아요.`});
  return {K,out}}
window.dcaAdvice=()=>data&&dcaAdvice();

window.budgetSummary=()=>{
  if(!data)return null;const P=period(0),all=spendRows(),sp=all.filter(x=>x.date>=P.s&&x.date<=P.e),bs=budgets();let FB=null;try{FB=freeBudget(P,sp,all)}catch(e){console.error(e)}
  const t=new Date(),t0=new Date(t.getFullYear(),t.getMonth(),t.getDate()),t7=new Date(t0);t7.setDate(t7.getDate()+7);
  return {P,fb:!!FB,spent:FB?FB.spent:sp.filter(x=>!sepCat(x.cat)).reduce((a,x)=>a+x.amt,0),budget:FB?FB.free:bs.filter(b=>!sepCat(b.cat)).reduce((a,x)=>a+x.amt,0),count:sp.length,days:Math.round((P.e-t0)/864e5)+1,due:(()=>{const D=fixedIn(t0,t7);try{paidCheck(D,t0,t7)}catch(e){console.error(e)}return D})(),late:(()=>{try{const s1=new Date(t0.getFullYear(),t0.getMonth()-1,1),L=fixedIn(s1,t0),R=paidCheck(L,s1,t0);if(!R.on)return {on:false,rows:[],pend:0};const st=f=>f.date<t0&&f.st;return {on:true,rows:L.filter(f=>st(f)&&['late','part','wait'].includes(f.st.k)),pend:L.filter(f=>st(f)&&f.st.k==='pend').length,ex:R.ex}}catch(e){console.error(e);return {on:false,rows:[],pend:0}}})(),nw:netWorth(),goals:goals()};
};

const bar=(p,cls)=>`<div class="bar ${cls||''}"><i style="width:${Math.max(0,Math.min(100,p*100)).toFixed(1)}%"></i></div>`;
window.barHTML=bar;


// ── 지출 분석: ① 분류별 비중 + 월별 추이 / ② 고정비·변동비 + 많이 쓴 곳 ──
const AN={view:+(localStorage.getItem('an.view')||0),range:+(localStorage.getItem('an.range')||1),open:null,off:0,cats:new Set(),more:{},det:{f:true,v:false}}; // off: 고른 달(0=이번 달, -1=지난달 …), cats: 펼친 분류('목록:분류'), more: 분류별 더 보기 개수, det: 고정비·변동비 접기 상태
const PAL=['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2'],PALD=['#338ced','#e76624','#00a888','#d28e05','#e24d8b','#0aac23','#9887ef'];
const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const anNorm=t=>String(t||'').replace(/\(주\)|㈜|주식회사|\(.*?\)|\s|[^가-힣A-Za-z0-9]/g,'').toLowerCase();
function anMonths(n,off=0){const o=[];for(let i=n-1;i>=0;i--)o.push(period(off-i));return o}
// 반복 결제 찾기: 기준 기간(off) 앞 6개 기간 중 4번 이상, 금액이 비슷하게 나간 가맹점.
// 같은 가게에 할부가 여러 건 겹치면 가게 합계로는 안 잡히므로, 같은 금액이 한 달 한 번씩 4달 이상 나간 것(할부 회차)을 '가게#금액'으로 따로 잡음
const recKeyAmt=x=>anNorm(x.memo)+'#'+Math.round(x.amt0??x.amt);
const recIn=(set,x)=>{const k=anNorm(x.memo);if(!k)return null;if(set.has(k))return k;const a=recKeyAmt(x);return set.has(a)?a:null};
const recOf=(x,k)=>k.includes('#')?recKeyAmt(x)===k:anNorm(x.memo)===k;
function anRecurring(all,off=0){
  const M=anMonths(7,off).slice(0,6),g={},ga={};
  for(const x of all){const k=anNorm(x.memo);if(!k)continue;const mi=M.findIndex(P=>x.date>=P.s&&x.date<=P.e);if(mi<0)continue;const o=(g[k]=g[k]||{name:String(x.memo),cat:x.cat,m:Array(6).fill(0),c:Array(6).fill(0)});o.m[mi]+=x.amt;if(x.amt>0)o.c[mi]++;
    if(x.amt>=5000){const a=recKeyAmt(x),q=(ga[a]=ga[a]||{k,name:String(x.memo),cat:x.cat,m:Array(6).fill(0),c:Array(6).fill(0)});q.m[mi]+=x.amt;q.c[mi]++}}
  const out={};for(const k in g){if(Math.max(...g[k].c)>2)continue; // 한 달에 3번 넘게 결제한 곳은 자주 가는 가게지 반복 결제가 아님
    const v=g[k].m.filter(a=>a>0);if(v.length<4)continue;const sv=v.slice().sort((a,b)=>a-b),med=sv[sv.length>>1];if(sv[sv.length-1]/sv[0]>1.6||med<5000)continue;out[k]={...g[k],amt:med}}
  for(const a in ga){const q=ga[a];if(out[q.k])continue;if(Math.max(...q.c)>1||q.c.filter(n=>n>0).length<4)continue;out[a]={name:q.name,cat:q.cat,m:q.m,amt:+a.split('#').pop(),inst:true}}
  return out}
// 분석 기간도 설정의 '한 달 시작일'을 따름
function calP(off){return period(off)}
const calN=(n,last=0)=>Array.from({length:n},(_,i)=>calP(last-(n-1)+i));
// 이번 달을 보면 3·12개월은 끝난 달들(지난 n개월), 지난 달을 고르면 그 달까지 n개월
function anData(){const all=spendRows(),n=[1,3,12][AN.range],off=AN.off,P0=calP(off);
  const M=n===1?[P0]:off===0?calN(n,-1):calN(n,off),S=M[0].s,E=M[M.length-1].e,sp=all.filter(x=>x.date>=S&&x.date<=E);
  return {all,sp,M,off,avgSp:sp,div:n,n,label:n===1?(off===0?'이번 달':P0.label):off===0?`지난 ${n}개월 월평균`:`${P0.label}까지 ${n}개월 월평균`,span:n===1?(off===0?'이번 달':P0.label):off===0?`지난 ${n}개월`:`${P0.label}까지 ${n}개월`}}
// 색은 순위가 아니라 분류에 붙음: 예산 탭 순서, 그다음 많이 쓴 순서(기간을 바꿔도 색이 안 바뀌게 전체 기록 기준). 이번 달·내역·분석이 같이 씀
function catColor(all){const at={};for(const x of all)at[x.cat]=(at[x.cat]||0)+x.amt;const order=[...budgets().map(b=>b.cat),...Object.keys(at).sort((a,b)=>at[b]-at[a])].filter((c,i,a)=>a.indexOf(c)===i&&at[c]>0),pal=dark()?PALD:PAL;
  return c=>{const i=order.indexOf(c);return i>=0&&i<7?pal[i]:'var(--g3)'}}
function anCats(D){const by={};for(const x of D.avgSp)by[x.cat]=(by[x.cat]||0)+x.amt/D.div;
  const pos=Object.entries(by).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),tot=pos.reduce((a,e)=>a+e[1],0);
  // 실제 분류 '기타'는 많이 써도 따로 안 세우고 나머지 묶음 '기타'에 넣음(같은 이름이 두 줄로 안 보이게)
  const top=pos.filter(e=>e[0]!=='기타').slice(0,7),etc=pos.filter(e=>!top.includes(e)),rest=etc.reduce((a,e)=>a+e[1],0),colorOf=catColor(D.all);
  const items=top.map(([c,v])=>({c,v,col:colorOf(c)}));if(rest>0)items.push({c:'기타',v:rest,col:'var(--g3)',etc:etc.map(e=>e[0])});
  const neg=Object.entries(by).filter(e=>e[1]<0).sort((a,b)=>a[1]-b[1]);
  return {items,tot,neg,net:tot+neg.reduce((a,e)=>a+e[1],0)}}
// 3·12개월: 분류별 누적 막대(분류 순서·색 고정) + 분류 경계를 달마다 점선으로 이음
function anOrder(){const at={};for(const x of spendRows())at[x.cat]=(at[x.cat]||0)+x.amt;return [...budgets().map(b=>b.cat),...Object.keys(at).sort((a,b)=>at[b]-at[a])].filter((c,i,a)=>a.indexOf(c)===i&&at[c]>0)}
// 분류별 월 추이에 넣는 고정비(사용자 12/24): 고정지출 탭 지출 항목 중 카드값과 메모에 '엄마 몫'이 있는 줄을 뺀 것의 실제 출금액(결제 일정 확인과 같은 규칙).
// + 적립 계산 탭 구분 '상계' 줄(통장에는 안 찍히고 엄마 분담금에서 까는 본인 할부. 매달 정한 금액). 카드로 나가는 볼보 할부는 카드값에 섞여 지출 기록에도 없어 안 들어감.
// 아직 안 나간 항목은 0원 + '예정'. 입출금 기록이 시작되기 전 달은 null(그때 지출 기록에는 관리비 등이 따로 들어 있어 더하면 겹침)
const FXC={};
function fixMonths(M){const ck=M.map(P=>+P.s).join()+'|'+ymd(new Date());if(FXC.d===data&&FXC.k===ck)return FXC.v;const v=fixMonths0(M);Object.assign(FXC,{d:data,k:ck,v});return v}
function fixMonths0(M){const L=bankLog();if(!L||!L.first)return M.map(()=>null);const now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const card=f=>!!(f.auto||f.asOf)||/카드/.test(f.name),off=(planRows()||[]).filter(x=>x.kind==='상계'&&x.amt>0);
  return M.map(P=>{if(P.s<L.first)return null;const ym=ymOf(P.e),fl=fixedIn(P.s,P.e).filter(f=>f.kind==='지출');paidCheck(fl,P.s,P.e);
    const it=fl.filter(f=>!card(f)&&!/엄마 몫/.test(f.memo)).map(f=>{const s=f.st,o={name:f.name,date:f.date};
      if(s&&(s.k==='done'||s.k==='part'))return {...o,amt:s.real,date:s.used[s.used.length-1].date,sub:s.k==='part'?'일부만 나감':''};
      if(f.date>t0||(s&&['wait','today','pend'].includes(s.k)))return {...o,amt:0,sub:`예정 ${won(f.amt)}`};
      return s?{...o,amt:0,sub:'출금 기록 없음'}:{...o,amt:f.amt,sub:'고정지출 탭 금액'}});
    for(const x of off)if((!x.start||ym>=x.start)&&(!x.end||ym<=x.end))it.push({name:x.name,date:null,amt:x.amt*1e4,sub:'엄마 분담금과 상계'});
    return {it,tot:it.reduce((a,x)=>a+x.amt,0)}})}
const FIXK='고정비';
function anFixRows(k,F,span){if(!AN.cats.has(k))return '';const L=F.it.slice().sort((a,b)=>b.amt-a.amt||(a.date||0)-(b.date||0));
  return `<li class="an-sub"><p>${esc(span)} ${L.length}개 · 합계 ${won(F.tot)}</p><ul class="an-tx an-fx">${L.map(x=>`<li><span class="d">${x.date?md(x.date):'매달'}</span><span class="n">${esc(x.name)}${x.sub?`<small>${esc(x.sub)}</small>`:''}</span><b>${won(x.amt)}</b></li>`).join('')}</ul></li>`}
function anStack(n){const M=calN(n,AN.off),all=spendRows(),FX=fixMonths(M),kw=fixedKw(),order=anOrder(),keys=order.slice(0,7).concat(['기타']),pal=dark()?PALD:PAL;
  const cols=keys.map((k,i)=>i<7?pal[i]:'var(--g3)');
  // 고정비는 맨 아래 칸. 지출 기록에도 찍히는 고정비(흥국화재 등)는 분류에서 빼서 두 번 안 셈
  keys.unshift(FIXK);cols.unshift('var(--fixc)');
  const T=M.map((P,m)=>{const v=keys.map(()=>0),F=FX[m];if(F)v[0]=F.tot;for(const x of all)if(x.date>=P.s&&x.date<=P.e&&!(F&&isFixedRow(x,kw))){const i=order.indexOf(x.cat);v[i>=0&&i<7?i+1:8]+=x.amt}
    const vv=v.map(a=>Math.max(0,a));return {P,F,live:P.s.getTime()===calP(0).s.getTime(),v:vv,tot:vv.reduce((a,b)=>a+b,0)}});
  // 실제로 쓴 분류만
  const use=keys.map((k,i)=>T.some(t=>t.v[i]>0));return {T,kw,fix:use[0]?0:-1,noFix:FX.some(f=>!f),etc:use[keys.length-1]?use.filter(Boolean).length-1:-1,keys:keys.filter((k,i)=>use[i]),cols:cols.filter((c,i)=>use[i]),T2:T.map(t=>({...t,v:t.v.filter((a,i)=>use[i])}))}}
function anStackSvg(S,sel){const T=S.T2,W=360,H=184,pl=4,pr=4,pt=22,pb=20,n=T.length,bw=(W-pl-pr)/n,w=Math.min(46,bw*(n>6?0.58:0.42)),mx=Math.max(...T.map(t=>t.tot),1)*1.05;
  const y=v=>pt+(H-pt-pb)*(1-v/mx),X=i=>pl+i*bw+(bw-w)/2;
  const cum=T.map(t=>{let a=0;return t.v.map(v=>a+=v)});
  let g='';
  T.forEach((t,i)=>{let b=0;const segs=t.v.map((v,k)=>{const y0=y(b),y1=y(b+v);b+=v;return v>0?`<rect x="${X(i)}" y="${y1}" width="${w}" height="${Math.max(0,y0-y1-(k<t.v.length-1?0:0))}" fill="${S.cols[k]}" stroke="var(--card)" stroke-width="1"/>`:''}).join('');
    g+=`<g class="an-sb${sel===i?' on':''}" data-i="${i}"><rect x="${pl+i*bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>${segs}${t.tot>0?`<text class="an-tot${n>6?' sm':''}" x="${X(i)+w/2}" y="${y(t.tot)-5}" text-anchor="middle">${krw(t.tot)}</text>`:''}<text x="${X(i)+w/2}" y="${H-5}" text-anchor="middle">${t.P.e.getMonth()+1}</text></g>`});
  // 점선: 각 분류의 윗경계를 다음 달 막대의 같은 경계로
  let L='';for(let k=0;k<S.keys.length;k++)for(let i=0;i<n-1;i++){L+=`<line x1="${X(i)+w}" y1="${y(cum[i][k])}" x2="${X(i+1)}" y2="${y(cum[i+1][k])}" stroke="${S.cols[k]}" class="an-con"/>`}
  return `<svg class="an-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 분류별 누적 지출">${L}${g}</svg>`}
function anTrend(){const M=calN(12,AN.off),all=spendRows(),cur=calP(0);
  return M.map(P=>{const r=all.filter(x=>x.date>=P.s&&x.date<=P.e),by={};for(const x of r)by[x.cat]=(by[x.cat]||0)+x.amt;
    return {P,live:P.s.getTime()===cur.s.getTime(),tot:r.reduce((a,x)=>a+x.amt,0),top:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3)}})}
function anTrendSvg(T){const W=360,H=150,pl=4,pr=4,pt=22,pb=20,bw=(W-pl-pr)/T.length,mx=Math.max(...T.map(t=>t.tot),1)*1.08;
  const full=T.filter(t=>!t.live&&t.tot>0),avg=full.length?full.reduce((a,t)=>a+t.tot,0)/full.length:0,y=v=>pt+(H-pt-pb)*(1-v/mx);
  const bars=T.map((t,i)=>{const x=pl+i*bw+bw*0.18,w=bw*0.64,h=Math.max(0,(H-pb)-y(t.tot)),r=Math.min(4,w/2,h);
    const path=h>0?`M${x},${H-pb}V${H-pb-h+r}Q${x},${H-pb-h} ${x+r},${H-pb-h}H${x+w-r}Q${x+w},${H-pb-h} ${x+w},${H-pb-h+r}V${H-pb}Z`:'';
    return `<g class="an-bar${AN.sel===i?' on':''}${t.live?' live':''}" data-i="${i}"><rect x="${pl+i*bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>${path?`<path d="${path}"/>`:''}<text x="${x+w/2}" y="${H-5}" text-anchor="middle">${(t.P.s.getDate()>=15?t.P.e:t.P.s).getMonth()+1}</text></g>`}).join('');
  return `<svg class="an-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 12개월 월별 지출">${avg?`<line x1="${pl}" x2="${W-pr}" y1="${y(avg)}" y2="${y(avg)}" class="an-avg"/><text x="${W-pr}" y="${y(avg)-5}" text-anchor="end" class="an-avgt">평균 ${krw(avg)}</text>`:''}${bars}</svg>`}
// 세금(자동차세·재산세 등)은 매달 나가지 않아도 고정비로 봄(사용자 12/28). 그 기간에 실제로 낸 것만 가게별로 모아 개월 수로 나눔
function anTaxFix(rows,n){const g={},kw=fixedKw();for(const x of rows){if(!sepCat(x.cat)||isFixedRow(x,kw))continue;const k=anNorm(x.memo)||x.cat,o=g[k]=g[k]||{name:String(x.memo||x.cat),cat:x.cat,tot:0,ds:[]};o.tot+=x.amt;o.ds.push(x.date)}
  return Object.values(g).filter(o=>o.tot).map(o=>({name:o.name,amt:o.tot/n,sub:`${o.cat} · ${n>1?`${o.ds.length}번`:o.ds.sort((a,b)=>a-b).map(md).join(', ')+' 나감'}(지출 기록)`}))}
function anFixed(D){
  const pr=planRows(),fx=fixed().filter(f=>f.kind==='지출'&&!/카드/.test(f.name)&&!cardRows().some(c=>[c.name.replace(/\(.*?\)/g,'').trim(),...c.toks.filter(t=>t[0]!=='=')].some(t=>t.length>2&&f.name.toLowerCase().includes(t.toLowerCase())))).map(f=>({name:f.name,amt:f.amt,sub:`${f.day>=31?'말일':f.day+'일'} · ${f.acct||'고정지출 탭'}`}));
  const ym=ymd(new Date()).slice(0,7);
  if(pr)for(const x of pr)if(x.kind==='지출'&&!/생활비|대출/.test(x.name)&&!isNaN(x.amt)&&(!x.start||ym>=x.start)&&(!x.end||ym<=x.end))fx.push({name:x.name,amt:x.amt*1e4,sub:'적립 계산 탭'});
  // 고정비 목록은 지금도 이어지는 반복 결제만(끝난 할부 빠짐). 변동비에선 예전 반복 결제(끝난 할부 포함)도 빼서 이중으로 안 셈
  const noTax=D.all.filter(x=>!sepCat(x.cat)),rec=recActive(noTax,period(0),0),rk=new Set(Object.keys(rec)),rkAll=new Set(Object.keys(anRecurring(noTax))); // 세금은 anTaxFix가 따로 셈
  for(const k of rk)fx.push({name:rec[k].name,amt:rec[k].amt,sub:`${rec[k].cat} · ${rec[k].inst?'매달 같은 금액(할부·구독)':'매달 반복 결제'}(지출 기록에서 찾음)`});
  if(D.n>1||D.off<0)return anFixedAvg(D,fx.filter(f=>!/적립 계산|반복 결제|같은 금액|지출 기록/.test(f.sub)),pr);
  fx.push(...anTaxFix(D.avgSp,D.div));fx.sort((a,b)=>b.amt-a.amt);
  const kw=fixedKw(),varSp=D.avgSp.filter(x=>!sepCat(x.cat)&&!recIn(rk,x)&&!isFixedRow(x,kw)&&!(D.n>1&&recIn(rkAll,x))),vby={};for(const x of varSp)vby[x.cat]=(vby[x.cat]||0)+x.amt/D.div;
  return {fx,fixTot:fx.reduce((a,f)=>a+f.amt,0),vars:Object.entries(vby).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),varSp,varTot:Object.values(vby).reduce((a,v)=>a+v,0)}}
// 3·12개월: 그 기간에 실제로 나간 고정비 ÷ 개월 수(월평균). 끝난 할부도 그 기간에 나갔으면 포함, 항목마다 나간 횟수 표시
function anFixedAvg(D,base,pr){const n=D.n,yms=D.M.map(P=>ymOf(P.e)),fx=[];
  for(const f of base)fx.push({...f,amt:f.amt,sub:`${f.sub} · 매달`});
  if(pr)for(const x of pr){if(x.kind!=='지출'||/생활비|대출/.test(x.name)||isNaN(x.amt))continue;const c=yms.filter(m=>(!x.start||m>=x.start)&&(!x.end||m<=x.end)).length;if(c)fx.push({name:x.name,amt:x.amt*1e4*c/n,sub:`적립 계산 탭 · ${n}달 중 ${c}달`})}
  const o0=D.off||0,rkAll=new Set([...Object.keys(anRecurring(D.all,o0)),...(o0<0?Object.keys(anRecurring(D.all,o0+1)):[]),...(n>6?[1,2,3,4,5,6].flatMap(k=>Object.keys(anRecurring(D.all,o0-k))):[])]),g={};
  for(const x of D.avgSp){if(sepCat(x.cat))continue;const k=recIn(rkAll,x);if(!k)continue;const o=g[k]=g[k]||{name:String(x.memo),cat:x.cat,tot:0,c:0};o.tot+=x.amt;if(x.amt>0)o.c++}
  for(const k in g){const o=g[k];if(o.tot>0)fx.push({name:o.name,amt:o.tot/n,sub:`${o.cat} · ${k.includes('#')?'같은 금액':'반복 결제'} ${o.c}번(지출 기록)`})}
  fx.push(...anTaxFix(D.avgSp,n));fx.sort((a,b)=>b.amt-a.amt);
  const kw=fixedKw(),varSp=D.avgSp.filter(x=>!sepCat(x.cat)&&!recIn(rkAll,x)&&!isFixedRow(x,kw)),vby={};for(const x of varSp)vby[x.cat]=(vby[x.cat]||0)+x.amt/n;
  return {fx,avg:n>1,past:true,fixTot:fx.reduce((a,f)=>a+f.amt,0),vars:Object.entries(vby).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),varSp,varTot:Object.values(vby).reduce((a,v)=>a+v,0)}}
// 분석 맨 위 한 줄(사용자 12/28): 소비(카드 탭 'N월 사용액'과 같은 지출 기록 합계, 환불 뺌) + 지출 기록에 안 찍히는 고정비(대출·할부·저축 등) = 나가는 돈(고정비 + 변동비)
// 가운데 값은 합계 − 소비로 구해서 통신비·세금·흥국화재처럼 양쪽에 있는 결제를 두 번 안 셈
function anSumHTML(D){const F=anFixed(D),use=D.sp.reduce((a,x)=>a+x.amt,0)/D.div,all=F.fixTot+F.varTot,c=(t,v,k='')=>`<span class="${k}"><small>${t}</small><b>${krw(v)}</b></span>`;
  return `<div class="an-sum">${c('소비',use)}<i>+</i>${c('대출·할부·저축',all-use)}<i>=</i>${c('나가는 돈',all,'t')}</div><p class="note an-sumn">${D.label} 기준${D.n===1&&D.off===0?' · 아직 안 나간 대출·저축도 들어 있어요':''}</p>`}
function anRank(D){const g={};for(const x of D.sp){const k=anNorm(x.memo)||x.cat;const o=g[k]=g[k]||{names:{},cat:x.cat,tot:0,n:0,rows:[]};o.names[x.memo||x.cat]=(o.names[x.memo||x.cat]||0)+1;o.tot+=x.amt;if(x.amt>0)o.n++;o.rows.push(x)}
  const tot=D.sp.reduce((a,x)=>a+x.amt,0);
  return {tot,list:Object.entries(g).map(([k,o])=>({k,name:Object.keys(o.names).sort((a,b)=>o.names[b]-o.names[a])[0],...o})).filter(o=>o.tot>0).sort((a,b)=>b.tot-a.tot).slice(0,10)}}

// ── 카드 탭: 카드별 잔여실적(시트 '카드 실적'), 대출별 우대조건(시트 '대출 우대조건'), 카드 쓰는 순서 ──
// '적립 계산' 칸: '5% 주유,홈플러스 최대 20000 / 10% GS25,씨유 최대 6000' = 실적을 채워야 받는 카드 적립·할인(율, 쓸 곳 키워드, 한 달 최대 원)
const cardPerk=v=>String(v||'').split('/').map(t=>t.trim().match(/^([\d.]+)\s*%\s*(.+?)\s*최대\s*([\d,]+)(?:\s*건당\s*([\d,]+))?/)).filter(Boolean).map(m=>({rate:+m[1]/100,kw:m[2].split(',').map(k=>k.trim()).filter(Boolean),max:+m[3].replace(/,/g,''),per:m[4]?+m[4].replace(/,/g,''):Infinity})); // '건당 50000' = 한 건에 그 금액까지만 할인
// '실적 제외' 칸: '100% 적립 / 100% 분류:세금' = 적립·할인받은 결제(적립 계산 칸의 가게)의 몇 %, 분류·가게 키워드의 몇 %가 실적에서 빠지는지. '보장~2027-01' = 그 달까지는 지난달 실적 없이도 할인받음(새 카드)
const cardEx=v=>{const t=String(v||''),L=t.split('/').map(q=>q.trim().match(/^([\d.]+)\s*%\s*(.+)$/)).filter(Boolean).map(m=>({r:Math.min(1,+m[1]/100),kw:m[2].split(',').map(k=>k.trim()).filter(Boolean)}));return {perk:L.find(x=>x.kw[0]==='적립')?.r||0,kw:L.filter(x=>x.kw[0]!=='적립'),sure:(t.match(/보장\s*~\s*(\d{4}-\d{2})/)||[])[1]||''}};
const kwHit=(k,x)=>/^분류:/.test(k)?x.cat===k.slice(3):/^결제:/.test(k)?rcPay(x.pay).includes(k.slice(3)):(rcNorm(k).length>=2&&rcNorm(x.memo).includes(rcNorm(k)));
const perkHit=(p,x,a)=>p.kw.some(k=>/^넘침:/.test(k)?!!(a&&a.over&&a.from.name.includes(k.slice(3).trim())):!(a&&a.over)&&kwHit(k,x));
// 실적에서 빠지는 금액(결제 → 원). 적립·할인은 지난달 실적을 채운 달에만, 한 달 한도를 다 쓸 때까지만 받으니 그 결제만 뺌
function cardExcl(c,all,now,A){const E=new Map();if(!c.mon||!c.ex||!(c.ex.perk||c.ex.kw.length))return E;let met=null;
  for(let i=-4;i<=0;i++){const s=mStart(now,i),e=mEnd(now,i),ym=`${s.getFullYear()}-${String(s.getMonth()+1).padStart(2,'0')}`,R=all.filter(x=>x.date>=s&&x.date<=e&&cardOwns(c,x,A)).sort((a,b)=>a.date-b.date||(a.time||'').localeCompare(b.time||'')),cum=c.perk.map(()=>0);
    for(const x of R){if(!(x.amt>0))continue;const k=c.ex.kw.find(k=>k.kw.some(w=>kwHit(w,x)));if(k){E.set(x,x.amt*k.r);continue}
      if(!c.ex.perk||!(met||c.ex.sure&&ym<=c.ex.sure))continue;const j=c.perk.findIndex(p=>perkHit(p,x,A&&A.get(x)));if(j<0||cum[j]>=c.perk[j].max)continue;cum[j]+=Math.min(x.amt,c.perk[j].per)*c.perk[j].rate;E.set(x,x.amt*c.ex.perk)}
    met=R.reduce((t,x)=>t+x.amt-(E.get(x)||0),0)>=c.mon}
  return E}
// 카드 쓰는 순서 정하기. 기준은 하나: '못 채우면 잃는 돈'을 가장 줄이는 순서.
// items: {id, v: 채우면 받는 돈(원/월), need: 더 쓸 돈, due: 0=이번 달 말까지 / 1=다음 달 말까지}, later: 다음 달에 새로 채울 월 실적 [{v,need}], c0·c1: 이번 달 남은 날·다음 달에 이 카드들로 쓸 수 있는 돈(최근 기록으로 어림)
// ① 쓸 돈 안에서 다 채울 수 있는 카드 묶음 중 받는 돈의 합이 가장 큰 묶음을 고름(월말에 못 채울 카드에 돈을 흘리지 않게)
// ② 묶음 안에서는 더 쓸 돈 1원당 받는 돈(v/need)이 큰 카드부터. 쓰는 돈이 예상보다 적어도 손해가 가장 작은 순서
// ③ 다음 달에 채워도 되는 카드는 이번 달이 기한인 카드 뒤로. 다음 달만으로 모자라면(must>0) 이번 달 카드와 같이 비교
// ④ 못 채울 카드는 맨 뒤
function cardPlan(items,later,c0,c1){const A=[...items.map(x=>({...x,it:true})),...(items.some(x=>x.due)?later.map(x=>({...x,due:2})):[])],n=A.length;let best=null;
  for(let m=0;m<1<<n;m++){let a=0,b=0,d=0,v=0;for(let i=0;i<n;i++)if(m>>i&1){const x=A[i];v+=x.v;if(x.due===0)a+=x.need;else if(x.due===1)b+=x.need;else d+=x.need}
    if(a>c0||d>c1||a+b+d>c0+c1)continue;if(!best||v>best.v+.5||(v>best.v-.5&&a+b+d<best.t))best={m,v,t:a+b+d,d}}
  const out=A.map((x,i)=>({...x,sel:!!(best.m>>i&1)})).filter(x=>x.it);let room=c1-best.d;
  for(const x of out.filter(x=>x.due===1&&x.sel).sort((p,q)=>p.v/p.need-q.v/q.need)){x.must=Math.max(0,x.need-Math.max(0,room));room-=x.need}
  const g=x=>!x.sel?2:x.due===0||x.must>0?0:1;
  return out.sort((p,q)=>g(p)-g(q)||q.v/q.need-p.v/p.need||p.need-q.need)}
function cardRows(){const t=sheet('카드 실적');if(!t)return [];const n=col(t,/카드/),p=col(t,/결제/),m=col(t,/기준 금액|월 목표/),k=col(t,/합산/),y=col(t,/연 목표/),o=col(t,/혜택|메모/),q=col(t,/우선/),w=col(t,/이럴/),v=col(t,/원\/월/),cp=col(t,/월 한도/),ov=col(t,/넘으면/),pc=col(t,/^적립 계산/),xc=col(t,/^실적 제외/);
  return t.rows.map(r=>({name:String(r[n]||'').trim(),toks:String(r[p]||'').split(',').map(x=>x.trim()).filter(Boolean),mon:num(r[m])||0,k:Math.max(1,num(r[k])||1),yr:num(r[y])||0,memo:o>=0?String(r[o]||''):'',pri:q>=0?(num(r[q])||9):9,when:w>=0?String(r[w]||''):'',val:v>=0?(num(r[v])||0):0,cap:cp>=0?(num(r[cp])||0):0,over:ov>=0?String(r[ov]||'').trim():'',perk:pc>=0?cardPerk(r[pc]):[],ex:xc>=0?cardEx(r[xc]):null})).filter(x=>x.name&&x.toks.length).map((x,_,A)=>cardOwn(x,A))}
// 이름에 '아직 없음'이 있는 카드: 기록에 그 카드 결제수단이 처음 나타나면 알아서 연결(다른 카드 줄에 안 걸리는 같은 브랜드 신용카드 이름이 하나뿐일 때)하고 '아직 없음'을 뗌
function cardOwn(c,A){if(/해지/.test(c.name))return {...c,closing:/해지\s*됨|해지함/.test(c.name)?'해지됨':'해지 예정',mon:0,yr:0,val:0,pri:99};if(!/아직\s*없음/.test(c.name))return c;const XR=exclRules(),c6=(()=>{const d=new Date();d.setMonth(d.getMonth()-6);return d.toISOString().slice(0,10)})(),pays=[...new Set(rawSpend().filter(x=>x.ds>=c6&&!XR.some(r=>ruleHit(r,x))).map(x=>rcPay(x.pay).replace(/ · 알림$/,'').trim()).filter(Boolean))];
  const brand=c.name.split(/\s/)[0].replace(/카드$/,''),hit=pays.filter(p=>cardHit(c.toks,p));
  const fresh0=brand.length>=2?pays.filter(p=>p.includes(brand)&&!hit.includes(p)&&!/체크|통장|계좌|은행|예금|이체|송금|페이|머니|포인트|대출/.test(p)&&!A.some(o=>o!==c&&cardHit(o.toks,p))):[],fresh=fresh0.length===1?fresh0:[];
  const linked=hit.concat(fresh);if(!linked.length)return {...c,none:true};
  return {...c,name:c.name.replace(/\s*\(?\s*아직\s*없음\s*\)?/,'').trim(),toks:c.toks.concat(fresh.map(p=>'='+p)),linked,none:false}}
const cardShort=n=>String(n||'').replace(/\s*\(.*?\)/g,'').trim(),cardKey=n=>cardShort(n).split(/[\s.]/)[0].toLowerCase();
// 대출 조건의 '카드:키워드'가 카드 실적 탭의 카드와 겹치면 그 카드의 (자동 연결 포함) 결제수단을 같이 씀
function cardLink(toks){const out=toks.slice();for(const c of cardRows())if(c.toks.some(t=>toks.includes(t)))c.toks.forEach(t=>{if(!out.includes(t))out.push(t)});return out}
// 결제수단 토큰: '이름'(포함), '=이름'(정확히), 끝에 '@2026-12~'(그 달부터)·'@~2026-11'(그 달까지)를 붙이면 기간 한정
const cardHit=(toks,pay,ds)=>{pay=String(pay||'').replace(/ · 알림$/,'').trim();const ym=ds?String(ds).slice(0,7):'';return toks.some(t0=>{const [t,rg]=t0.split('@');if(rg&&ym){const [f,u]=rg.split('~').map(v=>v.trim());if(f&&ym<f||u&&ym>u)return false}return t[0]==='='?pay===t.slice(1):pay.includes(t)})};
const mStart=(d,o)=>new Date(d.getFullYear(),d.getMonth()+o,1),mEnd=(d,o)=>new Date(d.getFullYear(),d.getMonth()+o+1,0,23,59,59);
const mN=(d,o)=>mStart(d,o).getMonth()+1;
// 월 한도가 있는 카드(예: 네이버페이 → 한 달 29만까지 한 카드, 넘는 몫은 '넘으면' 칸 카드). 넘을 카드가 아직 없으면 원래 카드에 둠
// 넘는 몫을 받은 카드도 '넘으면' 칸이 있고 그 달 실적(기준 금액)을 이미 채웠으면 다음 카드로(예: Ed2 29만 → 우리카드 30만 채우면 → 쁨)
const cardFind=(C,c,n)=>n?C.find(d=>d!==c&&(d.name.includes(n)||n.includes(cardShort(d.name)))):null;
function cardAssign(all,C){const A=new Map();for(const c of C){if(!(c.cap>0))continue;const o=cardFind(C,c,c.over),go=o&&!o.none&&!o.closing?o:null,o2=o&&o.mon>0?cardFind(C,o,o.over):null,go2=o2&&!o2.none&&!o2.closing?o2:null; // 넘는 몫 받을 카드가 아직 없으면 그다음 카드로
    const by={};for(const x of all)if(cardHit(c.toks,x.pay,x.ds)){(by[x.ds.slice(0,7)]=by[x.ds.slice(0,7)]||[]).push(x)}
    for(const m in by){let cum=0,oc=go?all.filter(x=>x.ds.slice(0,7)===m&&cardHit(go.toks,x.pay,x.ds)).reduce((a,x)=>a+x.amt,0):0;
      by[m].sort((a,b)=>a.date-b.date||(a.time||'').localeCompare(b.time||'')).forEach(x=>{if(x.amt>0&&o&&cum+x.amt>c.cap){if(go2&&(!go||oc>=go.mon))A.set(x,{card:go2,from:c,over:true});else{A.set(x,{card:go||c,from:c,over:true});if(go)oc+=x.amt}}else{A.set(x,{card:c});cum=Math.max(0,cum+x.amt)}})}}
  return A}
const cardOwns=(c,x,A)=>{const a=A&&A.get(x);return a?a.card===c:cardHit(c.toks,x.pay,x.ds)};
function cardStat(c,all,now,A){ // 지금 기간(지난 k-1달+이번 달)과 다음 기간(이번 달~다음 달)
  // thisM = 이번 달 쓴 돈 그대로, 나머지는 실적(카드사가 실적에서 빼는 결제는 뺌). ex = 이번 기간에 뺀 금액
  const E=cardExcl(c,all,now,A),sum=(s,e,raw)=>all.filter(x=>x.date>=s&&x.date<=e&&cardOwns(c,x,A)).reduce((a,x)=>a+x.amt-(raw?0:E.get(x)||0),0);
  const thisM=sum(mStart(now,0),mEnd(now,0),true),ex=sum(mStart(now,1-c.k),mEnd(now,0),true)-sum(mStart(now,1-c.k),mEnd(now,0)),cur=sum(mStart(now,1-c.k),mEnd(now,0)),prev=sum(mStart(now,-c.k),mEnd(now,-1));
  const nxt=c.k>1?sum(mStart(now,2-c.k),mEnd(now,0)):0,yr=c.yr?sum(new Date(now.getFullYear(),0,1),mEnd(now,0)):0;
  const label=c.k>1?Array.from({length:c.k},(_,i)=>mN(now,1-c.k+i)+'월').join('+'):mN(now,0)+'월';
  const nlabel=c.k>1?Array.from({length:c.k},(_,i)=>mN(now,2-c.k+i)+'월').join('+'):'';
  return {thisM,ex,cur,prev,nxt,yr,label,nlabel,need:Math.max(0,c.mon-cur),nneed:Math.max(0,c.mon-nxt)}}
function loanRows(){const t=sheet('대출 우대조건');if(!t)return [];const L=col(t,/대출/),n=col(t,/항목/),c=col(t,/조건/),k=col(t,/합산/),b=col(t,/기준/),d=col(t,/감면/),a=col(t,/자동/),s=col(t,/상태/),m=col(t,/메모/),lg=col(t,/몇 달 뒤/);
  return t.rows.map(r=>({lag:lg>=0?(num(r[lg])||1):1,loan:String(r[L]||'').trim(),nm:String(r[n]||'').trim(),cond:String(r[c]||''),k:Math.max(1,num(r[k])||1),th:num(r[b]),cut:num(r[d]),auto:String(r[a]||'').trim(),st:String(r[s]||'').trim(),memo:String(r[m]||'')})).filter(x=>x.loan&&x.nm)}
let placeNote='';
function placeRows(){const t=sheet('사용처 추천');if(!t)return [];const g=col(t,/묶음/),p=col(t,/사용처/),r=col(t,/추천/),c=col(t,/조건/),a=col(t,/못 채/),ap=col(t,/앱|멤버십/),w=col(t,/이유/),kw=col(t,/기록 키워드|키워드/);placeNote='';
  return t.rows.map(x=>({g:String(x[g]||'').trim(),place:String(x[p]||'').trim(),rec:String(x[r]||''),cond:c>=0?String(x[c]||'').trim():'',alt:a>=0?String(x[a]||''):'',app:ap>=0?String(x[ap]||''):'',why:w>=0?String(x[w]||''):'',kw:kw>=0?String(x[kw]||'').split(',').map(v=>v.trim()).filter(Boolean):[]})).filter(x=>{if(!x.place&&x.why){placeNote=x.why;return false}return x.place&&x.rec})}
function renderCardTab(){const box=$('ctab');if(!box)return;swStop();
  if(!data){cuOff();box.innerHTML='<p class="note">설정(⚙)에서 구글시트를 연결하면 보여요.</p>';return}
  const C=cardRows(),LR=loanRows(),all=spendRows(),now=new Date(),left=mEnd(now,0).getDate()-now.getDate()+1,last=all.reduce((a,x)=>x.ds>a?x.ds:a,'');
  const CA=cardAssign(all,C),S=C.map(c=>({c,s:cardStat(c,all,now,CA)}));
  // 카드 줄 오른쪽 게이지: [굵은 글자, 채운 값, 목표, 아래 작은 글자]. 2달 합산 카드는 이번 기간을 채웠으면 다음 기간 값
  const gauge=({c,s})=>{const cap=!c.mon&&c.cap>0&&!c.none&&!c.closing,capL=cap?Math.max(0,c.cap-s.thisM):0,nx=c.k>1&&!s.need,gv=nx?s.nxt:s.cur;
    return c.none?['아직 없음']:c.closing?[c.closing]:cap?[capL?`한도까지 ${krw(capL)}`:'한도까지 씀',s.thisM,c.cap,`${krw(s.thisM)} / ${krw(c.cap)}`]:!c.mon?['실적 조건 없음']
      :[s.need?`${krw(s.need)} 남음`:nx&&s.nneed?`${krw(s.nneed)} 남음`:'실적 채움',gv,c.mon,`${c.k>1?(nx?s.nlabel:s.label)+' ':''}${krw(gv)} / ${krw(c.mon)}`]};
  const bar=(v,t)=>`<div class="cd-bar"><i style="width:${Math.min(100,t?v/t*100:0)}%"></i></div>`;
  // 사용처 추천: 어느 카드로 낼지(조건 카드 실적·카드 있음 여부) + 최근 3달 기록으로 월평균(한 결제는 시트 위쪽 줄 하나에만 셈)
  const R=placeRows(),met=nm=>{const c=S.find(x=>x.c.name.includes(nm)||nm.includes(cardShort(x.c.name)));if(!c)return null;if(c.c.none||c.c.closing)return false;if(!c.c.mon)return null;return c.c.k>1?c.s.cur>=c.c.mon:c.s.prev>=c.c.mon};
  const cardOf=t=>{t=String(t||'').toLowerCase();const L=S.filter(x=>!x.c.closing);return L.find(x=>t.includes(cardShort(x.c.name).toLowerCase()))||L.map(x=>({x,n:cardShort(x.c.name).toLowerCase().split(/\s+/).filter(w=>w.length>=2&&t.includes(w)).length})).filter(o=>o.n).sort((a,b)=>b.n-a.n)[0]?.x||null};
  const M3=calN(3,-1);
  R.forEach(x=>{const rc=cardOf(x.rec),m=x.cond?met(x.cond):null;x.none=!!(rc&&rc.c.none);x.m=x.none?false:m;x.use=(x.none||m===false)&&x.alt?x.alt:x.rec;x.card=cardOf(x.use);x.avg=0});
  if(M3.length)for(const r of all){if(r.date<M3[0].s||r.date>M3[M3.length-1].e)continue;const a=CA.get(r),x=(a&&a.over&&R.find(x=>x.kw.some(k=>/^넘침:/.test(k)&&a.from.name.includes(k.slice(3).trim()))))||R.find(x=>x.kw.length&&x.kw.some(k=>!/^넘침:/.test(k)&&kwHit(k,r)));if(x)x.avg+=r.amt/M3.length}
  // 대출 우대 계산(①·②·④에서 씀)
  const loans=[...new Set(LR.map(x=>x.loan))];
  const sal=k=>fixed().filter(f=>/급여/.test(f.name)&&f.kind==='이체').reduce((a,f)=>a+f.amt,0)*k;
  // 감면 금액 = 잔액 × 감면 %p ÷ 12. 잔액: 탭의 '잔액' 칸 → 마통이면 '마통' 탭 사용액 → 대출 이름의 금액(예: '2억 8,500만', 한도는 빼고)
  const LT=sheet('대출 우대조건'),bc=LT?col(LT,/잔액/):-1,MT=sheet('마통');
  const loanBal=L=>{if(bc>=0)for(const r of LT.rows)if(String(r[col(LT,/대출/)]||'').trim()===L&&num(r[bc])>0)return num(r[bc]);
    if(/마통|마이너스/.test(L)&&MT){const n=col(MT,/이름/),u=col(MT,/사용/);for(const r of MT.rows){const w=String(r[n]||'').trim().split(/\s/)[0];if(w&&L.includes(w)&&!isNaN(num(r[u])))return num(r[u])*1e4}}
    const m=L.replace(/한도\s*[\d억,\s]*만/g,'').match(/(?:(\d+)\s*억)?\s*([\d,]+)\s*만/);return m?((+m[1]||0)*1e4+(+m[2].replace(/,/g,'')||0))*1e4:null};
  const won=v=>{v=Math.round(v);return v>=1e4?(v/1e4).toFixed(v>=1e6?0:1).replace(/\.0$/,'')+'만':(Math.round(v/100)*100).toLocaleString('ko-KR')+'원'};
  const loanItem=x=>{
    let val=null,ok=null,how='';
    if(/^카드:/.test(x.auto)){const t0=x.auto.slice(3).split(',').map(t=>t.trim()).filter(Boolean),toks=cardLink(t0),k=x.k,cc=C.find(c=>c.toks.some(t=>t0.includes(t)));
      val=all.filter(r=>r.date>=mStart(now,1-k)&&r.date<=mEnd(now,0)&&(cc?cardOwns(cc,r,CA):cardHit(toks,r.pay,r.ds))).reduce((a,r)=>a+r.amt,0);const ms=Array.from({length:k},(_,i)=>mN(now,1-k+i)+'월').join('+');
      if(isNaN(x.th))how=`${ms} ${krw(val)} (기준 금액 칸이 비어 있어요)`;else{ok=val>=x.th;how=`${ms} ${krw(val)} / ${krw(x.th)}${ok?'':` · ${krw(x.th-val)} 남음`} → ${mN(now,x.lag)}월 금리`}}
    // '출금:하나카드 @하나 전전월': 카드 쓴 돈이 아니라 그 통장에서 1일~말일에 실제로 빠져나간 돈(입출금 탭). 전전월 = 이자를 내는 달의 두 달 전 실적이 그 달 금리에 적용
    else if(/^출금:/.test(x.auto)){const p=x.auto.match(/^출금:\s*(.+?)\s*@\s*(\S+)(?:\s+(전전월|전월))?\s*$/),B=p&&bankLog();
      if(!B||!B.rows.length)how='입출금 기록이 없어서 계산하지 못했어요';else if(!isNaN(x.th)){const o=p[3]==='전월'?1:2,f0=B.first,ln=[];
        for(let i=-o;i<=0;i++){const a=mStart(now,i),z=mEnd(now,i);if(f0>a)continue;const v=B.rows.filter(r=>r.date>=a&&r.date<=z&&r.amt<0&&r.txt.includes(p[1])&&r.pay.includes(p[2])).reduce((t,r)=>t-r.amt,0);
          if(i===-o){val=v;ok=v>=x.th}ln.push(`${mN(now,i)}월${i?'':' 지금까지'} ${krw(v)} / ${krw(x.th)}${v>=x.th?' 채움':i?' 못 채움':` · ${krw(x.th-v)} 남음`} → ${mN(now,i+o)}월 이자`)}
        how=`통장에서 나간 ${esc(p[1])} 대금<br>${ln.join('<br>')}`}}
    else if(/급여/.test(x.auto)){val=sal(x.k);if(isNaN(x.th))how=`예정 ${krw(val)} (고정지출 탭)`;else{ok=val>=x.th;how=`예정 ${krw(val)} / ${krw(x.th)} (고정지출 탭)`}}
    // 상태 '유예~2027-02-20': 그 날까지는 실적 없이도 감면을 받으니 충족으로, 지나면 자동 계산
    let grace='';const gm=/유예/.test(x.st)&&x.st.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if(gm){if(now<=new Date(+gm[1],gm[2]-1,+gm[3],23,59,59)){ok=true;grace=`유예 중(~${+gm[2]}/${+gm[3]})`}}
    else if(/^O$/i.test(x.st))ok=true;else if(/^X$/i.test(x.st))ok=false;else if(x.st&&!/^[OX]$/i.test(x.st))ok=null;
    return {x,ok,how,grace,val}};
  // 대출 조건별 감면: 카드 탭 ②(잔여 실적)와 ④(대출 우대)에서 같이 씀
  const LI=LR.map(x=>{const r=loanItem(x),b=loanBal(x.loan);r.mo=b&&!isNaN(x.cut)?b*x.cut/100/12:0;return r});
  const cardLoans=c=>LI.filter(({x})=>{if(/^카드:/.test(x.auto)){const t0=x.auto.slice(3).split(',').map(t=>t.trim()).filter(Boolean);return C.find(d=>d.toks.some(t=>t0.includes(t)))===c}return false});
  // 같은 대출에서 카드 조건과 함께 채워지는 패키지 우대(자동 계산 없음, 항목·조건에 '카드')
  const cardPk=c=>{const L0=new Set(cardLoans(c).map(r=>r.x.loan));return LI.filter(({x})=>L0.has(x.loan)&&!x.auto&&/카드/.test(x.nm+x.cond))};
  // ① 카드 쓰는 순서: 채우면 받는 돈(대출 금리 감면 + 카드 적립)과 더 쓸 돈, 기한을 같이 보고 cardPlan이 정함. 손으로 적은 우선순위는 안 씀
  // 월 한도가 있는 카드(Ed2) → 아직 없는 카드 → 다 채운 카드(✓) → 쓸 곳만 정해진 카드(쿠팡 와우·ZERO처럼 채울 금액이 없는 카드, 번호 없음. 사용자 12/27) → 해지 카드 순으로 아래
  const done=({c,s})=>!!c.mon&&!c.none&&!c.closing&&!s.need&&!(c.k>1&&s.nneed);
  const nxD=mEnd(now,1).getDate();
  // 순서를 정할 수 있는 지출 = 쿠팡·하이패스처럼 쓸 카드가 정해진 것과 네이버페이 한도 안쪽을 뺀 카드 지출. 최근 3달 중 가운데 값
  const bare=c=>c.toks.map(t=>t.split('@')[0]),fixC=C.filter(c=>!c.mon&&!c.closing&&!(c.cap>0)),capC=C.filter(c=>c.cap>0),ordC=C.filter(c=>c.mon>0||c.closing);
  const isCap=x=>capC.find(c=>cardHit(bare(c),x.pay)),isOrd=x=>!isCap(x)&&!fixC.some(c=>cardHit(bare(c),x.pay))&&ordC.some(c=>cardHit(bare(c),x.pay));
  const past=all.filter(x=>x.date>=mStart(now,-3)&&x.date<=mEnd(now,-1)),mv=[1,2,3].map(i=>{const r=past.filter(x=>x.date>=mStart(now,-i)&&x.date<=mEnd(now,-i)),sm=f=>r.filter(f).reduce((a,x)=>a+x.amt,0);return sm(isOrd)+capC.reduce((a,c)=>a+Math.max(0,sm(x=>isCap(x)===c)-c.cap),0)}).filter(v=>v>0).sort((a,b)=>a-b);
  const flow=mv.length?mv[mv.length>>1]:Infinity; // 지난 기록이 없으면 다 채울 수 있다고 봄
  // 채우면 받는 돈: 카드에 걸린 대출 감면(지금 잔액 × 감면 폭, 함께 채워지는 패키지 포함) + 카드 적립(최근 3달 그곳에서 쓴 돈 × 율, 한도까지. '적립 계산' 칸이 없으면 혜택 칸 값)
  // 유예 중인 조건은 o달 뒤(실적이 금리에 반영되는 달)에 유예가 안 덮는 날만큼만. 급여처럼 다른 방법으로 채우는 조건(하나 마통의 볼보 할부 출금)은 카드와 상관없어 안 들어감
  const gEnd=r=>{const m=/유예/.test(r.x.st)&&r.x.st.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);return m?new Date(+m[1],m[2]-1,+m[3],23,59,59):null};
  const gain=(c,o)=>{const L=cardLoans(c).concat(cardPk(c)).map(r=>{const g=gEnd(r),a=mStart(now,o+r.x.lag),z=mEnd(now,o+r.x.lag),f=!g||g<a?1:g>=z?0:(z.getDate()-g.getDate())/z.getDate();return {n:r.x.loan.replace(/\s*\(.*$/,''),v:r.mo*f}});
    const by={};for(const l of L)by[l.n]=(by[l.n]||0)+l.v;
    const pk=c.perk.length?c.perk.reduce((t,p)=>t+Math.min(p.max,p.rate*past.filter(x=>{const a=CA.get(x);return perkHit(p,x,a)&&(a&&a.over||isOrd(x))}).reduce((t,x)=>t+Math.min(p.per,Math.max(0,x.amt)),0)/Math.max(1,mv.length)),0):c.val;
    const P=Object.entries(by).map(([n,v])=>({n:n+' 금리',v})).concat({n:'카드 적립·할인',v:pk}).filter(x=>x.v>=50);return {v:P.reduce((a,x)=>a+x.v,0),P}};
  S.forEach(x=>{const {c,s}=x;x.u=null;if(!c.mon||c.none||c.closing)return;const due=s.need?0:c.k>1&&s.nneed?1:-1;if(due<0)return;const need=due?s.nneed:s.need,days=left+(due?nxD:0);x.u={need,days,due,day:need/days,end:mEnd(now,due),...gain(c,due)}});
  const plan=cardPlan(S.filter(x=>x.u).map(x=>({id:x,v:x.u.v,need:x.u.need,due:x.u.due})),S.filter(x=>x.c.mon>0&&x.c.k===1&&!x.c.none&&!x.c.closing).map(x=>({v:gain(x.c,1).v,need:x.c.mon})),flow*left/mEnd(now,0).getDate(),flow);
  plan.forEach((p,i)=>Object.assign(p.id.u,{i,sel:p.sel,now:p.sel&&(!p.due||p.must>0)}));
  const rank=x=>x.c.closing?5:done(x)?3:x.c.none?2:x.u?0:x.c.cap>0?1:4;
  const pr=S.slice().sort((a,b)=>rank(a)-rank(b)||(rank(a)===0?a.u.i-b.u.i:0)||a.c.pri-b.c.pri);
  const dayW=v=>{v=Math.round(v);return v>=9950?(v/1e4).toFixed(1).replace(/\.0$/,'')+'만':(Math.round(v/100)*100).toLocaleString('ko-KR')+'원'};
  const md=d=>`${d.getMonth()+1}/${d.getDate()}`,nmS=c=>esc(c.name.replace(/\s*\(.*?\)/,''));
  const act=pr.filter(x=>rank(x)===0),fix=[...pr.filter(x=>rank(x)===1&&x.s.thisM<x.c.cap),...pr.filter(x=>rank(x)===4)]; // fix = 채울 실적이 없을 때 먼저 쓸 카드
  // 사용처 화면: 이번 달에 채울 1순위 카드(U)가 있으면, 이번 달에 더 안 써도 되는 카드(다 채웠거나 다음 달에 채워도 되거나 이번 달엔 못 채울 카드)로 가던 곳을 채울 때까지 U로 안내
  const U=act.find(x=>x.u.now)||null;
  const flex=x=>!!x&&x!==U&&!!x.c.mon&&!x.c.none&&!x.c.closing&&!(x.u&&x.u.now);
  R.forEach(x=>{x.now=U&&flex(x.card)?U:null});
  // 겹친 카드도 펼친 목록도 위에서부터 1번, 2번 … 순서. 이번 달 쓴 게 없는 해지 카드는 뺌(잔여 실적과 같음)
  const exT=s=>`적립·할인받은 결제 등 ${krw(s.ex)}은 실적에서 빼고 셌어요(가게 이름으로 가려낸 추정)`;
  const hard=x=>!x.u.sel&&x.u.v>0; // 요즘 쓰는 속도로는 기한까지 못 채울 카드
  let no=0;
  const OI=pr.filter(x=>!(x.c.closing&&!x.s.thisM)).map(x=>{const {c,s}=x;
    let st='';if(c.mon){if(c.k>1){st=s.need?`${s.label} 실적 ${krw(s.need)} 남음 · ${mN(now,0)}/${mEnd(now,0).getDate()}까지`:(s.nneed?`${s.label}은 채웠어요(${mN(now,1)}월 혜택 확정). ${mN(now,2)}월 혜택은 ${s.nlabel} 합산이라 ${krw(s.nneed)} 더 써야 해요 · 이번 달에 쓴 돈도 들어가지만 ${mN(now,1)}월 말까지 나눠 채워도 돼요`:`${s.nlabel}까지 이미 채웠어요 · 이제 다른 카드 먼저`)}
      else st=s.need?`이번 달 ${krw(s.need)} 남음 · 이달 안에 채워야 해요`:'이번 달 채웠어요 · 이제 다른 카드 먼저'}
    if(!c.mon&&c.cap>0&&!c.none&&!c.closing)st=s.thisM<c.cap?`이번 달 ${krw(s.thisM)} / ${krw(c.cap)} · ${krw(c.cap-s.thisM)} 더 쓰면 적립 한도`:'이번 달 적립 한도까지 다 썼어요';
    if(s.ex>=1e3)st+=`<br>${exT(s)}`;
    if(c.none)st='';
    const mine=R.filter(x=>c.none?cardOf(x.rec)?.c===c:x.card?.c===c),gs=[...new Set(mine.map(x=>x.g))],av=mine.reduce((a,x)=>a+x.avg,0);
    const plc=gs.length?`<p>${c.none?'만들면 쓸 곳':'쓸 곳'}: ${esc(gs.join(' · '))}${av>=5e3?` · 최근 3달 월 약 ${krw(av)}`:''}</p>`:'';
    const r=rank(x),pn=r===3?'✓':r<=1?++no:'–';
    const nm=cardShort(c.name),lab=pn==='–'?nm:`${pn} ${nm}`,g0=gauge(x),G=x.u?[`${krw(x.u.need)} 남음`,g0[1],g0[2],`${md(x.u.end)}까지${hard(x)?' 어려움':''}`]:!c.mon&&!c.none&&!c.closing&&!(c.cap>0)?['쓸 곳 정해짐']:g0;
    if(x.u)st+=`<br>채우면 월 약 ${won(x.u.v)} 이득${x.u.P.length?` (${x.u.P.map(p=>`${esc(p.n)} ${won(p.v)}`).join(' + ')})`:''}${x.u.v<x.u.need?` · 더 쓸 돈의 ${(x.u.v/x.u.need*100).toFixed(1)}%`:''}${!hard(x)?'':`<br>요즘 쓰는 속도로는 ${md(x.u.end)}까지 채우기 어려워서 맨 뒤로 뺐어요`}`;
    const det=(c.when?`<p>${esc(c.when)}</p>`:'')+(c.none?'<p>카드를 만들면 사용 금액이 자동으로 잡혀요. 그 전엔 대안 카드로</p>':'')+plc+(st?`<p${x.u?' class="on"':''}>${st}</p>`:'');
    return {key:c.name,t:`<i>${pn}</i>${esc(nm)}`,s:(x.u&&x.u.v>0?`<span class="cu-gv">채우면 월 ${won(x.u.v)}</span> · `:'')+esc(gs.length?gs.join(' · '):c.when||''),G,det:det&&`<div class="cu-tx">${det}</div>`,img:cuImg(c.name),lab,labR:G[0]}});
  const hx=act[0]||fix[0];
  let h=`<div data-cg="order">${cuHead(hx?'지금 먼저 쓸 카드':'카드 쓰는 순서',hx?nmS(hx.c):'먼저 채울 카드 없음','order')}<p class="note cu-nt">${act.length?`${md(act[0].u.end)}까지 <b>${krw(act[0].u.need)}</b> 남음 · 채우면 월 약 <b>${won(act[0].u.v)}</b><br>${hard(act[0])?'요즘 쓰는 속도로는 채우기 어려워요':'더 쓸 돈에 비해 많이 받는 카드부터예요'}`:'채워야 할 실적이 없어요'}</p>${cuHTML('order',OI)}</div>`;
  const lnTag=r=>r.grace||(r.ok===true?'충족':r.ok===false?'미충족':(r.x.st||'확인 필요'));
  const lnShort=l=>esc(l.replace(/\s*\(.*$/,''));
  const cardLoanHTML=c=>{const A=cardLoans(c),P=cardPk(c);if(!A.length)return '';const R=A.concat(P),tot=R.reduce((a,r)=>a+r.mo,0),got=R.filter(r=>r.ok===true).reduce((a,r)=>a+r.mo,0);
    return `<div class="cd-ln"><div class="cd-ln-h"><span>대출 금리 감면</span>${tot?`<b>월 약 ${won(tot)}</b><small>연 약 ${won(tot*12)}</small>`:''}</div><ul>`+R.map(r=>`<li><div class="l"><small>${lnShort(r.x.loan)}${P.includes(r)?' · 함께 채워짐':''}</small><span>${esc(r.x.nm)} −${r.x.cut}%p</span></div><div class="r">${r.mo?`<b>월 ${won(r.mo)}</b>`:''}<em class="${r.ok===true?'ok':r.ok===false?'no':''}">${esc(lnTag(r))}</em></div></li>`).join('')+`</ul>${got<tot?`<p>${got?`지금 받는 건 월 약 ${won(got)}, `:''}실적을 채우면 월 약 ${won(tot-got)} 더 아껴요</p>`:''}</div>`};
  // ② 카드별 잔여실적
  // 실적 더 채워야 하는 카드 먼저(① 쓰는 순서와 같은 순서), 채운 카드·조건 없는 카드는 아래로
  const rem=({c,s})=>!c.mon||c.none?0:(c.k>1?(s.need||s.nneed):s.need);
  const SS=S.slice().sort((a,b)=>(rem(b)>0)-(rem(a)>0)||pr.indexOf(a)-pr.indexOf(b));
  // 카드 펼침(cuMount): 겹친 카드 → 세로 카드 목록. 목록 줄을 누르면 카드별 자세한 내용(body)이 펼쳐짐. 이번 달 쓴 게 없는 해지 카드는 뺌
  const mRows=all.filter(x=>x.date>=mStart(now,0)&&x.date<=mEnd(now,0)),mTot=mRows.reduce((a,x)=>a+x.amt,0),etc=mRows.filter(x=>!C.some(c=>cardOwns(c,x,CA))).reduce((a,x)=>a+x.amt,0);
  const CI=SS.filter(({c,s})=>!(c.closing&&!s.thisM)).map(({c,s})=>{
    const cap=!c.mon&&c.cap>0&&!c.none&&!c.closing,capL=cap?Math.max(0,c.cap-s.thisM):0;
    const badge=c.closing?`<span class="cd-b mut">${c.closing}</span>`:c.none?'<span class="cd-b mut">아직 없음</span>':cap?(capL?`<span class="cd-b">한도까지 ${krw(capL)}</span>`:'<span class="cd-b ok">✓ 한도까지 씀</span>'):!c.mon?'<span class="cd-b mut">실적 조건 없음</span>':s.need?`<span class="cd-b">${krw(s.need)} 남음</span>`:(c.k>1&&s.nneed)?`<span class="cd-b">다음 기간 ${krw(s.nneed)} 남음</span>`:'<span class="cd-b ok">✓ 달성</span>';
    let body='';
    if(c.none)body=`<p class="cd-s">카드를 만들면 사용 금액이 자동으로 잡혀요. 매달 ${krw(c.mon)}을 채우는 게 목표예요.</p>`;
    else if(c.mon&&c.k>1)body=`<div class="cd-n"><b>${krw(s.cur)}</b><span> / ${krw(c.mon)} · ${s.label} 합산</span></div>${bar(s.cur,c.mon)}
      <p class="cd-s">${s.need?`남은 ${left}일 동안 하루 ${krw(s.need/left)}씩 쓰면 채워요`:`채웠어요 (+${krw(s.cur-c.mon)})`} · 이번 달 ${krw(s.thisM)}</p>
      <div class="cd-next"><span>다음 기간 ${s.nlabel}</span><span>지금 ${krw(s.nxt)} · ${s.nneed?krw(s.nneed)+' 남음':'✓ 달성'}</span></div>${bar(s.nxt,c.mon)}`;
    else if(c.mon)body=`<div class="cd-n"><b>${krw(s.cur)}</b><span> / ${krw(c.mon)}</span></div>${bar(s.cur,c.mon)}
      <p class="cd-s">${s.need?`남은 ${left}일 동안 하루 ${krw(s.need/left)}씩 쓰면 채워요`:`이번 달 목표를 채웠어요 (+${krw(s.cur-c.mon)})`}</p>
      <p class="cd-s">지난달 ${krw(s.prev)} → 이번 달 혜택 ${s.prev>=c.mon?'<b class="cd-ok">받아요</b>':'<b class="cd-no">못 받아요</b>'}</p>${s.ex>=1e3?`<p class="cd-s">${exT(s)}</p>`:''}`;
    // 월 한도 카드(예: 네이버페이 29만까지 적립): 한도를 목표처럼 게이지로
    else if(cap)body=`<div class="cd-n"><b>${krw(s.thisM)}</b><span> / ${krw(c.cap)} · 이번 달 적립 한도까지</span></div>${bar(s.thisM,c.cap)}
      <p class="cd-s">${capL?`남은 ${left}일 동안 ${krw(capL)} 더 쓰면 한도까지 적립돼요`:'이번 달 한도까지 다 썼어요'}${c.over?(()=>{const o=cardFind(C,c,c.over),o2=o&&o.mon>0?cardFind(C,o,o.over):null;const ro=n=>{const ch=n.charCodeAt(n.length-1)-0xAC00,j=ch>=0&&ch<11172?ch%28:0;return esc(n)+(j&&j!==8?'으로':'로')};return o&&o.none&&o2?` · 넘는 몫은 ${ro(cardShort(o2.name))}(${esc(cardShort(o.name))} 생기면 거기 ${krw(o.mon)} 먼저)`:` · 넘는 몫은 ${ro(cardShort(c.over))}${o2?`(${krw(o.mon)} 채우면 그다음은 ${ro(cardShort(o2.name))})`:''}`})():''}</p>`;
    else body=`<div class="cd-n"><b>${krw(s.thisM)}</b><span> 이번 달 사용</span></div>`;
    const det=`<div class="cd-h"><b>${esc(c.none||c.closing?cardShort(c.name):c.name)}</b>${badge}</div>${body}${cardLoanHTML(c)}
      ${c.yr?`<div class="cd-y"><span>올해 ${krw(s.yr)} / ${krw(c.yr)}</span><span>${s.yr>=c.yr?'✓ 달성':krw(c.yr-s.yr)+' 남음'}</span></div>${bar(s.yr,c.yr)}`:''}
      ${c.memo?`<details class="cd-m"><summary>혜택 조건</summary><p>${esc(c.memo)}</p></details>`:''}`;
    const G=gauge({c,s}),n=cardShort(c.name);return {g:/체크/.test(c.name)?'체크카드':'신용카드',key:c.name,t:cuWon(s.thisM),s:esc(n)+(act.length&&act[0].c===c?'<em>먼저 쓰기</em>':''),G,det,img:cuImg(c.name),lab:n,labR:G[2]?G[0]:''}});
  CI.sort((a,b)=>(a.g==='체크카드')-(b.g==='체크카드'));
  CI.push({g:'그 밖의 결제',key:'Wallet',t:cuWon(etc),s:'Wallet',G:['계좌·페이 등'],face:CU_BLUE,lab:'Wallet',foot:['카드 아닌 결제',cuWon(etc)]});
  const dU=act.reduce((a,x)=>a+x.u.need,0);
  h+=`<div data-cg="left">${cuHead(`${mN(now,0)}월 사용액`,`${Math.round(mTot).toLocaleString('ko-KR')}<i>원</i>`,'left')}
    <p class="note cu-nt">${act.length?`채울 카드 <b>${act.length}장</b> · 모두 <b>${krw(dU)}</b> 남음<br>`:''}${mN(now,0)}월 ${left}일 남음${last?` · ${last.slice(5).replace('-','/')}까지 기록`:''}</p>${cuHTML('left',CI)}</div>`;
  // ③ 사용처별 추천(시트 '사용처 추천'). 조건 칸의 카드가 지난달 실적을 채웠으면 추천, 아니면 '못 채웠으면' 칸
  h+='<div data-cg="place">';if(!R.length)h+='<p class="note">시트에 \'사용처 추천\' 탭이 없어요.</p>';
  // 묶음마다 카드를 종류별로 한 장씩(처음엔 접힘). 펼치면 카드 한 장 아래에 그 카드로 낼 가게가 모임
  if(R.length){const grp=[...new Set(R.map(x=>x.g))],ro=n=>{const ch=n.charCodeAt(n.length-1)-0xAC00,j=ch>=0&&ch<11172?ch%28:0;return n+(j&&j!==8?'으로':'로')},nowR=R.filter(x=>x.now);
    h+=(U?cuHead('이번 달 먼저 채울 카드',nmS(U.c))+`<p class="note cu-nt">${md(U.u.end)}까지 <b>${krw(U.u.need)}</b> 남음 · 하루 <b>${dayW(U.u.day)}</b>${nowR.length?`<br>${[...new Set(nowR.map(x=>nmS(x.card.c)))].join('·')}로 내던 곳도 채울 때까지 ${ro(nmS(U.c))} 내고, 다 채우면 원래 카드로 돌아가요.`:''}</p>`
      :cuHead('사용처별 추천','어디서 어떤 카드')+'<p class="note cu-nt">묶음을 누르면 낼 카드와 가게가 나와요.</p>')+grp.map(g=>{const X=R.filter(x=>x.g===g),M=new Map();
      X.forEach(x=>{const cs=x.now?U:x.card,k=cs?cs.c.name:x.use;M.has(k)||M.set(k,{cs,L:[]});M.get(k).L.push(x)});
      return cuHTML('place:'+g,[...M].map(([k,{cs,L}])=>{const nm=cs?cardShort(cs.c.name):k,G=cs?gauge(cs):[''];
        const nxt=x=>x.now?`${krw(U.u.need)} 채울 때까지, 그다음은 ${esc(x.use)}`:cs&&x.use!==nm&&x.use!==cs.c.name?esc(x.use):'';
        const tag=x=>x.none?`<span class="ln-t no">${esc(cardShort(cardOf(x.rec).c.name))} 아직 없음 → 대안</span>`:x.m===true?`<span class="ln-t ok">${esc(x.cond)} 지난달 실적 ✓</span>`:x.m===false?`<span class="ln-t no">${esc(x.cond)} 실적 미달 → 대안</span>`:'';
        // 가게마다 같은 말이면 카드 옆에 한 번만. 'GS25와 같은 이유'는 그 가게가 바로 위에 같이 있으니 뺌
        const ref=x=>L.some(y=>y!==x&&x.why.startsWith(y.place)&&/같은 이유/.test(x.why)),one=f=>{const v=[...new Set(L.map(f))];return v.length===1?v[0]:null};
        const w0=[...new Set(L.filter(x=>!ref(x)).map(x=>x.why))],n1=one(nxt),t1=one(tag),w1=w0.length===1?w0[0]:null;
        const rows=L.map(x=>({x,ex:(t1==null?tag(x):'')+(n1==null&&nxt(x)?`<p class="ln-m">${nxt(x)}</p>`:'')+(w1==null&&x.why?`<p class="ln-m">${esc(x.why)}</p>`:'')}));
        const more=(t1?`<div class="pl-x">${t1}</div>`:'')+(n1&&w1?`<p class="pl-x ln-m">${esc(w1)}</p>`:'')
          +(rows.some(r=>r.x.app||r.ex)?rows.map(({x,ex})=>`<div class="pl-x"><div class="pl-h"><b>${esc(x.place)}</b>${x.app?mbHTML(x.app):''}</div>${ex}</div>`).join(''):`<div class="pl-x"><div class="pl-h"><b>${L.map(x=>esc(x.place)).join(', ')}</b></div></div>`)
          +(SPAY&&L.some(x=>!SPAY_SKIP.test(x.g+' '+x.place))?`<p class="pl-x pl-use"><a class="pl-pay" href="${SPAY}" aria-label="삼성페이 열기">삼성페이 ›</a></p>`:'');
        return {key:k,t:esc(nm),s:n1||esc(w1||''),G,more,img:cs?cuImg(cs.c.name):''}}),`<b>${esc(g)}</b><small>${X.length}곳</small>`)}).join('')
     +(placeNote?`<p class="note">${esc(placeNote)}</p>`:'')}
  h+='</div>';
  // ④ 대출별 우대금리 조건
  // 조건마다 카드 한 장: 카드 실적은 그 카드 사진, 나머지는 그림 카드. 맨 앞은 모두 더한 감면
  const LN=loans.map(L=>{const bal=loanBal(L),I=LI.filter(r=>r.x.loan===L),sm=(k,f)=>I.filter(r=>r.ok===k).reduce((a,r)=>a+f(r),0);
    return {L,bal,I,cuts:I.some(r=>!isNaN(r.x.cut)),gm:sm(true,r=>r.mo),mm:sm(false,r=>r.mo),gc:+sm(true,r=>isNaN(r.x.cut)?0:r.x.cut).toFixed(2)}});
  const wonU=v=>{const t=won(v);return /만$/.test(t)?t+'원':t},GM=LN.reduce((a,o)=>a+o.gm,0),MM=LN.reduce((a,o)=>a+o.mm,0),anyBal=LN.some(o=>o.bal&&o.cuts);
  const LQ=LN.flatMap((o,li)=>o.I.map(r=>{const {x,ok,how,grace,val}=r,m=r.mo,t0=/^카드:/.test(x.auto)?x.auto.slice(3).split(',').map(t=>t.trim()).filter(Boolean):null,cc=t0&&C.find(c=>c.toks.some(t=>t0.includes(t)));
    const cut=isNaN(x.cut)?'':`−${x.cut}%p`,tag=lnTag(r),miss=ok===false&&t0&&val!=null&&!isNaN(x.th),amt=m?(ok===false?'채우면 ':'월 약 ')+wonU(m):'',nm=x.nm==='-'?lnShort(o.L):esc(x.nm);
    const sub=x.nm==='-'?'':`<span class="ln-t ${ok===true?'ok':ok===false?'no':'mut'}">${esc(miss?`${krw(x.th-val)} 남음`:tag)}</span>`;
    const sv=m?`<p class="on">${ok===true?'':ok===false?'채우면 ':''}월 약 ${won(m)} · 연 약 ${won(m*12)} ${ok===true?'아끼는 중':ok===false?'아껴요':'아낄 수 있어요'}${grace?' · 유예가 끝나면 실적을 채워야 해요':''}</p>`:'';
    const det=sv+(x.cond?`<p>${esc(x.cond)}</p>`:'')+(how?`<p class="on">${how}</p>`:'')+(x.memo?`<p>${esc(x.memo)}</p>`:'');
    return {g:o.L,gh:`<span>${esc(o.L)}</span><span>${!o.cuts?'':o.bal?`월 약 ${won(o.gm)} 받는 중 · −${o.gc}%p`:`−${o.gc}%p 받는 중`}</span>${!o.cuts?'':o.bal?`<small>잔액 ${krw(o.bal)} 기준 · 연 약 ${won(o.gm*12)}${o.mm>0?`<br>못 받는 감면 월 약 ${won(o.mm)} · 연 약 ${won(o.mm*12)}`:''}</small>`:o.bal===0?'<small>지금 빌려 쓴 돈이 0원이라 아끼는 금액은 없어요.</small>':`<small>잔액을 몰라서 얼마 아끼는지는 계산 못 했어요. 시트 '대출 우대조건' 탭에 '잔액(원)' 칸을 채워 주세요.</small>`}`,
      key:o.L+'|'+x.nm,t:nm,s:[amt?cut:'',cc?esc(cardShort(cc.name)):''].filter(Boolean).join(' · '),G:[amt||cut||(x.nm==='-'?tag:'감면 모름'),...(t0&&val!=null&&!isNaN(x.th)?[val,x.th]:[0,0]),sub],det:det&&`<div class="cu-tx">${det}</div>`,
      img:cc?cuImg(cc.name):'',face:cc?'':cuTile(li,x.nm+' '+x.auto),lab:x.nm==='-'?o.L.replace(/\s*\(.*$/,''):`${o.L.replace(/\s*\(.*$/,'').replace(/대출.*$/,'').trim()||o.L} · ${x.nm}`,labR:amt||tag}}));
  if(anyBal)LQ.push({g:'모두 더하면',key:'sum',t:`월 약 ${wonU(GM)}`,s:'지금 받는 감면',G:[`연 약 ${wonU(GM*12)}`],face:CU_BLUE,lab:'지금 받는 감면',foot:[`연 약 ${wonU(GM*12)}`,`월 약 ${wonU(GM)}`]});
  h+=`<div data-cg="loan">${LQ.length?cuHead('지금 받는 금리 감면',anyBal?`월 약 ${wonU(GM)}`:`−${+LN.reduce((a,o)=>a+o.gc,0).toFixed(2)}%p`,'loan')+`<p class="note cu-nt">${MM>0?`못 채운 조건을 채우면 월 약 <b>${wonU(MM)}</b> 더 아껴요`:'줄을 누르면 조건이 나와요'}</p>`+cuHTML('loan',LQ):'<p class="note">시트에 \'대출 우대조건\' 탭이 없어요.</p>'}</div>`;
  cuOff();box.innerHTML=h;box.querySelectorAll('.cu-st').forEach(cuMount);box.querySelectorAll('[data-mb]').forEach(b=>b.onclick=()=>openBarcode(b.dataset.mb));box.querySelectorAll('.pl-pay').forEach(a=>a.addEventListener('click',()=>spayWatch(a)));cardSub(CSUB)}
// 사용처 추천 카드 이름 누르면 삼성페이(삼성 월렛) 앱 열기. 안드로이드만. 카드 고르기·지문 창은 공개 연결이 없어 앱 열기까지만
// samsungpay://launch 는 action 없이 부르면 아무 화면도 안 떠요(v127~v142 문제). action=main 이어야 월렛 홈(=결제 화면)이 열림. 앱이 없으면 플레이스토어로
const SPAY=/Android/i.test(navigator.userAgent)?'intent://launch?action=main#Intent;scheme=samsungpay;package=com.samsung.android.spay;S.browser_fallback_url='+encodeURIComponent('https://play.google.com/store/apps/details?id=com.samsung.android.spay')+';end':'';
// 눌렀는데 1.8초 뒤에도 이 화면이 그대로면(앱이 안 열림) 그 줄 아래에 다른 여는 법을 알려 줌
function spayWatch(a){let left=false;const off=()=>{if(document.visibilityState==='hidden')left=true};document.addEventListener('visibilitychange',off);
  setTimeout(()=>{document.removeEventListener('visibilitychange',off);if(left)return;const li=a.closest('.cu-r');if(!li||li.querySelector('.pl-pay-miss'))return;
    a.closest('p').insertAdjacentHTML('afterend','<p class="note pl-x pl-pay-miss">삼성페이가 안 열렸어요. 화면 맨 아래에서 위로 쓸어 올리면 바로 열려요.</p>')},1800)}
const SPAY_SKIP=/온라인|쇼핑몰|네이버|쿠팡|배달|구독|인터넷/;
// 사용처 멤버십 바코드: 번호는 이 기기(localStorage)에만 저장, 시트·저장소엔 안 올림. Code128로 그려서 계산대에서 바로 찍기
const MB_RE=/바코드|멤버십|포인트/,MBK='mb.codes';
const mbAll=()=>{try{return JSON.parse(localStorage.getItem(MBK)||'{}')}catch(e){return {}}};
// 줄(멤버십)마다 따로 저장. GS 주유소(주유 줄 'GS&POINT')와 GS25(편의점 줄 '우리동네GS 앱 GS&POINT 바코드')도 번호가 달라서 안 섞음(v145)
// 저장 키는 끝의 '바코드'를 뗀 멤버십 이름: 같은 이름(예: 이마트24·스타필드·마트의 '신세계포인트')은 한 번호를 같이 씀(v148). 예전 키(끝에 '바코드' 붙은 것)도 읽음
const mbNorm=k=>String(k).replace(/\s*바코드\s*$/,'');
const mbGet=k=>{const A=mbAll(),n=mbNorm(k);return A[n]||A[k]||A[n+' 바코드']||''};
function mbSet(k,v){const A=mbAll(),n=mbNorm(k);if(v)A[n]=v;else delete A[n];if(n!==k)delete A[k];delete A[n+' 바코드'];localStorage.setItem(MBK,JSON.stringify(A))}
// 앱 칸이 '주유소 멤버십(GS&POINT·OK캐쉬백·…)'처럼 괄호 안에 여러 개면 멤버십마다 따로 등록·보기
// 괄호 없이 'A·B 바코드'처럼 이어 쓴 것도 나눔(마트 '신세계포인트·L.POINT 바코드')
const mbParts=t=>{t=String(t);const m=t.match(/^(.*?)\s*\(([^)]+)\)\s*$/);const sp=x=>x.split(/\s*[·,\/]\s*/).filter(Boolean);
  if(m){const P=sp(m[2]);return P.length>1?{head:m[1],P}:null}
  if(!/\(/.test(t)&&t.includes('·')){const P=sp(mbNorm(t));return P.length>1?{head:'',P}:null}return null};
const mbBtn=(k,label)=>`<button type="button" class="pl-app pl-bc" data-mb="${esc(k)}">${label} ${mbGet(k)?'<span class="ln-t">바코드 보기</span>':'<span class="ln-t mut">등록 필요</span>'}</button>`;
function mbHTML(t){if(!MB_RE.test(t))return `<p class="pl-app">＋ ${esc(t)}</p>`;const S=mbParts(t);
  return S?`${S.head?`<p class="pl-app">＋ ${esc(S.head)}</p>`:''}<div class="pl-mbs">${S.P.map(k=>mbBtn(k,(S.head?'':'＋ ')+esc(mbName(k)))).join('')}</div>`:mbBtn(t,'＋ '+esc(t))}
// 보여 줄 이름만 바꿈(저장 키는 시트 글 그대로라 등록한 번호 유지)
const MB_NAME={'블루포인트':'현대오일뱅크(블루포인트)'},mbName=k=>MB_NAME[k]||k;
// 번호를 어느 앱에서 찾는지 안내(사용자 폰 '주유소' 폴더 기준)
const MB_APP=[[/우리동네GS|GS25/i,'우리동네GS'],[/GS&POINT/i,'에너지플러스(GS칼텍스)'],[/OK\s*캐쉬백|OK\s*cashbag/i,'OK Cashbag'],[/S-?OIL/i,'MY S-OIL'],[/블루포인트/,'HD현대오일뱅크 카앤'],[/CU/,'포켓CU'],[/L\.?\s*POINT/i,'L.POINT']];
const mbApp=k=>(MB_APP.find(([r])=>r.test(k))||[])[1]||'';
const C128='212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
// 숫자만이고 짝수 자리면 C(두 자리씩, 짧게), 아니면 B. 숫자 홀수 자리는 B로 첫 글자 → C로 나머지
function c128(t){let v=[];const dig=/^\d+$/.test(t);
  if(dig&&t.length>=4){let i=0;if(t.length%2){v=[104,t.charCodeAt(0)-32,99];i=1}else v=[105];for(;i<t.length;i+=2)v.push(+t.substr(i,2))}
  else{v=[104];for(const ch of t){const c=ch.charCodeAt(0);if(c<32||c>126)return null;v.push(c-32)}}
  let sum=v[0];for(let i=1;i<v.length;i++)sum+=v[i]*i;v.push(sum%103,106);
  const w=v.map(x=>C128[x]).join('');let x=10,r='';for(let i=0;i<w.length;i++){const n=+w[i];if(i%2===0)r+=`<rect x="${x}" y="0" width="${n}" height="60"/>`;x+=n}
  return `<svg class="mb-svg" viewBox="0 0 ${x+10} 60" preserveAspectRatio="none" role="img" aria-label="바코드 ${esc(t)}"><rect width="${x+10}" height="60" fill="#fff"/><g fill="#000">${r}</g></svg>`}
const mbClean=v=>String(v||'').replace(/[\s-]/g,'');
function openBarcode(k){const box=$('rcsheet');if(!box)return;let edit=!mbGet(k);
  const draw=()=>{const n=mbGet(k),svg=n&&c128(n);
    box.innerHTML=`<div class="rc-in mb-in" role="dialog" aria-modal="true" aria-label="멤버십 바코드"><div class="rc-grab"></div>
     <div class="rc-h"><b>${esc(mbName(k).replace(/\s*바코드\s*$/,''))}</b><span>${n&&!edit?'계산대에서 이 화면을 보여 주세요':'등록 필요 · 멤버십 앱의 바코드 번호를 넣어 주세요'}</span></div>
     ${n&&!edit?`<div class="mb-box">${svg||'<p class="note">이 번호는 바코드로 못 그려요(영문·숫자만 돼요)</p>'}<p class="mb-num">${esc(n.replace(/(.{4})(?=.)/g,'$1 '))}</p></div>
       <div class="rc-f"><button class="btn ghost" id="mbedit" type="button">바꾸기</button><button class="btn ghost" id="mbdel" type="button">지우기</button><button class="btn" id="mbclose" type="button">닫기</button></div>`
     :`<div class="rc-note"><input id="mbin" type="text" inputmode="numeric" maxlength="40" placeholder="바코드 아래 숫자 (예: 1234 5678 9012 3456)" value="${esc(n)}" autocomplete="off"><button class="btn" id="mbsave" type="button">등록</button></div>
       <p class="note mb-tip">번호는 이 폰에만 저장돼요. ${mbApp(k)?esc(mbApp(k))+' 앱의 ':'앱의 '}바코드 화면 아래 숫자를 그대로 넣으면 돼요.</p>
       <div class="rc-f">${n?'<button class="btn ghost" id="mbcancel" type="button">취소</button>':''}<button class="btn ghost" id="mbclose" type="button">닫기</button></div>`}</div>`;
    const q=id=>box.querySelector('#'+id);
    q('mbclose').onclick=close;
    if(q('mbedit'))q('mbedit').onclick=()=>{edit=true;draw();q('mbin')?.focus()};
    if(q('mbdel'))q('mbdel').onclick=()=>{mbSet(k,'');edit=true;draw();render()};
    if(q('mbcancel'))q('mbcancel').onclick=()=>{edit=false;draw()};
    const inp=q('mbin');if(inp){const save=()=>{const v=mbClean(inp.value);if(!v)return inp.focus();if(!c128(v)){inp.setCustomValidity('영문·숫자만 넣어 주세요');inp.reportValidity();return}mbSet(k,v);edit=false;draw();render()};
      q('mbsave').onclick=save;inp.oninput=()=>inp.setCustomValidity('');inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save()}}}};
  const shut=()=>{box.hidden=true;document.body.classList.remove('rc-open')};
  const close=()=>{shut();if(history.state&&history.state.rc)history.back()};
  window.__rcShut=shut;window.__rcSave=null;
  draw();box.hidden=false;document.body.classList.add('rc-open');
  if(!(history.state&&history.state.rc))history.pushState({rc:1},'');
  box.onclick=e=>{if(e.target===box)close()};
  if(edit)setTimeout(()=>box.querySelector('#mbin')?.focus(),200)}
// ── 카드 펼침(카드 탭 네 화면): 가로로 겹친 카드 → 맨 뒤 카드부터 왼쪽으로 돌며 세로로 → 목록. 접기는 거꾸로 ──
// 카드 사진은 icons/cards(번호·이름 없는 앞면만). 시트 카드 이름으로 고르고, 맞는 사진이 없으면 색 카드
// <이름>-c.jpg = 겹쳤을 때 이름표 밑에 깔리는 인쇄 글자를 지운 그림(펼치면 원래 사진). CU_INK = 바탕이 밝아 검은 글자를 쓰는 카드
const CU_IMG=[[/BLISS/i,'bliss'],[/쁨/,'ppum'],[/SHOPPING|카드의정석/i,'woori'],[/네이버/,'naver'],[/ZERO/i,'zero'],[/쿠팡/,'coupang']],CU_INK=['bliss','ppum','zero'],CU_CLEAN=['bliss','ppum','woori','naver','coupang'];
const cuImg=n=>{const m=CU_IMG.find(([r])=>r.test(n));return m?m[1]:''};
const CU_BLUE='linear-gradient(140deg,#175c9c,#3a3fa0 48%,#1e8088)',CU_GRAY='linear-gradient(120deg,#39424d,#66717d)';
// 카드가 아닌 대출 조건(급여이체·적금·앱 로그인 등)의 그림 카드. 세로로 섰을 때 바로 보이게 눕혀 그림
const CU_ICON=[[/급여|이체/,'<path d="M-22-14h44v30h-44zM-22-4h44M8 6h6"/>'],[/적금|예금|청약|저축/,'<path d="M-20-6h40v22h-40zM-12-6v-8h24v8M0 0v10"/>'],[/앱|로그인|뱅킹/,'<rect x="-13" y="-22" width="26" height="44" rx="5"/><path d="M-4 15h8"/>'],[/카드/,'<path d="M-22-14h44v28h-44zM-22-5h44M-14 6h8"/>'],[/./,'<path d="M-16-18h32v36h-32zM-8-7h16M-8 1h16M-8 9h9"/>']];
const CU_TONE=[['#1f5f63','#2f8a86'],['#454a86','#6b70b5'],['#6a4a2c','#97704a'],['#5b3f66','#86618f']];
const cuTile=(i,t)=>{const [a,b]=CU_TONE[i%CU_TONE.length];return `url(data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 317 200"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="317" height="200" fill="url(#g)"/><g transform="translate(158 100) rotate(-90) scale(2)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${CU_ICON.find(([r])=>r.test(t+' '))[1]}</g></svg>`).replace(/[()']/g,c=>'%'+c.charCodeAt(0).toString(16))})`};
const cuWon=v=>Math.round(v).toLocaleString('ko-KR')+'원';
const cuHead=(s,b,key)=>`<div class="cu-hd"><div><small>${s}</small><b>${b}</b></div>${key?`<button type="button" class="cu-ic" data-cuic="${key}"></button>`:''}</div>`;
// 카드 묶음 하나. x = {g 묶음 이름, gh 묶음 머리 HTML, key, t 큰 글자, s 작은 글자, G 게이지, det 누르면 나오는 내용, more 항상 보이는 내용, img|face, lab·labR 겹쳤을 때 글자, foot 맨 앞 카드 아래 글자}
// mini = 사용처 묶음 머리(누르면 펼침). 없으면 큰 카드 + '펼치기' 버튼
function cuHTML(key,I,mini){let g=null;
  return `<div class="cu-st${mini?' mini':''}" data-cu="${esc(key)}">${mini?`<button type="button" class="cu-mh"><span>${mini}</span></button>`:''}<div class="cu-ls">`+I.map(x=>{const [t,v,m,sub]=x.G;
    return (x.g&&x.g!==g?`<div class="cu-g">${g=x.g,x.gh||`<span>${esc(g)}</span>`}</div>`:'')+`<${x.det?'button type="button" aria-expanded="false"':'div'} class="cu-r" data-k="${esc(x.key)}"><span class="cu-th"></span><span class="cu-a"><b>${x.t}</b><small>${x.s||''}</small></span><span class="cu-b"><strong${m||sub?'':' class="no"'}>${esc(t)}</strong>${m?`<span class="cu-bar"><i style="width:${Math.max(0,Math.min(100,v/m*100))}%"></i></span>`:''}${sub?`<small>${sub}</small>`:''}</span>${x.more||''}</${x.det?'button':'div'}>${x.det?`<div class="cu-d" hidden>${x.det}</div>`:''}`}).join('')
   +`</div>`+I.map(x=>`<div class="cu-c${CU_INK.includes(x.img)?' ink':''}" style="--cuf:${x.img?`url(icons/cards/${x.img}.jpg)`:x.face||CU_GRAY}${CU_CLEAN.includes(x.img)?`;--cuk:url(icons/cards/${x.img}-c.jpg)`:''}" aria-hidden="true">${x.lab?`<div class="cu-l"><b>${esc(x.lab)}</b><span>${esc(x.labR||'')}</span></div>`:''}${x.foot?`<div class="cu-f">${esc(x.foot[0])}<b>${esc(x.foot[1])}</b></div>`:''}</div>`).join('')
   +`</div>${mini?'':'<button type="button" class="cu-tg"></button>'}`}
// 펼친 상태(묶음별 open, 자세한 내용을 펼친 줄 exp)는 메모리에만 둠: 다른 탭에 갔다 오거나 자료를 새로 받아도 그대로, 앱을 다시 켜면 접힌 채 시작
const CU={s:{},m:new Map()};
const cuOff=()=>{CU.m.forEach(x=>x.off());CU.m.clear()};
function cuMount(st){const key=st.dataset.cu,Z=CU.s[key]||(CU.s[key]={open:false,exp:new Set()}),mini=st.classList.contains('mini');
  const ls=st.querySelector('.cu-ls'),mh=st.querySelector('.cu-mh'),tg=mini?null:st.nextElementSibling,ic=mini?null:st.parentElement.querySelector('.cu-ic');
  const el=[...st.querySelectorAll('.cu-c')],rows=[...ls.querySelectorAll('.cu-r')],heads=[...ls.querySelectorAll('.cu-g')],N=el.length,K=['x','y','r','s','l','o'],AR=1.586;
  const det=rows.map(r=>r.nextElementSibling?.classList.contains('cu-d')?r.nextElementSibling:null),parts=rows.map((r,i)=>[...r.children].slice(1).concat(det[i]||[])),bars=rows.map(r=>r.querySelector('.cu-bar i')),headOf=heads.map(h=>rows.indexOf(h.nextElementSibling));
  let P=null,W=0,cur=[],hh={p:0,v:0},plan=[],T=0,last=0,raf=0;const c01=v=>Math.max(0,Math.min(1,v));
  // 자세: x,y = 카드 왼쪽 아래 모서리, r = 기울기, s = 크기, l = 카드 위 글자, o = 목록 글자. mini는 줄 오른쪽에 작게 겹침(머리 64px)
  function measure(){W=st.clientWidth;if(!W)return false;const was=ls.hidden;ls.hidden=false;const H=W/AR,top=st.getBoundingClientRect().top,step=Math.min(34,238/Math.max(1,N-1)),h0=mini?64:0;
    P={pile:el.map((_,i)=>mini?{x:W-72-(N-1-i)*10,y:32+46/AR/2,r:0,s:46/W,l:0,o:0}:{x:0,y:i*step+H,r:0,s:1,l:1,o:0}),list:rows.map(r=>{const b=r.firstElementChild.getBoundingClientRect();return {x:b.height/AR,y:b.bottom-top,r:-90,s:b.height/W,l:0,o:1}}),hp:mini?h0:(N-1)*step+H,hl:h0+ls.offsetHeight};
    ls.hidden=was;return true}
  function draw(){const H=W/AR;cur.forEach((c,i)=>{const e=el[i],o=c01(c.o.p),ang=-c.r.p*Math.PI/180;
      e.style.transform=`translate(${Math.max(c.x.p,H*c.s.p*Math.sin(ang)-6)}px,${c.y.p-H}px) rotate(${c.r.p}deg) scale(${c.s.p})`;
      e.style.setProperty('--cul',c01(c.l.p));e.style.setProperty('--cuu',c01((-c.r.p-28)/26)); // 왼쪽으로 돌면 그림이 거꾸로 서서, 도는 중간에 바로 선 그림으로 겹쳐 바꿈
      for(const p of parts[i]){p.style.opacity=o;p.style.transform=o<1?`translateX(${(1-o)*12}px)`:''}
      if(bars[i])bars[i].style.transform=`scaleX(${o})`;rows[i].style.setProperty('--cuo',o)});
    heads.forEach((h,j)=>h.style.opacity=c01(cur[headOf[j]].o.p));st.style.height=hh.p+'px'}
  function snap(){raf=0;if(!Z.open)Z.exp.clear();
    det.forEach((d,i)=>{if(d){const x=Z.exp.has(rows[i].dataset.k);d.hidden=!x;rows[i].setAttribute('aria-expanded',x)}});
    if(!measure())return;const to=Z.open?P.list:P.pile;cur=to.map(p=>Object.fromEntries(K.map(k=>[k,{p:p[k],v:0}])));hh={p:Z.open?P.hl:P.hp,v:0};ls.hidden=!Z.open;draw()}
  // 스프링: 도중에 다시 눌러도 그 자리, 그 속도에서 이어짐
  const spring=(a,to,dt,k,c)=>{a.v+=((to-a.p)*k-a.v*c)*dt;a.p+=a.v*dt;return Math.abs(to-a.p)>.002*(1+Math.abs(to))||Math.abs(a.v)>.02};
  function tick(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000)),n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;last=now;let on=false;const A=Z.open?P.list:P.pile,B=Z.open?P.pile:P.list;
    for(let q=n;q--;){T+=h;on=false;
      cur.forEach((c,i)=>{const w=T<plan[i],to=(w?B:A)[i];if(w)on=true;for(const k of K)if(spring(c[k],to[k],h,...(k==='o'&&!Z.open?[900,60]:k==='l'||k==='o'?[260,32]:k==='r'?[150,21]:[105,19])))on=true});
      if(spring(hh,Z.open?P.hl:P.hp,h,120,22))on=true}
    if(on){draw();raf=requestAnimationFrame(tick)}else snap()}
  function ui(){for(const b of [tg,ic,mh])b&&b.setAttribute('aria-expanded',Z.open);st.classList.toggle('fold',!Z.open);ls.inert=!Z.open;if(mini)return;
    tg.textContent=Z.open?'접기':'펼치기';tg.classList.toggle('up',Z.open);ic.setAttribute('aria-label',Z.open?'카드 겹쳐 보기':'목록으로 펼치기');
    ic.innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Z.open?'<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M6 6.5h12M8 3h8"/>':'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'}</svg>`}
  function toggle(){if(!P||!W)return;Z.open=!Z.open;ui();if(!mini&&!Z.open&&scrollY>0)scrollTo({top:0,behavior:'smooth'});
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return snap();
    ls.hidden=false;T=0;plan=el.map((_,i)=>.085*(Z.open?i:N-1-i));if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}}
  if(mini)mh.onclick=toggle;else{tg.onclick=ic.onclick=toggle;st.onclick=()=>{if(!Z.open)toggle()}}
  rows.forEach((r,i)=>{const d=det[i];if(!d)return;r.onclick=e=>{if(!Z.open)return;e.stopPropagation();const k=r.dataset.k,x=!Z.exp.has(k);Z.exp[x?'add':'delete'](k);d.hidden=!x;r.setAttribute('aria-expanded',x);if(!raf)snap()};
    // '혜택 조건' 열림도 다시 그릴 때 기억
    const m=d.querySelector('.cd-m'),k='memo#'+r.dataset.k;if(m){m.open=Z.exp.has(k);m.ontoggle=()=>Z.exp[m.open?'add':'delete'](k)}});
  // 숨은 탭이었다가 보이거나 폭이 바뀌거나, 펼친 목록 높이가 바뀌면(혜택 조건 열기 등) 자리를 다시 잼
  const ro=new ResizeObserver(()=>{const w=st.clientWidth;if(!w){cancelAnimationFrame(raf);raf=0;W=0;return}if(w!==W){cancelAnimationFrame(raf);snap()}else if(Z.open&&!raf&&P&&Math.abs((mini?64:0)+ls.offsetHeight-P.hl)>.5)snap()});ro.observe(st);ro.observe(ls);
  CU.m.set(key,{toggle,open:()=>Z.open,off(){ro.disconnect();cancelAnimationFrame(raf);raf=0}});
  ui();snap()}
// 카드 탭 하위 탭: 쓰는 순서 · 잔여 실적 · 사용처 · 대출 우대 (이 기기에 마지막 탭 기억)
const CSUBS=['order','left','place','loan'];let CSUB=localStorage.getItem('card.sub');if(!CSUBS.includes(CSUB))CSUB='order';
const cdPane=t=>document.querySelector(`#ctab [data-cg=${t}]`),cdMark=()=>document.querySelectorAll('#csub a').forEach(a=>a.setAttribute('aria-current',a.dataset.ct===CSUB?'page':'false'));
function cardSub(t,top){if(!CSUBS.includes(t))t='order';CSUB=t;localStorage.setItem('card.sub',t);cdMark();
  document.querySelectorAll('#ctab [data-cg]').forEach(g=>g.hidden=g.dataset.cg!==t);
  if(top)scrollTo(0,0)}
// 좌우로 밀면 옆 탭(손가락을 따라옴), 맨 위에서 아래로 한 번 더 당기면 펼친 카드 다시 모으기
let swG=null,swFin=null;const SW_GAP=32,swW=()=>$('ctab').clientWidth+SW_GAP,swCalm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const swStop=()=>{swG=null;swFin&&swFin()};
// 옆 화면을 d(1 오른쪽, -1 왼쪽)에 놓음. 지금 스크롤 위치에 맞춰 두어 옮긴 뒤 튀지 않게 함
const swSide=(t,d)=>{const p=cdPane(t);p.hidden=false;p.classList.add('cg-side');p.style.top=scrollY+'px';return {p,t,d}},swClear=n=>{n.p.classList.remove('cg-side');n.p.style.top=n.p.style.transform=''};
function swSettle(n,x,ok){const a=cdPane(CSUB),w=swW(),end=ok?-n.d*w:0,o={duration:swCalm()?0:300,easing:'cubic-bezier(.22,.8,.3,1)',fill:'forwards'},mv=(p,s,e)=>p.animate([{transform:`translateX(${s}px)`},{transform:`translateX(${e}px)`}],o);
  if(ok){CSUB=n.t;cdMark()}
  const A=mv(a,x,end),B=n&&mv(n.p,x+n.d*w,end+n.d*w);a.style.transform='';
  swFin=()=>{swFin=null;A.onfinish=null;A.cancel();if(n){B.cancel();swClear(n);if(ok)cardSub(n.t,true);else n.p.hidden=true}};A.onfinish=()=>swFin&&swFin()}
function swGo(t){swStop();if(t===CSUB||!cdPane(t)||!$('ctab').clientWidth)return cardSub(t,true);swSettle(swSide(t,CSUBS.indexOf(t)>CSUBS.indexOf(CSUB)?1:-1),0,true)}
const cuOpen=()=>[...(cdPane(CSUB)?.querySelectorAll('[data-cu]')||[])].map(e=>CU.m.get(e.dataset.cu)).filter(x=>x&&x.open());
const swBack=y=>{const p=cdPane(CSUB);if(!p)return;p.style.transform='';if(y&&!swCalm())p.animate([{transform:`translateY(${y}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.22,.8,.3,1)'})};
function swEnd(e){const g=swG;swG=null;if(!g)return;if(g.k==='p')swBack(g.py||0);if(g.k!=='h')return;
  const v=e.timeStamp-g.lt<80?g.v:0,n=g.n,go=n?-g.dx*n.d:0;swSettle(n,g.dx,!!n&&e.type==='touchend'&&(go>swW()*.3||(-v*n.d>.35&&go>20)))}
{const M=$('tab-card');if(M){
M.addEventListener('touchstart',e=>{if(e.touches.length>1){if(swG)swEnd(e);return}swFin&&swFin();if(!cdPane(CSUB))return;const t=e.touches[0];swG={x:t.clientX,y:t.clientY,top:scrollY<=1,k:'',dx:0,n:null,lx:t.clientX,lt:e.timeStamp,v:0}},{passive:true});
M.addEventListener('touchmove',e=>{const g=swG;if(!g||g.k==='v')return;const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.k){if(Math.hypot(dx,dy)<5)return;g.k=Math.abs(dx)>Math.abs(dy)*1.2?'h':dy>0&&g.top&&cuOpen().length?'p':'v';if(g.k==='v')return}
  if(e.cancelable)e.preventDefault();
  if(g.k==='h'){const d=dx<0?1:-1,to=CSUBS[CSUBS.indexOf(CSUB)+d],w=swW();if(g.n&&g.n.d!==d){swClear(g.n);g.n.p.hidden=true;g.n=null}if(to&&!g.n&&dx)g.n=swSide(to,d);
    g.dx=to?Math.max(-w,Math.min(w,dx)):dx*.22;const h=e.timeStamp-g.lt;if(h>0){g.v=.6*(t.clientX-g.lx)/h+.4*g.v;g.lx=t.clientX;g.lt=e.timeStamp}
    cdPane(CSUB).style.transform=`translateX(${g.dx}px)`;if(g.n)g.n.p.style.transform=`translateX(${g.dx+d*w}px)`}
  else if(g.k==='p'){const y=Math.max(0,dy);if(y>64){g.k='done';swBack(y*.35);cuOpen().forEach(x=>x.toggle())}else cdPane(CSUB).style.transform=`translateY(${g.py=y*.35}px)`}},{passive:false});
M.addEventListener('touchend',swEnd);M.addEventListener('touchcancel',swEnd)}}
document.querySelectorAll('#csub a').forEach(a=>a.onclick=e=>{e.preventDefault();swGo(a.dataset.ct)});
cardSub(CSUB);
window.renderCardTab=renderCardTab;
window.openCardTab=()=>{if(!loaded){loaded=true;load()}renderCardTab()};
// 분석 탭 분류 줄: 누르면 바로 아래에 그 분류의 내역이 펼쳐짐(여러 개 같이 펼칠 수 있음). 내역을 누르면 분류 바꾸기 창
const AN_MORE=30;
const anCatAttr=k=>`class="an-cat" data-c="${esc(k)}" role="button" tabindex="0" aria-expanded="${AN.cats.has(k)}"`;
function anCatRows(k,rows,o={}){if(!o.show&&!AN.cats.has(k))return '';
  const L=rows.slice().sort((a,b)=>b.date-a.date||(b.time||'').localeCompare(a.time||'')||b.row-a.row),n=AN.more[k]||AN_MORE,tot=L.reduce((a,x)=>a+x.amt,0),ref=L.reduce((a,x)=>a+Math.min(0,x.amt),0);
  return `<li class="an-sub"><p>${o.span?esc(o.span)+' ':''}${L.length.toLocaleString('ko-KR')}건 · 합계 ${won(tot)}${ref?` (환불 ${won(-ref)} 뺀 금액)`:''}${o.div>1?` · 월평균 ${krw(tot/o.div)}`:''}</p>${L.length&&L.every(x=>x.cat===SIDE_CAT)?sideHTML(L,L[0].date.getFullYear(),o.span):''}
   <ul class="an-tx">${L.slice(0,n).map(x=>`<li data-tx="${x.id}" role="button" tabindex="0"><span class="d">${x.date.getMonth()+1}/${x.date.getDate()}</span><span class="n">${esc(x.memo||x.cat)}<small>${[o.cat?esc(x.cat):'',sideTag(x),x.time,esc(rcPay(x.pay))].filter(Boolean).join(' · ')}${instTag(x)}</small>${noteText(x)?`<small>${esc(noteText(x))}</small>`:''}</span><b class="${x.amt<0?'up':''}">${won(x.amt)}</b></li>`).join('')}</ul>
   ${L.length>n?`<button type="button" class="an-more" data-more="${esc(k)}">더 보기 (${(L.length-n).toLocaleString('ko-KR')}건 남음)</button>`:''}</li>`}
function renderAnalysis(){const box=$('ban');if(!box)return;const D=anData(),span=D.n>1?D.span:'',go='<span class="an-go" aria-hidden="true">›</span>';
  const seg=`<div class="an-top"><div class="an-seg" role="tablist">${['비중 · 추이','고정·변동 · 순위'].map((t,i)=>`<button role="tab" aria-selected="${AN.view===i}" data-v="${i}">${['①','②'][i]} ${t}</button>`).join('')}</div>
   <div class="period an-per"><button class="icon" id="anprev" aria-label="이전 달" ${(()=>{const f=D.all.reduce((m,x)=>!m||x.date<m?x.date:m,null);return !f||calP(AN.off-1).e<f?'disabled':''})()}>‹</button><span class="pl"><b>${calP(AN.off).label}</b>${AN.off<0?'<button class="pnow" id="annow">이번 달</button>':''}</span><button class="icon" id="annext" aria-label="다음 달" ${AN.off>=0?'disabled':''}>›</button></div>
   <div class="an-rng">${(AN.off===0?['이번 달','지난 3개월','지난 12개월']:['이 달','3개월','12개월']).map((t,i)=>`<button class="${AN.range===i?'on':''}" data-r="${i}">${t}</button>`).join('')}</div></div>`;
  let h=D.sp.length?anSumHTML(D):'',DN=null;
  if(AN.view===0){const C=anCats(D),T=anTrend();if(AN.sel==null||AN.sel>=T.length)AN.sel=T.length-1;const t=T[AN.sel];
    // 도넛과 많이 쓴 순서 목록. 분류를 누르면 가게별 금액과 내역
    const shops=r=>{const m={};for(const x of r){const k=String(x.memo||x.cat);m[k]=(m[k]||0)+x.amt}return Object.entries(m).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,5)};
    if(C.tot)DN={hd:['가장 많이 쓴 분류',esc(C.items[0].c)],nt:`${D.label} <b>${krw(C.net)}</b> 중 <b>${krw(C.items[0].v)}</b>`,fig:'donut',mid:[D.n>1?'월평균':D.off===0?'이번 달':D.M[0].s.getDate()===1?`${D.M[0].s.getMonth()+1}월`:'고른 달',krw(C.net)],
      items:C.items.map(x=>{const rows=D.avgSp.filter(y=>x.etc?x.etc.includes(y.cat):y.cat===x.c),k=x.etc?'p:#etc':'p:'+x.c;return {c:x.col,v:x.v,k,n:esc(x.c),s:`${x.etc?esc(x.etc.join(', '))+' · ':''}${rows.length.toLocaleString('ko-KR')}건`,t:krw(x.v),u:`전체의 ${x.v/C.tot<.005?'1% 미만':Math.round(x.v/C.tot*100)+'%'}`,
        more:shops(rows).map(([n,v])=>`<div class="kv"><span>${esc(n)}</span><b>${krw(v/D.div)}</b></div>`).join('')+anCatRows(k,rows,{show:true,span,div:D.div,cat:!!x.etc}).replace(/^<li/,'<div').replace(/<\/li>$/,'</div>')}})};
    h+=`<div class="figbox" id="andn">${C.tot?'':'<p class="note">이 기간 지출 기록이 없어요.</p>'}</div>${C.neg.length?`<p class="note">환불이 결제보다 많은 분류(${C.neg.map(e=>`${esc(e[0])} −${krw(-e[1])}`).join(', ')})는 그림에는 없지만, 합계 ${krw(C.net)}에서는 뺐어요.</p>`:''}
     ${AN.range>0?(()=>{const S=anStack(D.n),n=S.T2.length,o7=anOrder().slice(0,7);if(AN.ssel==null||AN.ssel>=n)AN.ssel=n-1;const u=S.T2[AN.ssel];
       return `<section class="card"><h3>분류별 월 추이 <small>최근 ${D.n}개월 · 고정비 포함</small></h3>${anStackSvg(S,AN.ssel)}
        <div class="an-cap"><b>${u.P.label}${u.live?' (진행 중)':''}</b> ${krw(u.tot)}</div>
        <ul class="an-leg">${S.keys.map((k,i)=>({k,i})).reverse().map(({k,i})=>{const v=u.v[i],pv=AN.ssel>0?S.T2[AN.ssel-1].v[i]:null,d=pv==null?null:v-pv,fx=i===S.fix,ck=fx?'t:#fix':i===S.etc?'t:#etc':'t:'+k;
          return `<li ${anCatAttr(ck)}><span class="an-dot" style="background:${S.cols[i]}"></span><span class="n">${esc(k)}</span><b>${krw(v)}</b>${d==null?'<span></span>':`<span class="${d>0?'up':d<0?'dn':''}">${d>0?'▲':d<0?'▼':''}${krw(Math.abs(d))}</span>`}${go}</li>${fx?(u.F?anFixRows(ck,u.F,u.P.label):''):anCatRows(ck,D.all.filter(x=>x.date>=u.P.s&&x.date<=u.P.e&&!(u.F&&isFixedRow(x,S.kw))&&(i===S.etc?!o7.includes(x.cat):x.cat===k)),{span:u.P.label,cat:i===S.etc})}`}).join('')}</ul>
        <p class="note">막대에서 맨 아래 칸은 ${esc(S.keys[0]||'')}이고, 쌓는 순서는 달마다 같아요. 점선은 같은 분류의 경계를 달마다 이어서, 벌어지면 늘고 좁아지면 줄어든 거예요. 막대를 누르면 그 달 분류별 금액과 지난달 대비가 나오고, 분류를 누르면 그 달 내역이 나와요.${S.fix===0?` 고정비는 통장에서 실제로 나간 금액이고, 엄마 분담금으로 내는 우리은행 신용대출과 볼보 할부는 뺐어요.`:''}${S.fix===0&&S.noFix?' 입출금 기록이 없는 옛날 달에는 고정비가 없어요.':''}</p></section>`})():''}
     <section class="card"><h3>월별 지출 추이 <small>최근 12개월 · 고정비 빼고</small></h3>${anTrendSvg(T)}
      <div class="an-cap"><b>${t.P.label}${t.live?' (진행 중)':''}</b> ${krw(t.tot)}${t.top.length?`<small>${t.top.map(([c,v])=>`${esc(c)} ${krw(v)}`).join(' · ')}</small>`:''}</div>
      <p class="note">막대를 누르면 그 달 많이 쓴 분류가 나와요. 평균선은 다 끝난 달만으로 계산해요.</p></section>`}
  else{const F=anFixed(D),R=anRank(D),all=F.fixTot+F.varTot,pal=dark()?PALD:PAL;
    h+=`<section class="card"><h3>고정비 · 변동비 <small>${D.label}</small></h3>
      ${all?`<div class="an-split"><div style="flex:${F.fixTot}"><i style="background:${pal[0]}"></i><span>고정비</span><b>${krw(F.fixTot)}</b><small>${Math.round(F.fixTot/all*100)}%</small></div><div style="flex:${F.varTot}"><i style="background:${pal[1]}"></i><span>변동비</span><b>${krw(F.varTot)}</b><small>${Math.round(F.varTot/all*100)}%</small></div></div>
      <div class="an-stack"><i style="flex:${F.fixTot};background:${pal[0]}"></i><i style="flex:${F.varTot};background:${pal[1]}"></i></div>`:''}
      <details class="an-det" data-d="f" ${AN.det.f?'open':''}><summary>고정비 ${F.fx.length}개 · ${F.avg?'월평균':F.past?'이 달':'매달'} ${krw(F.fixTot)}</summary><ul class="an-list">${F.fx.map(f=>`<li><span class="an-dot" style="background:${pal[0]}"></span><span class="n">${esc(f.name)}<small>${esc(f.sub)}</small></span><b>${krw(f.amt)}</b></li>`).join('')}</ul></details>
      <details class="an-det" data-d="v" ${AN.det.v?'open':''}><summary>변동비 분류별 · ${krw(F.varTot)}</summary><ul class="an-list">${F.vars.map(([c,v])=>`<li ${anCatAttr('v:'+c)}><span class="an-dot" style="background:${pal[1]}"></span><span class="n">${esc(c)}</span><span class="p">${Math.round(v/F.varTot*100)}%</span><b>${krw(v)}</b>${go}</li>${anCatRows('v:'+c,F.varSp.filter(x=>x.cat===c),{span,div:D.div})}`).join('')}</ul><p class="note">분류를 누르면 내역이 나와요. 고정비로 센 결제는 여기서 빠져요.</p></details>
      <p class="note">${F.past?`${D.n>1?`${D.n}개월 고정비 월평균이에요.`:`${D.span}에 나간 고정비예요.`} 고정지출 탭(카드값 제외)은 지금 금액으로 매달, 적립 계산 탭 할부는 그 기간에 걸친 달만, 반복 결제(할부·구독)는 그 기간에 실제 결제된 금액만 넣어요. 그 기간에 끝난 할부와 그 기간에 낸 세금도 나간 만큼 들어가요. 나머지는 변동비예요.`:'고정비 = 고정지출 탭(카드값 제외)과 적립 계산 탭의 할부 + 지출 기록에서 6개월 중 4번 넘게 비슷한 금액으로 나갔고 지금도 이어지는 결제(끝난 할부는 빠져요) + 그 달에 낸 세금. 나머지는 변동비예요.'}</p></section>
     <section class="card"><h3>많이 쓴 곳 <small>${D.span}${D.n>1?' 합계':''} ${krw(R.tot)}</small></h3>
      <ol class="an-rank">${R.list.map((o,i)=>`<li data-k="${esc(o.k)}" class="${AN.open===o.k?'open':''}"><span class="r">${i+1}</span><span class="n">${esc(o.name)}<small>${esc(o.cat)} · ${o.n}번${o.n?` · 한 번에 ${krw(o.tot/o.n)}`:''}</small></span><span class="v"><b>${krw(o.tot)}</b><small>${Math.round(o.tot/R.tot*100)}%</small></span>
        <div class="an-bar2"><i style="width:${o.tot/R.list[0].tot*100}%"></i></div>
        ${AN.open===o.k?`<ul class="an-rows">${o.rows.sort((a,b)=>b.date-a.date).slice(0,6).map(x=>`<li><span>${x.date.getMonth()+1}/${x.date.getDate()}</span><span>${esc(x.pay||'')}</span><b>${won(x.amt)}</b></li>`).join('')}</ul>`:''}</li>`).join('')}</ol>
      <p class="note">줄을 누르면 최근 결제가 나와요.</p></section>`}
  box.innerHTML=seg+h;if(DN)Fig.put($('andn'),'an',DN);
  // ①② 탭을 스크롤 중에 누르면 새 내용의 처음으로 올림(위에 있을 땐 그대로)
  const reTop=()=>{renderAnalysis();const st=parseFloat(getComputedStyle(box.firstElementChild).top)||0,y=box.getBoundingClientRect().top+scrollY-st;if(scrollY>y)scrollTo(0,y)};
  // 월(‹ ›)·기간 칩은 보던 스크롤 위치 그대로(사용자 요청 12/14). 내용이 짧아지면 브라우저가 끝까지만 올림
  const keep=()=>{const y=scrollY;renderAnalysis();scrollTo(0,y)};
  box.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{AN.view=+b.dataset.v;localStorage.setItem('an.view',AN.view);reTop()});
  const mv=d=>{AN.off=Math.min(0,AN.off+d);AN.sel=null;AN.ssel=null;AN.open=null;AN.more={};keep()};$('anprev').onclick=()=>mv(-1);$('annext').onclick=()=>mv(1);if($('annow'))$('annow').onclick=()=>mv(-AN.off);
  box.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{AN.range=+b.dataset.r;AN.ssel=null;AN.more={};localStorage.setItem('an.range',AN.range);keep()});
  box.querySelectorAll('.an-bar').forEach(g=>g.onclick=()=>{AN.sel=+g.dataset.i;renderAnalysis()});
  box.querySelectorAll('.an-sb').forEach(g=>g.onclick=()=>{AN.ssel=+g.dataset.i;renderAnalysis()});
  box.querySelectorAll('.an-det').forEach(d=>d.ontoggle=()=>{AN.det[d.dataset.d]=d.open});
  const tap=(el,f)=>{el.onclick=f;el.onkeydown=e=>{if(e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();f()}}};
  box.querySelectorAll('.an-cat').forEach(li=>tap(li,()=>{const k=li.dataset.c;if(!AN.cats.delete(k))AN.cats.add(k);delete AN.more[k];keep();[...box.querySelectorAll('.an-cat')].find(e=>e.dataset.c===k)?.focus({preventScroll:true})}));
  box.querySelectorAll('[data-tx]').forEach(li=>tap(li,()=>openRecat(+li.dataset.tx)));
  box.querySelectorAll('[data-more]').forEach(b=>b.onclick=()=>{const k=b.dataset.more;AN.more[k]=(AN.more[k]||AN_MORE)+100;keep()});
  box.querySelectorAll('.an-rank>li').forEach(li=>li.onclick=()=>{AN.open=AN.open===li.dataset.k?null:li.dataset.k;renderAnalysis()});
}
// 가계부 첫 카드: 수입 − 고정비(대출 이자·원금·할부·관리비·보험·적금·청약) − 주식모으기 − 카드 할부·정기결제 = 자유롭게 쓸 수 있는 돈
// 반복 결제 중 기간 P에도 이어지는 것만(끝난 할부·해지한 정기결제 빠짐). 가계부 첫 카드와 분석 고정비가 같이 씀
function recActive(all,P,off=0){const rec0=anRecurring(all,off),now=new Date(),cur=period(0),rec={};
  for(const k in rec0){const r=rec0[k];if(!(r.m[5]>0))continue;const L=period(off-1),lastRow=all.filter(x=>recOf(x,k)&&x.date>=L.s&&x.date<=L.e).sort((a,b)=>b.date-a.date)[0];
    const paidNow=all.some(x=>recOf(x,k)&&x.date>=P.s&&x.date<=P.e);
    if(!paidNow&&off<0)continue;
    if(!paidNow&&P.s.getTime()===cur.s.getTime()&&lastRow){const due=new Date(lastRow.date);due.setMonth(due.getMonth()+1);due.setDate(due.getDate()+3);if(now>due)continue}
    rec[k]={...r,amt:r.m[5]}}
  return rec}
// 따로 모으는 분류(사용자 12/16 '경조사 10만, 안 쓰면 다음 달 20만'): 시트 '예산' 탭 '이월 시작' 열에 YYYY-MM이 있는 분류.
// 매달 B열 금액을 예산에서 먼저 떼어 모으고(비중 배분 안 함), 안 쓴 돈은 다음 달로 넘김(제한 없이 쌓임), 넘게 쓰면 다음 달에서 뺌.
// 그 분류 지출은 '사용한 금액'에서 빼고 따로 봄. 지난 달 쓴 돈 = 그 달 기간의 그 분류 기록 합계(환불 포함, 경조사엔 정기결제가 없어서 할부·정기결제 구분은 안 함)
function potCats(){const t=sheet('예산');if(!t)return [];const ci=col(t,/분류/),ai=col(t,/예산/),si=col(t,/이월\s*시작/);if(si<0||ci<0||ai<0)return [];
  return t.rows.map(r=>({cat:catN(String(r[ci]??'')),amt:num(r[ai]),start:(m=>m?`${m[1]}-${m[2].padStart(2,'0')}`:'')(String(r[si]??'').match(/(\d{4})\D+(\d{1,2})/))})).filter(x=>x.cat&&x.start&&x.amt>0)}
function potState(all,off){const ym=ymOf(period(off).e);return potCats().filter(p=>ym>=p.start).map(p=>{let carry=0,n=0;
  for(let k=off-1;k>off-240;k--){const Q=period(k);if(ymOf(Q.e)<p.start)break;const u=all.filter(x=>x.cat===p.cat&&x.date>=Q.s&&x.date<=Q.e).reduce((a,x)=>a+x.amt,0);carry+=p.amt-u;n++}
  return {...p,carry,avail:p.amt+carry,months:n}})}
function freeBudget(P,sp,all,off=0){const pr=planRows();if(!pr)return null;const ym=ymOf(P.e),on=x=>!isNaN(x.amt)&&(!x.start||ym>=x.start)&&(!x.end||ym<=x.end);
  // 예산은 본인 수입만(사용자 12/14: 엄마·아내 돈은 안 넣음)
  const lines=[];for(const x of pr)if(on(x)&&x.kind==='수입'&&x.amt&&!/엄마|어머니|아내|와이프|배우자/.test(x.name))lines.push([x.name,x.amt*1e4]);
  for(const x of pr)if(on(x)&&x.kind==='지출'&&!/생활비/.test(x.name)&&x.amt)lines.push([x.name,-x.amt*1e4,'fix']);
  for(const x of pr)if(on(x)&&x.kind==='투자'&&x.amt)lines.push([x.name,-x.amt*1e4,'inv']);
  for(const x of pr)if(on(x)&&x.kind==='여유'&&x.amt)lines.push([x.name,-x.amt*1e4]);
  const pots=potState(all,off);for(const p of pots)lines.push([`${p.cat} 따로 모으기(매달)`,-p.amt]);
  // 반복 결제는 '지금도 이어지는 것'만: 지난 기간에 나갔고, 이번 기간에 이미 나갔거나 아직 결제일(지난번 날짜+3일)이 안 지난 것. 끝난 할부는 빠짐
  const rec=recActive(all,P,off);
  const rk=new Set(Object.keys(rec)),recTot=Object.values(rec).reduce((a,r)=>a+r.amt,0);
  if(recTot)lines.push([`카드 할부·정기결제(${Object.values(rec).sort((a,b)=>b.amt-a.amt).slice(0,3).map(r=>String(r.name).replace(/\(주\)|주식회사|㈜/g,'').trim()).join(', ')}${Object.keys(rec).length>3?' 등':''})`,-recTot,'rec']);
  const kw=fixedKw(),recRows=sp.filter(x=>recIn(rk,x)||isFixedRow(x,kw)),recSp=recRows.reduce((a,x)=>a+x.amt,0);
  const recSet=new Set(recRows),sepSp=sp.filter(x=>sepCat(x.cat)&&!recSet.has(x)).reduce((a,x)=>a+x.amt,0);
  const pc=new Set(pots.map(p=>p.cat)),potRows=sp.filter(x=>pc.has(x.cat)&&!recSet.has(x)&&!sepCat(x.cat)),potSp=potRows.reduce((a,x)=>a+x.amt,0);
  for(const p of pots)p.spent=potRows.filter(x=>x.cat===p.cat).reduce((a,x)=>a+x.amt,0);
  // 할부·정기결제 실제: 이번 기간에 결제됐으면 그 금액, 아직이면 지난번 금액
  const recAct=Object.keys(rec).reduce((a,k)=>{const r=sp.filter(x=>recIn(rk,x)===k&&!isFixedRow(x,kw));return a+(r.length?r.reduce((t,x)=>t+x.amt,0):sp.some(x=>recIn(rk,x)===k)?0:rec[k].amt)},0);
  return {recAct,free:lines.reduce((a,l)=>a+l[1],0),lines,spent:sp.reduce((a,x)=>a+x.amt,0)-recSp-sepSp-potSp,recSp,recN:recRows.length,rec,sepSp,pots,potRows,potSp,used:sp.filter(x=>!recSet.has(x)&&!sepCat(x.cat)&&!pc.has(x.cat))}}

// 받은 돈 − 쓴 돈 = 남은 돈(사용자 12/23). 받은 돈은 월급 + 분담금(예산과 달리 가족 돈도 넣음), 쓴 돈은 생활비 + 고정비·할부 + 주식 모으기 + 세금 등.
// 받은 돈: '입출금' 탭에 실제 기록이 있으면 그 금액, 아직 날짜 전이면 계획 금액(예정), 날짜가 지났는데 기록이 없으면 합계에서 빼고 '안 들어옴'으로 표시, 기록이 없는 옛날 달은 계획 금액
function moneyFlow(P,FB){const pr=planRows();if(!pr||!FB)return null;const ym=ymOf(P.e),now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()),L=bankLog(),H=holSet(),share=n=>/분담|엄마|어머니|아내|와이프|배우자/.test(n),r0=n=>String(n).replace(/\(.*?\)/g,'').trim();
  const plan=pr.filter(x=>x.kind==='수입'&&x.amt&&!isNaN(x.amt)&&(!x.start||ym>=x.start)&&(!x.end||ym<=x.end)),fx=fixed().filter(f=>f.kind==='수입'&&f.chk),used=new Set(),inn=[];
  // 분담금은 사람별로 나눠 보여 줌(사용자 12/23): '아내 생활비 분담' → '아내 분담금'
  const who=n=>{const m=/분담/.test(n)&&String(n).match(/엄마|어머니|아내|와이프|배우자/);return m?`${m[0]} 분담금`:r0(n)};
  const inP=L?L.rows.map((x,i)=>({x,i})).filter(({x})=>x.amt>0&&x.date>=P.s&&x.date<=P.e):[];
  const add=(name,g,rows,f)=>{const want=rows.reduce((a,x)=>a+x.amt,0)*1e4;let hit=[];
    // 결제 일정 확인용 키워드의 '-대출'은 정해진 분담금 줄만 찾으려는 것이라 여기선 풀어서, 대출 몫으로 따로 보내 준 돈도 받은 돈에 넣음
    if(f&&L){const R=parseRule(f.chk,true).alts.map(o=>({...o,no:o.no.filter(n=>n!=='대출')}));hit=inP.filter(({x,i})=>!used.has(i)&&R.some(o=>ruleHitX(o,x)))}
    // 고정지출 탭에 없는 수입 줄은 '적립 계산' 탭 '확인 키워드'로 찾음. 본인 이름으로 들어오는 돈일 수 있어, 같은 날 같은 금액이 다른 통장에서 나간 줄(본인 계좌 사이 이체)은 빼고 한 건만 씀
    else if(L&&rows[0]?.chk){const R=parseRule(rows[0].chk,true).alts,own=x=>L.rows.some(y=>y.amt===-x.amt&&+y.date===+x.date);hit=inP.filter(({x,i})=>!used.has(i)&&R.some(o=>ruleHitX(o,x))&&!own(x)).slice(0,1)}
    if(hit.length){hit.forEach(h=>used.add(h.i));inn.push({name,g,amt:hit.reduce((a,h)=>a+h.x.amt,0),st:'ok',on:hit.map(h=>h.x.date).sort((a,b)=>a-b)});return}
    if(!(want>0))return;
    if(!f&&L&&rows[0].chk&&P.s>=L.first&&L.ex>=P.e)return;
    if(!f||!L||P.s<L.first){inn.push({name,g,amt:want,st:'plan'});return}
    const last=new Date(P.e.getFullYear(),P.e.getMonth()+1,0).getDate();let due=new Date(P.s.getFullYear(),P.s.getMonth(),Math.min(f.day,last));if(due<P.s)due=new Date(due.getFullYear(),due.getMonth()+1,due.getDate());due=payDay(f,due,H);
    const lim=bizDay(due,H);inn.push({name,g,amt:want,due,st:lim>=t0||L.ex<=lim?'wait':'late'})};
  const pay=plan.filter(x=>!share(x.name)),shr=plan.filter(x=>share(x.name)),fp=fx.find(f=>!share(f.name));
  add('월급','pay',pay,fp);
  for(const x of shr)add(who(x.name),'share',[x],fx.find(f=>r0(f.name)===r0(x.name)));
  const bon=inP.filter(({x,i})=>!used.has(i)&&x.typ==='수입'&&/상여/.test(x.txt));if(bon.length)inn.push({name:'상여',g:'bonus',amt:bon.reduce((a,h)=>a+h.x.amt,0),st:'ok',on:bon.map(h=>h.x.date).sort((a,b)=>a-b)});
  // 주식 판 돈(사용자 12/24): 판 뒤 통장으로 돌아온 돈만. 통장 기록엔 본인 이름으로만 찍혀 자동으로 못 가려서, 시트 '주식 판 돈' 탭에 확인해서 적은 줄(확인 열이 O)만 셈
  const sold=(()=>{const t=sheet('주식 판 돈');if(!t)return [];const d=col(t,/날짜/),a=col(t,/금액/),o=col(t,/확인/);if(d<0||a<0||o<0)return [];
    return t.rows.filter(r=>/^[oO○ㅇ]$/.test(String(r[o]??'').trim())).map(r=>({date:pd(r[d]),amt:num(r[a])})).filter(x=>x.date&&x.amt>0&&x.date>=P.s&&x.date<=P.e)})();
  if(sold.length)inn.push({name:'주식 판 돈',g:'sold',amt:sold.reduce((a,x)=>a+x.amt,0),st:'ok',on:sold.map(x=>x.date).sort((a,b)=>a-b)});
  // 고정비(사용자 12/23 '실제 나갔는지 확인해서 월별로'): 고정지출 탭 항목(카드값 빼고)마다 입출금 기록에서 찾은 실제 금액. 아직 날짜 전이면 예정 금액, 지났는데 없으면 0원.
  // 적립 계산 탭의 다른 지출 줄 중 카드값에 섞여 나가는 할부는 그 카드값이 실제 나간 달에만 넣음(카드 생활비는 지출 기록으로 세므로 카드값 자체는 안 넣음)
  const sum=k=>-FB.lines.filter(l=>l[2]===k).reduce((a,l)=>a+l[1],0),fl=fixedIn(P.s,P.e).filter(f=>f.kind==='지출');paidCheck(fl,P.s,P.e);
  const card=f=>!!(f.auto||f.asOf)||/카드/.test(f.name),of=f=>{const s=f.st,o={name:f.name};if(!s)return {...o,amt:f.amt,st:f.date>t0?'wait':'plan',due:f.date};
    if(s.k==='done'||s.k==='part')return {...o,amt:s.real,st:'ok',on:s.used.map(x=>x.date)};if(s.k==='range')return {...o,amt:f.amt,st:'plan'};if(s.k==='late')return {...o,amt:0,st:'none',due:f.date};return {...o,amt:f.amt,st:'wait',due:f.date}};
  const items=fl.filter(f=>!card(f)).map(of),agg=l=>/대출/.test(l[0])&&/관리비/.test(l[0]),fixL=FB.lines.filter(l=>l[2]==='fix');
  const fix=[...(items.length&&fixL.some(agg)?items:[]),...fixL.filter(l=>!(items.length&&agg(l))).map(l=>{const c=fl.find(f=>card(f)&&f.plus>0&&Math.abs(f.plus+l[1])<1e4);if(!c)return {name:l[0],amt:-l[1],st:'plan'};const x=of(c);return {...x,name:l[0],amt:x.st==='none'?0:c.plus}})];
  // 주식: 적립 계산 탭 '투자' 줄의 확인 키워드(증권사 이체)로 그 달에 실제 보낸 돈을 다 더함. 이번 달은 정해 둔 모으기 금액보다 적으면 그 금액으로(남은 날에 나갈 돈)
  const inv=(()=>{const want=sum('inv'),t=sheet('적립 계산'),k=t?col(t,/구분/):-1,c=t?col(t,/확인 키워드/):-1,rule=c>=0?t.rows.filter(r=>String(r[k]).trim()==='투자').map(r=>String(r[c]??'').trim()).find(Boolean):'';
    if(!rule||!L||P.s<L.first)return {amt:want,sub:want?[{name:'정해 둔 모으기',amt:want,st:'plan'}]:[]};
    const al=parseRule(rule).alts,by={};for(const x of L.rows)if(x.date>=P.s&&x.date<=P.e){const o=al.find(o=>ruleHitX(o,x));if(o){const n=o.w.join(' ');(by[n]=by[n]||{name:n,amt:0,st:'ok',n:0}).amt-=x.amt;by[n].n++}}
    const sub=Object.values(by),real=sub.reduce((a,x)=>a+x.amt,0),rest=t0<=P.e&&want>real?want-real:0;if(rest)sub.push({name:'이번 달에 더 들어갈 모으기',amt:rest,st:'plan'});return {amt:real+rest,sub}})();
  // 빌려준 돈(사용자 12/24): 적립 계산 탭 구분 '빌려준 돈' 줄의 확인 키워드로 나간 달의 쓴 돈에 넣음. 갚은 돈은 갚은 달 받은 돈(분담금)으로 잡혀서 두 달을 합치면 0
  const lent=(()=>{const t=sheet('적립 계산'),k=t?col(t,/구분/):-1,n=t?col(t,/항목/):-1,c=t?col(t,/확인 키워드/):-1;if(!L||c<0)return [];
    return t.rows.filter(r=>String(r[k]).trim()==='빌려준 돈'&&String(r[c]??'').trim()).map(r=>{const al=parseRule(r[c]).alts,h=L.rows.filter(x=>x.date>=P.s&&x.date<=P.e&&al.some(o=>ruleHitX(o,x)));return {name:String(r[n]),amt:h.reduce((a,x)=>a-x.amt,0),sub:h.map(x=>({name:'보낸 돈',amt:-x.amt,st:'ok',on:[x.date]}))}})})();
  const out=[{name:'생활비',amt:FB.spent},{name:'고정비',amt:fix.reduce((a,x)=>a+x.amt,0),sub:fix},{name:'할부·정기결제',amt:FB.recAct},{name:'주식 모으기',amt:inv.amt,sub:inv.sub},...lent,{name:'세금',amt:FB.sepSp},...FB.pots.map(p=>({name:p.cat,amt:p.spent}))].filter((o,i)=>!i||o.amt);
  // 미리 빼기(사용자 2027-01-02): 시트 '예산' 탭 '미리 빼기' 열이 O인 분류는 이번 달 예산에서 아직 안 쓴 만큼을 남은 돈에서 먼저 뺌. 다 쓰면 0, 지난달은 실제 쓴 돈만. 할부·정기결제 몫은 위에서 이미 셌으니 예산에서 뺌(catBudgets와 같음)
  const pc=new Set(FB.pots.map(p=>p.cat)),hold=t0<P.s||t0>P.e?[]:budgets().filter(b=>b.hold&&!sepCat(b.cat)&&!pc.has(b.cat)).map(b=>{const rc=Object.values(FB.rec).filter(r=>catN(String(r.cat||''))===b.cat).reduce((a,r)=>a+r.amt,0),u=FB.used.filter(x=>x.cat===b.cat).reduce((a,x)=>a+x.amt,0),bud=Math.max(0,b.amt-rc);return {name:`${b.cat} 남은 예산`,bud,used:u,amt:Math.min(bud,Math.max(0,bud-u))}}).filter(x=>x.amt>0);
  const got=inn.filter(x=>x.st!=='late').reduce((a,x)=>a+x.amt,0),spent=out.reduce((a,x)=>a+x.amt,0),held=hold.reduce((a,x)=>a+x.amt,0);
  return {inn,out,got,spent,hold,held,left:got-spent-held}}

// 주식 잔액(사용자 12/24): 이번 달은 지금 잔액(투자 탭 '평가액 합계'와 같은 값, 현재가를 새로 받으면 같이 바뀜), 지난달은 시트 '주식 월말 잔액' 탭(날짜·증권사·종목·산 돈(원)·평가금액(원))에서 그 달 말에 가장 가까운 기록
// 그 달 첫날 ~ 마지막 날 + 7일 안의 날짜만 봄. 없으면 금액을 짐작하지 않고 '기록 없음'. '합계' 줄이 있으면 그 금액이 합계(종목을 모르거나 반올림한 기록)
function stockAt(P){const t=sheet('주식 월말 잔액');if(!t)return null;const d=col(t,/날짜/),b=col(t,/증권/),s=col(t,/종목/),c=col(t,/산 돈/),v=col(t,/평가/);if([d,s,v].some(i=>i<0))return null;
  const day=r=>String(r[d]??'').slice(0,10),end=new Date(P.e.getFullYear(),P.e.getMonth(),P.e.getDate(),12),gap=x=>Math.round((new Date(x+'T12:00:00')-end)/864e5),from=ymd(P.s);
  const on=[...new Set(t.rows.map(day))].filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&x>=from&&gap(x)<=7).sort((a,b)=>Math.abs(gap(a))-Math.abs(gap(b))||(a<b?-1:1))[0];if(!on)return null;
  const R=t.rows.filter(r=>day(r)===on&&!isNaN(num(r[v]))).map(r=>({name:String(r[s]??'').trim(),acct:b<0?'':String(r[b]??''),cost:c<0?NaN:num(r[c]),v:num(r[v])})),sumR=R.find(x=>x.name==='합계'),items=R.filter(x=>x!==sumR&&x.v).sort((a,b)=>b.v-a.v);
  const st=items.filter(x=>symOf(x.name)!=='CASH'),known=st.length&&st.every(x=>!isNaN(x.cost)); // 산 돈을 모르는 종목이 하나라도 있으면 손익은 안 보여 줌
  return {on,items,total:sumR?sumR.v:items.reduce((a,x)=>a+x.v,0),cost:known?st.reduce((a,x)=>a+x.cost,0):0,costV:st.reduce((a,x)=>a+x.v,0)}}
function renderStk(){const el=$('stkd');if(!el)return;const P=period(offset),nowM=offset===0,H=data&&(nowM?holdings():stockAt(P)),mm=`${P.e.getMonth()+1}월`;
  el.hidden=!data||(nowM&&!(H&&H.items.length))||(!nowM&&!sheet('주식 월말 잔액'));if(el.hidden)return;
  if(!H){el.innerHTML=`<summary><span>${mm} 말 주식 잔액</span><b class="no">기록 없음</b></summary><p class="note">이 달 말에 가까운 주식 잔액 기록이 없어요.</p>`;return}
  const g=H.costV-H.cost,sg=v=>(v>0?'+':'')+krw(v),on=nowM?'':`${+H.on.slice(5,7)}/${+H.on.slice(8)}`;
  el.innerHTML=`<summary><span>${nowM?'지금':mm+' 말'} 주식 잔액${on?`<small>${on} 기록</small>`:''}</span><b>${krw(H.total)}</b></summary>
      ${H.cost?`<p class="lt-eq">산 돈 <b>${krw(H.cost)}</b> · 손익 <b class="${g<0?'dn':'up'}">${sg(g)} (${g>0?'+':g<0?'−':''}${Math.abs(g/H.cost*100).toFixed(1)}%)</b></p>`:''}
      ${H.items.length?`<ul>${H.items.map(x=>`<li><span>${esc(x.name)}<small>${esc(x.acct)}</small></span><b>${krw(x.v)}</b></li>`).join('')}</ul>`:''}
      <p class="note">${nowM?"투자 탭 '평가액 합계'와 같은 금액이에요.":`${mm} 말에 가장 가까운 ${on} 기록이에요.${H.items.length?'':' 이 날은 합계만 남아 있어요.'}`} 증권 계좌에 남은 현금도 들어 있어요. 받은 돈·쓴 돈 계산에는 안 들어가요.</p>`}
window.renderStk=renderStk;

// 엄마 분담금 남은 잔액(사용자 12/24) = 받기로 한 돈 + 빌려준 돈 − 받은 돈. 시트 '엄마 분담금' 탭(구분·달·금액(만원)·메모):
// '약속' = 그 달부터 달마다 받기로 한 금액(바뀌면 줄 추가), '지난 합계' = 첫 약속 달부터 그 달까지 받은 합계, '받은 돈' = 통장 기록에 없는 받은 돈, '통장 기록' = 이 달부터 입출금 기록으로 셈
// 이번 달 몫은 1일부터 넣음. 받은 돈·빌려준 돈을 찾는 규칙은 고정지출 탭 '엄마 분담금', 적립 계산 탭 '빌려준 돈' 줄의 확인 키워드(moneyFlow와 같음)
const ymCell=v=>{const x=String(v??'').match(/(\d{4})[-.\/](\d{1,2})/);return x?`${x[1]}-${x[2].padStart(2,'0')}`:''};
function momShare(){const t=sheet('엄마 분담금');if(!t)return null;const k=col(t,/구분/),m=col(t,/^달/),a=col(t,/금액/);if(k<0||m<0||a<0)return null;
  const R=t.rows.map(r=>({k:String(r[k]??'').trim(),ym:ymCell(r[m]),amt:num(r[a])*1e4})).filter(x=>x.ym),of=n=>R.filter(x=>x.k===n&&!isNaN(x.amt)).sort((a,b)=>a.ym<b.ym?-1:1);
  const due=of('약속'),past=of('지난 합계').pop(),hand=of('받은 돈'),from=R.find(x=>x.k==='통장 기록')?.ym,L=bankLog();if(!due.length)return null;
  const isM=n=>/엄마|어머니/.test(n),f=fixed().find(f=>f.kind==='수입'&&isM(f.name)&&f.chk),inR=f?parseRule(f.chk,true).alts.map(o=>({...o,no:o.no.filter(n=>n!=='대출')})):[];
  const p=sheet('적립 계산'),pk=p?col(p,/구분/):-1,pn=p?col(p,/항목/):-1,pc=p?col(p,/확인 키워드/):-1,outR=pc<0?[]:p.rows.filter(r=>String(r[pk]).trim()==='빌려준 돈'&&isM(String(r[pn]))&&String(r[pc]??'').trim()).flatMap(r=>parseRule(r[pc]).alts);
  const log=from&&L?L.rows.map(x=>({...x,ym:ymOf(x.date)})).filter(x=>x.ym>=from):[],now=ymOf(new Date()),nx=y=>{const [a,b]=y.split('-').map(Number);return ymOf(new Date(a,b,1))},sum=r=>r.reduce((t,x)=>t+Math.abs(x.amt),0);
  const rows=[];let left=0;for(let y=due[0].ym,g=null;y<=now;y=nx(y)){const w=due.filter(x=>x.ym<=y).pop().amt;
    if(past&&y<=past.ym){g=g||{from:y,due:0,lent:0,got:past.amt,list:[]};g.due+=w;g.ym=y;if(y===past.ym||y===now){g.left=left=g.due-g.got;rows.push(g)}continue}
    const h=hand.filter(x=>x.ym===y),i=log.filter(x=>x.ym===y&&inR.some(o=>ruleHitX(o,x))).sort((a,b)=>a.date-b.date),l=log.filter(x=>x.ym===y&&outR.some(o=>ruleHitX(o,x))),r={ym:y,due:w,lent:sum(l),got:sum(h)+sum(i),list:i};
    r.left=left=left+r.due+r.lent-r.got;rows.push(r)}
  const T=q=>rows.reduce((t,r)=>t+r[q],0);return {rows,left,due:T('due'),lent:T('lent'),got:T('got'),ex:L&&L.ex}}

// 분류별 예산: 이번 달 예산(고정비·할부 등 뺀 뒤 남는 돈)을 시트 '예산' 탭(과거 평균) 비중대로 나눔. 할부·정기결제는 이미 뺐으니 그 분류 몫에서도 빼고 비중 계산. 1천원 단위, 나머지는 가장 큰 분류에
function catBudgets(free,rec,pots){const pc=new Set((pots||[]).map(p=>p.cat)),bs=budgets().filter(b=>!sepCat(b.cat)&&!pc.has(b.cat)),rc={},w={};for(const r of Object.values(rec||{})){const c=catN(String(r.cat||''));rc[c]=(rc[c]||0)+r.amt}
  // 고정(필수) 분류는 B열 금액 그대로 먼저 주고, 남는 돈만 나머지 분류에 비중대로. 고정 합계가 쓸 수 있는 돈보다 크면 나머지는 0, short에 모자란 금액
  const fx={};for(const b of bs)if(b.fixed)fx[b.cat]=(fx[b.cat]||0)+b.amt;for(const b of bs)if(!b.fixed&&b.cat in fx)fx[b.cat]+=b.amt;for(const c in fx)fx[c]=Math.max(0,fx[c]-(rc[c]||0));const fxSum=Object.values(fx).reduce((a,x)=>a+x,0),fxOut=Object.keys(fx).map(c=>({cat:c,amt:fx[c],fixed:true}));
  for(const b of bs)if(!(b.cat in fx))w[b.cat]=(w[b.cat]||0)+b.amt;const cats=Object.keys(w),base=cats.map(c=>Math.max(0,w[c]-(rc[c]||0))),W=base.reduce((a,x)=>a+x,0),f2=Math.max(0,free||0)-fxSum;
  const fin=o=>{o.fxSum=fxSum;o.short=fxSum>0?Math.max(0,fxSum-Math.max(0,free||0)):0;return o};
  if(!(f2>0)||!(W>0))return fin([...fxOut,...cats.map(c=>({cat:c,amt:0}))]);
  const out=cats.map((c,i)=>({cat:c,amt:Math.floor(f2*base[i]/W/1e3)*1e3}));const rest=f2-out.reduce((a,x)=>a+x.amt,0),mx=out.reduce((a,x)=>x.amt>a.amt?x:a,out[0]);mx.amt+=rest;return fin([...fxOut,...out])}

// ── 숫자 자체 점검: 오래된 값, 서로 안 맞는 숫자를 찾아 경고(자산 탭 맨 위, 홈 배지) ──
function checks(){const out=[],now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()),age=d=>{const x=pd(d);return x?Math.round((t0-x)/864e5):null},md=d=>`${d.getMonth()+1}/${d.getDate()}`;
  const add=(lvl,t,d)=>out.push({lvl,t,d:d||''});
  // 1) 시트를 불러온 지, 뱅샐 기록이 언제까지인지
  const up=Date.parse(data.updated||'');if(!isNaN(up)&&now-up>2*864e5)add('warn','시트를 불러온 지 오래됐어요',`${Math.round((now-up)/864e5)}일 전 값이에요. '새로 불러오기'를 눌러 주세요.`);
  const all=spendRows(),bank=all.filter(x=>!x.live),lastB=bank.reduce((a,x)=>x.ds>a?x.ds:a,'');
  if(lastB&&age(lastB)>3)add('info',`뱅샐 기록은 ${+lastB.slice(5,7)}/${+lastB.slice(8)}까지예요`,`그 뒤 결제는 폰 알림으로만 들어와요. 뱅샐 내보내기를 보내 주면 채워요.`);
  // 2) 카드값: 이번·다음 결제가 명세서인지, 추정인지, 지난 값인지 + 명세서 vs 기록 추정 차이
  const AF=acctFlows(),nx=fixedIn(t0,new Date(AF.end.getFullYear(),AF.end.getMonth(),AF.end.getDate()-1)).filter(f=>f.kind==='지출'&&(f.auto||f.asOf));
  for(const f of nx){const when=`${md(f.date)} ${f.name}`;
    if(f.stale)add('warn',`${when}: ${+f.asOf.slice(5)}월 금액 그대로예요`,`시트 고정지출 탭 ${krw(f.amt)}. ${f.auto?'뱅샐 기록이 이용 기간 끝까지 없거나 지난 명세서와 많이 달라서 추정하지 않았어요. ':''}이번 명세서 금액과 기준월(${ymOf(f.date)})을 넣어 주세요.`);
    else if(f.src==='추정')add('info',`${when}: 명세서 전이라 추정 ${krw(f.amt)}`,`${md(f.est.from)}~${md(f.est.to)} 카드 기록 합${f.plus?` + ${krw(f.plus)}`:''}. 명세서가 나오면 시트에 금액과 기준월(${ymOf(f.date)})을 넣어 주세요.`);
    else if(f.src==='명세서'&&f.est){const d=f.amt-f.est.amt;if(Math.abs(d)>=Math.max(5e4,f.amt*.1))add('info',`${when}: 명세서와 기록이 ${krw(Math.abs(d))} 달라요`,`명세서 ${krw(f.amt)} vs 기록 합 ${krw(f.est.amt)}(${md(f.est.from)}~${md(f.est.to)}). ${d<0?'선결제·취소·다음 달로 넘어간 결제':'할부·연회비·뱅샐에 빠진 결제'} 때문일 수 있어요.`)}}
  bankRows();if(BK.gap>3)add('warn',`지난 지출 탭과 지출 탭 사이 ${BK.gap-1}일이 비어요`,`지난 지출은 ${BK.oldLast}까지, 지출 탭은 ${BK.first}부터예요. 뱅샐 갱신 때 지출 탭에서 지운 1년 넘은 줄을 지난 지출 탭 맨 위에 옮겨 주세요.`);
  // 3) 카드별 기록 공백(평소 자주 쓰던 카드가 최근 기록이 없음)
  const L=lastB?pd(lastB):null;if(L)for(const c of cardRows()){const r=bank.filter(x=>cardHit(c.toks,x.pay,x.ds));if(r.length<10)continue;const last=r.reduce((a,x)=>x.ds>a?x.ds:a,'');const gap=Math.round((L-pd(last))/864e5);
    const n60=r.filter(x=>(L-x.date)/864e5<=60).length,ds=[...new Set(r.map(x=>x.ds))].sort();let mg=0;for(let i=1;i<ds.length;i++)mg=Math.max(mg,(pd(ds[i])-pd(ds[i-1]))/864e5);if(gap>=7&&gap>mg*1.5&&n60>=15)add('warn',`${c.name} 기록이 ${+last.slice(5,7)}/${+last.slice(8)} 뒤로 없어요`,`최근 60일 ${n60}건 쓰던 카드인데 ${gap}일째 비어 있어요. 뱅샐에서 이 카드 연결이 끊겼는지 확인해 주세요. 카드 실적·쓴 돈이 적게 나와요.`)}
  // 4) 순자산·계좌 잔고가 오래됨
  const N=netWorth();if(N){const a=age(N.last[0]);if(a>30)add('warn',`순자산이 ${a}일 전 기록이에요`,`시트 순자산 탭에 새 줄을 넣어 주세요. 은퇴 목표·자산 비중이 이 값으로 계산돼요.`)}
  const bt=sheet('계좌');if(bt){const n=col(bt,/이름/),b=col(bt,/잔고/),d=col(bt,/기준/);const old=bt.rows.filter(r=>r[n]&&!isNaN(num(r[b]))).map(r=>({n:r[n],a:age(r[d])})).filter(x=>x.a==null||x.a>7);if(old.length)add('warn',`계좌 잔고 ${old.length}개가 오래됐어요`,`${old.map(x=>`${x.n} ${x.a==null?'날짜 없음':x.a+'일 전'}`).join(' · ')}. 계좌 탭 잔고로 '채우기' 금액을 계산해요.`)}
  // 5) 목표 '마통' 지금 값 vs 마통 탭
  const O=overdraft();if(O)for(const g of goals()){if(!/마통/.test(g.name))continue;const m=O.list.find(o=>String(g.name).includes(o.name.split(' ')[0]))||null,v=m?m.used:O.used;if(Math.abs(v-g.cu)>=1)add('warn',`목표 '${g.name}'가 마통 탭과 ${man(Math.abs(v-g.cu))} 달라요`,`목표 탭 ${man(g.cu)} vs 마통 탭 ${man(v)}. 목표 '지금' 칸을 마통 탭과 연결해 주세요.`)}
  // 6) 순자산의 빚 vs 마통 탭(빚이 마통보다 작으면 이상)
  if(N&&O){const di=N.head.findIndex(h=>/빚|대출/.test(String(h)));if(di>0){const debt=-num(N.last[di]);if(!isNaN(debt)&&debt+1<O.used)add('warn','순자산의 빚이 마통 사용액보다 작아요',`순자산 ${man(debt)} vs 마통 탭 ${man(O.used)}.`)}}
  // 8) 승인 취소: 마이너스 건이 원래 결제와 짝지어 빠졌는지, 합계가 그대로인지
  {const raw=rawSpend(),rs=raw.reduce((a,x)=>a+x.amt,0),ns=all.reduce((a,x)=>a+x.amt,0),first=raw.reduce((a,x)=>!a||x.ds<a?x.ds:a,'');
   if(Math.abs(rs-EXC.amt+VOID.dupAmt+INST.extra-ns)>=1)add('warn','취소 정리 후 합계가 안 맞아요',`원래 ${krw(rs-EXC.amt)} + 중복 환불 ${krw(VOID.dupAmt)}${INST.extra?` + 할부 남은 회차 ${krw(INST.extra)}`:''} ≠ 정리 후 ${krw(ns)}. 알려 주세요.`);
   if(VOID.dup)add('info',`같은 환불이 두 번 찍힌 ${VOID.dup}건(${krw(VOID.dupAmt)})은 한 번만 쳤어요`,`페이 줄과 카드 줄에 같은 환불이 같이 들어온 경우예요. 승인 후 취소된 ${VOID.pairs}쌍은 내역에서 뺐어요.`);
   const L=VOID.left.filter(x=>first&&(pd(x.ds)-pd(first))/864e5>45),la=L.reduce((a,x)=>a-x.amt,0);
   if(L.length)add('info',`원래 결제를 못 찾은 취소·환불 ${L.length}건(${krw(la)})`,`${L.slice(0,4).map(x=>`${+x.ds.slice(5,7)}/${+x.ds.slice(8)} ${x.memo||x.cat} −${krw(-x.amt)}`).join(' · ')}${L.length>4?' 외':''}. 합계에선 빼고 있어요. 원래 결제가 다른 카드·다른 이름으로 잡혔을 수 있어요.`);
   const lv=raw.filter(x=>x.live&&x.amt>0&&/취소/.test(x.memo));if(lv.length)add('warn',`알림 지출에 '취소'인데 더해진 건 ${lv.length}건`,`${lv.slice(0,3).map(x=>`${x.ds.slice(5)} ${x.memo} ${krw(x.amt)}`).join(' · ')}. 알림 지출 탭에서 금액 앞에 −를 붙여 주세요.`)}
  // 7) 생활비 예산 vs 최근 6개월 실제(끝난 달, 반복 결제 포함 전체)
  const bs=budgets().filter(b=>!sepCat(b.cat)).reduce((a,x)=>a+x.amt,0);if(bs>0){const M=calN(6,-1),tot=M.map(P=>all.filter(x=>x.date>=P.s&&x.date<=P.e&&!sepCat(x.cat)).reduce((a,x)=>a+x.amt,0)),avg=tot.reduce((a,b)=>a+b,0)/6;
    if(avg>0&&Math.abs(bs-avg)/avg>.2)add('info',`생활비 예산 ${krw(bs)} vs 최근 6개월 실제 평균 ${krw(avg)}`,`${M.map((P,i)=>`${P.s.getMonth()+1}월 ${krw(tot[i])}`).join(' · ')}. 적립 가능액은 예산 탭 합계로 계산해요. 차이가 크면 예산 탭을 고쳐 주세요.`)}
  return out}
window.numChecks=()=>{try{return data?checks():null}catch(e){console.error(e);return null}};
function renderChecks(){const box=$('bcheck');if(!box)return;const C=window.numChecks();if(!C){box.innerHTML='';return}
  const w=C.filter(x=>x.lvl==='warn').length;
  box.innerHTML=`<section class="card"><h3>숫자 점검 ${C.length?`<span class="ln-t ${w?'no':'mut'}">${w?`경고 ${w}`:'참고'}${C.length-w&&w?` · 참고 ${C.length-w}`:''}</span>`:'<span class="ln-t ok">이상 없음</span>'}</h3>
   ${C.length?`<ul class="ln-ul">${C.map(x=>`<li><div class="ln-h"><b>${esc(x.t)}</b><span class="ln-t ${x.lvl==='warn'?'no':'mut'}">${x.lvl==='warn'?'확인':'참고'}</span></div>${x.d?`<p class="ln-m">${esc(x.d)}</p>`:''}</li>`).join('')}</ul>`:'<p class="note">카드값, 잔고, 순자산, 목표, 기록 날짜를 서로 맞춰 봤어요.</p>'}</section>`}
function render(){
  document.body.classList.toggle('nodata',!data);
  if(!data){$('bview').hidden=true;window.renderHome&&renderHome();return}
  $('bview').hidden=false;
  try{renderAnalysis()}catch(e){console.error(e)}
  try{renderCardTab()}catch(e){console.error(e)}
  try{window.renderSpendList&&renderSpendList()}catch(e){console.error(e)}
  try{renderFaq()}catch(e){console.error(e)}
  try{renderTax()}catch(e){console.error(e)}
  try{renderChecks()}catch(e){console.error(e)}
  try{window.renderDca&&renderDca();window.renderMySim&&renderMySim();window.zsRedraw&&zsRedraw()}catch(e){console.error(e)}
  const P=period(offset);$('plabel').textContent=P.label;$('pnext').disabled=offset>=0;$('pnow').hidden=offset>=0;
  const all=spendRows(),sp=all.filter(x=>x.date>=P.s&&x.date<=P.e).sort((a,b)=>b.date-a.date||b.row-a.row),bs=budgets();
  const FB=freeBudget(P,sp,all,offset),bsE=FB?catBudgets(FB.free,FB.rec,FB.pots):bs,spent=FB?FB.spent:sp.filter(x=>!sepCat(x.cat)).reduce((a,x)=>a+x.amt,0),budget=FB?FB.free:bs.filter(b=>!sepCat(b.cat)).reduce((a,x)=>a+x.amt,0);
  const today=new Date(),t0=new Date(today.getFullYear(),today.getMonth(),today.getDate());
  const daysAll=Math.round((P.e-P.s)/864e5)+1,daysLeft=offset===0?Math.round((P.e-t0)/864e5)+1:0;
  const spentDays=new Set(sp.map(x=>x.ds)),elapsed=offset===0?Math.round((t0-P.s)/864e5)+1:daysAll;
  const used=(FB?FB.used:sp.filter(x=>!sepCat(x.cat))).slice().sort((a,b)=>b.date-a.date||(b.time||'').localeCompare(a.time||'')||b.row-a.row),sepAll=sp.filter(x=>sepCat(x.cat)).reduce((a,x)=>a+x.amt,0);
  const MF=moneyFlow(P,FB);
  const F=[['key','사용한 금액',krw(spent),budget>0?`예산 ${krw(budget)}의 ${Math.round(spent/budget*100)}%`:FB?`고정비를 빼면 남는 돈이 없어요(${budget<0?'−'+krw(-budget):'0원'})`:'예산 탭을 채우면 비교해요'],
    ['',FB?'남은 돈':'남은 예산',(FB||budget)?(budget-spent<0?'−'+krw(spent-budget):krw(budget-spent)):'–',offset===0&&budget?`${daysLeft}일 남음 · 하루 ${krw(Math.max(0,(budget-spent)/Math.max(1,daysLeft)))}`:''],
    ['','무지출',`${Math.max(0,elapsed-spentDays.size)}일`,`${elapsed}일 중`],
    ['','기록',`${used.length}건`,used.length?`건당 ${krw(spent/used.length)}`:'']].slice(MF?2:0);
  const W='일월화수목금토',usedSet=new Set(used),outRows=sp.filter(x=>!usedSet.has(x)).sort((a,b)=>b.date-a.date||b.row-a.row),allTot=sp.reduce((a,x)=>a+x.amt,0);
  const li=(x,i,k)=>`<li data-${k}="${i}"><span>${esc(x.memo||x.cat)}<small>${x.date.getMonth()+1}/${x.date.getDate()}(${W[x.date.getDay()]})${x.time?' '+x.time:''} · ${esc(x.cat)}${x.pay?' · '+esc(rcPay(x.pay)):''}${instTag(x)}${k==='o'?` · ${tagO(x)}`:''}</small></span><b class="${x.amt<0?'up':''}">${won(x.amt)}</b></li>`;
  const rkU=new Set(Object.keys(FB?.rec||{})),potS=new Set(FB?.potRows||[]),tagO=x=>sepCat(x.cat)?'세금(생활비와 따로)':potS.has(x)?`${esc(x.cat)}(따로 모음)`:recIn(rkU,x)?'할부·정기결제':'고정비';
  const outTot=outRows.reduce((a,x)=>a+x.amt,0),outKinds=[...new Set(outRows.map(x=>tagO(x).replace(/\(.*\)/,'')))].join('·');
  const uList=`<details class="fb uf" id="usedd"><summary>${MF?'생활비':'사용한 금액'} 내역 보기 (${used.length}건)</summary>
      <p class="note">이 달 전체 기록 ${won(allTot)}${outRows.length?` − 빠진 것 ${won(outTot)}(${outRows.length}건)`:''} = ${MF?'생활비':'사용한 금액'} ${won(spent)}</p>
      <ul>${used.map((x,i)=>li(x,i,'u')).join('')}</ul>
      ${outRows.length?`<p class="uf-h">빠진 것 ${krw(outTot)} · ${outKinds}</p><ul>${outRows.map((x,i)=>li(x,i,'o')).join('')}</ul>`:''}
      <p class="note">환불(−)도 그대로 더해요. 내역을 누르면 분류를 바꾸거나 메모를 남길 수 있어요.</p></details>`;
  // 남은 돈 계산 보기: 식 + 쓸 수 있는 돈 줄 + 분류별 예산·쓴 돈·남은 돈 표 + 예산 정한 방법(시트 예산 탭 메모 줄)
  const bsL=bsE.filter(b=>!sepCat(b.cat)),bsum=bsL.reduce((a,x)=>a+x.amt,0),ab={};for(const x of (FB?used:sp))if(!sepCat(x.cat))ab[x.cat]=(ab[x.cat]||0)+x.amt;
  const lr=[...new Set(bsL.map(b=>b.cat)),...Object.keys(ab).filter(c=>!bsL.some(b=>b.cat===c))].map(c=>{const b=bsL.filter(x=>x.cat===c).reduce((a,x)=>a+x.amt,0),u=ab[c]||0;return {c,b,u,l:b-u}}),abT=lr.reduce((a,r)=>a+r.u,0);
  const how=(()=>{const t=sheet('예산');if(!t)return '';const ci=col(t,/분류/),mi=col(t,/메모/);if(mi<0||ci<0)return '';const r=t.rows.find(r=>!String(r[ci]??'').trim()&&String(r[mi]??'').trim());return r?String(r[mi]).trim():''})();
  const sg=v=>v<0?`−${krw(-v)}`:krw(v),left=budget-spent;
  const tm=offset===0?'이번 달':'이 달',leftD=(FB||bsum)?`<details class="fb lt" id="leftd"><summary>${MF?'생활비 예산':FB?'남은 돈':'남은 예산'} 계산 보기</summary>
      <p class="lt-eq">${FB?'예산':'예산 합계'} <b>${won(budget)}</b> − ${MF?'생활비':'사용한 금액'} <b>${won(spent)}</b> = ${MF?'예산에서 남은 돈':FB?'남은 돈':'남은 예산'} <b class="${left<0?'neg':''}">${won(left)}</b></p>
      ${FB?`<p class="uf-h">${tm} 예산 ${sg(FB.free)} = ${MF?'본인 수입(분담금 빼고)':'들어오는 돈'} − 고정비</p><ul>${FB.lines.map(l=>`<li><span>${esc(l[0])}</span><b class="${l[1]>0?'up':''}">${l[1]>0?'+':'−'}${krw(Math.abs(l[1]))}</b></li>`).join('')}</ul>
      <p class="note">${FB.recN?`할부·정기결제·고정비는 여기서 이미 빼서 ${MF?'생활비':"'사용한 금액'"}에서도 빼요(${FB.recN}건 ${krw(FB.recSp)}).`:''}${FB.sepSp>0?` 세금 ${krw(FB.sepSp)}도 생활비와 따로 봐서 빼요.`:''}${(FB.pots||[]).map(p=>` ${esc(p.cat)}는 매달 ${krw(p.amt)}씩 따로 모아요. ${p.months?`지난달까지 ${p.carry<0?`넘게 쓴 ${krw(-p.carry)}을 빼서`:`남은 ${krw(p.carry)}을 더해`} `:''}${tm} 쓸 수 있는 돈 ${krw(Math.max(0,p.avail))}, 쓴 돈 ${krw(p.spent)}(${MF?'생활비':'사용한 금액'}에서 빼요). 안 쓰면 다음 달로 넘어가요.`).join('')} 수입·고정비는 시트 '적립 계산'·'고정지출' 탭, 주식모으기는 '주식모으기' 탭 기준.</p>`:''}
      ${lr.length?`<p class="uf-h">분류별 예산과 ${tm} 쓴 돈</p>${FB?(bsE.short>0?`<p class="note neg">필수(고정) 분류 합계 ${krw(bsE.fxSum)}가 쓸 수 있는 돈 ${krw(Math.max(0,FB.free))}보다 ${krw(bsE.short)} 많아요. 필수는 최근 평균 그대로 두고 나머지 분류는 0원이에요.</p>`:Math.abs(bsum-FB.free)<1?`<p class="note">예산 ${sg(FB.free)}을 시트 '예산' 탭에 정해 둔 분류별 금액 비중대로 나눴어요. 할부·정기결제는 위에서 이미 뺐으니 표에도 안 넣어요.</p>`:`<p class="note">${FB.free>0?'시트 예산 탭에 나눌 비중이 없어서':'고정비를 빼면 남는 돈이 없어서'} 분류별 예산을 나누지 못했어요. 위 ${MF?"'예산에서 남은 돈'":"'남은 돈'"}이 이번 달 기준이에요.</p>`):''}<table class="lt-t"><thead><tr><th>분류</th><th>예산</th><th>쓴 돈</th><th>남은 돈</th></tr></thead><tbody>
      ${lr.map(r=>`<tr><td>${esc(r.c)}</td><td>${r.b?krw(r.b):'–'}</td><td>${krw(r.u)}</td><td class="${r.l<0?'neg':''}">${r.b?sg(r.l):'–'}</td></tr>`).join('')}
      <tr class="sum"><td>합계</td><td>${krw(bsum)}</td><td>${krw(abT)}</td><td class="${bsum-abT<0?'neg':''}">${sg(bsum-abT)}</td></tr></tbody></table>
      ${how?`<p class="note"><b>예산 정한 방법</b> · ${esc(how)}</p>`:''}
      `:''}
    </details>`:'';
  // 맨 위: 받은 돈 − 쓴 돈 = 남은 돈. 줄을 누르면 항목별 계산이 펼쳐짐
  const unit=t=>esc(t).replace(/(\d)(억|만|원|일|건)/g,'$1<em class="u">$2</em>'),dl=a=>[...new Set(a.map(md))].join('·'),stT=x=>x.st==='ok'?`${dl(x.on)} 들어옴`:x.st==='wait'?`${md(x.due)} 예정`:x.st==='late'?`${md(x.due)} 예정이었는데 들어온 기록 없음 · 합계에서 뺌`:'계획 금액(입금 기록으로 확인 못 함)';
  // 만 단위로 보이는 숫자끼리 빼도 맞게(658만 − 653만 = 5만) 큰 글씨는 반올림한 값끼리 뺌. 원 단위 정확한 값은 펼친 계산에
  const subT=x=>x.st==='ok'?(x.n?`${x.n}번 보냄`:`${dl(x.on)} 나감`):x.st==='wait'?`${md(x.due)} 예정`:x.st==='none'?`${md(x.due)} 예정이었는데 나간 기록 없음`:'정해 둔 금액';
  const mfFig=()=>{const r4=v=>Math.round(v/1e4)*1e4,ml=Math.abs(MF.left)>=1e4?r4(MF.got)-r4(MF.spent)-r4(MF.held):MF.left,toD=e=>{const d=e.target.closest('.mom')&&$('momd')||$('flowd');d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})},G=[...new Set(MF.inn.filter(x=>x.st!=='late').map(x=>x.name))].map(n=>{const a=MF.inn.filter(x=>x.name===n&&x.st!=='late'),w=a.find(x=>x.st==='wait');return `<span${/엄마|어머니/.test(n)?' class="mom"':''}>${esc(n)} ${krw(a.reduce((t,x)=>t+x.amt,0))}${w?`(${md(w.due)} 예정)`:a.some(x=>x.st==='plan')?'(계획)':''}</span>`}),late=MF.inn.filter(x=>x.st==='late');
    const c={'생활비':'#f0803c','고정비':'light-dark(#56636f,#8996a3)','할부·정기결제':'var(--l3)','주식 모으기':'#2b72d8','세금':'#a34d2a'},ex=['#17b592','#eda90f','#ec86b4'],ord=o=>({'고정비':0,'할부·정기결제':1,'주식 모으기':2,'생활비':3})[o.name]??2.5;let e=0;
    const bl=budget>0?`생활비 예산 ${krw(budget)}의 <b>${Math.round(spent/budget*100)}%</b> 썼어요${offset===0?` · ${daysLeft}일 남음 · 하루 ${krw(Math.max(0,(budget-spent)/Math.max(1,daysLeft)))}`:''}`:'고정비를 빼면 생활비 예산이 없어요';
    const items=[{c:'light-dark(#c3cad1,#46505b)',v:MF.got,n:'받은 돈',s:G.join(', '),t:'+'+krw(MF.got),tap:toD},
      ...MF.out.slice().sort((a,b)=>ord(a)-ord(b)).map(o=>{const b=o.name==='생활비',N=[...(o.sub||[])].sort((x,y)=>y.amt-x.amt);return {c:c[o.name]||ex[e++%3],v:o.amt,n:esc(o.name),s:b&&budget>0?`예산 ${krw(budget)}의 ${Math.round(spent/budget*100)}%`:N.map(x=>`${esc(x.name)} ${krw(x.amt)}`).join(', '),t:(o.amt<0?'+':'−')+krw(Math.abs(o.amt)),tap:toD}}),
      ...MF.hold.map(h=>({c:ex[e++%3],v:h.amt,n:esc(h.name),s:`예산 ${krw(h.bud)} 중 ${krw(h.used)} 씀`,t:'−'+krw(h.amt),tap:toD})),
      {c:'var(--q)',v:MF.left,n:MF.left<0?'모자란 돈':'남은 돈',s:`${krw(MF.got)} − ${krw(MF.spent)}${MF.held?` − ${krw(MF.held)}`:''}`,t:`<i class="${MF.left<0?'up':''}">${krw(ml)}</i>`,tap:toD}];
    return {hd:[`${tm} 남은 돈`,`<span class="${MF.left<0?'up':''}">${unit(krw(ml))}</span>`],nt:`받은 돈 <b>${krw(MF.got)}</b> − 쓴 돈 <b>${krw(MF.spent)}</b>${MF.hold.map(h=>` − ${esc(h.name)} <b>${krw(h.amt)}</b>`).join('')}${late.map(x=>`<br><span class="neg">${esc(x.name)} ${krw(x.amt)} ${offset===0?'아직 ':''}안 들어옴</span>`).join('')}`,fig:'flow',items,bl}};
  const mfTop=()=>`<div class="mf-x"><p class="mf-b">${MG.bl}</p>${MS?momD():''}${stkD()}</div>`,MG=MF?mfFig():null;
  const flowD=()=>`<details class="fb lt" id="flowd"><summary>받은 돈 − 쓴 돈 계산 보기</summary>
      <p class="lt-eq">받은 돈 <b>${won(MF.got)}</b> − 쓴 돈 <b>${won(MF.spent)}</b>${MF.hold.map(h=>` − ${esc(h.name)} <b>${won(h.amt)}</b>`).join('')} = 남은 돈 <b class="${MF.left<0?'neg':''}">${won(MF.left)}</b></p>
      <p class="uf-h">받은 돈</p><ul>${MF.inn.map(x=>`<li><span>${esc(x.name)}<small class="${x.st==='late'?'neg':''}">${stT(x)}</small></span><b>${won(x.amt)}</b></li>`).join('')}</ul>
      <p class="uf-h">쓴 돈</p><ul>${MF.out.map(o=>`<li><span>${esc(o.name)}</span><b>${won(o.amt)}</b></li>${(o.sub||[]).map(x=>`<li class="sub"><span>${esc(x.name)}<small class="${x.st==='none'?'neg':''}">${subT(x)}</small></span><b>${won(x.amt)}</b></li>`).join('')}`).join('')}</ul>
      ${MF.hold.length?`<p class="uf-h">미리 빼 둔 예산</p><ul>${MF.hold.map(h=>`<li><span>${esc(h.name)}<small>예산 ${krw(h.bud)} 중 ${krw(h.used)} 씀</small></span><b>${won(h.amt)}</b></li>`).join('')}</ul>`:''}
      <p class="note">고정비와 주식은 통장에서 실제 나간 기록으로 계산해요.${offset===0?' 이번 달에 아직 안 나간 것은 예정 금액으로 넣었어요.':''} '정해 둔 금액'은 입출금 기록으로 확인하지 못한 것이에요. 생활비는 카드·계좌 지출 기록이라 카드값은 따로 더하지 않아요.</p></details>`;
  // 엄마 분담금 남은 잔액: 어느 달을 보고 있어도 오늘 기준. 줄을 누르거나 받은 돈의 '엄마 분담금'을 누르면 달마다 표가 펼쳐짐
  const MS=momShare(),ymT=y=>`${y.slice(2,4)}년 ${+y.slice(5)}월`,momD=()=>`<details class="fb lt" id="momd"><summary><span>엄마 분담금 ${MS.left<0?'더 받은 돈':'남은 잔액'}</span><b>${krw(Math.abs(MS.left))}</b></summary>
      <p class="lt-eq">받기로 한 돈 <b>${krw(MS.due)}</b>${MS.lent?` + 빌려준 돈 <b>${krw(MS.lent)}</b>`:''} − 받은 돈 <b>${krw(MS.got)}</b> = <b>${sg(MS.left)}</b></p>
      <table class="lt-t"><thead><tr><th>달</th><th>받기로 한 돈</th><th>받은 돈</th><th>남은 잔액</th></tr></thead><tbody>
      ${MS.rows.slice().reverse().map(r=>`<tr><td>${r.from?`${ymT(r.from)}~${r.from.slice(0,4)===r.ym.slice(0,4)?+r.ym.slice(5)+'월':ymT(r.ym)}`:ymT(r.ym)}</td><td>${krw(r.due)}${r.lent?`<small>+ 빌려준 ${krw(r.lent)}</small>`:''}</td><td>${r.got?krw(r.got):'–'}${r.list.length?`<small>${dl(r.list.map(x=>x.date))}</small>`:''}</td><td>${sg(r.left)}</td></tr>`).join('')}</tbody></table>
      <p class="note">이번 달 몫까지 넣은 금액이에요.${MS.ex?` 받은 돈은 ${md(MS.ex)}까지의 통장 기록이에요.`:''}${MS.rows[0]?.from?` ${ymT(MS.rows[0].from)}~${ymT(MS.rows[0].ym)}에 받은 돈은 통장 기록이 없어 거꾸로 계산한 합계예요.`:''} 약속 금액은 시트 '엄마 분담금' 탭에서 바꿔요.</p></details>`;
  const stkD=()=>`<details class="fb lt" id="stkd" hidden></details>`;
  const skOpen=$('stkd')?.open,mdOpen=$('momd')?.open,udOld=$('usedd'),fdOpen=$('flowd')?.open,udOpen=udOld?.open,udY=window.scrollY;const ldOpen=$('leftd')?.open;
  $('bsum').innerHTML=(MF?mfTop():'')+F.map(f=>`<div class="fig ${f[0]}"><span>${f[1]}</span><b>${esc(f[2]).replace(/(\d)(억|만|원|일|건)/g,'$1<em class="u">$2</em>')}</b><small>${f[3]}</small></div>`).join('')+(MF?flowD():(MS?momD():'')+stkD())+uList
    +leftD;
  if(MF){const fd=$('flowd');if(fdOpen)fd.open=true}
  Fig.put($('bflow'),'flow',MG)
  if(mdOpen&&$('momd'))$('momd').open=true;
  if(skOpen)$('stkd').open=true;renderStk();
  {const ud=$('usedd');if(ud){if(udOpen){ud.open=true;window.scrollTo(0,udY)}ud.querySelectorAll('li[data-u]').forEach(li=>li.onclick=()=>openRecat(used[+li.dataset.u]));ud.querySelectorAll('li[data-o]').forEach(li=>li.onclick=()=>openRecat(outRows[+li.dataset.o]));
    const kf=$('bsum').querySelector('.fig.key');if(kf){kf.classList.add('tap');kf.onclick=()=>{ud.open=true;ud.scrollIntoView({behavior:'smooth',block:'start'})}}}
    {const ld=$('leftd'),lf=MF?null:$('bsum').querySelectorAll('.fig')[1];if(ld&&ldOpen)ld.open=true;if(ld&&lf){lf.classList.add('tap');lf.onclick=()=>{ld.open=true;ld.scrollIntoView({behavior:'smooth',block:'start'})}}}}
  const by={};for(const x of (FB?[...used,...FB.potRows,...sp.filter(x=>sepCat(x.cat))]:sp))by[x.cat]=(by[x.cat]||0)+x.amt;
  const cH=[...new Set([...bsE.map(b=>b.cat),...(FB?FB.pots:[]).map(p=>p.cat)])],cats=[...cH,...Object.keys(by).filter(c=>!cH.includes(c))].sort((a,b)=>sepCat(a)-sepCat(b));
  const pace=offset===0?elapsed/daysAll:1;
  const cc=catColor(all),TB=bsE.filter(b=>!sepCat(b.cat)).reduce((a,x)=>a+x.amt,0),bI=cats.map(c=>{const u=by[c]||0,pt=FB&&(FB.pots||[]).find(p=>p.cat===c),sep=sepCat(c),b=pt?Math.max(0,pt.avail):sep?0:bsE.filter(x=>x.cat===c).reduce((a,x)=>a+x.amt,0);if(sep&&!u)return null;
    const r=b?u/b:u>0?1.01:0,o=b?u-b:0,s=sep?'생활비와 따로':pt?`따로 모음 · 매달 ${krw(pt.amt)}${pt.carry?` · 이월 ${pt.carry<0?'−'+krw(-pt.carry):'+'+krw(pt.carry)}`:''}${o>0?` · <span class="up">${krw(o)} 넘음</span>`:''}`:!b?'예산 없음':o>0?`<span class="up">${krw(o)} 넘음</span>`:`${krw(-o)} 남음${r>pace+.1?' · 조금 빨라요':''}`;
    return {c:cc(c),v:sep||pt?0:u,n:esc(c),s,t:krw(u),u:b?`예산 ${krw(b)}`:'',p:sep?0:Math.min(100,r*100)}}).filter(Boolean),bS=cats.filter(c=>!sepCat(c)&&!(FB&&(FB.pots||[]).some(p=>p.cat===c))).reduce((a,c)=>a+(by[c]||0),0);
  Fig.put($('bcats'),'cats',{fig:'band',head:1,n:'분류별 예산',s:`${krw(bS)}${TB>0?` / ${krw(TB)}`:' 씀'}`,max:TB,items:bI});
  $('bcats').insertAdjacentHTML('beforeend',FB&&bsE.short>0?`<p class="note neg">필수 분류만으로 ${krw(bsE.short)} 모자라요(필수 ${krw(bsE.fxSum)} · 쓸 수 있는 돈 ${krw(Math.max(0,FB.free))}).</p>`:cats.length?'':'<p class="note">시트 \'예산\' 탭에 분류와 월 예산을 넣어 주세요.</p>');
  const fx=fixedIn(P.s,P.e),inc=fx.filter(f=>f.kind==='수입').reduce((a,f)=>a+f.amt,0),out=fx.filter(f=>f.kind==='지출').reduce((a,f)=>a+f.amt,0);
  const PC=paidCheck(fx,P.s,P.e);
  const dn=Math.round((P.e-P.s)/864e5)+1,dl0=Array.from({length:dn},(_,i)=>{const d=new Date(P.s.getFullYear(),P.s.getMonth(),P.s.getDate()+i).getDate();return i===0||(d%5===0&&i>2)?String(d):''}),okF=f=>PC.on?!!(f.st&&f.st.k==='done'):f.date<t0,rest=fx.filter(f=>!okF(f));
  Fig.put($('bfixed'),'fixed',{fig:'days',head:1,n:`${offset===0?'이번 달':P.label} 결제 일정`,s:fx.length?`${fx.length}건${offset===0?` · 남은 것 ${rest.length}건`:''} · +${krw(inc)} / −${krw(out)}`:'',days:dl0,items:fx.map((f,i)=>{const cl=paidCls(f,PC.on,t0),up=f.kind==='수입';
    return {c:cl==='late'?'var(--warn)':cl==='past'?`color-mix(in srgb,${up?'var(--q)':'var(--g3)'} 45%,var(--bg))`:up?'var(--q)':f.kind==='이체'?'var(--g3)':'light-dark(#56636f,#8996a3)',v:f.amt,at:Math.max(0,Math.min(dn-1,Math.round((new Date(f.date.getFullYear(),f.date.getMonth(),f.date.getDate())-P.s)/864e5))),k:i+f.name,cls:cl,n:esc(f.name),s:`${md(f.date)} · ${esc(f.acct)}${srcTag(f)}`,tag:paidTag(f,PC.on),t:`<i class="${up?'up':''}">${up?'+':f.kind==='이체'?'↔':'−'}${krw(f.amt)}</i>`}})});
  $('bfixed').insertAdjacentHTML('beforeend',fx.length?(PC.on?(PC.ex&&fx.some(f=>f.st)?`<p class="note">✓는 시트 '입출금' 탭(뱅샐 ${md(PC.ex)} 내보내기)에 실제 기록이 있을 때만 붙어요. 주말·공휴일이면 다음 영업일까지 기다리고, 월급은 직전 평일로 봐요.</p>`:''):`<p class="note">시트에 '입출금' 탭과 고정지출 '확인 키워드' 열을 두면 실제로 들어오고 나간 것만 ✓로 보여요.</p>`):'<p class="note">시트 \'고정지출\' 탭을 채우면 결제 일정이 보여요.</p>');
  const top8=sp.slice(0,8);$('bspend').innerHTML=sp.length?top8.map((x,i)=>`<li data-i="${i}" class="tap"><span class="d">${x.date.getMonth()+1}/${x.date.getDate()}</span><span class="n">${esc(x.memo||x.cat)}<small>${esc(x.cat)}${sideTag(x)?' · '+sideTag(x):''}${x.pay?' · '+esc(x.pay):''}${instTag(x)}</small>${noteText(x)?`<small class="sl-note">${esc(noteText(x))}</small>`:''}</span><b>${won(x.amt)}</b></li>`).join(''):'<li class="note">이 기간 지출 기록이 없어요. 뱅크샐러드 내보내기 파일을 올려 주시면 시트에 채워 넣어요.</li>';
  $('bspend').querySelectorAll('li[data-i]').forEach(li=>li.onclick=()=>openRecat(top8[+li.dataset.i]));
  const N=netWorth();
  if(N){const parts=N.head.map((h,i)=>({h,i,v:num(N.last[i])})).filter(o=>o.i>0&&o.i!==N.ni&&!isNaN(o.v));
    const pos=parts.filter(o=>o.v>0).sort((a,b)=>a.v-b.v),neg=parts.filter(o=>o.v<0),tot=pos.reduce((a,o)=>a+o.v,0),debt=neg.reduce((a,o)=>a-o.v,0),pal=['--q','--l2','--l3','--g1','--g2','--g3'],day=x=>String(x).slice(0,10);
    // 쌓인 기둥: 작은 것이 위, 큰 것이 아래. 빚은 기둥에 넣지 않고 줄로만
    const was=o=>{const p=N.prev?num(N.prev[o.i]):NaN;return isNaN(p)?'':Math.abs(o.v-p)<.5?`직전(${esc(day(N.prev[0]).slice(5).replace('-','/'))}) ${man(p)}과 같아요`:`직전(${esc(day(N.prev[0]).slice(5).replace('-','/'))}) ${man(p)}보다 ${o.v-p>0?'+':'−'}${man(Math.abs(o.v-p))}`},col=o=>`var(${pal[parts.filter(x=>x.v>0).indexOf(o)%pal.length]})`;
    Fig.put($('bnwf'),'nw',{hd:['순자산',man(N.val).replace(/(\d)(억|만|원)/g,'$1<em class="u">$2</em>')],nt:`${N.diff!=null?`직전 기록보다 <b>${N.diff>=0?'+':'−'}${man(Math.abs(N.diff))}</b> · `:''}${esc(day(N.last[0]))} 기록${debt?`<br>가진 것 ${man(tot)} − 빚 ${man(debt)}`:''}`,fig:'pile',
      items:[...pos.map(o=>({c:col(o),v:o.v,n:esc(o.h),s:was(o),t:man(o.v),u:`${o.v/tot<.005?'1% 미만':Math.round(o.v/tot*100)+'%'}`,tap:/투자|주식/.test(o.h)?()=>{invGo('hold');location.hash='invest'}:null})),...neg.map(o=>({c:'var(--g3)',v:0,n:esc(o.h),s:['갚을 돈',was(o)].filter(Boolean).join(' · '),t:man(o.v)}))]});
    $('bnw').innerHTML='<div class="chart" id="nwc"></div>';
    line($('nwc'),N.rows.map(r=>[String(r[0]).slice(0,10),num(r[N.ni])]),man);
  }else{Fig.put($('bnwf'));$('bnw').innerHTML='<p class="note">시트 \'순자산\' 탭이 없어요.</p>'}
  const G=goals();
  if(G.length)Fig.put($('bgoal'),'goals',{fig:'mini',head:1,w:G.reduce((a,g)=>a+g.p,0)/G.length,n:'목표',s:G.slice(0,3).map(g=>`${esc(g.name)} ${Math.round(g.p*100)}%`).join(' · '),items:G.map((g,i)=>({c:`var(${['--q','--l2','--l3','--g1','--g2','--g3'][i%6]})`,v:g.p,k:i+g.name,n:esc(g.name),s:`${man(g.cu)} → ${man(g.go)}${g.due?` · ${esc(String(g.due).slice(0,10))}`:''}`,t:`${Math.round(g.p*100)}%`}))});
  else{Fig.put($('bgoal'));$('bgoal').innerHTML='<p class="note">시트 \'목표\' 탭을 채우면 보여요.</p>'}
  const M=sheet('월별 생활비');
  if(M){const ys=M.head.slice(1),cs=['--mut','--l2','--q'];
    // 시트에 숫자가 없는 지난달은 지출 탭으로 앱이 채움(흐린 막대, 카드값 보정 전). 열 이름의 연도 + 행의 'N월'로 달을 찾고, '제외' 열은 육아·출산 분류를 뺌. 지출 탭 첫 달(중간부터일 수 있음)과 이번 달은 안 채움
    const T0=new Date(),curYM=`${T0.getFullYear()}-${String(T0.getMonth()+1).padStart(2,'0')}`,SRW=spendRows(),firstYM=SRW.reduce((a,x)=>!a||x.ds<a?x.ds:a,'').slice(0,7);
    const autoV=(h,lab)=>{const y=String(h).match(/(20\d\d)/),mo=String(lab).match(/(\d{1,2})\s*월/);if(!y||!mo||!firstYM)return NaN;const ym=`${y[1]}-${mo[1].padStart(2,'0')}`;if(ym>=curYM||ym<=firstYM)return NaN;
      const noKid=/제외/.test(String(h));let s=0,n=0;for(const x of SRW)if(x.ds.slice(0,7)===ym&&!sepCat(x.cat)&&!(noKid&&/육아|출산/.test(x.cat))){s+=x.amt;n++}return n?Math.round(s/1e4):NaN};
    const ser=ys.map((y,k)=>{const a=[],v=M.rows.map((r,i)=>{const s=num(r[k+1]);if(!isNaN(s))return s;const e=autoV(y,r[0]);if(!isNaN(e))a[i]=true;return e});return {c:cs[k%3],v,a}});
    const auto=ser.some(s=>s.a.some(Boolean));
    $('bmonthly').innerHTML=`<div class="leg">${ys.map((y,k)=>`<span><i style="background:var(${cs[k%3]})"></i>${esc(y)}</span>`).join('')}</div><div class="chart" id="mc"></div>${auto?`<p class="note">흐린 막대는 시트에 숫자가 없어 앱이 지출 탭으로 계산한 달이에요(카드값 보정 전): ${M.rows.map((r,i)=>ser.some(s=>s.a[i])?esc(String(r[0])):'').filter(Boolean).join(', ')}. 시트에 숫자를 넣으면 그 숫자로 바뀌어요.</p>`:''}`;
    bars($('mc'),M.rows.map(r=>String(r[0])),ser)}
  else $('bmonthly').innerHTML='';
  const known=['주식 월말 잔액','주식 판 돈','엄마 분담금','지난 입출금','할부','내역 메모','자동 분류','빼는 결제','사용처 추천','_메모','대출 우대조건','분류 변경','카드 실적','알림 지출','보유 기록','주식모으기','_월별 계획','예산','지출','고정지출','목표','순자산','월별 생활비','보유','마통','금리특약','계좌','적립 계산','연말정산','입출금','휴일','지난 지출'];
  $('bextra').innerHTML=(data.sheets||[]).filter(s=>!known.includes(s.name)).map(s=>{const v=(s.values||[]).filter(r=>r.some(c=>c!==''));if(!v.length)return '';
    return `<h2>${esc(s.name)}</h2><div class="scroll"><table><thead><tr>${v[0].map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${v.slice(1).map(r=>`<tr>${v[0].map((_,i)=>`<td>${i&&!isNaN(num(r[i]))?num(r[i]).toLocaleString('ko-KR'):esc(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}).join('');
  window.renderHome&&renderHome();window.renderHold&&renderHold();try{window.renderSell&&renderSell()}catch(e){}
}

function line(box,pts,fmt){
  pts=pts.filter(p=>!isNaN(p[1]));if(pts.length<2){box.innerHTML='';return}
  const W=box.clientWidth||340,H=Math.max(180,Math.min(260,W*.45)),m={l:64,r:14,t:12,b:26};
  const vs=pts.map(p=>p[1]);let lo=Math.min(...vs),hi=Math.max(...vs);const pad=(hi-lo)*.15||Math.abs(hi)*.05||1;lo-=pad;hi+=pad;
  const fx=i=>m.l+i/(pts.length-1)*(W-m.l-m.r),fy=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b);
  let g='';for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,y=fy(v);g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="${css('--line')}"/><text x="${m.l-6}" y="${y+4}" text-anchor="end">${fmt(v)}</text>`}
  const ev=Math.ceil(pts.length/4);pts.forEach((p,i)=>{if(i%ev===0||i===pts.length-1)g+=`<text x="${fx(i)}" y="${H-6}" text-anchor="${i===pts.length-1?'end':i===0?'start':'middle'}">${esc(p[0].slice(2))}</text>`});
  g+=`<path d="${pts.map((p,i)=>(i?'L':'M')+fx(i).toFixed(1)+' '+fy(p[1]).toFixed(1)).join('')}" fill="none" stroke="${css('--q')}" stroke-width="2.4"/>`;
  g+=pts.map((p,i)=>`<circle cx="${fx(i)}" cy="${fy(p[1])}" r="3.5" fill="${css('--q')}"><title>${esc(p[0])} ${fmt(p[1])}</title></circle>`).join('');
  box.innerHTML=`<svg height="${H}">${g}</svg>`;
}
function bars(box,labels,series){
  const W=box.clientWidth||340,H=Math.max(200,Math.min(280,W*.5)),m={l:44,r:8,t:10,b:24};
  const mx=Math.max(...series.flatMap(s=>s.v.filter(v=>!isNaN(v))),1),n=labels.length,gw=(W-m.l-m.r)/n,bw=Math.min(14,gw/(series.length+1));
  const fy=v=>H-m.b-v/mx*(H-m.t-m.b);let g='';
  for(let k=0;k<=3;k++){const v=mx*k/3,y=fy(v);g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="${css('--line')}"/><text x="${m.l-6}" y="${y+4}" text-anchor="end">${Math.round(v).toLocaleString('ko-KR')}</text>`}
  labels.forEach((l,i)=>{const x0=m.l+gw*i+gw/2-bw*series.length/2;series.forEach((s,k)=>{const v=s.v[i];if(isNaN(v))return;g+=`<rect x="${x0+k*bw}" y="${fy(v)}" width="${bw-1}" height="${H-m.b-fy(v)}" rx="2" fill="${css(s.c)}"${s.a&&s.a[i]?' fill-opacity=".4"':''}><title>${esc(l)} ${v.toLocaleString('ko-KR')}만${s.a&&s.a[i]?' (앱 계산)':''}</title></rect>`});
    g+=`<text x="${m.l+gw*i+gw/2}" y="${H-6}" text-anchor="middle">${esc(l.replace('월',''))}</text>`});
  box.innerHTML=`<svg height="${H}">${g}</svg><p class="note">단위 만원</p>`;
}

// 설정(설정 화면)
let loaded=false;
$('bsave').onclick=async()=>{const url=$('burl').value.trim(),key=$('bkey').value.trim();
  if(!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)){setStatus('주소는 https://script.google.com/ 으로 시작해야 해요.',true);return}
  if(!key){setStatus('키를 넣어 주세요.',true);return}
  localStorage.setItem(LS.url,url);localStorage.setItem(LS.key,key);loaded=true;await load(true);
  if(data&&!$('sst').classList.contains('err'))setStatus('연결됐어요. '+$('sst').textContent)};
$('bshow').onclick=()=>{const i=$('bkey');i.type=i.type==='password'?'text':'password';$('bshow').textContent=i.type==='password'?'보기':'숨기기'};
$('bedit').onclick=()=>{location.hash='#settings'};
window.openSettings=()=>{$('burl').value=localStorage.getItem(LS.url)||'';$('bkey').value=localStorage.getItem(LS.key)||'';$('bkey').type='password';$('bshow').textContent='보기';$('bstart').value=startDay();
  if(!localStorage.getItem(LS.url))setStatus('아직 연결하지 않았어요.');else if(!$('sst').textContent)setStatus($('bst').textContent,$('bst').classList.contains('err'))};
$('bstart').onchange=e=>{const v=Math.min(28,Math.max(1,+e.target.value||1));e.target.value=v;localStorage.setItem(LS.start,v);offset=0;render()};
$('bforget').onclick=()=>{if(!confirm('이 기기에 저장된 연결 정보와 가계부를 지울까요? 시트는 그대로예요.'))return;[...Object.values(LS),RCK,NTK,'an.view','an.range','retire','bought','bt','strat.sel','inv.sub'].forEach(k=>localStorage.removeItem(k));location.replace('#settings');location.reload()};
$('breload').onclick=()=>load(true).then(()=>window.renderHome&&renderHome());
$('sl-q').oninput=e=>{SL.q=e.target.value;SL.n=150;renderSpendList()};$('sl-m').onchange=e=>{SL.m=e.target.value;SL.n=150;renderSpendList()};$('sl-c').onchange=e=>{SL.cat=e.target.value;SL.n=150;renderSpendList()};
$('pnow').onclick=()=>{offset=0;render()};$('pprev').onclick=()=>{offset--;render()};$('pnext').onclick=()=>{if(offset<0){offset++;render()}};

// 설정 링크(#budget?u=…&k=…): 이 기기에 저장하고 주소창에서 지움. # 뒤는 서버로 안 감
{const h=location.hash,i=h.indexOf('?');if(h.startsWith('#budget')&&i>0){const q=new URLSearchParams(h.slice(i+1));
  if(q.get('u'))localStorage.setItem(LS.url,q.get('u'));if(q.get('k'))localStorage.setItem(LS.key,q.get('k'));
  history.replaceState(null,'',location.pathname+'#budget')}}
{const c=localStorage.getItem(LS.cache);if(c)try{data=JSON.parse(c)}catch(e){}}
// 눌러서 들어오면 다시 그림. 가계부 안에서 밀어 넘긴 때는 들어올 때 그려 둔 그대로라 다시 그리지 않음(멈칫하던 원인). 다른 탭에서 '내역'으로 바로 들어와 아직 안 그렸거나 날짜가 바뀌었으면 움직임이 끝난 뒤 그림
let inDay='',inT=0;const inDraw=()=>{inDay=new Date().toDateString();render()};
addEventListener('hashchange',()=>{clearTimeout(inT);if(!/^#(budget|spend|analysis)/.test(location.hash))inDay=''});
window.openBudget=()=>{if(!loaded){loaded=true;load();return}if(!window.swiped)return inDraw();
  if(inDay!==new Date().toDateString()){const go=()=>{inT=setTimeout(()=>window.swiping&&swiping()?go():inDraw(),400)};go()}};
document.body.classList.toggle('nodata',!data);
if(localStorage.getItem(LS.url)&&localStorage.getItem(LS.key)){loaded=true;load()}else conn('off');
$('conn').onclick=()=>{if(connSt==='off'){location.hash='#settings';return}if(connSt!=='load'){loaded=true;load(true).then(()=>window.renderHome&&renderHome())}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;conn(connSt);
  // 앱을 다시 켰을 때 5분 넘었으면 뒤에서 조용히 새로 받기(화면은 받아 둔 값 그대로 보여 줌)
  if(loaded&&connSt!=='load'&&connSt!=='off'&&Date.now()-(+localStorage.getItem(AT)||0)>=FRESH_MS)load().then(()=>window.renderHome&&renderHome())});
addEventListener('market',()=>{window.renderHold&&renderHold();try{window.renderMySim&&renderMySim()}catch(e){console.error(e)};window.renderHome&&renderHome()});
}

// 설정 > 앱 버전: 이 폰 버전(서비스 워커)과 서버의 최신 버전(sw.js) 비교. 버튼은 같으면 '최신 버전 확인'(다시 비교만), 서버가 더 높으면 '새 버전 업데이트'(받아서 새로 고침)
const vNum=v=>{const m=String(v||'').match(/v(\d+)/);return m?+m[1]:0};
let VER_NEW=false;
async function verCheck(wait=0){const $=i=>document.getElementById(i),cur=$('ver-cur'),nw=$('ver-new'),msg=$('ver-msg'),b=$('ver-up');if(!cur)return;
  const sw=navigator.serviceWorker;
  const mine=new Promise(ok=>{if(!sw||!sw.controller)return ok(0);const end=v=>{sw.removeEventListener('message',f);ok(v)},f=e=>{if(e.data&&e.data.ver)end(vNum(e.data.ver))};sw.addEventListener('message',f);sw.controller.postMessage('ver');setTimeout(()=>end(0),3000)}).then(C=>{cur.textContent=C?'v'+C:'알 수 없음';return C});
  const latest=fetch('sw.js?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():Promise.reject()).then(t=>{const N=vNum((t.match(/const V='([^']+)'/)||[])[1]);nw.textContent=N?'v'+N:'알 수 없음';return N}).catch(()=>{nw.textContent='못 불러옴';return 0});
  const [C,N]=await Promise.all([mine,latest,new Promise(r=>setTimeout(r,wait))]);
  VER_NEW=!!(C&&N&&C<N);b.textContent=VER_NEW?'새 버전 업데이트':'최신 버전 확인';msg.classList.toggle('on',VER_NEW);
  msg.textContent=VER_NEW?`새 버전(v${N})이 있어요. '새 버전 업데이트'를 눌러 주세요.`:C&&N?'최신 버전이에요.':'버전을 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}
async function verTap(){if(VER_NEW)return verUpdate();
  const b=document.getElementById('ver-up');b.disabled=true;b.textContent='확인 중…';document.getElementById('ver-msg').textContent='';
  try{await verCheck(400)}finally{b.disabled=false}}
async function verUpdate(){const b=document.getElementById('ver-up');b.disabled=true;b.textContent='받는 중…';
  // 새 버전 설치가 끝난 뒤에 새로 고침(먼저 새로 고치면 옛 버전이 그대로 남을 때가 있음). 설치할 게 없거나 15초가 넘으면 캐시를 비우고 새로 고침
  try{const r=await navigator.serviceWorker.getRegistration();let ok=false;
    if(r){const was=r.active;await r.update();const w=r.installing||r.waiting;
      ok=w?await new Promise(res=>{const f=()=>{if(w.state==='activated')res(true);if(w.state==='redundant')res(false)};w.addEventListener('statechange',f);f();setTimeout(()=>res(false),15000)}):r.active!==was;
      if(w&&!ok){b.disabled=false;b.textContent='새 버전 업데이트';document.getElementById('ver-msg').textContent='새 버전을 다 받지 못했어요. 잠시 뒤 다시 눌러 주세요.';return}}
    if(!ok){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}}catch(e){}
  location.reload()}
if(document.getElementById('ver-up'))document.getElementById('ver-up').onclick=verTap;
const _os=window.openSettings;window.openSettings=(...a)=>{const r=_os&&_os(...a);verCheck();return r};
