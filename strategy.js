// 그림(홈·가계부·투자·자산 탭): 도넛·고리·돈 띠·쌓인 기둥 아래에 항목 목록을 바로 보여 줌. 펼치기·접기는 카드 탭에만 씀(사용자 12/28)
// 쓰는 법: Fig.put(상자, 이름, {fig, items, ...}). 목록의 색 점이 그림의 색 설명
// 조각(item): c 색 · v 크기 · n 이름 · s 작은 글자 · t 오른쪽 값 · u 값 아래 · p 막대 길이%(band) · d 줄 아래 설명(HTML) · more 누르면 나오는 내역(HTML, 분석 분류) · tap 누르면 할 일 · k 줄 이름
// n·s·t·u·d·more는 HTML로 그대로 들어가므로 부르는 쪽에서 esc를 거쳐야 함
{
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const attr=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 아주 작은 조각도 보이게 최소 몫을 줌(0은 0 그대로). 글자는 실제 값
const share=(I,min)=>{const T=I.reduce((a,x)=>a+Math.max(0,x.v),0);if(!(T>0))return I.map(()=>0);const q=I.map(x=>x.v>0?Math.max(min,x.v/T):0),S=q.reduce((a,b)=>a+b,0);return q.map(v=>v/S)};
const sum=I=>I.reduce((a,x)=>a+Math.max(0,x.v),0),seg=(x,pc)=>x.v>0?`<i style="width:${pc.toFixed(2)}%;background:${x.c}"></i>`:'';
const ring=(r,w,c,from,len)=>`<circle cx="92" cy="92" r="${r}" fill="none" pathLength="100" style="stroke:${c}" stroke-width="${w}"${len>=99.99?'':` stroke-dasharray="${len.toFixed(2)} 100" stroke-dashoffset="${(-from).toFixed(2)}"`} transform="rotate(-90 92 92)"/>`;
const DRAW={
 donut(s){let f=0;const q=share(s.items,.014),g=q.filter(Boolean).length>1?.5:0;return `<div class="fg-c"><svg viewBox="0 0 184 184" width="184" height="184">${s.items.map((x,i)=>{const L=q[i]*100,o=L?ring(74,32,x.c,f,g?Math.max(.4,L-g):100):'';f+=L;return o}).join('')}</svg><span class="fg-mid">${s.mid[0]}<b${String(s.mid[1]).length>7?' class="sm"':''}>${s.mid[1]}</b></span></div>`},
 rings(s){const I=s.items.slice(0,4),w=I.length>3?13:18,st=I.length>3?17:22;return `<div class="fg-c"><svg viewBox="0 0 184 184" width="184" height="184">${I.map((x,i)=>ring(80-i*st,w,'var(--fill)',0,100)+(x.p>0?ring(80-i*st,w,x.c,0,Math.max(.6,Math.min(100,x.p))):'')).join('')}</svg></div>`},
 // 첫 조각 = 받은 돈(얇은 띠), 나머지 = 그 돈이 나간 곳. 쓴 돈이 더 많으면 쓴 돈 전체를 화면 폭에 맞춤
 flow(s){const [a,...r]=s.items,T=Math.max(a.v,sum(r))||1;return `<div class="fg-st in">${seg(a,a.v/T*100)}</div><div class="fg-st big">${r.map(x=>seg(x,x.v/T*100)).join('')}</div>`},
 cols(s){const m=Math.max(...s.items.map(x=>x.v),1e-9);return `<div class="fg-co">${s.items.map(x=>`<span><b>${x.lt||x.t}</b><i style="height:${Math.max(2,x.v/m*150).toFixed(1)}px;background:${x.c}"></i>${x.n}</span>`).join('')}</div>`},
 lamps(s){const N=['매수','일부 충족','대기','매도·과열'];return `<div class="fg-st lp">${s.items.map(x=>`<i style="background:${x.c}"></i>`).join('')}</div><p class="fg-lc">${N.map((t,j)=>{const q=s.items.filter(x=>x.sig===j);return q.length?`<span style="--c:${q[0].c}">${t} <b>${q.length}개</b></span>`:''}).join('')}</p>`},
 band(s){const T=Math.max(s.max||0,sum(s.items))||1;return `<div class="fg-st fill">${s.items.map(x=>seg(x,x.v/T*100)).join('')}</div>`},
 // 날짜 줄: 같은 날은 위로 쌓음. 큰돈일수록 길게(제곱근 눈금)
 days(s){const m=Math.max(...s.items.map(x=>x.v),1),len=x=>6+Math.sqrt(Math.max(0,x.v)/m)*36,at=s.days.map((_,i)=>s.items.filter(x=>x.at===i)),z=Math.min(1,48/Math.max(1,...at.map(a=>a.reduce((t,x)=>t+len(x)+1.5,0))));
  return `<div class="fg-dy">${s.days.map((d,i)=>`<span>${at[i].map(x=>`<i style="height:${(len(x)*z).toFixed(1)}px;background:${x.c}"></i>`).join('')}<em>${d}</em></span>`).join('')}</div>`},
 // 쌓인 기둥: 목록 왼쪽에 세움
 pile(s){const q=share(s.items,.03);return s.items.map((x,i)=>q[i]?`<i style="flex:${q[i].toFixed(4)};background:${x.c}"></i>`:'').join('')},
 // 제목 줄 오른쪽의 짧은 띠
 mini(s){const T=Math.max(s.max||0,sum(s.items))||1,k=100*(s.w!=null?Math.min(1,s.w):1)/T;return `<span class="fg-mn">${s.items.map(x=>seg(x,x.v*k)).join('')}</span>`}};
const DEEP=new Map(); // 분석 분류 내역처럼 눌러서 보는 줄(v129). 다시 그려도 그대로, 앱을 다시 켜면 닫힘
const head=(k,t)=>`<div class="fg-hd"><small>${k}</small><b class="num">${t}</b></div>`;
const row=(x,i,s,ex)=>{const k=attr(x.k??x.n),B=x.more||x.tap,o=x.more&&ex.has(String(x.k??x.n)),dot=!(s.fig==='rings'&&i>3);
 return `<${B?`button type="button"${x.more?` aria-expanded="${!!o}"`:''}`:'div'} class="fr cd${x.cls?' '+x.cls:''}" style="--c:${dot?x.c:'transparent'}" data-k="${k}"><span class="fr-a"><b>${x.n}</b>${x.s?`<small>${x.s}</small>`:''}${x.tag||''}</span><span class="fr-b"><strong>${x.t||''}</strong>${x.u?`<small>${x.u}</small>`:''}</span>${s.fig==='band'||!dot?`<span class="fr-t"${dot?'':` style="--c:${x.c}"`}><i style="width:${Math.max(0,Math.min(100,x.p||0)).toFixed(1)}%"></i></span>`:''}${x.d?`<span class="fr-x">${x.d}</span>`:''}</${B?'button':'div'}>${x.more?`<div class="fr-d"${o?'':' hidden'}>${x.more}</div>`:''}`};
function html(key,s){const g=DRAW[s.fig](s),mn=s.fig==='mini',ex=DEEP.get(key)||new Set();
 return (s.hd?head(...s.hd)+(s.nt?`<p class="note cu-nt">${s.nt}</p>`:''):'')+`<div class="fg f-${s.fig}" data-fg="${attr(key)}">${s.head?`<div class="fg-mh"><span><b>${s.n}</b><small>${s.s||''}</small></span>${mn?g:''}</div>`:''}${mn&&s.head?'':`<div class="fg-fo" aria-hidden="true">${g}</div>`}<div class="fg-ls">${s.items.map((x,i)=>row(x,i,s,ex)).join('')}</div></div>`}
function bind(st,s){const key=st.dataset.fg;st.querySelectorAll('.fg-ls>.fr').forEach((r,i)=>{const x=s.items[i];if(x.more)r.onclick=()=>{let ex=DEEP.get(key);if(!ex)DEEP.set(key,ex=new Set());const k=String(x.k??x.n),o=!ex.has(k);ex[o?'add':'delete'](k);r.setAttribute('aria-expanded',o);r.nextElementSibling.hidden=!o};else if(x.tap)r.onclick=x.tap})}
function put(box,key,s){if(!box)return;if(!s||!s.items||!s.items.length){box.innerHTML='';return}box.innerHTML=html(key,s);bind(box.querySelector('.fg'),s)}
function many(box,L,pre='',post=''){box.innerHTML=pre+L.map(([k,s])=>html(k,s)).join('')+post;box.querySelectorAll('.fg').forEach((st,i)=>bind(st,L[i][1]))}
window.Fig={put,many,head};

// ── 손짓: 가로로 밀면 옆 하위 탭(카드 탭과 같은 기준) ──
const INV=['now','strat','bt','hold'];
const body=t=>[...t.children].filter(e=>!e.classList.contains('subnav')),move=(t,x,y)=>body(t).forEach(e=>e.style.transform=x||y?`translate(${x}px,${y}px)`:'');
const slide=(t,from,ms)=>{if(still())return;body(t).forEach(e=>e.offsetParent&&e.animate([{transform:from},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.22,.8,.3,1)'}))};
// 옆으로 훑는 그래프·가로로 미는 표·버튼 줄·입력 칸에서 시작하면 탭을 넘기지 않음
const own=e=>{for(let n=e;n&&n.id!=='tab-invest'&&n.nodeType===1&&!n.classList.contains('tab');n=n.parentElement){if(n.matches('input,select,textarea,.chart,.chips,.subnav,.an-seg'))return true;if(n.scrollWidth>n.clientWidth+2&&/auto|scroll/.test(getComputedStyle(n).overflowX))return true}return false};
const near=(t,d)=>{if(t.id!=='tab-invest')return null;const a=document.querySelector('#isub [aria-current=page]'),n=INV[INV.indexOf(a?.dataset.it)+d];return n?()=>document.querySelector(`#isub [data-it=${n}]`).click():null};
let g=null;
for(const id of ['home','invest','assets']){const t=document.getElementById('tab-'+id);if(!t)continue;
 t.addEventListener('touchstart',e=>{if(e.touches.length>1){if(g){move(t,0,0);g=null}return}const p=e.touches[0];g={x:p.clientX,y:p.clientY,k:'',own:own(e.target),dx:0,lx:p.clientX,lt:e.timeStamp,v:0}},{passive:true});
 t.addEventListener('touchmove',e=>{if(!g||g.k==='v')return;const p=e.touches[0],dx=p.clientX-g.x,dy=p.clientY-g.y;
  if(!g.k){if(Math.hypot(dx,dy)<5)return;g.k=Math.abs(dx)>Math.abs(dy)*1.2?(g.own||!(near(t,1)||near(t,-1))?'v':'h'):'v';if(g.k==='v')return}
  if(e.cancelable)e.preventDefault();
  if(g.k==='h'){g.go=near(t,dx<0?1:-1);g.dx=g.go?dx:dx*.22;const h=e.timeStamp-g.lt;if(h>0){g.v=.6*(p.clientX-g.lx)/h+.4*g.v;g.lx=p.clientX;g.lt=e.timeStamp}move(t,g.dx,0)}},{passive:false});
 const end=e=>{const q=g;g=null;if(!q)return;if(q.k!=='h')return;move(t,0,0);
  const v=e.timeStamp-q.lt<80?q.v:0,d=q.dx<0?1:-1,ok=q.go&&e.type==='touchend'&&(-q.dx*d>innerWidth*.3||(-v*d>.35&&-q.dx*d>20));
  if(!ok)return slide(t,`translateX(${q.dx}px)`,300);q.go();requestAnimationFrame(()=>requestAnimationFrame(()=>{const n=[...document.querySelectorAll('main>.tab')].find(x=>!x.hidden);if(n)slide(n,`translateX(${d*innerWidth*.8}px)`,300)}))};
 t.addEventListener('touchend',end);t.addEventListener('touchcancel',end)}

// ── 가계부 하위 탭(이번 달·내역·분석): 옆 화면이 손가락을 따라 같이 들어옴(카드 탭과 같은 느낌) ──
// 미는 동안 옆 화면을 지금 스크롤 위치에 겹쳐 놓고, 다 움직인 뒤에 주소와 화면을 바꿈. 내용을 다시 그리는 일은 움직임과 겹치지 않게 budget.js openBudget이 조절
const SUB=['budget','spend','analysis'],M=document.querySelector('main'),tab=k=>document.getElementById('tab-'+k),cur=()=>SUB.find(k=>!tab(k).hidden&&!tab(k).classList.contains('pg-side'));
const mark=(t,k)=>t.querySelectorAll('.subnav a').forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')==='#'+k?'page':'false'));
let p=null,fin=null; // p: 밀고 있는 손가락, fin: 놓은 뒤 움직임 마무리(go=false면 이동 취소)
const side=(k,d)=>{const t=tab(k),c=tab(cur());if(k==='spend'&&window.readySpend)readySpend();
  t.style.cssText=`left:${c.offsetLeft}px;width:${c.offsetWidth}px;top:${scrollY+parseFloat(getComputedStyle(M).paddingTop)}px`;t.classList.add('pg-side');t.hidden=false;return {k,t,d}};
const drop=n=>{move(n.t,0,0);n.t.classList.remove('pg-side');n.t.style.cssText='';n.t.hidden=true};
const settle=(q,ok)=>{const k=cur(),c=tab(k),n=q.n,w=M.clientWidth,end=ok?-n.d*w:0,o={duration:still()?0:300,easing:'cubic-bezier(.22,.8,.3,1)',fill:'forwards'},A=[];
  const mv=(t,s,e)=>body(t).forEach(x=>x.offsetParent&&A.push(x.animate([{transform:`translateX(${s}px)`},{transform:`translateX(${e}px)`}],o)));
  if(ok)mark(c,n.k);mv(c,q.dx,end);if(n)mv(n.t,q.dx+n.d*w,end+n.d*w);
  fin=go=>{fin=null;A.forEach(a=>{a.onfinish=null;a.cancel()});move(c,0,0);mark(c,k);if(n)drop(n);M.classList.remove('pg');
    if(ok&&go!==false){window.swiped=true;history.pushState(null,'','#'+n.k);dispatchEvent(new HashChangeEvent('hashchange'));window.swiped=false}};
  if(A.length)A[0].onfinish=()=>fin&&fin();else fin()};
addEventListener('hashchange',()=>{if(fin)fin(false)}); // 움직이는 중에 다른 탭을 누르면 그쪽이 먼저
const pend=e=>{const q=p;p=null;if(!q||q.k!=='h')return;const v=e.timeStamp-q.lt<80?q.v:0,d=q.n?q.n.d:0,go=-q.dx*d;settle(q,!!q.n&&e.type==='touchend'&&(go>M.clientWidth*.3||(-v*d>.35&&go>20)))};
window.swiping=()=>!!(p||fin);
for(const id of SUB){const t=tab(id);if(!t)continue;
 t.addEventListener('touchstart',e=>{if(e.touches.length>1){if(p)pend(e);return}if(p&&p.k==='h')settle(p,false);if(fin)fin();const f=e.touches[0];p={x:f.clientX,y:f.clientY,k:'',own:own(e.target)||document.body.classList.contains('noconn'),dx:0,n:null,lx:f.clientX,lt:e.timeStamp,v:0}},{passive:true});
 t.addEventListener('touchmove',e=>{const q=p;if(!q||q.k==='v')return;const f=e.touches[0],dx=f.clientX-q.x,dy=f.clientY-q.y;
  if(!q.k){if(Math.hypot(dx,dy)<5)return;q.k=Math.abs(dx)>Math.abs(dy)*1.2&&!q.own?'h':'v';if(q.k==='v')return;M.classList.add('pg')}
  if(e.cancelable)e.preventDefault();
  const d=dx<0?1:-1,k=cur(),to=SUB[SUB.indexOf(k)+d],w=M.clientWidth;if(q.n&&q.n.d!==d){drop(q.n);q.n=null}if(to&&!q.n&&dx)q.n=side(to,d);
  q.dx=to?Math.max(-w,Math.min(w,dx)):dx*.22;const h=e.timeStamp-q.lt;if(h>0){q.v=.6*(f.clientX-q.lx)/h+.4*q.v;q.lx=f.clientX;q.lt=e.timeStamp}
  move(tab(k),q.dx,0);if(q.n)move(q.n.t,q.dx+d*w,0)},{passive:false});
 t.addEventListener('touchend',pend);t.addEventListener('touchcancel',pend)}
}
window.drawStrategy=null;
{
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
let D=null,R=null;
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const won=x=>{x=Math.round(x);if(x>=10000){const e=Math.floor(x/10000),m=x%10000;return e+'억'+(m?' '+m.toLocaleString('ko-KR')+'만':'')}return x.toLocaleString('ko-KR')+'만'};
const sr1=x=>Math.round(x*1000)/10||0,pct=x=>{const v=sr1(x);return (v>0?'+':'')+v.toFixed(1)+'%'},spcls=x=>sr1(x)>=0?'up':'dn';
const pct0=x=>(x*100).toFixed(0)+'%';

// cyc 'd': 매 거래일 월 적립액×12÷252씩, 'm': 매달 첫 거래일에 월 적립액 한 번
function backtest(startYM,amt,tax,cyc){
  const day=cyc!=='m',each=day?amt*12/252:amt;
  const rows=D.rows,n=rows.length;let vQ=0,v2=0,v3=0,b=0,inv=0,ath=-1,lastM='',months=0,c23=0,gy='',gSum=0,taxed=0,taxPaid=0;
  const out=[],flows=[],sw=[],buys={Q:0,L2:0,L3:0};let pS=0,mddS=0,pB=0,mddB=0,mddSd='',mddBd='';
  for(let i=0;i<n;i++){const [d,px,m2,m1,rQ,r2,r3]=rows[i];
    if(i>0){vQ*=1+rQ;v2*=1+r2;v3*=1+r3;b*=1+rQ;}
    const ym=d.slice(0,7);
    if(ym>=startYM&&i>0&&(day||ym!==lastM)){if(ym!==lastM){lastM=ym;months++}const p=rows[i-1];
      const k=p[1]>=p[2]?'Q':(p[1]>=p[3]?'L2':'L3');
      if(k==='Q')vQ+=each;else if(k==='L2'){v2+=each;c23+=each}else{v3+=each;c23+=each}buys[k]++;
      b+=each;inv+=each;flows.push([d,each]);}
    if(px>ath){if(ath>0&&(v2+v3)>0){let t=0;if(tax){const y=d.slice(0,4);if(y!==gy){gy=y;gSum=0;taxed=0}gSum+=(v2+v3)-c23;const tb=Math.max(0,gSum-250);t=Math.max(0,(tb-taxed)*0.22);taxed=Math.max(taxed,tb);taxPaid+=t}
      sw.push([d,v2+v3,(v2+v3)/(vQ+v2+v3),t]);vQ+=v2+v3-t;v2=0;v3=0;c23=0;}ath=px;}
    if(inv>0){const S=vQ+v2+v3;pS=Math.max(pS,S);if(S/pS-1<mddS){mddS=S/pS-1;mddSd=d}pB=Math.max(pB,b);if(b/pB-1<mddB){mddB=b/pB-1;mddBd=d}
      out.push([d,vQ,v2,v3,b,inv,i]);}
  }
  const L=out[out.length-1],S=L[1]+L[2]+L[3];
  // IRR: 넣은 날부터 마지막 날까지 실제 날짜 차이(년)로 불림
  const tEnd=Date.parse(L[0]),fy=flows.map(([d,a])=>[a,(tEnd-Date.parse(d))/(365.25*864e5)]);
  const irr=f=>{let lo=-0.9,hi=1;for(let k=0;k<100;k++){const m=(lo+hi)/2;let v=0;for(const [a,t] of fy)v+=a*Math.pow(1+m,t);v>f?hi=m:lo=m}return (lo+hi)/2};
  // 연도별 수익률(간이 Modified Dietz: (말-초-납입)/(초+납입/2))
  const yr=[];let cur=null;
  for(const r of out){const y=r[0].slice(0,4),S=r[1]+r[2]+r[3];
    if(!cur||cur.y!==y){if(cur)yr.push(cur);cur={y,s0:cur?cur.s1:0,b0:cur?cur.b1:0,i0:cur?cur.i1:0}}
    cur.s1=S;cur.b1=r[4];cur.i1=r[5];}
  if(cur)yr.push(cur);
  const years=yr.map(c=>{const f=c.i1-c.i0;return {y:c.y,rS:(c.s1-c.s0-f)/(c.s0+f/2||1),rB:(c.b1-c.b0-f)/(c.b0+f/2||1),S:c.s1,B:c.b1}});
  return {out,sw,buys,months,each,day,inv:L[5],S,B:L[4],irrS:irr(S),irrB:irr(L[4]),mddS,mddB,mddSd,mddBd,years,taxPaid};
}

function axes(svg,W,H,m,x0,x1,ys,fy,fmt){
  const g=document.createElementNS(NS,'g');g.setAttribute('class','grid');
  let h='';
  ys.forEach(v=>{const y=fy(v);h+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}"/><text x="${m.l-6}" y="${y+4}" text-anchor="end">${fmt(v)}</text>`});
  const a=+x0.slice(0,4),b=+x1.slice(0,4),span=b-a,pw=W-m.l-m.r;const st0=span>16?4:span>8?2:1,st=[1,2,4,5,10,20].find(s=>s>=st0&&(!span||pw/(span/s)>=40))||20;  // 연도 글자가 붙지 않게 40px 이상 띄움
  const fx=d=>m.l+(Date.parse(d)-Date.parse(x0))/(Date.parse(x1)-Date.parse(x0))*(W-m.l-m.r);
  for(let y=Math.ceil(a/st)*st;y<=b;y+=st){const d=y+'-01-01';if(d<x0)continue;const x=fx(d);h+=`<text x="${x}" y="${H-6}" text-anchor="middle">${y}</text>`}
  g.innerHTML=h;svg.appendChild(g);return fx;
}
function pathOf(pts){let s='';for(let i=0;i<pts.length;i++)s+=(i?'L':'M')+pts[i][0].toFixed(1)+' '+pts[i][1].toFixed(1);return s}
function el(svg,tag,attr){const e=document.createElementNS(NS,tag);for(const k in attr)e.setAttribute(k,attr[k]);svg.appendChild(e);return e}
function niceTicks(lo,hi,n){const st=Math.pow(10,Math.floor(Math.log10((hi-lo)/n)));const c=[1,2,2.5,5,10].map(k=>k*st).find(s=>(hi-lo)/s<=n)||st*10;const t=[];for(let v=Math.ceil(lo/c)*c;v<=hi+1e-9;v+=c)t.push(v);return t}
function hover(box,svg,tip,W,m,xs,render){
  const ln=el(svg,'line',{y1:m.t,y2:svg.clientHeight-m.b,stroke:css('--mut'),'stroke-width':1,visibility:'hidden'});
  const mv=e=>{const r=svg.getBoundingClientRect();const x=e.clientX-r.left;let lo=0,hi=xs.length-1;while(hi-lo>1){const md=(lo+hi)>>1;xs[md]<x?lo=md:hi=md}const i=(x-xs[lo]<xs[hi]-x)?lo:hi;
    ln.setAttribute('x1',xs[i]);ln.setAttribute('x2',xs[i]);ln.setAttribute('visibility','visible');tip.innerHTML=render(i);tip.style.display='block';
    const tw=tip.offsetWidth;tip.style.left=(xs[i]+12+tw<=box.clientWidth?xs[i]+12:Math.max(0,xs[i]-12-tw))+'px';tip.style.top=(m.t+4)+'px';};
  const hide=()=>{ln.setAttribute('visibility','hidden');tip.style.display='none'};box._hide=hide;
  // 마우스: 올리면 보이고 벗어나면 숨김. 터치: 탭하거나 옆으로 끌면 보이고, 손을 떼도 남아 있다가 그래프 밖을 누르면 숨김
  svg.onpointermove=mv;svg.onpointerdown=mv;svg.onpointerleave=e=>{if(e.pointerType==='mouse')box._hide()};
  svg.oncontextmenu=e=>e.preventDefault();
}
document.addEventListener('pointerdown',e=>{document.querySelectorAll('.chart').forEach(b=>{if(b._hide&&!b.contains(e.target))b._hide()})},{passive:true});
let res=null;
function draw(){
  if(!res)return;  // 숨은 탭의 그래프는 건너뛰고, 그 탭을 열 때 그림
  ['c1','c2','c3'].forEach(id=>{const b=$(id);if(b&&b._hide)b._hide()});  // 다시 그리면 열려 있던 툴팁도 닫음
  const out=res.out;const step=Math.max(1,Math.floor(out.length/900));
  const pts=out.filter((r,i)=>i%step===0||i===out.length-1);
  // chart 2: 위 = 평가액 세 선(전략 초록 굵게 · QQQ만 진한 글자색 · 원금 회색 점선, 끝 이름표에 금액), 아래 = '전략 − QQQ만' 차이 띠.
  // 두 선은 값이 늘 붙어 다녀서 색만으로는 갈라 보기 어려움 → 차이를 따로 크게 보여 줌
  if($('s2').clientWidth){const svg=$('s2'),W=svg.clientWidth,HT=Math.max(460,Math.min(580,W*1.2)),DH=92,m={l:50,r:80,t:12,b:26};svg.innerHTML='';svg.setAttribute('height',HT);
   const yb=HT-m.b-DH-40,d0=yb+40,d1=HT-m.b;  // 위 그래프 바닥, 차이 띠 위·아래
   const st2=Math.max(1,Math.floor(out.length/((W-m.l-m.r)*1.5)));const p2=out.filter((r,i)=>i%st2===0||i===out.length-1);  // 화면 1px에 1.5점 정도만
   const S=p2.map(r=>r[1]+r[2]+r[3]),B=p2.map(r=>r[4]),I=p2.map(r=>r[5]),Df=S.map((v,i)=>v-B[i]);
   const mx=Math.max(...S,...B,...I);const ys=niceTicks(0,mx,5);const top=ys[ys.length-1]>=mx?ys[ys.length-1]:mx;
   const fy=v=>yb-v/top*(yb-m.t);const ax=v=>v>=10000?(v/10000).toFixed(v%10000?1:0)+'억':v?won(v):'0';
   const fx=axes(svg,W,HT,m,p2[0][0],p2[p2.length-1][0],ys,fy,ax);const xs=p2.map(r=>fx(r[0]));
   const cQ=css('--q'),cS=css('--qline'),cB=css('--ink'),cM=css('--mut');
   el(svg,'path',{d:pathOf(xs.map((x,i)=>[x,fy(I[i])])),fill:'none',stroke:cM,'stroke-width':1.4,'stroke-dasharray':'5 4'});
   el(svg,'path',{d:pathOf(xs.map((x,i)=>[x,fy(S[i])])),fill:'none',stroke:cS,'stroke-width':3,'stroke-linejoin':'round'});
   el(svg,'path',{d:pathOf(xs.map((x,i)=>[x,fy(B[i])])),fill:'none',stroke:cB,'stroke-width':1.6,'stroke-linejoin':'round'});  // 가는 QQQ만 선을 위에: 값이 붙은 구간에서도 초록 위로 보임
   // 차이 띠: 0 위는 초록(전략이 앞섬), 0 아래는 회색(QQQ만이 앞섬)
   const dlo=Math.min(0,...Df),dhi=Math.max(0,...Df),dr=(dhi-dlo)||1,fd=v=>d1-(v-dlo)/dr*(d1-d0),z=fd(0);
   el(svg,'line',{x1:m.l,x2:W-m.r,y1:d0-26,y2:d0-26,stroke:css('--line')});
   const tl=el(svg,'text',{x:m.l,y:d0-6,style:`fill:${cB};font-size:12px;font-weight:700`});tl.textContent='전략이 앞선 금액 (전략 − QQQ만)';
   const ar=(f)=>pathOf(xs.map((x,i)=>[x,fd(f(Df[i]))]))+`L${xs[xs.length-1].toFixed(1)} ${z.toFixed(1)}L${xs[0].toFixed(1)} ${z.toFixed(1)}Z`;
   el(svg,'path',{d:ar(v=>Math.max(0,v)),fill:cS,'fill-opacity':.45,stroke:'none'});
   if(dlo<0)el(svg,'path',{d:ar(v=>Math.min(0,v)),fill:cM,'fill-opacity':.45,stroke:'none'});
   el(svg,'line',{x1:m.l,x2:W-m.r,y1:z,y2:z,stroke:cM,'stroke-width':1});
   [[dhi,fd(dhi)],[dlo,fd(dlo)]].forEach(([v,y])=>{if(Math.abs(y-z)<12||Math.round(Math.abs(v))<1)return;const t=el(svg,'text',{x:m.l-6,y:y+4,'text-anchor':'end'});t.textContent=(v>0?'+':'−')+ax(Math.abs(v))});
   {const t=el(svg,'text',{x:m.l-6,y:z+4,'text-anchor':'end'});t.textContent='0'}
   // 끝 이름표(이름 + 금액): 겹치면 위아래로 벌림
   const n=xs.length-1,xe=xs[n],sh=v=>v>=1e6?Math.round(v/1e4).toLocaleString('ko-KR')+'억':v>=1e4?(v/1e4).toFixed(1)+'억':Math.round(v).toLocaleString('ko-KR')+'만';
   const lb=[['전략',S[n],cQ,800],['QQQ',B[n],cB,700],['원금',I[n],cM,600]].map(l=>[...l,fy(l[1])]).sort((a,b)=>a[4]-b[4]);lb.forEach(l=>l[5]=l[4]);
   for(let i=1;i<lb.length;i++)lb[i][5]=Math.max(lb[i][5],lb[i-1][5]+16);
   const over=lb[2][5]-yb;if(over>0)lb.forEach(l=>l[5]-=over);
   const up=m.t+6-lb[0][5];if(up>0)lb.forEach(l=>l[5]+=up);
   lb.forEach(([t,v,c,w,y0,y])=>{el(svg,'circle',{cx:xe,cy:y0,r:3.5,fill:t==='전략'?cS:c});const tx=el(svg,'text',{x:xe+7,y:y+4,style:`fill:${c};font-size:12px;font-weight:${w}`});tx.textContent=`${t} ${sh(v)}`});
   {const v=Df[n],t=el(svg,'text',{x:xe+7,y:fd(v)+4,style:`fill:${v>=0?cQ:cM};font-size:12px;font-weight:800`});t.textContent=Math.round(Math.abs(v))<1?'0':(v>=0?'+':'−')+sh(Math.abs(v))}
   // 누른 날: 선 위 점
   const dots=[[S,cS,fy],[B,cB,fy],[I,cM,fy],[Df,v=>css(v>=0?'--q':'--mut'),fd]].map(([a,c,f])=>[a,f,el(svg,'circle',{r:4,fill:typeof c==='string'?c:cQ,stroke:css('--bg'),'stroke-width':1.5,visibility:'hidden'})]);
   hover($('c2'),svg,$('t2'),W,m,xs,i=>{dots.forEach(([a,f,d])=>{d.setAttribute('cx',xs[i]);d.setAttribute('cy',f(a[i]));d.setAttribute('visibility','visible')});dots[3][2].setAttribute('fill',Df[i]>=0?cS:cM);const r=p2[i];return `${r[0]}<br><span style="color:${cS}">●</span> 전략 <b>${won(S[i])}</b><br><span style="color:${cB}">●</span> QQQ만 <b>${won(B[i])}</b><br>원금 <b>${won(I[i])}</b><br>전략이 <b>${won(Math.abs(Df[i]))} ${Df[i]>=0?'앞섬':'뒤짐'}</b>`});
   dots.forEach(([,,d])=>svg.appendChild(d));const h0=$('c2')._hide;$('c2')._hide=()=>{h0();dots.forEach(([,,d])=>d.setAttribute('visibility','hidden'))};}
  // chart 1: 구간 색칠형. 200일선~1000일선 사이 주황 띠(QLD 구간), 1000일선 아래 보라(TQQQ 구간), 가격선 색 = 그날 기준 새로 살 종목, ○ = QQQ로 옮긴 신고가 날
  if($('s1').clientWidth)drawMA();
  // chart 3 stacked share
  if($('s3').clientWidth){const svg=$('s3'),W=svg.clientWidth,H=Math.max(200,Math.min(300,W*.32)),m={l:52,r:50,t:10,b:26};svg.innerHTML='';svg.setAttribute('height',H);
   const fy=v=>H-m.b-v*(H-m.t-m.b);const fx=axes(svg,W,H,m,pts[0][0],pts[pts.length-1][0],[0,.5,1],fy,pct0);const xs=pts.map(r=>fx(r[0]));
   const sh=pts.map(r=>{const S=r[1]+r[2]+r[3]||1;return [r[1]/S,r[2]/S,r[3]/S]});
   const band=(a,b,c)=>{const up=sh.map((s,i)=>[xs[i],fy(b(s))]),dn=sh.map((s,i)=>[xs[i],fy(a(s))]).reverse();el(svg,'path',{d:pathOf(up.concat(dn))+'Z',fill:c})};
   band(s=>0,s=>s[2],css('--l3'));band(s=>s[2],s=>s[2]+s[1],css('--l2'));band(s=>s[2]+s[1],s=>1,css('--q'));
   hover($('c3'),svg,$('t3'),W,m,xs,i=>{const s=sh[i];return `${pts[i][0]}<br>QQQ <b>${pct0(s[0])}</b><br>QLD <b>${pct0(s[1])}</b><br>TQQQ <b>${pct0(s[2])}</b>`});}
}

// ── QQQ 가격과 200·1000일선 (구간 색칠형) ──
const MA_PER={'6개월':.5,'1년':1,'3년':3,'5년':5,'전체':99};
let maPer=localStorage.getItem('ma.per');if(!(maPer in MA_PER))maPer='3년';
// 신고가 날 매도: 지난 신고가 뒤 적립일(매 거래일, 전날 종가 기준)에 QLD·TQQQ를 산 적이 있으면 그 신고가 날 QQQ로 옮김
let SELLS=null,LEVBUY='',LEVNOW=false;
function athSells(){if(SELLS)return SELLS;const R=D.rows,zone=r=>r[1]>=r[2]?'Q':(r[1]>=r[3]?'L2':'L3');let ath=0,lev=false,lm='';SELLS=[];
  R.forEach((r,i)=>{if(i>0&&zone(R[i-1])!=='Q'){lev=true;LEVBUY=r[0]}
    if(r[1]>ath){if(lev&&ath>0)SELLS.push([r[0],r[1]]);lev=false;ath=r[1]}});
  LEVNOW=lev;  // 마지막 신고가 뒤에 QLD·TQQQ를 산 적이 있음(전략대로라면 지금 가진 상태)
  return SELLS}
function drawMA(){
  const box=$('maper');if(box&&!box.childElementCount){box.innerHTML=Object.keys(MA_PER).map(k=>`<button class="chip" role="tab" data-k="${k}" aria-selected="${k===maPer}">${k}</button>`).join('');
    box.querySelectorAll('button').forEach(b=>b.onclick=()=>{maPer=b.dataset.k;localStorage.setItem('ma.per',maPer);box.querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',x===b));if($('c1')._hide)$('c1')._hide();drawMA()})}
  const svg=$('s1'),W=svg.clientWidth,H=Math.max(260,Math.min(400,W*.6)),m={l:44,r:46,t:10,b:26};svg.innerHTML='';svg.setAttribute('height',H);
  const R=D.rows,last=R[R.length-1][0],t0=new Date(Date.parse(last)-MA_PER[maPer]*365.25*864e5).toISOString().slice(0,10);
  const rows=R.filter(r=>r[0]>=t0&&r[3]>0);const stp=Math.max(1,Math.floor(rows.length/((W-m.l-m.r)*1.5)));
  // 줄여 그리되, 옮긴 날과 살 종목이 바뀐 날은 꼭 남김(○·색 바뀌는 곳·툴팁이 맞게)
  const zn=r=>r[1]>=r[2]?'Q':(r[1]>=r[3]?'L2':'L3'),keep=new Set(athSells().map(s=>s[0]));
  const rp=rows.filter((r,i)=>i%stp===0||i===rows.length-1||keep.has(r[0])||(i>0&&zn(r)!==zn(rows[i-1]))||(i+1<rows.length&&zn(r)!==zn(rows[i+1])));
  const vals=rp.flatMap(r=>[r[1],r[2],r[3]]),lo=Math.min(...vals)*.97,hi=Math.max(...vals)*1.03,L=Math.log;
  const fy=v=>m.t+(1-(L(v)-L(lo))/(L(hi)-L(lo)))*(H-m.t-m.b);
  const a=Date.parse(rp[0][0]),b=Date.parse(rp[rp.length-1][0]),fx=d=>m.l+(Date.parse(d)-a)/(b-a)*(W-m.l-m.r);
  const cL=css('--line'),cM=css('--mut'),cQ=css('--q'),c2=css('--l2'),c3=css('--l3'),cC=css('--bg');
  // 세로 눈금(로그 축이지만 값은 깔끔한 간격): 5개 이하
  let ys=[];for(const s of[1,2,5,10,20,25,50,100,200,250,500,1000]){ys=[];for(let v=Math.ceil(lo/s)*s;v<=hi;v+=s)ys.push(v);if(ys.length<=5)break}
  let g='';ys.forEach(v=>{const y=fy(v);g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="${cL}"/><text x="${m.l-6}" y="${y+4}" text-anchor="end">$${v}</text>`});
  // 가로 눈금: 1년 넘으면 연도, 아니면 월
  const yrs=(b-a)/(365.25*864e5);
  if(yrs<=1.2){const d=new Date(a);d.setUTCDate(1);const sm=yrs<=.6?1:3;for(let k=0;k<20;k++){d.setUTCMonth(d.getUTCMonth()+(k?sm:1));const s=d.toISOString().slice(0,10);if(Date.parse(s)>b)break;const mo=d.getUTCMonth()+1;g+=`<text x="${fx(s)}" y="${H-6}" text-anchor="middle">${mo===1?"'"+String(d.getUTCFullYear()).slice(2)+'년':mo+'월'}</text>`}}
  else{const y0=new Date(a).getUTCFullYear()+1,y1=new Date(b).getUTCFullYear(),s=yrs>16?4:yrs>8?2:1;for(let y=Math.ceil(y0/s)*s;y<=y1;y+=s)g+=`<text x="${fx(y+'-01-01')}" y="${H-6}" text-anchor="middle">${yrs>8?y:"'"+String(y).slice(2)}</text>`}
  const X=rp.map(r=>fx(r[0]));
  // 주황 띠 = 1000일선~200일선(200일선이 위일 때만), 보라 = 두 선 중 낮은 것 아래(200일선이 1000일선 아래면 그 위는 QQQ 구간)
  const P=f=>rp.map((r,i)=>X[i].toFixed(1)+' '+fy(f(r)).toFixed(1));
  const up=P(r=>Math.max(r[2],r[3])),lo3=P(r=>r[3]),pu=P(r=>Math.min(r[2],r[3]));
  g+=`<path d="M${pu.join('L')}L${X[X.length-1]} ${H-m.b}L${X[0]} ${H-m.b}Z" fill="${c3}" fill-opacity=".13"/>`;
  g+=`<path d="M${up.join('L')}L${lo3.slice().reverse().join('L')}Z" fill="${c2}" fill-opacity=".16"/>`;
  g+=`<path d="${pathOf(rp.map((r,i)=>[X[i],fy(r[2])]))}" fill="none" stroke="${c2}" stroke-width="1.2" stroke-opacity=".8"/>`;
  g+=`<path d="${pathOf(rp.map((r,i)=>[X[i],fy(r[3])]))}" fill="none" stroke="${c3}" stroke-width="1.2" stroke-opacity=".8"/>`;
  // 가격선: 구간이 바뀌는 곳에서 색을 바꿈(앞 구간 끝점과 이어지게 한 점 겹침)
  const zone=r=>r[1]>=r[2]?'Q':(r[1]>=r[3]?'L2':'L3'),zc={Q:cQ,L2:c2,L3:c3};let s0=0;
  for(let i=1;i<=rp.length;i++){if(i===rp.length||zone(rp[i])!==zone(rp[s0])){const j=Math.max(0,s0-1);g+=`<path d="${pathOf(rp.slice(j,i).map((r,k)=>[X[j+k],fy(r[1])]))}" fill="none" stroke="${zc[zone(rp[s0])]}" stroke-width="2.4" stroke-linejoin="round"/>`;s0=i}}
  // 구간 이름표: 띠가 가장 넓은 곳에
  const yU=rp.map(r=>fy(Math.max(r[2],r[3])));
  g+=zoneTag(X,rp.map(()=>m.t+2),yU,'QQQ 매수 구간',cQ)+zoneTag(X,yU,rp.map(r=>fy(r[3])),'QLD 매수 구간',c2)+zoneTag(X,rp.map(r=>fy(Math.min(r[2],r[3]))),rp.map(()=>H-m.b),'TQQQ 매수 구간',c3);
  athSells().filter(s=>s[0]>=rp[0][0]).forEach(s=>{g+=`<circle cx="${fx(s[0])}" cy="${fy(s[1])}" r="5" fill="${cC}" stroke="${cQ}" stroke-width="2.2"/>`});
  {const z=zone(rows[rows.length-1]),r=rows[rows.length-1],pc=(a,b)=>((a/b-1)*100>0?'+':'')+((a/b-1)*100).toFixed(1)+'%';
   zBadge($('mazb'),{Q:'--q',L2:'--l2',L3:'--l3'}[z],`지금 ${{Q:'QQQ',L2:'QLD',L3:'TQQQ'}[z]} 매수 구간`,z==='Q'?`200일선 위 ${pc(r[1],r[2])}`:z==='L2'?`200일선 아래 ${pc(r[1],r[2])} · 1000일선 위 ${pc(r[1],r[3])}`:`1000일선 아래 ${pc(r[1],r[3])}`)}
  // 끝 이름표: 겹치면 위아래로 벌림
  const lr=rp[rp.length-1],xe=X[X.length-1],lb=[[`$${Math.round(lr[1])}`,fy(lr[1]),zc[zone(lr)],800],['200일',fy(lr[2]),cM,700],['1000일',fy(lr[3]),cM,700]].sort((p,q)=>p[1]-q[1]);
  for(let i=1;i<lb.length;i++)lb[i][1]=Math.max(lb[i][1],lb[i-1][1]+14);
  const over=lb[lb.length-1][1]-(H-m.b);if(over>0){lb[lb.length-1][1]-=over;for(let i=lb.length-2;i>=0;i--)lb[i][1]=Math.min(lb[i][1],lb[i+1][1]-14)}
  g+=`<circle cx="${xe}" cy="${fy(lr[1])}" r="3.5" fill="${zc[zone(lr)]}"/>`;
  lb.forEach(([t,y,c,w])=>{g+=`<text x="${xe+6}" y="${y+4}" style="fill:${c};font-size:11.5px;font-weight:${w}">${t}</text>`});
  svg.innerHTML=g;
  const dot=el(svg,'circle',{r:4,fill:cQ,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
  const nm={Q:'QQQ',L2:'QLD',L3:'TQQQ'},sold=new Set(athSells().map(s=>s[0]));
  hover($('c1'),svg,$('t1'),W,m,X,i=>{const r=rp[i];dot.setAttribute('cx',X[i]);dot.setAttribute('cy',fy(r[1]));dot.setAttribute('fill',zc[zone(r)]);dot.setAttribute('visibility','visible');
    return `${r[0]}<br>QQQ <b>$${r[1].toFixed(2)}</b><br>200일선 <b>$${r[2].toFixed(2)}</b><br>1000일선 <b>$${r[3].toFixed(2)}</b><br>이날 살 종목 <b style="color:${zc[zone(r)]}">${nm[zone(r)]}</b>${sold.has(r[0])?'<br><b>신고가 · QLD·TQQQ → QQQ</b>':''}`});
  svg.appendChild(dot);const h0=$('c1')._hide;$('c1')._hide=()=>{h0();dot.setAttribute('visibility','hidden')};
}

// ── 매도: QQQ 종가 신고가 날 가진 QLD·TQQQ 전부 → QQQ ──
function soldGet(){try{return JSON.parse(localStorage.getItem('sold')||'{}')}catch(e){return {}}}
window.markSold=d=>{const s=soldGet();s[d]=1;localStorage.setItem('sold',JSON.stringify(s));renderSell();window.renderHome&&renderHome()};
function sellPlan(){
  const R=D.rows,S=signalInfo(),prev=Math.max(...R.slice(0,-1).map(r=>r[1])),q=D.quotes||{},fx=q['KRW=X']?q['KRW=X'].price:0;
  const H=window.holdings&&window.holdings(),it={};
  if(H)H.items.filter(x=>x.sym==='QLD'||x.sym==='TQQQ').forEach(x=>{const o=it[x.sym]||(it[x.sym]={sym:x.sym,qty:0,v:0,cost:0,costOk:true});o.qty+=x.qty||0;o.v+=x.v;if(isNaN(x.cost)||!x.cost)o.costOk=false;else o.cost+=x.cost});
  const items=Object.values(it),total=items.reduce((a,x)=>a+x.v,0),qp=q.QQQ?q.QQQ.price:S.px;
  const gainOk=items.length&&items.every(x=>x.costOk),gain=items.reduce((a,x)=>a+x.v-x.cost,0);
  // 가진 QLD·TQQQ가 있나: 보유 기록이 있으면 그걸로, 없으면 전략대로 샀다고 보고 판단(마지막 신고가 뒤에 QLD·TQQQ를 산 적 있음)
  const sl=athSells(),day=S.d===S.athd,lev=H?items.length>0:(day?!!sl.length&&sl[sl.length-1][0]===S.d:LEVNOW);
  // '옮겼어요'는 마지막으로 QLD·TQQQ를 산 날 이후에 눌렀으면 유지(옮긴 뒤 시트 보유가 늦게 바뀌어도 다시 안 뜸)
  const done=Object.keys(soldGet()).some(k=>k>=LEVBUY);
  return {day,lev,show:day&&lev&&!done,d:S.d,px:S.px,prev,ath:S.ath,athd:S.athd,gap:S.ath/S.px-1,near:S.px>=S.ath*.97,known:!!H,items,total,qqqSh:qp&&fx?total/(qp*fx):null,gain:gainOk?gain:null,done};
}
// 신고가가 금요일 종가면 한국 토·일엔 월요일 밤에 팖
const sellWhen=()=>{const w=new Date().getDay();return w===0||w===6?'월요일 밤':'오늘 밤'};
window.sellPlan=()=>D&&sellPlan();
const kr=x=>Math.round(x/1e4).toLocaleString('ko-KR')+'만원';
const shTxt=x=>x<10?(Math.floor(x*10)/10).toString():Math.floor(x).toString();
// 홈·전략 탭이 같이 쓰는 매도 카드 안쪽
window.sellBody=(P,home)=>{
  const flow=P.items.length?`<div class="sx-flow"><div class="sx-col">${P.items.map(x=>`<div class="sx-it s"><b><span class="tag t-${x.sym}">${x.sym}</span>${x.qty?shTxt(x.qty)+'주 ':''}팔기</b><small>약 ${kr(x.v)}</small></div>`).join('')}</div><div class="sx-ar">→</div><div class="sx-col"><div class="sx-it q"><b><span class="tag t-QQQ">QQQ</span>${P.qqqSh!=null?'약 '+shTxt(P.qqqSh)+'주 ':''}사기</b><small>약 ${kr(P.total)} 전부</small></div></div></div>`
    :`<p class="sx-why" style="margin-top:10px">${P.known?'보유 기록에 QLD·TQQQ가 없어요. 가진 게 없으면 할 일 없어요.':'가계부를 연결하면 가진 QLD·TQQQ 수량과 금액이 여기 나와요.'}</p>`;
  const tax=P.items.length?`<div class="sx-tax">${P.gain!=null?`이번에 팔면 수익 약 ${P.gain<0?'−':''}${kr(Math.abs(P.gain))}(매입가 기준). `:''}올해 해외주식 수익 합계가 250만원을 넘으면 넘는 부분에 22% 세금(내년 5월 신고).</div>`:'';
  return `<span class="sx-big">${home?'QLD·TQQQ 팔고 QQQ로 옮기기':'가진 QLD·TQQQ 전부 → QQQ'}</span>
   <div class="sx-why">${P.d} QQQ 종가 <b>$${P.px.toFixed(2)}</b>가 신고가 $${P.prev.toFixed(2)}를 넘었어요.${home?' 200·1000일선 전략에서 파는 날은 이날뿐이에요.':''}</div>${flow}
   ${home?`<ol class="sx-ol"><li>${sellWhen()} 미국장(한국 시간 23:30 개장)에 QLD·TQQQ 전부 팔기</li><li>판 돈 그대로 QQQ 사기 (적립일 아니어도)</li></ol>`:''}${tax}
   <div class="sx-bt"><button class="btn" onclick="markSold('${P.d}')">옮겼어요</button>${home?`<a class="btn ghost" href="#invest" onclick="invGo('strat','ma')">전략 보기</a>`:''}</div>`};
function renderSell(){
  if(!D)return;const P=sellPlan(),c=$('sellc'),g=$('sellg');
  if(c){c.hidden=!P.show;c.innerHTML=c.hidden?'':`<span class="lbl">오늘 할 일</span><span class="sx-bdg">매도 신호 · 신고가</span>${sellBody(P,false)}`}
  if(!g)return;
  if(P.day){g.className='sx-g';g.innerHTML=P.show?'':`<p class="sx-why">${P.d} QQQ 종가 신고가예요. ${P.lev?'가진 QLD·TQQQ를 QQQ로 옮겼어요.':'가진 QLD·TQQQ가 없어서 팔 것 없어요.'}</p>`;return}
  const near=P.lev&&P.near,hv=P.items.length?`가진 QLD·TQQQ(지금 약 ${kr(P.total)})를`:'가진 QLD·TQQQ를';
  if(!P.lev){g.className='sx-g';g.innerHTML=`<div class="sx-row"><span>팔 때(신고가)까지</span><b class="up">+${(P.gap*100).toFixed(1)}%</b></div><div class="sx-why">${P.known?'보유 기록에 QLD·TQQQ가 없어서':'신고가 뒤로 QLD·TQQQ를 산 적이 없어서'} 지금은 팔 것 없어요. QLD·TQQQ를 산 뒤 QQQ 종가가 신고가 $${P.ath.toFixed(2)}를 넘는 날 옮겨요.</div>`;return}
  g.className='sx-g'+(near?' near':'');
  g.innerHTML=`<div class="sx-row"><span>팔 때(신고가)까지${near?'<span class="sx-bdg">곧 매도</span>':''}</span><b class="up">+${(P.gap*100).toFixed(1)}%</b></div>
   <div class="sx-bar"><i style="width:${Math.min(100,P.px/P.ath*100).toFixed(1)}%"></i></div><div class="sx-lb"><span>지금 $${P.px.toFixed(2)}</span><span>신고가 $${P.ath.toFixed(2)} (${+P.athd.slice(5,7)}/${+P.athd.slice(8)})</span></div>
   <div class="sx-why">QQQ 종가가 $${P.ath.toFixed(2)}를 넘는 날, ${hv} 전부 QQQ로 옮겨요.${near?' 신고가 3% 안이라 곧 매도 신호가 뜰 수 있어요.':' 3% 안으로 오면 \'곧 매도\'로 바뀌고 알림이 가요.'}</div>`;
}
window.renderSell=()=>D&&renderSell();

function nextBuyDay(last){const d=new Date(last+'T12:00:00Z');let y=d.getUTCFullYear(),m=d.getUTCMonth()+1;if(m>11){m=0;y++}
  const t=new Date(Date.UTC(y,m,1));while([0,6].includes(t.getUTCDay())||t.getUTCMonth()===0&&t.getUTCDate()===1)t.setUTCDate(t.getUTCDate()+1);return t.toISOString().slice(0,10)}
function signalInfo(){
  const rows=D.rows,r=rows[rows.length-1],[d,px,m2,m1]=r;
  const ath=D.meta.ath||Math.max(...rows.map(x=>x[1])),athd=D.meta.ath_date||'';
  const k=px>=m2?'Q':(px>=m1?'L2':'L3');
  return {d,px,m2,m1,ath,athd,k,name:{Q:'QQQ',L2:'QLD',L3:'TQQQ'}[k],next:nextBuyDay(d)};
}
window.signalInfo=()=>D&&signalInfo();
function status(){
  const S=signalInfo(),{d,px,m2,m1,ath,athd,k}=S;
  const g=(a,b)=>((a/b-1)*100).toFixed(1)+'%';
  const cv={Q:'--q',L2:'--l2',L3:'--l3'};
  const up=D.meta.updated?new Date(D.meta.updated).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  $('nowd').textContent=`${d} 종가 기준 · 매일 아침 7시 자동 갱신${up?` (마지막 ${up})`:''}`;
  const b=document.createElement('b');b.textContent=S.name;b.style.setProperty('--c',`var(${cv[k]})`);
  $('pick').innerHTML='<span>지금 기준 살 종목</span>';$('pick').appendChild(b);
  const sm=document.createElement('small');sm.textContent=`매 거래일 적립 · 전날 종가로 매일 다시 판단`;$('pick').appendChild(sm);
  // 신호가 바뀌는 가격
  const lines=[];
  // 이 줄들은 '다음 적립 때 살 종목'만 바꿈. 가진 종목은 신고가 날에만 QQQ로 옮김
  // 종목: 종가 ≥ 200일선 QQQ, 1000일선 ≤ 종가 < 200일선 QLD, 종가 < 1000일선 TQQQ (200일선이 1000일선 아래면 QLD 구간 없음)
  const gp=(a,b)=>{const v=(a/b-1)*100;return (v>0?'+':'')+v.toFixed(1)+'%'};
  const pq=(nm,v,t)=>`QQQ 종가가 ${nm} <b>$${v.toFixed(2)}</b>(지금보다 ${gp(v,px)}) ${t}`;
  const below2=m2>m1?'QLD':'TQQQ';
  if(k==='Q')lines.push(pq('200일선',m2,`아래면 다음 거래일부터 <b>${below2}</b>를 사요.`));
  else{lines.push(pq('200일선',m2,'위면 다음 거래일부터 <b>QQQ</b>를 사요.'));
    if(k==='L2')lines.push(pq('1000일선',m1,'아래면 다음 거래일부터 <b>TQQQ</b>를 사요.'));
    if(k==='L3'&&m1<m2)lines.push(pq('1000일선',m1,'위면 다음 거래일부터 <b>QLD</b>를 사요.'))}
  lines.push('살 종목이 바뀌어도 이미 가진 종목은 팔지 않고 그대로 둬요. 파는 날은 위 \'팔 때(신고가)까지\'에서 봐요.');
  lines.push('200일선·1000일선은 매일 조금씩 움직여서 위 가격도 날마다 조금 바뀌어요.');
  $('nowl').innerHTML=lines.map(t=>`<li>${t}</li>`).join('');
  const C=[[px>=m2,'QQQ ≥ 200일선',`QQQ $${px.toFixed(2)} · 200일선 $${m2.toFixed(2)} · ${g(px,m2)}`],
   [px<m2&&px>=m1,'1000일선 ≤ QQQ &lt; 200일선',`200일선 대비 ${g(px,m2)} · 1000일선 대비 ${g(px,m1)}`],
   [px<m1,'QQQ &lt; 1000일선',`QQQ $${px.toFixed(2)} · 1000일선 $${m1.toFixed(2)} · ${g(px,m1)}`]];
  const nm=['QQQ','QLD','TQQQ'];
  $('chk').innerHTML=C.map((c,i)=>`<div class="ck${c[0]?' on':''}"><div class="st ${c[0]?'y':'n'}">${c[0]?'✓ ':''}${nm[i]}</div><div>${c[1]}</div><small>${c[2]}</small></div>`).join('');
  // 신호 기록: 살 종목이 바뀐 날 + 가진 QLD·TQQQ를 QQQ로 옮긴 신고가 날
  if(D.changes){const ev=D.changes.map(c=>[c[0],c[1],+c[2]]).concat(athSells().map(x=>[x[0],'SELL',x[1]])).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:(a[1]==='SELL'?1:-1));
    $('hist').innerHTML=ev.slice(-8).reverse().map(c=>`<tr><td>${c[0]}</td><td><span class="tag ${c[1]==='SELL'?'t-SELL':'t-'+c[1]}">${c[1]==='SELL'?'팔기→QQQ':c[1]}</span></td><td>$${c[2].toFixed(2)}</td></tr>`).join('')}
  try{renderSell()}catch(e){console.warn('매도 표시 실패',e)}
}

const QZ={above:['대기','120주선 위','--mut'],between:['매수 구간','120주선 아래','--l2'],below:['강한 매수 구간','200주선 아래','--l3']};
window.qldWeekly=()=>D&&D.qldw;
function drawQW(){
  const Q=D&&D.qldw,box=$('qw');if(!Q||!box)return;const qr=pxCur()==='krw'?pxRate(false):0,qm=v=>pxFmt(v,qr);
  const g=(a,b)=>((a/b-1)*100).toFixed(1)+'%',z=QZ[Q.zone];
  const lines=Q.zone==='above'?[`QLD가 <b>${qm(Q.ma120)}</b>(${g(Q.ma120,Q.close)}) 아래로 주봉 마감하면 매수 구간이에요.`,`200주선 <b>${qm(Q.ma200)}</b>(${g(Q.ma200,Q.close)}) 아래면 더 강한 매수 구간이에요.`]
   :Q.zone==='between'?[`120주선 ${qm(Q.ma120)} 아래(${g(Q.close,Q.ma120)})라 매수 구간이에요.`,`200주선 <b>${qm(Q.ma200)}</b>(${g(Q.ma200,Q.close)})까지 내려가면 더 강한 매수 구간이에요.`]
   :[`200주선 ${qm(Q.ma200)}보다도 ${g(Q.close,Q.ma200)} 아래예요. 가장 강한 매수 구간이에요.`];
  const nm={above:'대기',between:'매수',below:'강한 매수'};
  zsFetchLive(false);const QL=(window.ZLIVE||{}).QLD,Lp=QL&&QL.price>0&&QL.date>=Q.date?QL:null,lz=Lp?(Lp.price<Q.ma200?'below':Lp.price<Q.ma120?'between':'above'):Q.zone,lzz=QZ[lz];
  box.innerHTML=`${pxHero({nm:'QLD',L:Lp?{price:Lp.price,when:pxWhen(Lp)}:null,wait:ZL_ERR||(ZL_DONE?'현재가를 못 받았어요(1분 뒤 다시 받아요).':'현재가를 받는 중…'),
     close:Q.close,cd:Q.date.slice(5).replace('-','/')+' 주봉',tag:[lzz[0]+(Lp?' (잠정)':''),lzz[2]],zl:`120주선 대비 ${pxPc(Lp?Lp.price:Q.close,Q.ma120)}`,
     refs:[[Q.ma200,'200주선','--l3'],[Q.ma120,'120주선','--l2']],
     foot:`주봉 종가 기준(${Q.date}, 이번 주는 금요일 종가로 확정) · ${z[0]} · 120주선 ${qm(Q.ma120)} · 200주선 ${qm(Q.ma200)}${Lp?' · 아래 설명은 주봉 종가 기준이에요':''}`})}
   <ul class="nowl">${lines.map(t=>`<li>${t}</li>`).join('')}</ul>
   <div class="chips per" id="qwper" role="tablist" aria-label="기간"></div>
   <div class="leg"><span><i class="ln" style="background:var(--ink)"></i>대기</span><span><i class="ln" style="background:var(--l2)"></i>매수 구간</span><span><i class="ln" style="background:var(--l3)"></i>강한 매수 구간</span></div>
   <p class="zbadge" id="qwzb"></p>
   <div class="chart" id="qwc"><svg id="qws"></svg><div class="tip" id="qwt"></div></div>
   <p class="note">${pxCur()==='krw'?'가격은 지금 환율로 바꾼 원화예요. ':''}120주선과 200주선 사이 주황 띠는 매수 구간, 200주선 아래 보라는 강한 매수 구간이에요. 가격선 색이 그 주 구간. 세로축은 로그 눈금.</p>
   <details><summary class="note">구간이 바뀐 기록</summary><table><tbody>${Q.changes.slice().reverse().map(c=>`<tr><td>${c[0]}</td><td>${nm[c[1]]}</td><td>${qm((+c[2]))}</td></tr>`).join('')}</tbody></table></details>`;
  perChips($('qwper'),QW_PER,'qw.per','3년',drawQW);pxBind(box,drawQW);
  // 구간 색칠형: 120~200주선 사이 주황 띠(매수), 200주선 아래 보라(강한 매수), 가격선 색 = 그 주 구간
  const K=pxK(false),svg=$('qws'),W=svg.clientWidth||340,H=Math.max(240,Math.min(360,W*.6)),m={l:44,r:46,t:10,b:24};svg.setAttribute('height',H);
  const cut=perCut(Q.series[Q.series.length-1][0],QW_PER[perGet('qw.per',QW_PER,'3년')]);
  const S=Q.series.filter(r=>r[0]>=cut).map(r=>[r[0],r[1]*K,r[2]*K,r[3]*K]),vals=S.flatMap(r=>[r[1],r[2],r[3]]),lo=Math.min(...vals)*.95,hi=Math.max(...vals)*1.04,L=Math.log;
  const fy=v=>H-m.b-(L(v)-L(lo))/(L(hi)-L(lo))*(H-m.t-m.b);const ys=K>1?pxLogTicks(lo,hi):[10,20,30,40,50,70,100,150,200].filter(v=>v>=lo&&v<=hi);
  const fx=axes(svg,W,H,m,S[0][0],S[S.length-1][0],ys.length>5?ys.filter((v,i)=>i%2===0):ys,fy,v=>pxAx(v,K));const xs=S.map(r=>fx(r[0]));
  const cI=css('--ink'),c2=css('--l2'),c3=css('--l3'),cM=css('--mut'),bot=H-m.b,Y=f=>S.map(r=>fy(f(r)));
  const zone=r=>r[1]>=r[2]?'A':(r[1]>=r[3]?'B':'C'),zc={A:cI,B:c2,C:c3};
  let gs=areaBetween(xs,Y(r=>Math.max(r[2],r[3])),Y(r=>r[3]),c2,.16)+areaBetween(xs,Y(r=>Math.min(r[2],r[3])),xs.map(()=>bot),c3,.13);
  gs+=`<path d="${pathOf(S.map((r,i)=>[xs[i],fy(r[2])]))}" fill="none" stroke="${c2}" stroke-width="1.2" stroke-opacity=".8"/><path d="${pathOf(S.map((r,i)=>[xs[i],fy(r[3])]))}" fill="none" stroke="${c3}" stroke-width="1.2" stroke-opacity=".8"/>`;
  gs+=segLine(xs,Y(r=>r[1]),S.map(zone),zc,2.4);
  const yU=Y(r=>Math.max(r[2],r[3]));
  gs+=zoneTag(xs,xs.map(()=>m.t+2),yU,'대기',cM)+zoneTag(xs,yU,Y(r=>r[3]),'매수 구간',c2)+zoneTag(xs,Y(r=>Math.min(r[2],r[3])),xs.map(()=>bot),'강한 매수 구간',c3);
  const lr=S[S.length-1],xe=xs[xs.length-1];
  {const pc=(a,b)=>((a/b-1)*100>0?'+':'')+((a/b-1)*100).toFixed(1)+'%',zl=zone(lr);
   zBadge($('qwzb'),{A:'--mut',B:'--l2',C:'--l3'}[zl],`지금 ${{A:'대기',B:'매수 구간',C:'강한 매수 구간'}[zl]}`,zl==='A'?`120주선 위 ${pc(lr[1],lr[2])}`:zl==='B'?`120주선 아래 ${pc(lr[1],lr[2])} · 200주선 위 ${pc(lr[1],lr[3])}`:`200주선 아래 ${pc(lr[1],lr[3])}`)}
  gs+=`<circle cx="${xe}" cy="${fy(lr[1])}" r="3.5" fill="${zc[zone(lr)]}"/>`+endLbl([[K>1?pxAx(lr[1],K):`$${Math.round(lr[1])}`,fy(lr[1]),zc[zone(lr)],800],['120주',fy(lr[2]),cM],['200주',fy(lr[3]),cM]],xe,bot);
  svg.insertAdjacentHTML('beforeend',gs);
  const dot=el(svg,'circle',{r:4,stroke:css('--bg'),'stroke-width':1.5,visibility:'hidden'});
  hover($('qwc'),svg,$('qwt'),W,m,xs,i=>{const r=S[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',fy(r[1]));dot.setAttribute('fill',zc[zone(r)]);dot.setAttribute('visibility','visible');
    return `${r[0]} 주<br>QLD <b>${pxTip(r[1],K)}</b><br>120주선 <b>${pxTip(r[2],K)}</b><br>200주선 <b>${pxTip(r[3],K)}</b><br><b style="color:${zc[zone(r)]}">${{A:'대기',B:'매수 구간',C:'강한 매수 구간'}[zone(r)]}</b>`});
  const h0=$('qwc')._hide;$('qwc')._hide=()=>{h0();dot.setAttribute('visibility','hidden')};
}
// ── 구간 색칠형 공통 ──
const QW_PER={'1년':1,'3년':3,'전체':99};
const perGet=(key,P,def)=>{const v=localStorage.getItem(key);return v in P?v:def};
const perCut=(last,y)=>new Date(Date.parse(last)-y*365.25*864e5).toISOString().slice(0,10);
function perChips(box,P,key,def,redraw){if(!box)return;const cur=perGet(key,P,def);
  box.innerHTML=Object.keys(P).map(k=>`<button class="chip" role="tab" data-k="${k}" aria-selected="${k===cur}">${k}</button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{localStorage.setItem(key,b.dataset.k);redraw()})}
// 선을 구간마다 색을 바꿔 그림(앞 구간 끝점과 이어지게 한 점 겹침)
function segLine(xs,ys,zs,zc,w){let g='',s0=0;for(let i=1;i<=xs.length;i++){if(i===xs.length||zs[i]!==zs[s0]){const j=Math.max(0,s0-1);g+=`<path d="${pathOf(xs.slice(j,i).map((x,k)=>[x,ys[j+k]]))}" fill="none" stroke="${zc[zs[s0]]}" stroke-width="${w}" stroke-linejoin="round"/>`;s0=i}}return g}
// 두 선 사이 칠하기(a 위, b 아래 화면 좌표)
function areaBetween(xs,a,b,fill,op){const P=(ys)=>xs.map((x,i)=>x.toFixed(1)+' '+ys[i].toFixed(1));return `<path d="M${P(a).join('L')}L${P(b).reverse().join('L')}Z" fill="${fill}" fill-opacity="${op}"/>`}
// 구간 이름표: top~bot 띠가 가장 넓은 곳(양 끝 50px 안쪽)에 글자, 너무 좁으면 안 씀
function zoneTag(xs,top,bot,txt,col,minH=18){const n=xs.length,x0=xs[0]+52,x1=xs[n-1]-52;let bi=-1,bh=0;
  for(let i=0;i<n;i++){if(xs[i]<x0||xs[i]>x1)continue;const h=bot[i]-top[i];if(h>bh){bh=h;bi=i}}
  if(bi<0||bh<minH)return '';
  return `<text x="${xs[bi].toFixed(1)}" y="${((top[bi]+bot[bi])/2+4).toFixed(1)}" text-anchor="middle" style="fill:${col};font-size:11.5px;font-weight:800;paint-order:stroke;stroke:${css('--bg')};stroke-width:3px;stroke-linejoin:round">${txt}</text>`}
// 그래프 위 '지금 OO 구간' 배지
function zBadge(el,cv,t,sub){if(!el)return;el.innerHTML=`<b style="background:color-mix(in srgb,var(${cv}) 16%,transparent);color:var(${cv})">${t}</b><span>${sub}</span>`}
// 끝 이름표: 겹치면 위아래로 벌림
function endLbl(list,xe,bot){const lb=list.map(x=>x.slice()).sort((a,b)=>a[1]-b[1]);for(let i=1;i<lb.length;i++)lb[i][1]=Math.max(lb[i][1],lb[i-1][1]+14);
  const over=lb[lb.length-1][1]-bot;if(over>0){lb[lb.length-1][1]-=over;for(let i=lb.length-2;i>=0;i--)lb[i][1]=Math.min(lb[i][1],lb[i+1][1]-14)}
  return lb.map(([t,y,c,w])=>`<text x="${xe+6}" y="${y+4}" style="fill:${c};font-size:11.5px;font-weight:${w||700}">${t}</text>`).join('')}
function run(){
  const st=$('st').value||'2010-03',amt=Math.max(1,+$('amt').value||100),tx=$('tax').checked,cyc=$('cyc').value==='m'?'m':'d';
  try{localStorage.setItem('bt',JSON.stringify({st,amt,tx,cyc}))}catch(e){}
  res=backtest(st,amt,tx,cyc);const dayTxt=r=>r.day?`매 거래일 종가에 하루 ${(r.each*1e4).toLocaleString('ko-KR',{maximumFractionDigits:0})}원씩(월 ${amt.toLocaleString('ko-KR')}만원×12÷252)`:`매달 첫 거래일 종가에 ${amt.toLocaleString('ko-KR')}만원씩`;const r=res;const diff=r.S/r.B-1;const y=st.slice(0,4);
  const X=v=>`원금의 ${(v/r.inv).toFixed(1)}배`,one=v=>v>=1e4?(v/1e4).toFixed(1)+'억':Math.round(v).toLocaleString('ko-KR')+'만';
  Fig.put($('btfig'),'bt',{hd:['QQQ만 샀을 때보다',`${Math.abs(Math.round(diff*100))}% ${diff>=0?'더':'덜'} 불었어요`],nt:`${y}년 ${+st.slice(5)}월부터 ${r.day?'매일':'매달'}, 월 <b>${amt.toLocaleString('ko-KR')}만원</b>씩 적립${tx?' · 양도세 반영':''}`,fig:'cols',items:[
    {c:'light-dark(#c3cad1,#46505b)',v:r.inv,n:'넣은 원금',s:r.day?`${(r.buys.Q+r.buys.L2+r.buys.L3).toLocaleString('ko-KR')}거래일 · 하루 ${(r.each*1e4).toLocaleString('ko-KR',{maximumFractionDigits:0})}원`:`${r.months}개월`,t:won(r.inv),lt:one(r.inv)},
    {c:'var(--ink)',v:r.B,n:'QQQ만',s:`연환산 수익률(IRR) ${(r.irrB*100).toFixed(1)}%<br>최대 하락 ${pct0(r.mddB)}`,t:won(r.B),lt:one(r.B),u:X(r.B)},
    {c:'var(--q)',v:r.S,n:'이평선 전략',s:`연환산 수익률(IRR) ${(r.irrS*100).toFixed(1)}%<br>최대 하락 ${pct0(r.mddS)}(${r.mddSd.slice(0,7)})`,t:won(r.S),lt:one(r.S),u:X(r.S)}]});
  const F=[['','연환산 수익률(IRR)',`${(r.irrS*100).toFixed(1)}%`,`QQQ만 ${(r.irrB*100).toFixed(1)}%`],
   ['','계좌 최대 하락',pct0(r.mddS),`QQQ만 ${pct0(r.mddB)} · ${r.mddSd.slice(0,7)}`]];
  if(tx)F.push(['','낸 양도세(추정)',won(r.taxPaid),'스위칭 때 22%, 연 250만 공제']);
  $('figs').innerHTML=F.map(f=>`<div class="fig ${f[0]}"><span>${f[1]}</span><b>${String(f[2]).replace(/(\d)(억|만|원)/g,'$1<em class="u">$2</em>')}</b><small>${f[3]}</small></div>`).join('');
  $('tb').tBodies[0].innerHTML=r.sw.length?r.sw.slice().reverse().map(s=>`<tr><td>${s[0]}</td><td>${won(s[1])}</td><td>${s[2]<.01?(s[2]*100).toFixed(1)+'%':pct0(s[2])}</td>${tx?`<td>${won(s[3])}</td>`:''}</tr>`).join(''):'<tr><td colspan="3">이 기간엔 스위칭이 없었어요</td></tr>';
  $('tbtax').hidden=!tx;
  $('ybn').innerHTML=`<b>${y}년 ${+st.slice(5)}월부터 ${dayTxt(r)}</b> 산다고 가정했어요(위 '적립 시작'·'적립 주기'·'월 적립액'으로 바꿀 수 있어요). 살 종목은 그 전날 QQQ 종가로 정해요: 200일선 위면 QQQ, 200일선 아래면 QLD, 200일선과 1000일선 둘 다 아래면 TQQQ. 이미 산 건 그대로 두고, QQQ 종가가 신고가인 날 가진 QLD·TQQQ를 전부 QQQ로 옮겨요. 'QQQ만'은 같은 날 같은 금액으로 QQQ만 샀을 때예요. 수익률은 그해 새로 넣은 돈을 빼고 계산했고, ${r.years.length?r.years[r.years.length-1].y+'년은 지금까지예요.':''}${tx?' 양도세(신고가 날 옮길 때 22%)는 반영했고, 수수료·환율은 넣지 않았어요.':' 세금·수수료·환율은 계산에 넣지 않았어요.'}`;
  $('yb').innerHTML=r.years.slice().reverse().map(o=>`<tr><td>${o.y}</td><td class="${spcls(o.rS)}">${pct(o.rS)}</td><td class="${spcls(o.rB)}">${pct(o.rB)}</td><td>${(o.rS-o.rB>=0?'+':'')+((o.rS-o.rB)*100).toFixed(1)}%p</td><td>${won(o.S)}</td></tr>`).join('');
  const m=D.meta;
  $('asm').innerHTML=[
   `시세: 야후 파이낸스 일별 종가, ${m.last}까지. 수익률은 배당 재투자를 반영한 수정주가 기준이고, 신호(이평선·신고가)는 QQQ 종가로 판단해요.`,
   `${r.day?'매 거래일(주식모으기처럼)':'매달 첫 거래일'}에 전날 종가 기준 신호로 종목을 고르고 그날 종가에 사요.${r.day?' 매일 적립의 하루 금액은 월 적립액×12÷252(1년 거래일 약 252일)예요.':''} 이미 산 종목은 팔지 않고 두다가, QQQ 종가가 신고가인 날에만 가진 QLD·TQQQ를 전부 팔아 그날 종가에 QQQ로 옮겨요.`,
   `이 기간 매수 ${r.day?'일수':'횟수'}: QQQ ${r.buys.Q}${r.day?'일':'번'}, QLD ${r.buys.L2}${r.day?'일':'번'}, TQQQ ${r.buys.L3}${r.day?'일':'번'}.`,
   `실제 ETF가 없던 기간은 QQQ 하루 수익률에 배수를 곱하고 연 ${(m.drag2*100).toFixed(1)}%(2배)·${(m.drag3*100).toFixed(1)}%(3배)를 빼서 만들었어요. 이 차감률은 실제 QLD(${m.qld_real_from}~)·TQQQ(${m.tqqq_real_from}~)와 누적 수익이 맞도록 맞춘 값이에요. 2000년대 초는 금리가 높아 실제 비용이 더 컸을 수 있어서, 2010년 이전 시작 결과는 전략에 다소 유리하게 나와요.`,
   `QQQ 상장(${m.qqq_real_from}) 전 이평선은 나스닥100 지수로 이어 붙여 계산했어요.`,
   tx?`양도세: 스위칭 때 QLD·TQQQ 차익에 22%를 매기고 해마다 250만 원을 공제했어요(만원 단위 근사). QQQ는 팔지 않으니 세금이 없어요. 수수료, 환전 비용, 환율 변동은 넣지 않았어요.`:`세금(해외주식 양도세 22%, 스위칭 때 차익 실현), 매매 수수료, 환전 비용, 환율 변동은 넣지 않았어요. 위의 '양도세 반영'을 켜면 세금을 빼고 계산해요.`,
   `과거 결과예요. 앞으로 같은 결과가 난다는 보장은 없고, 레버리지 ETF는 횡보·급락장에서 원금이 크게 줄 수 있어요.`
  ].map(t=>`<li>${t}</li>`).join('');
  draw();
}

// ── 전략 표 + 선택한 전략 그래프 ──
const DIPN={SPY:'SPY 하락장 5지표',QQQ:'QQQ 하락장 5지표'};
function dipChecks(t){
  const X=D.dips[t],F=D.dips.FG,V=D.dips.VIX;
  return [
   ['공포탐욕 지수','20 미만',F?F.score.toFixed(0)+(F.rating?` (${{'extreme fear':'극단적 공포',fear:'공포',neutral:'중립',greed:'탐욕','extreme greed':'극단적 탐욕'}[F.rating]||F.rating})`:''):'못 받음',F?F.score<20:false],
   ['VIX','30 이상',V?V.close.toFixed(2):'-',V?V.close>=30:false],
   [`${t} RSI(14)`,'30 이하',X.rsi.toFixed(1),X.rsi<=30],
   [`${t} 200일선`,'아래로 이탈',`$${X.close.toFixed(2)} / $${X.ma200.toFixed(2)} (${((X.close/X.ma200-1)*100).toFixed(1)}%)`,X.close<X.ma200],
   [`${t} 고점 대비`,`${X.dd_th}% 이하`,`${X.dd.toFixed(1)}% (고점 $${X.ath.toFixed(2)})`,X.dd<=X.dd_th]];
}
function strategies(){
  const L=[];const S=signalInfo();
  const g=(a,b)=>((a/b-1)*100).toFixed(1)+'%';
  L.push({id:'ma',name:'QQQ 200·1000일선 적립',pos:`${S.name} 적립`,cls:{Q:'--q',L2:'--l2',L3:'--l3'}[S.k],why:`QQQ $${S.px.toFixed(2)}, 200일선 대비 ${g(S.px,S.m2)}, 1000일선 대비 ${g(S.px,S.m1)}`});
  const Q=D.qldw;if(Q){const z=QZ[Q.zone];L.push({id:'qw',name:'QLD 주봉 120·200주선',pos:z[0],cls:z[2],why:`QLD $${Q.close.toFixed(2)}, 120주선 대비 ${g(Q.close,Q.ma120)}, 200주선 대비 ${g(Q.close,Q.ma200)}`})}
  if(D.dips)['SPY','QQQ'].forEach(t=>{if(!D.dips[t])return;const c=dipChecks(t),n=c.filter(x=>x[3]).length;
    L.push({id:t,name:DIPN[t],pos:n>=3?`강한 매수 신호 (${n}/5)`:n>=1?`일부 충족 (${n}/5)`:'신호 없음 (0/5)',cls:n>=3?'--l3':n>=1?'--l2':'--mut',why:c.filter(x=>x[3]).map(x=>x[0]).join(', ')||'충족한 지표 없음'})});
  const Z=D.qz;if(Z){const q=QZZ[Z.zone]||QZZ.mid;L.push({id:'qz',name:'QQQ 200일선 Z-Score',pos:`${q[0]} (Z ${Z.z.toFixed(2)})`,cls:q[1],why:`QQQ $${Z.price.toFixed(2)}, 200일선 대비 ${g(Z.price,Z.ma)} (10년 평균 ${Z.mean>0?'+':''}${Z.mean}%)`})}
  if(D.zs||D.qz){const H=zsHeld(),ks=(H&&H.length?H:zsAll()).filter(k=>zsObj(k)),lo=ks.slice().sort((a,b)=>zsObj(a).z-zsObj(b).z)[0];
    if(lo){const o=zsObj(lo),q=QZZ[o.zone]||QZZ.mid;L.push({id:'zs',name:'보유 종목 Z-Score',pos:`${lo} ${q[0]} (Z ${o.z.toFixed(2)})`,cls:q[1],why:ks.map(k=>`${k} ${zsObj(k).z.toFixed(2)}`).join(' · ')+(H&&H.length?'':H?' (가진 종목 중 해당 없음, 전체 종목)':' (가계부 시트 불러오기 전이라 전체 종목)')})}}
  const M=D.mvrv;if(M){const z=BZ[bzAt(M.z,M.price,M.real)];L.push({id:'btc',name:'비트코인 MVRV Z-Score',pos:`${z[0]} (Z ${M.z.toFixed(2)})`,cls:z[1],why:`BTC $${Math.round(M.price).toLocaleString('en-US')}, 실현가격 $${Math.round(M.real).toLocaleString('en-US')} 대비 ${((M.price/M.real-1)*100).toFixed(1)}%`})}
  return L;
}
let SEL=localStorage.getItem('strat.sel')||'ma';
function renderPick(L){const s=L.find(x=>x.id===SEL)||L[0];
  $('shead').innerHTML=Fig.head('지금 보는 전략',`<span class="long">${s.name}</span>`)+`<p class="note cu-nt"><span class="dot" style="--c:var(${s.cls})">${s.pos}</span></p>`;
  $('ssel').innerHTML=L.map(x=>`<button class="chip" role="tab" data-id="${x.id}" aria-selected="${x.id===SEL}">${x.name}</button>`).join('');
  $('ssel').querySelectorAll('button').forEach(b=>b.onclick=()=>{SEL=b.dataset.id;localStorage.setItem('strat.sel',SEL);renderTable();showSel(false)})}
function renderTable(){
  const L=strategies();if(!L.find(s=>s.id===SEL))SEL='ma';const P=buyPlan(),amt=id=>{const m=P.L.filter(x=>x.id===id||(id==='SPY'||id==='QQQ')&&x.id==='dip');return m.length?`<b>${m.map(x=>x.sym+' '+manTxt(x.man)).join('<br>')}</b>`:'<small>없음</small>'};
  // 현황: 전략마다 신호 하나(초록 매수 · 노랑 일부 · 회색 대기). 줄을 누르면 그 전략 그래프로
  const sig=s=>s.id==='ma'?0:s.id==='qw'?(D.qldw.zone==='above'?2:0):s.id==='SPY'||s.id==='QQQ'?(n=>n>=3?0:n>=1?1:2)(dipChecks(s.id).filter(x=>x[3]).length):/저평가|^사는 구간/.test(s.pos)?0:/매도|과열/.test(s.pos)?3:2;
  const SC=['var(--q)','#eda90f','light-dark(#c3cad1,#46505b)','var(--up)'],I=L.map(s=>({s,g:sig(s)})).sort((a,b)=>a.g-b.g),m0=P.L.find(x=>x.id==='ma');
  Fig.put($('ilamp'),'lamps',{hd:['이번 달 살 종목',signalInfo().name],nt:m0?`매 거래일 <b>${(Math.round(m0.man*12/252*100)*100).toLocaleString('ko-KR')}원</b> · 월 <b>${manTxt(m0.man)}원</b> (주식모으기와 별도)`:'이번 달은 따로 더 살 적립액이 없어요.',fig:'lamps',
    items:I.map(({s,g})=>({c:SC[g],sig:g,v:1,k:s.id,n:s.name,s:`${s.id==='ma'?'지금 따르는 전략':'참고 신호'}`,d:`<p>${s.why}</p><p>이번 달 추가: ${amt(s.id).replace(/<br>/g,', ').replace(/<\/?small>/g,'')}</p>`,t:`<span class="dot" style="--c:var(${s.cls})">${s.pos.replace(/ \(.*\)$/,'')}</span>`,u:(s.pos.match(/\((.*)\)$/)||[])[1]||'',tap:()=>{SEL=s.id;localStorage.setItem('strat.sel',SEL);renderTable();setSub('strat',true);$('ssel').querySelector('[aria-selected=true]')?.scrollIntoView({inline:'center',block:'nearest'})}}))});
  renderPick(L);
  window.strategyList=L;
}
// 투자 탭 하위 탭: 지금 · 전략 · 백테스트 · 보유 (이 기기에 마지막 탭 기억)
const SUBS=['now','strat','bt','hold'];let SUB=localStorage.getItem('inv.sub');if(!SUBS.includes(SUB))SUB='now';
function setSub(t,top){if(!SUBS.includes(t))t='now';SUB=t;localStorage.setItem('inv.sub',t);
  document.querySelectorAll('#isub a').forEach(a=>a.setAttribute('aria-current',a.dataset.it===t?'page':'false'));
  document.querySelectorAll('#tab-invest [data-g]').forEach(g=>g.hidden=g.dataset.g!==t);
  if(D){if(t==='strat')showSel(false);else if(t==='bt')draw()}
  if(top)scrollTo(0,0)}
window.invGo=(sub,sel)=>{if(sel){SEL=sel;localStorage.setItem('strat.sel',sel)}SUB=SUBS.includes(sub)?sub:'now';localStorage.setItem('inv.sub',SUB)};
document.querySelectorAll('#isub a').forEach(a=>a.onclick=e=>{e.preventDefault();setSub(a.dataset.it,true)});
setSub(SUB);
function showSel(scroll){
  ['ma','qw','SPY','QQQ','qz','zs','btc'].forEach(id=>{const p=$('p-'+id);if(p)p.hidden=id!==SEL});
  if(SEL==='ma')draw();else if(SEL==='qw')drawQW();else if(SEL==='btc')drawBTC();else if(SEL==='qz')drawQZ();else if(SEL==='zs')drawZS();else drawDip(SEL);
}
function drawDip(t){
  const box=$('p-'+t);if(!box||!D.dips||!D.dips[t])return;const X=D.dips[t],c=dipChecks(t),n=c.filter(x=>x[3]).length;
  // 위: 요약(몇 개 충족 + 5지표 표, 배경 톤 있는 상자) / 아래: '지표별 근거 그래프' 소제목 뒤로 지표마다 구분선과 번호 제목
  box.innerHTML=`<h2 class="sph">${DIPN[t]}</h2>
   <section class="dsum">
   <div class="dsh"><span>요약</span><small>${X.date} 종가 기준 · 공포탐욕은 CNN 값</small></div>
   <div class="dcnt"><b style="color:var(${n>=3?'--l3':n>=1?'--l2':'--mut'})">5개 중 ${n}개 충족</b><span class="dots">${c.map(x=>`<i class="${x[3]?'on':''}"></i>`).join('')}</span><small>${n>=3?'강한 매수 신호예요':`3개 이상이면 강한 매수 신호 (${3-n}개 더)`}</small></div>
   <table class="dtbl"><thead><tr><th>지표</th><th>기준</th><th>지금</th></tr></thead><tbody>${c.map(x=>`<tr class="${x[3]?'hit':''}"><td><i>${x[3]?'✓':''}</i>${x[0]}${x[3]?'<em>충족</em>':''}</td><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</tbody></table>
   </section>
   <h2 class="dsec">지표별 근거 그래프<small>공포탐욕·VIX는 오늘 값만 있어 위 표로만 봐요</small></h2>
   <div class="dblk"><h3><b>1</b>${t} 가격과 200일선</h3>
   <div class="leg"><span><i class="ln" style="background:var(--ink)"></i>${t} 종가</span><span><i class="ln" style="background:var(--l2)"></i>200일선 아래(지표 충족)</span><span><i class="ln" style="background:var(--mut)"></i>200일선</span></div>
   <p class="zbadge" id="dzb-${t}"></p>
   <div class="chart" id="dc-${t}"><svg id="ds-${t}"></svg><div class="tip" id="dt-${t}"></div></div>
   <p class="note">가격이 200일선 아래로 내려간 만큼 주황으로 칠해요(매수 신호 구간).</p></div>
   <div class="dblk"><h3><b>2</b>RSI(14) · 30 이하면 과매도</h3>
   <p class="zbadge" id="rzb-${t}"></p>
   <div class="chart" id="rc-${t}"><svg id="rs-${t}"></svg><div class="tip" id="rt-${t}"></div></div></div>
   <div class="dblk"><h3><b>3</b>고점 대비 하락률 · ${X.dd_th}% 이하면 충족</h3>
   <p class="zbadge" id="xzb-${t}"></p>
   <div class="chart" id="xc-${t}"><svg id="xs-${t}"></svg><div class="tip" id="xt-${t}"></div></div></div>`;
  const S=X.series;
  // 가격+200일선
  // 구간 색칠형: 200일선 아래로 내려간 만큼 주황, 가격선도 그 구간은 주황, 끝 이름표
  const cI=css('--ink'),c2=css('--l2'),cM=css('--mut'),cC=css('--bg'),zc={A:cI,B:c2};
  {const svg=$('ds-'+t),W=svg.clientWidth||340,H=Math.max(220,Math.min(300,W*.5)),m={l:48,r:46,t:10,b:24};svg.setAttribute('height',H);
   const vals=S.flatMap(r=>[r[1],r[2]]).filter(v=>v),lo=Math.min(...vals)*.97,hi=Math.max(...vals)*1.02;
   const fy=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b);const fx=axes(svg,W,H,m,S[0][0],S[S.length-1][0],niceTicks(lo,hi,5),fy,v=>'$'+v);const xs=S.map(r=>fx(r[0]));
   const Y1=S.map(r=>fy(r[1])),zs=S.map(r=>r[1]>=r[2]?'A':'B'),lr=S[S.length-1],xe=xs[xs.length-1];
   let g=areaBetween(xs,S.map(r=>fy(Math.max(r[1],r[2]))),Y1,c2,.2);
   g+=`<path d="${pathOf(S.map((r,i)=>[xs[i],fy(r[2])]))}" fill="none" stroke="${cM}" stroke-width="1.4"/>`+segLine(xs,Y1,zs,zc,2.2);
   g+=zoneTag(xs,S.map(r=>fy(Math.max(r[1],r[2]))),Y1,'매수 신호',c2,14);
   const gp=(lr[1]/lr[2]-1)*100;zBadge($('dzb-'+t),gp<0?'--l2':'--mut',gp<0?'지금 매수 신호':'지금 신호 아님',`200일선 ${gp<0?'아래':'위'} ${gp>0?'+':''}${gp.toFixed(1)}%`);
   g+=`<circle cx="${xe}" cy="${fy(lr[1])}" r="3.5" fill="${zc[zs[zs.length-1]]}"/>`+endLbl([[`$${Math.round(lr[1])}`,fy(lr[1]),zc[zs[zs.length-1]],800],['200일',fy(lr[2]),cM]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   const dot=el(svg,'circle',{r:4,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
   hover($('dc-'+t),svg,$('dt-'+t),W,m,xs,i=>{const r=S[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',Y1[i]);dot.setAttribute('fill',zc[zs[i]]);dot.setAttribute('visibility','visible');
     return `${r[0]}<br>${t} <b>$${r[1].toFixed(2)}</b><br>200일선 <b>$${r[2].toFixed(2)}</b> (${((r[1]/r[2]-1)*100).toFixed(1)}%)<br>RSI ${r[3].toFixed(1)} · 고점 대비 ${r[4].toFixed(1)}%`});
   const h0=$('dc-'+t)._hide;$('dc-'+t)._hide=()=>{h0();dot.setAttribute('visibility','hidden')}}
  // 아래 두 그래프: 기준선(회색 점선) 아래로 넘은 부분만 주황으로 칠하고 선도 주황
  const sub=(id,k,lo,hi,th,fmt)=>{const svg=$(id+'s-'+t),W=svg.clientWidth||340,H=140,m={l:48,r:46,t:8,b:22};svg.setAttribute('height',H);
   const fy=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b);const fx=axes(svg,W,H,m,S[0][0],S[S.length-1][0],niceTicks(lo,hi,4),fy,fmt);const xs=S.map(r=>fx(r[0]));
   const V=S.map(r=>r[k]),YV=V.map(fy),zs=V.map(v=>v<=th?'B':'A'),xe=xs[xs.length-1],v=V[V.length-1];
   let g=areaBetween(xs,xs.map(()=>fy(th)),V.map(x=>fy(Math.min(x,th))),c2,.22);
   g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${fy(th)}" y2="${fy(th)}" stroke="${cM}" stroke-dasharray="4 3"/>`+segLine(xs,YV,zs,zc,1.8);
   g+=`<text x="${W-m.r}" y="${fy(th)+13}" text-anchor="end" style="fill:${c2};font-size:11px;font-weight:800;paint-order:stroke;stroke:${cC};stroke-width:3px">↓ 매수 신호</text>`;
   const hit=v<=th;zBadge($(id+'zb-'+t),hit?'--l2':'--mut',hit?'지금 매수 신호':'지금 신호 아님',`${fmt(v)} · 기준 ${fmt(th)} ${id==='r'?'이하':'이하'}`);
   g+=`<circle cx="${xe}" cy="${fy(v)}" r="3" fill="${zc[zs[zs.length-1]]}"/>`+endLbl([[fmt(v),fy(v),zc[zs[zs.length-1]],800]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   hover($(id+'c-'+t),svg,$(id+'t-'+t),W,m,xs,i=>`${S[i][0]}<br><b>${fmt(V[i])}</b>${zs[i]==='B'?' · 기준 충족':''}`)};
  sub('r',3,0,100,30,v=>(+v).toFixed(0));
  const mn=Math.min(X.dd_th*1.3,...S.map(r=>r[4]));sub('x',4,Math.floor(mn/5)*5,0,X.dd_th,v=>(+v).toFixed(0)+'%');
}

// ── QQQ 200일선 Z-Score (구간 색칠형, MVRV와 같은 모양) ──
// 이격도 = ln(종가 ÷ 200일선), Z = (오늘 이격도 − 최근 10년 평균) ÷ 최근 10년 표준편차. QLD·TQQQ도 QQQ 값으로 봄
// 구간(1990~2026 백테스트로 정함 2026-12-15): Z ≤ −2 저평가, Z ≤ −2.5 강한 저평가, Z ≥ 2 과열(매도 신호 아님)
const QZZ={low2:['강한 저평가','--l3'],low:['저평가','--l2'],mid:['보통','--mut'],hot:['과열','--warn']};
const QZ_PER={'1년':1,'3년':3,'10년':10,'전체':99};
function drawQZ(){
  const Z=D&&D.qz,box=$('p-qz');if(!Z||!box)return;zsFetchLive(false);
  const [T1,T2,TH]=Z.th||[-2,-2.5,2],mi=t=>String(t).replace(/-/g,'−'),zt=v=>mi((+v).toFixed(v%1?1:0)),zf=v=>mi((+v).toFixed(2)),usd=v=>pxFmt(v,pxCur()==='krw'?pxRate(false):0),pc=(a,b)=>{const v=(a/b-1)*100;return (v>0?'+':'')+v.toFixed(1)+'%'};
  const q=QZZ[Z.zone]||QZZ.mid,at=p=>`약 <b>${usd(p)}</b>(${mi(pc(p,Z.price))})`;
  const warn=`평소(아무 날이나 산 경우) 1년 뒤 오른 비율이 84%(평균 +19%)라, 이 구간이 더 자주 오르는 건 아니에요. 오를 때 더 크게 올랐을 뿐이고, 들어온 뒤 몇 달은 더 내린 적이 많아요.`;
  const lines=Z.zone==='low2'?[`Z ${zf(Z.z)}로 ${zt(T2)} 이하예요. QQQ가 200일선 아래로 평소(최근 10년)보다 훨씬 많이 내려가 있어요. 1990년 이후 처음 이 구간에 들어가 1년이 지난 8번 중 6번은 올랐어요(평균 +35%).`,warn+` 2000년(닷컴)·2022년처럼 1년 뒤에도 더 내린 적이 있어서 한 번에 사기보다 나눠 사는 구간으로 보세요.`]
   :Z.zone==='low'?[`Z ${zf(Z.z)}로 ${zt(T1)} 이하라 <b>저평가</b>(많이 내린) 구간이에요. 1990년 이후 처음 들어가 1년이 지난 8번 중 6번은 올랐어요(평균 +24%).`,warn,`강한 저평가(Z ${zt(T2)})는 지금 기준 ${at(Z.p_low2)}부터예요.`]
   :Z.zone==='hot'?[`Z ${zf(Z.z)}로 ${zt(TH)} 이상이라 200일선보다 평소보다 많이 올라 있어요.`,`과거엔 이 구간에서도 1년 뒤 오른 경우가 많아서(7번 중 6번, 평균 +31%) <b>매도 신호는 아니에요</b>. 몰아서 사지 말자는 정도로 보세요.`]
   :[`저평가(Z ${zt(T1)})는 지금 기준 ${at(Z.p_low)}, 강한 저평가(Z ${zt(T2)})는 ${at(Z.p_low2)}부터예요.`,`과열(Z ${zt(TH)})은 ${at(Z.p_hot)}부터예요. 날마다 200일선이 움직여서 이 가격도 조금씩 바뀌어요.`];
  box.innerHTML=`<h2 class="sph">QQQ 200일선 Z-Score</h2><section class="card">
   ${(()=>{const Lv=zsLive('QQQ'),ql=Lv?QZZ[Lv.zone]||QZZ.mid:q;return pxHero({nm:'QQQ',L:Lv?{price:Lv.price,when:pxWhen(Lv)}:null,wait:ZL_ERR||(ZL_DONE?'현재가를 못 받았어요(1분 뒤 다시 받아요).':'현재가를 받는 중…'),
     close:Z.price,cd:Z.date.slice(5).replace('-','/')+' 종가',tag:[ql[0],ql[1]],zl:Lv?`현재가 Z ${zf(Lv.z)}`:`Z ${zf(Z.z)}`,
     refs:[[Lv?Lv.at(T2):Z.p_low2,'강한 저평가','--l3'],[Lv?Lv.at(T1):Z.p_low,'저평가','--l2'],[Lv?Lv.ma:Z.ma,'200일선','--mut'],[Lv?Lv.at(TH):Z.p_hot,'과열','--warn']],
     foot:`종가 기준(${Z.date}) Z ${zf(Z.z)} · ${q[0]} · 200일선 ${usd(Z.ma)} (${mi(pc(Z.price,Z.ma))}) · 아래 설명은 종가 기준이에요`})})()}
   <ul class="nowl">${lines.filter(Boolean).map(t=>`<li>${t}</li>`).join('')}</ul>
   <div class="chips per" id="qzper" role="tablist" aria-label="기간"></div>
   <h3 class="note">200일선 이격도 Z-Score · ${zt(T1)} 아래 저평가, ${zt(T2)} 아래 강한 저평가, ${zt(TH)} 위 과열</h3>
   <div class="leg"><span><i class="ln" style="background:var(--warn)"></i>과열</span><span><i class="ln" style="background:var(--ink)"></i>보통</span><span><i class="ln" style="background:var(--l2)"></i>저평가</span><span><i class="ln" style="background:var(--l3)"></i>강한 저평가</span></div>
   <p class="zbadge" id="qzb"></p>
   <div class="chart" id="qzc"><svg id="qzs"></svg><div class="tip" id="qzt"></div></div>
   <h3 class="note">QQQ 가격과 200일선 · 세로축 로그 눈금${pxCur()==='krw'?' · 원화는 지금 환율로 바꾼 값':''}</h3>
   <div class="chart" id="qpc"><svg id="qps"></svg><div class="tip" id="qpt"></div></div>
   <p class="note">QLD·TQQQ는 QQQ를 2배·3배로 따라가서 같은 Z로 봐요. 비트코인 MVRV처럼 '보유자 평균 매수가'를 쓸 수 없는 주식에선, 가격이 200일선에서 평소보다 얼마나 멀리 떨어졌는지로 싸고 비싼 정도를 봐요. 가격이 200일선 아래로 내려간 만큼 주황으로 칠하고, 가격선 색이 그날 구간이에요.</p>
   <p class="note">계산: 이격도 = 종가 ÷ 200일선(로그). Z = (오늘 이격도 − 최근 10년 평균) ÷ 최근 10년 표준편차. 지금 10년 평균 이격도는 ${Z.mean>0?'+':''}${Z.mean}%, 표준편차는 ${Z.sd}%p예요. QQQ 상장(1999) 전은 나스닥100 지수를 이어 붙였어요. 매일 아침 7시에 갱신해요.</p>
   <p class="note">기준을 정한 근거(1990~2026, 처음 들어간 날 기준, 1년 지난 것만): Z ${zt(T1)} 아래 8번은 1년 뒤 6번 오름(평균 +24%), ${zt(T2)} 아래 8번도 6번 오름(평균 +35%). 같은 하락장들이 겹쳐 세어진 거라 표본이 적어요. 더 깊은 Z −3 아래는 4번 중 1번만 올라서(평균 −5%) '낮을수록 좋다'도 아니에요. 아무 날이나 산 경우는 1년 뒤 84% 오름(평균 +19%)이에요.</p>
   <p class="note">근래 바닥(일별 Z): 2018-12 −2.9, 2020-03 −4.2, 2022-06 −4.9, 2025-04 −2.7. 2년 넘은 구간 그래프는 주마다 한 점(그 주 가장 멀리 간 날)이에요. Z ${zt(TH)} 위로 간 7번은 1년 뒤 6번 올라(평균 +31%) 과열은 '팔 때'가 아니에요. 2000년·2008년·2022년엔 저평가에 들어간 뒤 몇 달 더 내렸어요. 과거 패턴일 뿐이에요.</p>
   <p class="note">저평가·강한 저평가에 들어가는 날 알림이 가요. 한 번 알린 뒤엔 Z가 −1.5 위로 올라와야 다시 알려요.</p>
   <details><summary class="note">구간이 바뀐 기록</summary><table><tbody>${Z.changes.slice().reverse().map(c=>`<tr><td>${c[0]}</td><td>${(QZZ[c[1]]||QZZ.mid)[0]}</td><td>Z ${zf(c[2])}</td></tr>`).join('')}</tbody></table><p class="note">2년 넘은 기록은 주 단위예요.</p></details></section>`;
  perChips($('qzper'),QZ_PER,'qz.per','3년',drawQZ);pxBind(box,drawQZ);
  const cut=perCut(Z.series[Z.series.length-1][0],QZ_PER[perGet('qz.per',QZ_PER,'3년')]),S=Z.series.filter(r=>r[0]>=cut);
  zCharts(S,T1,T2,TH,'qz','qp','QQQ');
}
// Z 그래프 두 개(Z 구간 색칠 + 가격·200일선 로그) 공통: QQQ Z와 보유 종목 Z가 같이 씀. A·B = 요소 id 앞부분, LB = 종목 이름
function zCharts(S,T1,T2,TH,A,B,LB){
  const mi=t=>String(t).replace(/-/g,'−'),zt=v=>mi((+v).toFixed(v%1?1:0)),zf=v=>mi((+v).toFixed(2)),usd=v=>pxFmt(v,pxCur()==='krw'?pxRate(LB==='비트코인'):0),pc=(a,b)=>{const v=(a/b-1)*100;return (v>0?'+':'')+v.toFixed(1)+'%'};
  const cI=css('--ink'),c2=css('--l2'),c3=css('--l3'),cW=css('--warn'),cM=css('--mut'),cC=css('--bg');
  const zn=r=>r[3]<=T2?'L2':r[3]<=T1?'L':r[3]>=TH?'H':'M',zc={H:cW,M:cI,L:c2,L2:c3},zs=S.map(zn),nm={H:'과열',M:'보통',L:'저평가',L2:'강한 저평가'},cv={H:'--warn',M:'--mut',L:'--l2',L2:'--l3'};
  const lr=S[S.length-1],zl=zs[zs.length-1];
  {const svg=$(A+'s'),W=svg.clientWidth||340,H=Math.max(220,Math.min(300,W*.55)),m={l:36,r:46,t:10,b:24};svg.setAttribute('height',H);
   const V=S.map(r=>r[3]),lo=Math.min(T2-.8,Math.floor(Math.min(...V))),hi=Math.max(TH+.8,Math.ceil(Math.max(...V)));
   const fy=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b);const ys=[0,T1,T2,TH].concat(niceTicks(lo,hi,4).filter(v=>Number.isInteger(v)&&v&&[T1,T2,TH].every(t=>Math.abs(v-t)>.6)));
   const fx=axes(svg,W,H,m,S[0][0],lr[0],fy(T2)-fy(T1)<13?ys.filter(v=>v!==T2):ys,fy,zt);const xs=S.map(r=>fx(r[0])),YV=V.map(fy),xe=xs[xs.length-1],bw=W-m.l-m.r;
   let g=`<rect x="${m.l}" y="${m.t}" width="${bw}" height="${fy(TH)-m.t}" fill="${cW}" fill-opacity=".1"/><rect x="${m.l}" y="${fy(T1)}" width="${bw}" height="${fy(T2)-fy(T1)}" fill="${c2}" fill-opacity=".1"/><rect x="${m.l}" y="${fy(T2)}" width="${bw}" height="${H-m.b-fy(T2)}" fill="${c3}" fill-opacity=".1"/>`;
   g+=areaBetween(xs,V.map(v=>fy(Math.max(v,TH))),xs.map(()=>fy(TH)),cW,.28)+areaBetween(xs,xs.map(()=>fy(T1)),V.map(v=>fy(Math.max(Math.min(v,T1),T2))),c2,.3)+areaBetween(xs,xs.map(()=>fy(T2)),V.map(v=>fy(Math.min(v,T2))),c3,.3);
   [[TH,cW,.9],[0,cM,.5],[T1,c2,.9],[T2,c3,.9]].forEach(([t,c,o])=>{g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${fy(t)}" y2="${fy(t)}" stroke="${c}" stroke-dasharray="4 3" stroke-opacity="${o}"/>`});
   g+=segLine(xs,YV,zs,zc,1.9);
   const tag=(y,t,c)=>`<text x="${m.l+6}" y="${y}" style="fill:${c};font-size:11.5px;font-weight:800;paint-order:stroke;stroke:${cC};stroke-width:3px;stroke-linejoin:round">${t}</text>`;
   g+=tag(fy(TH)-5,`과열 (${zt(TH)} 이상)`,cW)+tag(H-m.b-6,`강한 저평가 (${zt(T2)} 이하)`,c3)+(fy(T2)-fy(T1)>=16?tag(fy(T1)+13,`저평가 (${zt(T1)})`,c2):'');
   zBadge($(A+'b'),cv[zl],`지금 ${nm[zl]}`,`Z ${zf(lr[3])} · ${zl==='L2'?zt(T2)+' 아래':zl==='L'?zt(T1)+'~'+zt(T2):zl==='H'?zt(TH)+' 위':'저평가 '+zt(T1)+'까지 '+(lr[3]-T1).toFixed(2)}`);
   g+=`<circle cx="${xe}" cy="${fy(lr[3])}" r="3.5" fill="${zc[zl]}"/>`+endLbl([[zf(lr[3]),fy(lr[3]),zc[zl],800]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   const dot=el(svg,'circle',{r:4,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
   hover($(A+'c'),svg,$(A+'t'),W,m,xs,i=>{const r=S[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',YV[i]);dot.setAttribute('fill',zc[zs[i]]);dot.setAttribute('visibility','visible');
     return `${r[0]}<br>Z <b>${zf(r[3])}</b> · <b style="color:${zc[zs[i]]}">${nm[zs[i]]}</b><br>${LB} <b>${usd(r[1])}</b><br>200일선 <b>${usd(r[2])}</b> (${pc(r[1],r[2])})`});
   const h0=$(A+'c')._hide;$(A+'c')._hide=()=>{h0();dot.setAttribute('visibility','hidden')}}
  // 가격 그래프(로그): 200일선 회색, 가격이 그 아래면 사이를 주황으로, 가격선 색 = 그날 구간
  {const K=pxK(LB==='비트코인'),SP=S.map(r=>[r[0],r[1]*K,r[2]*K,r[3]]),svg=$(B+'s'),W=svg.clientWidth||340,H=Math.max(200,Math.min(280,W*.5)),m={l:52,r:46,t:10,b:24};svg.setAttribute('height',H);
   const vals=SP.flatMap(r=>[r[1],r[2]]),lo=Math.min(...vals)*.95,hi=Math.max(...vals)*1.05,Lg=Math.log;
   const fy=v=>H-m.b-(Lg(v)-Lg(lo))/(Lg(hi)-Lg(lo))*(H-m.t-m.b);
   const ys=pxLogTicks(lo,hi);
   const fx=axes(svg,W,H,m,S[0][0],lr[0],ys,fy,v=>pxAx(v,K));const xs=S.map(r=>fx(r[0])),Y1=SP.map(r=>fy(r[1])),Y2=SP.map(r=>fy(r[2])),xe=xs[xs.length-1];
   let g=areaBetween(xs,Y2,Y1.map((y,i)=>Math.max(y,Y2[i])),c2,.22);
   g+=`<path d="${pathOf(xs.map((x,i)=>[x,Y2[i]]))}" fill="none" stroke="${cM}" stroke-width="1.4"/>`+segLine(xs,Y1,zs,zc,2.1);
   g+=`<circle cx="${xe}" cy="${Y1[Y1.length-1]}" r="3.5" fill="${zc[zl]}"/>`+endLbl([[K>1?pxAx(lr[1]*K,K):lr[1]>=1e4?'$'+(lr[1]/1e3).toFixed(1)+'k':'$'+Math.round(lr[1]),Y1[Y1.length-1],zc[zl],800],['200일',Y2[Y2.length-1],cM]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   const dot=el(svg,'circle',{r:4,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
   hover($(B+'c'),svg,$(B+'t'),W,m,xs,i=>{const r=SP[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',Y1[i]);dot.setAttribute('fill',zc[zs[i]]);dot.setAttribute('visibility','visible');
     return `${r[0]}<br>${LB} <b>${pxTip(r[1],K)}</b><br>200일선 <b>${pxTip(r[2],K)}</b> (${mi(pc(r[1],r[2]))})<br>Z ${zf(r[3])} · <b style="color:${zc[zs[i]]}">${nm[zs[i]]}</b>`});
   const h0=$(B+'c')._hide;$(B+'c')._hide=()=>{h0();dot.setAttribute('visibility','hidden')}}
}

// ── 보유 종목 200일선 Z-Score: '보유' 탭 종목을 골라 봄(계산·구간은 QQQ Z와 같음) ──
// data.json zs = 공개 티커별 종가 기준 Z(매일 아침 Actions). 수량·금액은 공개 저장소에 없고, 어느 종목을 가졌는지는 이 기기에서 시트로만 고름
// 현재가 기준 Z: 오늘(또는 장중) 가격 하나로 200일선만 다시 구하고, 10년 평균·표준편차는 어제 값 그대로 씀
const ZS_PER={'1년':1,'3년':3,'10년':10,'전체':99};
const zsObj=k=>k==='QQQ'?D.qz:(D.zs||{})[k];
const zsYsym=k=>k==='QQQ'?'QQQ':(zsObj(k)||{}).sym||k;
function zsHeld(){const H=window.holdings&&window.holdings();if(!H)return null;const v={};
  H.items.forEach(x=>{if(x.sym!=='CASH'&&zsObj(x.sym))v[x.sym]=(v[x.sym]||0)+x.v});return Object.keys(v).sort((a,b)=>v[b]-v[a])}
function zsAll(){return (D.qz?['QQQ']:[]).concat(Object.keys(D.zs||{}))}
const zsZone=(z,th)=>{const [lo,lo2,hot]=th||[-2,-2.5,2];return z<=lo2?'low2':z<=lo?'low':z>=hot?'hot':'mid'};
// 오늘 종가가 p가 되면 Z가 t가 되는 가격(오늘 값이 200일선에도 들어가는 것까지 넣은 정확한 값)
const zsPriceAt=(Z,newDay,t)=>{const tl=Z.tail||[],base=newDay?tl.slice(1):tl.slice(0,-1);if(base.length!==199)return NaN;const s=base.reduce((a,x)=>a+x,0),e=Math.exp(Z.mu+t*Z.sdl);return s*e/(200-e)};
// 가격이 찍힌 시각(뉴욕)으로 프리·정규장·애프터 구분(웹앱 state는 '오늘' 거래시간 기준이라 전날 애프터를 '마감'으로 줌)
function zsSess(L){if(!L.time||/업비트/.test(L.state||''))return L.state||'';try{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date(L.time)),m=+p.find(x=>x.type==='hour').value*60+ +p.find(x=>x.type==='minute').value;
  return m<570?'프리마켓 가격':m<960?(L.state==='장중'?'장중':'정규장 가격'):'애프터마켓 가격'}catch(e){return L.state||''}}
function zsLive(k){const Z=zsObj(k),L=(window.ZLIVE||{})[zsYsym(k)];if(!Z||!L||!(L.price>0)||!Z.tail||Z.tail.length<200||!(Z.sdl>0))return null;
  const newDay=L.date>Z.date;if(L.date<Z.date)return null;
  const arr=(newDay?Z.tail.slice(1):Z.tail.slice(0,-1)).concat(L.price),ma=arr.reduce((a,x)=>a+x,0)/200,z=(Math.log(L.price/ma)-Z.mu)/Z.sdl;
  return {price:L.price,ma,z,zone:zsZone(z,Z.th),newDay,state:L.state,time:L.time,at:t=>zsPriceAt(Z,newDay,t)}}
// 현재가 받기: 비트코인은 업비트 공개 시세(USDT-BTC ≈ 달러, KRW-BTC는 보유 평가액용), 주식은 가계부 시트 웹앱(Apps Script)이 야후에서 대신 받아 줌(브라우저에선 야후를 바로 못 읽음)
// 앱이 화면에 떠 있는 동안 1분마다 다시 받음. 받은 값은 Z 탭 현재가, 보유 평가액(budget.js live)에 같이 씀
window.ZLIVE=window.ZLIVE||{};let ZL_AT=0,ZL_ERR='',ZL_DONE=false,ZL_BTC=false,ZL_NOQ=false;
function zsFetchLive(force){if(!D||(!force&&Date.now()-ZL_AT<55e3))return;ZL_AT=Date.now();
  // 업비트는 순간 요청이 몰리면 429를 줌(앱 열 때 보유 평가액용 요청과 겹침) → 실패하면 3초 뒤 한 번 더
  const up=n=>fetch('https://api.upbit.com/v1/ticker?markets=KRW-BTC,USDT-BTC',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).catch(e=>{if(n)throw e;return new Promise(ok=>setTimeout(ok,3000)).then(()=>up(1))});
  up(0).then(j=>{(j||[]).forEach(x=>{if(!(x&&x.trade_price>0))return;const t=new Date(x.trade_timestamp);
    if(x.market==='KRW-BTC'){window.UPBIT=window.UPBIT||{};window.UPBIT.BTC=x.trade_price}
    else window.ZLIVE['BTC-USD']={price:x.trade_price,date:t.toISOString().slice(0,10),time:t.toISOString(),state:'실시간(업비트 USDT)'}})}).catch(()=>{}).finally(()=>{ZL_BTC=true;zsRedraw()});
  if(ZL_NOQ)return;
  const syms=zsAll().filter(k=>k!=='BTC').map(zsYsym);
  if(typeof api!=='function'||!localStorage.getItem('budget.url')||!localStorage.getItem('budget.key')){ZL_ERR='가계부 시트 연결이 없어서 주식 현재가를 못 받아요.';ZL_DONE=true;return}
  api({action:'quote',syms:syms.join(',')}).then(j=>{if(!j||!j.quotes){ZL_NOQ=true;ZL_ERR='가계부 시트 웹앱에 현재가 기능(quote)이 아직 없어요. Apps Script를 새 버전으로 배포하면 나와요.';return}
    ZL_ERR='';Object.assign(window.ZLIVE,j.quotes)}).catch(e=>{ZL_ERR='현재가를 못 받았어요: '+e.message}).finally(()=>{ZL_DONE=true;zsRedraw()})}
let ZL_PAINT=0;
function zsRedraw(){if(!D)return;renderTable();if(SUB==='strat'){if(SEL==='zs')drawZS();else if(SEL==='qz')drawQZ();else if(SEL==='qw')drawQW();else if(SEL==='btc')drawBTC()}
  // 보유 평가액·홈도 새 현재가로(너무 잦지 않게 20초에 한 번)
  if(Date.now()-ZL_PAINT>20e3){ZL_PAINT=Date.now();try{window.renderHold&&window.renderHold();window.renderHome&&window.renderHome()}catch(e){console.error(e)}}}
window.zsRedraw=zsRedraw;
setInterval(()=>{if(document.visibilityState==='visible')zsFetchLive(false)},60e3);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')zsFetchLive(false)});
// 전략 화면 위 '현재가' 머리(시안 C, 12/19): 큰 현재가 + 종가 대비 + 구간 + 구간 가격 눈금(지금 위치 점). $/₩ 바꾸기(px.cur)
// 원화 = 달러 × 환율(data.json KRW=X 전날 값). 비트코인은 업비트 원화 시세 ÷ USDT 시세 비율로 바꿔서 업비트 원화 가격과 맞춤
function pxRate(btc){const fx=((D&&D.quotes||{})['KRW=X']||{}).price||0;if(btc){const u=window.UPBIT&&window.UPBIT.BTC,l=(window.ZLIVE||{})['BTC-USD'];if(u>0&&l&&l.price>0)return u/l.price}return fx}
function pxFmt(v,r){if(!(v>0))return '-';if(r>0){const n=v*r;return n>=1e6?Math.round(n/1e4).toLocaleString('ko-KR')+'만원':Math.round(n).toLocaleString('ko-KR')+'원'}return v>=1000?'$'+Math.round(v).toLocaleString('en-US'):'$'+(+v).toFixed(2)}
function pxCur(){return localStorage.getItem('px.cur')==='krw'?'krw':'usd'}
const pxPc=(a,b)=>{const v=(a/b-1)*100;return isFinite(v)?(v>=0?'+':'−')+Math.abs(v).toFixed(1)+'%':''};
// o: {nm, L:{price,when}|null, wait(현재가 없을 때 문구), close, cd('12/16 종가'), tag:[이름,css변수], zl(구간 옆 문구), refs:[[가격,이름,css변수]], btc, foot}
function pxHero(o){const krw=pxCur()==='krw',r=krw?pxRate(o.btc):0,f=v=>pxFmt(v,krw?r:0),P=o.L?o.L.price:o.close;
  const vs=o.refs.map(x=>x[0]).concat(P,o.close).filter(v=>v>0),lo=Math.log(Math.min(...vs)*.9),hi=Math.log(Math.max(...vs)*1.08),x=v=>((Math.log(v)-lo)/(hi-lo)*100).toFixed(2)+'%';
  const refs=o.refs.filter(q=>q[0]>0).sort((a,b)=>a[0]-b[0]),near=refs.reduce((b,q)=>!b||Math.abs(Math.log(q[0]/P))<Math.abs(Math.log(b[0]/P))?q:b,null);
  const ticks=refs.map((q,i)=>`<i class="pxt" style="left:${x(q[0])};background:var(${q[2]})"></i><span class="pxl ${i%2?'up':'dn'}" style="left:${x(q[0])}">${q[1]}<br>${f(q[0])}</span>`).join('');
  return `<div class="pxh"><div class="pxtop"><small>${o.nm} ${o.L?'현재가 · '+o.L.when:o.cd}</small><button class="curtg" aria-label="${krw?'원화로 보는 중, 누르면 달러로':'달러로 보는 중, 누르면 원화로'}"><span class="${krw?'':'on'}">$</span><span class="${krw?'on':''}">₩</span></button></div>
   <b class="pxbig${o.L?'':' none'}">${f(P)}</b>
   ${krw&&!(r>0)?'<small>환율이 아직 없어서 달러로 보여요.</small>':''}
   <div class="pxrow"><span class="tag" style="--c:var(${o.tag[1]})">${o.tag[0]}</span><small>${o.L?`<em class="${P>=o.close?'up':'dn'}">${pxPc(P,o.close)}</em> ${o.cd} ${f(o.close)} 대비 · `:''}${o.zl}</small></div>
   ${o.L?'':`<small>${o.wait}</small>`}
   <div class="pxs"><i class="pxbar"></i>${ticks}${o.L?`<i class="pxc" style="left:${x(o.close)}"></i>`:''}<i class="pxd" style="left:${x(P)}"></i></div>
   <small>● ${o.L?'현재가 &nbsp;○ 종가':'종가'}${near?` · ${near[1]} ${f(near[0])}까지 ${pxPc(near[0],P)}`:''}${krw&&r>0?` · 환율 ${Math.round(r).toLocaleString('ko-KR')}원${o.btc?'(업비트)':''}`:''}</small>
   ${o.foot?`<small>${o.foot}</small>`:''}</div>`}
// 가격 그래프(로그) 원화 보기: px.cur가 krw면 가격 열에 지금 환율을 곱해 그림(모양은 같고 눈금·표시만 원화). 지난 날짜도 지금 환율로 바꾼 값
function pxK(btc){if(pxCur()!=='krw')return 1;const r=pxRate(btc);return r>0?r:1}
const pxAx=(v,k)=>k>1?(v>=1e8?(+(v/1e8).toFixed(v>=1e9?0:1))+'억':v>=1e4?Math.round(v/1e4).toLocaleString('ko-KR')+'만':Math.round(v).toLocaleString('ko-KR')+'원'):(v>=1e4?'$'+Math.round(v/1e3)+'k':'$'+v);
const pxTip=(v,k)=>k>1?(v>=1e6?Math.round(v/1e4).toLocaleString('ko-KR')+'만원':Math.round(v).toLocaleString('ko-KR')+'원'):(v>=1000?'$'+Math.round(v).toLocaleString('en-US'):'$'+(+v).toFixed(2));
function pxLogTicks(lo,hi){const c=[];for(let e=-1;e<=10;e++)(hi/lo>300?[1]:[1,1.5,2,3,5,7]).forEach(k=>c.push(+(k*Math.pow(10,e)).toPrecision(3)));let ys=c.filter(v=>v>=lo&&v<=hi);if(ys.length<3)ys=niceTicks(lo,hi,4).filter(v=>v>0);while(ys.length>5)ys=ys.filter((v,i)=>i%2===0);return ys}
function pxBind(box,redo){box.querySelectorAll('.curtg').forEach(b=>b.onclick=()=>{localStorage.setItem('px.cur',pxCur()==='krw'?'usd':'krw');redo()})}
const pxWhen=L=>{const t=L.time?new Date(L.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';return (zsSess(L)||'')+(t?' · '+t:'')};
function drawZS(){
  const box=$('p-zs');if(!box||!D)return;const all=zsAll();if(!all.length){box.innerHTML='<h2 class="sph">보유 종목 Z-Score</h2><p class="note">시세 데이터가 아직 없어요.</p>';return}
  zsFetchLive(false);
  const held=zsHeld(),hs=held||[],others=all.filter(k=>!hs.includes(k));let k=localStorage.getItem('zs.sym');if(!all.includes(k))k=hs[0]||all[0];
  const Z=zsObj(k),[T1,T2,TH]=Z.th||[-2,-2.5,2],mi=t=>String(t).replace(/-/g,'−'),zt=v=>mi((+v).toFixed(v%1?1:0)),zf=v=>mi((+v).toFixed(2));
  const usd=v=>pxFmt(v,pxCur()==='krw'?pxRate(k==='BTC'):0),pc=(a,b)=>{const v=(a/b-1)*100;return isFinite(v)?mi((v>0?'+':'')+v.toFixed(1)+'%'):''};
  const q=QZZ[Z.zone]||QZZ.mid,Lv=zsLive(k),ql=Lv?QZZ[Lv.zone]||QZZ.mid:null,nm=k==='BTC'?'비트코인':k;
  const chip=(s,h)=>`<button class="chip" role="tab" data-k="${s}" aria-selected="${s===k}">${s==='BTC'?'BTC':s}${h?'':''}</button>`;
  const cr=pxCur()==='krw'?pxRate(k==='BTC'):0,uc=v=>pxFmt(v,cr),ref=Lv?Lv.price:Z.price,row=(lb,t,cv,p0)=>{const p1=Lv?Lv.at(t):NaN;return `<tr><td><span class="tag" style="--c:var(${cv})">${lb}</span> Z ${zt(t)}</td><td><b>${uc(p0)}</b><br><small>${pc(p0,Z.price)}</small></td><td>${Lv?`<b>${uc(p1)}</b><br><small>${pc(p1,Lv.price)}</small>`:'<small>-</small>'}</td></tr>`};
  const short=Z.win<Z.win_full,ago=Lv&&Lv.time?new Date(Lv.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  box.innerHTML=`<h2 class="sph">보유 종목 200일선 Z-Score</h2>
   <div class="chips" id="zssel" role="tablist" aria-label="종목 고르기">${hs.map(s=>chip(s,1)).join('')}</div>
   ${others.length?`<p class="note">${held?'안 가진 종목':'가계부 시트를 불러오면 가진 종목만 위에 나와요'}</p><div class="chips" id="zssel2" role="tablist" aria-label="다른 종목">${others.map(s=>chip(s,0)).join('')}</div>`:''}
   <section class="card">
   ${pxHero({nm,L:Lv?{price:Lv.price,when:pxWhen(Lv)}:null,wait:k==='BTC'?(ZL_BTC?'업비트 시세를 못 받았어요.':'현재가를 받는 중…'):ZL_ERR||(ZL_DONE?'이 종목 현재가를 못 받았어요(1분 뒤 다시 받아요).':'현재가를 받는 중…'),
     close:Z.price,cd:Z.date.slice(5).replace('-','/')+' 종가',tag:Lv?[ql[0],ql[1]]:[q[0],q[1]],zl:Lv?`현재가 Z ${zf(Lv.z)}`:`Z ${zf(Z.z)}`,btc:k==='BTC',
     refs:[[Lv?Lv.at(T2):Z.p_low2,'강한 저평가','--l3'],[Lv?Lv.at(T1):Z.p_low,'저평가','--l2'],[Lv?Lv.ma:Z.ma,'200일선','--mut'],[Lv?Lv.at(TH):Z.p_hot,'과열','--warn']],
     foot:`종가 기준(${Z.date}${k==='BTC'?' UTC':''}) Z ${zf(Z.z)} · ${q[0]} · 200일선 ${uc(Z.ma)} (${pc(Z.price,Z.ma)})`})}
   <h3 class="note">이 Z가 되는 가격 · 날마다 200일선이 움직여서 조금씩 바뀌어요</h3>
   <div class="scroll"><table class="sig"><thead><tr><th>구간</th><th>종가 기준</th><th>현재가 기준</th></tr></thead><tbody>
    ${row('저평가',T1,'--l2',Z.p_low)}${row('강한 저평가',T2,'--l3',Z.p_low2)}${row('과열',TH,'--warn',Z.p_hot)}</tbody></table></div>
   <p class="note">% 는 그 기준 가격에서 얼마나 더 내리거나 올라야 하는지예요. 현재가 기준은 오늘 가격을 200일선에 넣어 다시 계산한 값이에요(10년 평균·표준편차는 어제 종가까지).</p>
   ${short?`<p class="note"><b>상장 10년이 안 된 종목이라 10년 대신 약 ${Z.yrs}년(${Z.win}${k==='BTC'?'일':'거래일'})으로 평균·표준편차를 구했어요.</b> 기간이 짧을수록 '평소'가 덜 믿을 만해요.</p>`:''}
   <div class="chips per" id="zsper" role="tablist" aria-label="기간"></div>
   <h3 class="note">200일선 이격도 Z-Score · ${zt(T1)} 아래 저평가, ${zt(T2)} 아래 강한 저평가, ${zt(TH)} 위 과열</h3>
   <div class="leg"><span><i class="ln" style="background:var(--warn)"></i>과열</span><span><i class="ln" style="background:var(--ink)"></i>보통</span><span><i class="ln" style="background:var(--l2)"></i>저평가</span><span><i class="ln" style="background:var(--l3)"></i>강한 저평가</span></div>
   <p class="zbadge" id="hzb"></p>
   <div class="chart" id="hzc"><svg id="hzs"></svg><div class="tip" id="hzt"></div></div>
   <h3 class="note">${nm} 가격과 200일선 · 세로축 로그 눈금${pxCur()==='krw'?' · 원화는 지금 환율로 바꾼 값':''}</h3>
   <div class="chart" id="hpc"><svg id="hps"></svg><div class="tip" id="hpt"></div></div>
   <p class="note">계산은 QQQ Z와 같아요: 이격도 = 종가 ÷ 200일선(로그), Z = (오늘 이격도 − 최근 10년 평균) ÷ 최근 10년 표준편차. ${nm}의 지금 10년 평균 이격도는 ${Z.mean>0?'+':''}${Z.mean}%, 표준편차는 ${Z.sd}%p예요. 그래프는 ${Z.z_from}부터예요.${k==='BTC'?' 비트코인은 주말도 거래해서 10년 = 3,650일로 셌어요. 비트코인 MVRV는 전략의 별도 탭에 있어요.':''}${k==='QQQ'?' QQQ 상장(1999) 전은 나스닥100 지수를 이어 붙였어요.':''}</p>
   <p class="note">−2·−2.5·2 기준은 QQQ(1990~2026)로 정한 거라 이 종목에 딱 맞는지는 따로 확인하지 않았어요. 종목마다 자기 10년 표준편차로 나눠서 레버리지 ETF·개별 주식도 같은 눈금으로 볼 수 있지만, 레버리지·개별 주식은 저평가에 들어간 뒤 반토막이 더 나기도 해요. 과거 패턴일 뿐이에요.</p>
   <p class="note">종가는 매일 아침 7시 갱신. 가진 종목은 이 기기에서 가계부 시트 '보유' 탭으로만 골라요(공개 저장소엔 티커만 있고 수량·금액은 없어요). 새로 산 종목이 안 보이면 티커 추가를 요청해 주세요.</p>
   <details><summary class="note">구간이 바뀐 기록</summary><table><tbody>${Z.changes.slice().reverse().map(c=>`<tr><td>${c[0]}</td><td>${(QZZ[c[1]]||QZZ.mid)[0]}</td><td>Z ${zf(c[2])}</td></tr>`).join('')}</tbody></table><p class="note">2년 넘은 기록은 주 단위예요.</p></details></section>`;
  box.querySelectorAll('#zssel button,#zssel2 button').forEach(b=>b.onclick=()=>{localStorage.setItem('zs.sym',b.dataset.k);drawZS()});pxBind(box,drawZS);
  perChips($('zsper'),ZS_PER,'zs.per','3년',drawZS);
  const cut=perCut(Z.series[Z.series.length-1][0],ZS_PER[perGet('zs.per',ZS_PER,'3년')]),S=Z.series.filter(r=>r[0]>=cut);
  zCharts(S,T1,T2,TH,'hz','hp',nm);
}

// ── 비트코인 MVRV Z-Score (구간 색칠형) ──
// Z = (시가총액 − 실현 시가총액) ÷ 그날까지 시가총액 표준편차. 기준(사용자 결정 2026-12-31): Z 1.0 아래 매주 사기(0 이하는 저평가), 1.0 그만 사기, 1.5·2.0·2.5에서 3분의 1씩 매도
const BZ={low:['저평가 구간','--l2'],mid:['사는 구간','--ink'],stop:['그만 사는 구간','--mut'],s1:['1차 매도 구간','--up'],s2:['2차 매도 구간','--up'],s3:['3차 매도 구간','--up']};
const BTH=[1,1.5,2,2.5],BKEY=['stop','s1','s2','s3'];
const bzAt=(z,p,real)=>{for(let i=3;i>=0;i--)if(z>=BTH[i])return BKEY[i];return p<=real?'low':'mid'};
// Z가 t가 되는 가격 = 실현가격 + t × 상수. 데이터에 저장된 기준 가격 하나로 구함(옛 data.json이 캐시에 남아 있어도 맞게)
const bPrice=(M,t)=>{const [t0,p0]=M.th?[M.th[3],M.p[3]]:[M.sell[0],M.p1];return M.real+(p0-M.real)*t/t0};
const BTC_PER={'1년':1,'3년':3,'전체':99};
window.btcMvrv=()=>D&&D.mvrv;
function drawBTC(){
  const M=D&&D.mvrv,box=$('p-btc');if(!M||!box)return;zsFetchLive(false);
  const [T0,T1,T2,T3]=BTH,zt=v=>(+v).toFixed(v%1||v>0&&v<=T3?1:0),[P0,P1,P2,P3]=BTH.map(t=>bPrice(M,t)),zone=bzAt(M.z,M.price,M.real);
  const z=BZ[zone],usd=v=>pxFmt(v,pxCur()==='krw'?pxRate(true):0),pc=(a,b)=>{const v=(a/b-1)*100;return (v>0?'+':'')+v.toFixed(1)+'%'};
  const at=p=>`약 <b>${usd(p)}</b>(${pc(p,M.price)})`,Zv=M.z.toFixed(2);
  const lines={
   low:[`<b>매주 사는 구간</b>이에요. 가격 ${usd(M.price)}이 실현가격 ${usd(M.real)}보다 ${Math.abs((M.price/M.real-1)*100).toFixed(1)}% 아래라, 시장 전체가 평균적으로 손실이에요. 지난 사이클에선 바닥 근처였어요.`,`Z ${zt(T0)}(그만 사기)은 지금 기준 ${at(P0)}예요.`],
   mid:[`<b>매주 사는 구간</b>이에요. Z ${zt(T0)}(그만 사기)은 지금 기준 ${at(P0)}예요.`,`가격이 실현가격 <b>${usd(M.real)}</b>(${pc(M.real,M.price)}) 아래로 내려가면 저평가 구간이에요.`],
   stop:[`지금 Z가 ${zt(T0)} 이상(${Zv})이라 <b>그만 사는 구간</b>이에요. 아직 팔지는 않아요.`,`Z ${zt(T1)}(3분의 1 매도)는 지금 기준 ${at(P1)}예요.`],
   s1:[`지금 Z가 ${zt(T1)} 이상(${Zv})이라 <b>3분의 1을 파는 구간</b>이에요.`,`Z ${zt(T2)}(3분의 1 더 매도)는 지금 기준 ${at(P2)}예요.`],
   s2:[`지금 Z가 ${zt(T2)} 이상(${Zv})이라 <b>3분의 1을 더 파는 구간</b>이에요(합쳐서 3분의 2).`,`Z ${zt(T3)}(나머지 매도)는 지금 기준 ${at(P3)}예요.`],
   s3:[`지금 Z가 ${zt(T3)} 이상(${Zv})이라 <b>나머지를 모두 파는 구간</b>이에요.`]}[zone];
  const plan=[['low','Z 0 이하','저평가, 매주 사기',usd(M.real)],['mid',`Z ${zt(T0)} 아래`,'매주 사기',usd(P0)],['stop',`Z ${zt(T0)}`,'그만 사기',usd(P0)],['s1',`Z ${zt(T1)}`,'3분의 1 매도',usd(P1)],['s2',`Z ${zt(T2)}`,'3분의 1 더 매도',usd(P2)],['s3',`Z ${zt(T3)}`,'나머지 매도',usd(P3)]];
  box.innerHTML=`<h2 class="sph">비트코인 MVRV Z-Score</h2><section class="card">
   ${(()=>{const L=(window.ZLIVE||{})['BTC-USD'],Lp=L&&L.price>0?L:null,P=Lp?Lp.price:M.price,lz=P>=P3?'s3':P>=P2?'s2':P>=P1?'s1':P>=P0?'stop':P<=M.real?'low':'mid',lzz=Lp?BZ[lz]:z;
     return pxHero({nm:'비트코인',btc:true,L:Lp?{price:Lp.price,when:pxWhen(Lp)}:null,wait:ZL_BTC?'업비트 시세를 못 받았어요.':'현재가를 받는 중…',
     close:M.price,cd:M.date.slice(5).replace('-','/')+' 종가',tag:[lzz[0],lzz[1]],zl:`MVRV Z ${M.z.toFixed(2)}(${M.date.slice(5).replace('-','/')}, 하루 한 번) · 실현가격 대비 ${pxPc(P,M.real)}`,
     refs:[[M.real,'실현가격','--l2'],[P0,'그만 사기','--mut'],[P1,'1차 매도','--up'],[P2,'2차','--up'],[P3,'3차','--up']],
     foot:Lp?'현재가 구간은 가격이 실현가격·기준 가격 위인지 아래인지로만 봐요(실현가격은 하루 한 번 나와요).':''})})()}
   <ul class="nowl">${lines.filter(Boolean).map(t=>`<li>${t}</li>`).join('')}</ul>
   <table><tbody>${plan.map(r=>`<tr><td style="white-space:nowrap">${r[1]}</td><td>${r[0]===zone?`<b>지금 · ${r[2]}</b>`:r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table>
   <p class="note">가격은 오늘 실현가격으로 계산한 값이라, 날이 지나면 같은 Z라도 달라져요.</p>
   <div class="chips per" id="btcper" role="tablist" aria-label="기간"></div>
   <h3 class="note">MVRV Z-Score · ${zt(T0)} 아래 사기, ${zt(T0)} 그만 사기, ${zt(T1)}·${zt(T2)}·${zt(T3)} 나눠 매도</h3>
   <div class="leg"><span><i class="ln" style="background:var(--up)"></i>매도 구간</span><span><i class="ln" style="background:var(--mut)"></i>그만 사는 구간</span><span><i class="ln" style="background:var(--ink)"></i>사는 구간</span><span><i class="ln" style="background:var(--l2)"></i>저평가 구간</span></div>
   <p class="zbadge" id="bzb"></p>
   <div class="chart" id="bzc"><svg id="bzs"></svg><div class="tip" id="bzt"></div></div>
   <h3 class="note">BTC 가격과 실현가격 · 세로축 로그 눈금${pxCur()==='krw'?' · 원화는 지금 환율로 바꾼 값':''}</h3>
   <div class="chart" id="bpc"><svg id="bps"></svg><div class="tip" id="bpt"></div></div>
   <p class="note">실현가격은 모든 비트코인을 마지막으로 옮겨진 날 가격으로 매긴 평균 매입가예요. 가격이 실현가격 아래로 내려간 만큼 주황으로 칠해요(Z가 0 아래인 것과 같아요). 가격선 색이 그날 구간.</p>
   <p class="note">매도 기준: 사이클마다 고점 Z가 10.7(2013) → 10.1(2017) → 7.2(2021) → 3.35(2024-12)로 낮아져서, 다음 고점은 약 1.5(넓게 1.0~1.9)로 짐작했어요. 그래서 ${zt(T0)}에서 그만 사고 ${zt(T1)}·${zt(T2)}·${zt(T3)}에서 3분의 1씩 팔아요. 나눠 파는 건 짐작이 틀릴 수 있어서예요. 기준을 처음 넘는 날 알림이 가요. 지난 사이클 가격 고점(2025-10 ${usd(123500)})의 Z는 2.49였어요. 고점 몇 개로 그은 선이라 다음 사이클도 같다는 보장은 없어요.</p>
   <p class="note">Z = (시가총액 − 실현 시가총액) ÷ 그날까지 시가총액의 표준편차. Coin Metrics 무료 공개 API(시가총액·MVRV)로 매일 아침 7시에 직접 계산해요. 실현 시가총액 계산 방식이 조금 달라서 다른 사이트 값과 조금 다를 수 있어요.</p>
   <details><summary class="note">구간이 바뀐 기록</summary><table><tbody>${M.changes.slice().reverse().map(c=>`<tr><td>${c[0]}</td><td>${(BZ[c[1]]||BZ.mid)[0]}</td><td>Z ${(+c[2]).toFixed(2)}</td></tr>`).join('')}</tbody></table></details></section>`;
  perChips($('btcper'),BTC_PER,'btc.per','전체',drawBTC);pxBind(box,drawBTC);
  const cut=perCut(M.series[M.series.length-1][0],BTC_PER[perGet('btc.per',BTC_PER,'전체')]),S=M.series.filter(r=>r[0]>=cut);
  const cI=css('--ink'),c2=css('--l2'),cU=css('--up'),cM=css('--mut'),cC=css('--bg'),zc={s3:cU,s2:cU,s1:cU,stop:cM,mid:cI,low:c2},zs=S.map(r=>bzAt(r[3],r[1],r[2])),nm=Object.fromEntries(Object.entries(BZ).map(([k,v])=>[k,v[0]]));
  const lr=S[S.length-1],zl=zs[zs.length-1];
  // Z 그래프: 1.5·2.0·2.5를 넘을수록 진한 빨강, 1.0~1.5 회색(그만 사기), 0 아래 주황, 선 색 = 그날 구간
  {const svg=$('bzs'),W=svg.clientWidth||340,H=Math.max(220,Math.min(300,W*.55)),m={l:36,r:46,t:10,b:24};svg.setAttribute('height',H);
   const V=S.map(r=>r[3]),lo=Math.min(-1,Math.floor(Math.min(...V))),hi=Math.max(T3+1,Math.ceil(Math.max(...V))+.5);
   const fy=v=>H-m.b-(v-lo)/(hi-lo)*(H-m.t-m.b),tight=fy(T1)-fy(T2)<16; // 전체 기간은 칸이 좁아서 눈금·이름표를 1.0과 2.5만
   const ys=[0].concat(tight?[T0,T3]:BTH,niceTicks(lo,hi,4).filter(v=>Number.isInteger(v)&&(v<0||v>T3+.9)));
   const fx=axes(svg,W,H,m,S[0][0],lr[0],ys,fy,zt);const xs=S.map(r=>fx(r[0])),YV=V.map(fy),xe=xs[xs.length-1],bw=W-m.l-m.r;
   const band=(a,b,c,o)=>`<rect x="${m.l}" y="${fy(b)}" width="${bw}" height="${fy(a)-fy(b)}" fill="${c}" fill-opacity="${o}"/>`;
   let g=band(T3,hi,cU,.18)+band(T2,T3,cU,.12)+band(T1,T2,cU,.06)+band(T0,T1,cM,.12)+band(lo,0,c2,.12);
   g+=areaBetween(xs,V.map(v=>fy(Math.max(v,T1))),xs.map(()=>fy(T1)),cU,.28)+areaBetween(xs,xs.map(()=>fy(0)),V.map(v=>fy(Math.min(v,0))),c2,.3);
   [[T3,cU,1],[T2,cU,.8],[T1,cU,.6],[T0,cM,1],[0,c2,.8]].forEach(([t,c,o])=>{g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${fy(t)}" y2="${fy(t)}" stroke="${c}" stroke-dasharray="4 3" stroke-opacity="${o}"/>`});
   g+=segLine(xs,YV,zs,zc,1.9);
   const tag=(y,t,c)=>`<text x="${m.l+6}" y="${y}" style="fill:${c};font-size:11.5px;font-weight:800;paint-order:stroke;stroke:${cC};stroke-width:3px;stroke-linejoin:round">${t}</text>`;
   g+=tight?tag(fy(T3)-5,`매도 (${zt(T1)}·${zt(T2)}·${zt(T3)})`,cU)+tag(fy(T0)+13,`그만 사기 (${zt(T0)})`,cM)
     :tag(fy(T3)-5,`나머지 매도 (${zt(T3)})`,cU)+tag(fy(T2)-5,`3분의 1 더 매도 (${zt(T2)})`,cU)+tag(fy(T1)-5,`3분의 1 매도 (${zt(T1)})`,cU)+tag(fy(T0)-5,`그만 사기 (${zt(T0)})`,cM);
   g+=tag(H-m.b-6,'저평가 (0 이하)',c2);
   const nx={low:[T0,'그만 사기'],mid:[T0,'그만 사기'],stop:[T1,'1차 매도'],s1:[T2,'2차 매도'],s2:[T3,'3차 매도']}[zl];
   zBadge($('bzb'),BZ[zl][1],`지금 ${nm[zl]}`,`Z ${lr[3].toFixed(2)} · ${nx?`${nx[1]} ${zt(nx[0])}까지 ${(nx[0]-lr[3]).toFixed(2)}`:zt(T3)+' 위'}`);
   g+=`<circle cx="${xe}" cy="${fy(lr[3])}" r="3.5" fill="${zc[zl]}"/>`+endLbl([[lr[3].toFixed(2),fy(lr[3]),zc[zl],800]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   const dot=el(svg,'circle',{r:4,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
   hover($('bzc'),svg,$('bzt'),W,m,xs,i=>{const r=S[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',YV[i]);dot.setAttribute('fill',zc[zs[i]]);dot.setAttribute('visibility','visible');
     return `${r[0]}<br>Z <b>${r[3].toFixed(2)}</b> · <b style="color:${zc[zs[i]]}">${nm[zs[i]]}</b><br>BTC <b>${usd(r[1])}</b><br>실현가격 <b>${usd(r[2])}</b>`});
   const h0=$('bzc')._hide;$('bzc')._hide=()=>{h0();dot.setAttribute('visibility','hidden')}}
  // 가격 그래프(로그): 실현가격 회색, 가격이 그 아래면 사이를 주황으로
  {const K=pxK(true),SP=S.map(r=>[r[0],r[1]*K,r[2]*K,r[3]]),svg=$('bps'),W=svg.clientWidth||340,H=Math.max(200,Math.min(280,W*.5)),m={l:52,r:46,t:10,b:24};svg.setAttribute('height',H);
   const vals=SP.flatMap(r=>[r[1],r[2]]),lo=Math.min(...vals)*.9,hi=Math.max(...vals)*1.1,L=Math.log;
   const fy=v=>H-m.b-(L(v)-L(lo))/(L(hi)-L(lo))*(H-m.t-m.b);
   let ys;if(K>1)ys=pxLogTicks(lo,hi);else{const cand=[];for(let e=-1;e<=6;e++)[1,2,5].forEach(k=>cand.push(k*Math.pow(10,e)));ys=cand.filter(v=>v>=lo&&v<=hi);if(ys.length<2){ys=[];for(let e=-1;e<=6;e++)[1,1.5,2,3,5,7].forEach(k=>{const v=k*Math.pow(10,e);if(v>=lo&&v<=hi)ys.push(v)})}if(ys.length>5)ys=ys.filter(v=>/^1/.test(String(v)));while(ys.length>5)ys=ys.filter((v,i)=>i%2===0);}
   const kf=v=>K>1?pxAx(v,K):v>=1e3?'$'+(+(v/1e3).toFixed(v>=1e4?0:1))+'k':'$'+v;
   const fx=axes(svg,W,H,m,S[0][0],lr[0],ys,fy,kf);const xs=S.map(r=>fx(r[0])),Y1=SP.map(r=>fy(r[1])),Y2=SP.map(r=>fy(r[2])),xe=xs[xs.length-1];
   let g=areaBetween(xs,Y2,Y1.map((y,i)=>Math.max(y,Y2[i])),c2,.25);
   g+=`<path d="${pathOf(xs.map((x,i)=>[x,Y2[i]]))}" fill="none" stroke="${cM}" stroke-width="1.4"/>`+segLine(xs,Y1,zs,zc,2.2);
   g+=`<circle cx="${xe}" cy="${Y1[Y1.length-1]}" r="3.5" fill="${zc[zl]}"/>`+endLbl([[kf(lr[1]*K),Y1[Y1.length-1],zc[zl],800],['실현',Y2[Y2.length-1],cM]],xe,H-m.b);
   svg.insertAdjacentHTML('beforeend',g);
   const dot=el(svg,'circle',{r:4,stroke:cC,'stroke-width':1.5,visibility:'hidden'});
   hover($('bpc'),svg,$('bpt'),W,m,xs,i=>{const r=SP[i];dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',Y1[i]);dot.setAttribute('fill',zc[zs[i]]);dot.setAttribute('visibility','visible');
     return `${r[0]}<br>BTC <b>${pxTip(r[1],K)}</b><br>실현가격 <b>${pxTip(r[2],K)}</b> (${pc(r[1],r[2])})<br>Z ${r[3].toFixed(2)} · <b style="color:${zc[zs[i]]}">${nm[zs[i]]}</b>`});
   const h0=$('bpc')._hide;$('bpc')._hide=()=>{h0();dot.setAttribute('visibility','hidden')}}
}

// ── 이번 달 살 것: 월 적립액을 전략 신호대로 나눔 ──
// 규칙: 기본 = 월 적립액 전부를 200·1000일선 신호 종목(QQQ/QLD/TQQQ)으로.
// QLD 주봉 120주선 아래면 +50%, 200주선 아래면 +100%를 QLD로 추가.
// 하락장 5지표(SPY·QQQ 중 많은 쪽) 3개 이상이면 +50%, 4개 이상이면 +100%를 신호 종목으로 추가.
function monthlyAmt(){const SP=window.savingPlan&&window.savingPlan();if(SP)return SP.auto;try{const c=JSON.parse(localStorage.getItem('retire')||'{}');return c.save>0?c.save:100}catch(e){return 100}}
const HURDLE=7; // 마통 금리와 비교할 기대수익(연 %)
function buyPlan(){
  const C=monthlyAmt(),S=signalInfo(),q=D.quotes||{},fx=q['KRW=X']?q['KRW=X'].price:0;
  const O=window.overdraft&&window.overdraft(),debt=O&&O.used>0?O.list.filter(x=>x.used>0):[];
  const L=[],R=[];let inv=C,rule='';
  if(debt.length){const d=debt[0],hi=d.rate>=HURDLE||d.rate>Math.min(...O.list.map(x=>x.rate));
    const pay=Math.min(d.used,hi?C:C/2);if(pay>0)R.push({id:'loan',sym:d.name+' 갚기',man:pay,why:hi?`금리 ${d.rate}%라 적립액 전부 먼저 갚기`:`금리 ${d.rate}% < 기대수익 ${HURDLE}%라 절반 갚기`,loan:true});inv=C-pay;
    rule=`마통 ${Math.round(O.used).toLocaleString('ko-KR')}만 쓰는 중이라 추가 매수는 쉬어요.`}
  if(inv>0)L.push({id:'ma',sym:S.name,man:inv,why:'200·1000일선 기본 적립'});
  if(!debt.length){
    // 추가분은 확정 주봉(끝난 주의 금요일 종가)으로만 판단: 진행 중인 주 일봉이 잠깐 120주선 밑으로 가도 안 띄움
    const Q=D.qldw,QC=Q&&(Q.conf||Q);if(QC&&QC.zone!=='above')L.push({id:'qw',sym:'QLD',man:C*(QC.zone==='below'?1:.5),why:(QC.zone==='below'?'QLD 주봉 200주선 아래 추가':'QLD 주봉 120주선 아래 추가')+(Q.conf?` (${QC.date} 확정 주봉)`:'')});
    if(D.dips){const n=Math.max(...['SPY','QQQ'].filter(t=>D.dips[t]).map(t=>dipChecks(t).filter(x=>x[3]).length));
      if(n>=3){const k=n>=4?1:.5;L.push({id:'dip',sym:S.name,man:C*k,why:`하락장 지표 ${n}/5 추가`})}}}
  const by={};L.forEach(x=>{by[x.sym]=(by[x.sym]||0)+x.man});
  const items=Object.entries(by).map(([sym,man])=>{const p=q[sym]?q[sym].price:0,sh=p&&fx?man*1e4/(p*fx):null;return {sym,man,price:p,sh}});
  return {C,L,R,O,rule,items,fx,total:items.reduce((a,x)=>a+x.man,0),repay:R.reduce((a,x)=>a+x.man,0)};
}
window.buyPlan=()=>D&&buyPlan();
const manTxt=x=>Math.round(x).toLocaleString('ko-KR')+'만';
function renderBuy(){
  const P=buyPlan(),box=$('buy');if(!box)return;
  box.innerHTML=`<div class="ch"><b>이번 달 적립 · 투자 ${manTxt(P.total)}원${P.repay?` + 마통 ${manTxt(P.repay)}원`:''}</b><span>${(()=>{const m=P.L.find(x=>x.id==='ma');return m?`${m.sym} 매 거래일 ${(Math.round(m.man*12/252*100)*100).toLocaleString('ko-KR')}원`:''})()}</span></div>
   <ul class="list">${P.R.map(x=>`<li><span class="n"><b>${x.sym}</b><small>${x.why}</small></span><span class="r"><b>${manTxt(x.man)}원</b></span></li>`).join('')}${P.items.map(x=>`<li><span class="n"><b>${x.sym}</b><small>$${x.price.toFixed(2)} · 환율 ${P.fx.toFixed(0)}원</small></span><span class="r"><b>${manTxt(x.man)}원</b><small>약 ${x.sh!=null?(x.sh<10?Math.floor(x.sh*10)/10:Math.floor(x.sh)):'-'}주</small></span></li>`).join('')}</ul>
   <p class="note">${P.R.concat(P.L).map(x=>`${x.why} ${manTxt(x.man)}`).join(' + ')}${P.rule?' '+P.rule:''}</p>
   ${(()=>{const SP=window.savingPlan&&window.savingPlan();return SP&&SP.target!=null?`<p class="note">${isNaN(SP.goal)?'은퇴':SP.rAge+'세 '+window.fmtMan(SP.goal)} 목표 월 적립 <b>${manTxt(SP.target)}원</b> · 지금 남는 돈으로 가능한 금액 ${manTxt(SP.auto)}원</p>`:''})()}
   <p class="note">${P.C?`월 적립액 ${manTxt(P.C)}원은 가계부 시트 '적립 계산' 탭에서 자동 계산돼요.`:'이번 달은 적립 가능액이 0원이에요(가계부 시트 \'적립 계산\' 탭). 남는 돈이 생기면 자동으로 늘어나요.'}</p>
   <details><summary class="note">나누는 규칙</summary><ul class="nowl">
    <li>마통을 쓰는 동안: 갚는 순서 1번부터. 그 마통 금리가 ${HURDLE}% 이상이거나 금리가 더 낮은 마통이 따로 있으면 적립액 전부를 갚고, 가장 낮은 금리 마통만 남으면 절반 갚고 절반 투자해요. 추가 매수는 마통을 다 갚을 때까지 쉬어요. 레버리지 ETF는 −50% 이상 빠질 수 있어서, 빚을 내 사는 셈이 되는 걸 줄이려는 거예요.</li><li>성과급·상금 같은 목돈은 마통부터 갚아요. 마통 숫자는 시트 '마통' 탭에서 읽어요.</li>
    <li>기본(마통 없을 때): 월 적립액 전부를 200·1000일선 신호 종목(QQQ, QLD, TQQQ 중 하나)으로, 매 거래일 월 적립액×12÷252씩 나눠 사요. 종목은 전날 종가로 매일 정해요. 월 적립액은 주식모으기 금액을 이미 뺀 남는 돈이라, 모으기와 겹치지 않고 그 위에 더 사는 몫이에요.</li><li>마통 갚기는 매달 첫 거래일에 한 번, 아래 추가분은 신호가 있는 동안 달마다 한 번 목돈으로 사요.</li>
    <li>QLD 주봉이 120주선 아래면 적립액의 50%, 200주선 아래면 100%를 QLD로 더 사요. 주봉은 끝난 주의 금요일 종가로 판단해요(이번 주 중간 값으로는 안 띄워요).</li>
    <li>하락장 5지표가 SPY·QQQ 중 한쪽이라도 3개 이상이면 50%, 4개 이상이면 100%를 신호 종목으로 더 사요.</li>
    <li>추가분은 비상금·마통 여유가 있을 때만. 주 수는 전날 종가와 환율로 계산한 대략값이에요(소수점 매수가 안 되면 내림).</li></ul></details>`;
  if($('bamt'))$('bamt').onchange=()=>{let c={};try{c=JSON.parse(localStorage.getItem('retire')||'{}')}catch(e){}c.save=+$('bamt').value||100;localStorage.setItem('retire',JSON.stringify(c));renderTable();renderBuy();window.renderHome&&renderHome()};
}

// ── 오늘 살 것 (매일 적립 기준) ──
// 미국장 거래일(주말·1/1 제외)마다: 기본 적립(월 적립액 중 투자분×12÷252)을 200·1000일선 신호 종목으로. '샀어요'는 그날만 숨김.
// 마통 갚기: 매달 첫 거래일부터 '샀어요' 누를 때까지 한 번. 추가분(QLD 주봉·하락장 지표): 신호가 있는 동안 달마다 한 번 목돈으로('샀어요'로 그 달 숨김).
const ymdL=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const DAYK=12/252;
const isTD=s=>{const t=new Date(s+'T12:00:00Z'),w=t.getUTCDay();return w!==0&&w!==6&&s.slice(5)!=='01-01'};
const nextTD=s=>{const t=new Date(s+'T12:00:00Z');do t.setUTCDate(t.getUTCDate()+1);while(!isTD(t.toISOString().slice(0,10)));return t.toISOString().slice(0,10)};
function boughtGet(){try{return JSON.parse(localStorage.getItem('bought')||'{}')}catch(e){return {}}}
function todayPlan(){
  const P=buyPlan(),S=signalInfo(),today=ymdL(new Date()),mon=today.slice(0,7),done=boughtGet()[mon]||{};
  const q=D.quotes||{},fx=P.fx,sh=(sym,man)=>{const p=q[sym]?q[sym].price:0;return p&&fx?man*1e4/(p*fx):null};
  const isDay=isTD(today);
  let first1=mon+'-01';if(!isTD(first1))first1=nextTD(first1);
  let acts=[];
  if(isDay){
    if(today>=first1)P.R.forEach(x=>acts.push({key:'base-'+x.id,sym:x.sym,man:x.man,why:x.why+' (이번 달 한 번)',loan:x.loan}));
    const m=P.L.find(x=>x.id==='ma');if(m)acts.push({key:'day-'+today,sym:m.sym,man:m.man*DAYK,why:`오늘 몫 · 매일 적립이라 거래일마다 떠요 · 주식모으기 말고 더 (월 ${manTxt(m.man)}원×12÷252)`,daily:true});
  }
  P.L.filter(x=>x.id!=='ma').forEach(x=>acts.push({key:x.id==='qw'?'qw':'dip',sym:x.sym,man:x.man,why:x.why+' (신호 있는 동안 이번 달 한 번)'}));
  acts=acts.filter(a=>!done[a.key]).map(a=>Object.assign(a,{sh:a.loan?null:sh(a.sym,a.man),price:q[a.sym]?q[a.sym].price:0}));
  const ath=S.d===S.athd,next=isDay?today:nextTD(today);
  return {today,isDay,acts,ath,next,nextDay:nextTD(today),daily:P.L.find(x=>x.id==='ma'),P,S,dleft:Math.round((Date.parse(next)-Date.parse(today))/864e5)};
}
window.todayPlan=()=>D&&todayPlan();
window.markBought=k=>{const b=boughtGet(),m=ymdL(new Date()).slice(0,7);(b[m]=b[m]||{})[k]=1;localStorage.setItem('bought',JSON.stringify(b));window.renderHome&&renderHome()};

{let sv={};try{sv=JSON.parse(localStorage.getItem('bt')||'{}')}catch(e){}$('st').value=sv.st||'2010-03';if(sv.amt)$('amt').value=sv.amt;$('tax').checked=!!sv.tx;$('cyc').value=sv.cyc==='m'?'m':'d'}
$('st').onchange=run;$('amt').oninput=run;$('tax').onchange=run;$('cyc').onchange=run;
const ro=new ResizeObserver(()=>draw());['c1','c2','c3'].forEach(id=>ro.observe($(id)));
new MutationObserver(()=>draw()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);
const gotData=j=>{D=j;window.MARKET=j;$('load')&&$('load').remove();$('st').max=j.meta.last.slice(0,7);status();run();renderTable();renderBuy();setSub(SUB);dispatchEvent(new Event('market'));zsFetchLive(false)};
fetch('data.json',{cache:'no-cache'}).then(r=>r.json()).then(gotData).catch(e=>{const l=$('load');if(l)l.textContent='데이터를 불러오지 못했어요: '+e.message});
// 서비스 워커가 캐시로 먼저 열고, 뒤에서 받은 data.json이 바뀌었으면 알려 줌 → 다시 그림
if(window.BroadcastChannel)new BroadcastChannel('chagok').onmessage=e=>{if(e.data&&e.data.type==='data')fetch('data.json').then(r=>r.json()).then(gotData).catch(()=>{})};
function renderDca(){const box=$('dca'),A=window.dcaAdvice&&window.dcaAdvice();if(!box||!A)return;
  const K=A.K,DC=['var(--q)','#2b72d8','#f0803c','#17b592','#eda90f','#ec86b4','var(--l3)'];box.innerHTML=`<div id="dcaf"></div>${K&&K.est?`<p class="note">보유 기록 ${K.est.d1} → ${K.est.d2}(거래일 ${K.est.days}일) 원금 변화로 추정했어요. 환율 변동 ${(K.est.drift*100).toFixed(2)}%는 뺐어요.</p>`:''}<ul class="nowl">${A.out.map(o=>`<li>${o.t}</li>`).join('')}</ul>`;
  if(K)Fig.put($('dcaf'),'dca',{fig:'mini',head:1,n:'주식모으기',s:`하루 ${K.list.filter(x=>x.cycle==='매일').reduce((a,x)=>a+x.each,0).toLocaleString('ko-KR')}원 · 월 약 ${manTxt(K.month/1e4)}원`,items:K.list.map((x,i)=>({c:DC[i%7],v:x.month,k:i+x.sym,n:escS(x.sym),s:`${x.broker?escS(x.broker)+' · ':''}${x.cycle} 자동 매수${x.broker?' (추정)':''}`,t:`${x.cycle==='매일'?'하루 ':''}${x.each.toLocaleString('ko-KR')}원`,u:`월 ${manTxt(x.month/1e4)}원`}))})}
window.renderDca=renderDca;
// ── 내 적립으로 돌려보기: 시트 '주식모으기' 탭 중 전략 종목(QQQ·QLD·TQQQ)만, 같은 금액으로
//   ① 지금 그대로(각 종목 그대로) ② 200·1000일선 전략(그 전날 종가 신호 종목, 신고가 날 QQQ로) ③ QQQ만
const STRAT_SYM={QQQ:0,QLD:1,TQQQ:2};const escS=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function simMine(items,startIdx){const rows=D.rows,n=rows.length;
  const due=(it,i)=>{const d=rows[i][0],p=rows[i-1][0];if(it.cycle==='매월')return d.slice(0,7)!==p.slice(0,7);
    if(it.cycle==='매주'){const w=x=>{const t=new Date(x+'T12:00:00Z');return Math.floor((t/864e5+3)/7)};return w(d)!==w(p)}return true};
  let A=[0,0,0],S=[0,0,0],B=0,inv=0,ath=-1;for(let i=1;i<startIdx;i++)ath=Math.max(ath,rows[i][1]);
  for(let i=Math.max(1,startIdx);i<n;i++){const r=rows[i],g=[r[4],r[5],r[6]];
    for(let k=0;k<3;k++){A[k]*=1+g[k];S[k]*=1+g[k]}B*=1+r[4];
    const p=rows[i-1],k=p[1]>=p[2]?0:(p[1]>=p[3]?1:2);
    for(const it of items)if(due(it,i)){A[STRAT_SYM[it.sym]]+=it.each;S[k]+=it.each;B+=it.each;inv+=it.each}
    if(r[1]>ath){if(ath>0&&(S[1]+S[2])>0){S[0]+=S[1]+S[2];S[1]=S[2]=0}ath=r[1]}}
  const sum=x=>x[0]+x[1]+x[2];return {inv,now:sum(A),strat:sum(S),qqq:B}}
function renderMySim(){const box=$('mysim');if(!box||!D)return;const K=window.stackPlan&&window.stackPlan();
  if(!K||!K.list){box.innerHTML='<p class="note">가계부를 연결하고 시트 \'주식모으기\' 탭을 채우면 보여요.</p>';return}
  const items=K.list.filter(x=>x.sym in STRAT_SYM&&x.each>0),skip=K.list.filter(x=>!(x.sym in STRAT_SYM)).map(x=>x.sym);
  if(!items.length){box.innerHTML=`<p class="note">주식모으기 종목 중 전략 종목(QQQ·QLD·TQQQ)이 없어요.</p>`;return}
  const rows=D.rows,last=rows[rows.length-1][0],idxOf=y=>{const t=new Date(last+'T12:00:00Z');t.setUTCFullYear(t.getUTCFullYear()-y);const ds=t.toISOString().slice(0,10);let i=rows.findIndex(r=>r[0]>ds);return i<1?1:i};
  const P=[1,3,5,10].map(y=>({y,...simMine(items,idxOf(y))}));
  const w=v=>{v=Math.round(v);return v>=1e8?(v/1e8).toFixed(2).replace(/\.?0+$/,'')+'억':v>=1e4?Math.round(v/1e4).toLocaleString('ko-KR')+'만':v.toLocaleString('ko-KR')+'원'};
  const r=(v,inv)=>{const x=v/inv-1;return `<i class="${spcls(x)}">${pct(x)}</i>`};
  const desc=escS(items.map(x=>`${x.sym} ${x.cycle} ${x.each.toLocaleString('ko-KR')}원`).join(', '));
  const H=window.holdings&&window.holdings(),hs=H?H.items.filter(x=>String(x.name).trim().toUpperCase() in STRAT_SYM&&!isNaN(x.cost)&&x.cost):[];
  const real=hs.length?`<p class="note">실제 보유(전략 종목): ${hs.map(x=>`${escS(x.name)} 산 돈 ${w(x.cost)} → ${w(x.v)} ${r(x.v,x.cost)}`).join(' · ')}</p>`:'';
  box.innerHTML=`<p class="note">시트 '주식모으기' 탭 중 전략 종목만 넣어서, <b>${desc}</b>씩 그 기간 동안 그날 종가에 샀다고 가정했어요.${skip.length?` 전략 종목이 아닌 종목(${escS([...new Set(skip)].join('·'))})은 뺐어요.`:''} 세 칸은 <b>따로 계산한 결과</b>예요. 같은 날 같은 금액을 넣고, 어느 종목을 사느냐만 달라요. '전략대로'는 지금 그대로에 더한 게 아니라, <b>같은 돈을 전략대로 대신 샀을 때</b>예요.</p>
   <ul class="note"><li><b>지금 그대로</b>: 지금 주식모으기 종목·금액 그대로 계속 삼</li><li><b>전략대로</b>: 같은 돈 전부를, 그 전날 QQQ 종가가 200일선 위면 QQQ, 아래면 QLD, 200일선·1000일선 둘 다 아래면 TQQQ를 사고, QQQ 종가 신고가 날 가진 QLD·TQQQ를 전부 QQQ로 옮김</li><li><b>QQQ만</b>: 같은 돈 전부 QQQ</li></ul>
   <div class="scroll"><table class="yb ms"><thead><tr><th>최근</th><th>넣은 돈</th><th>지금 그대로</th><th>전략대로</th><th>QQQ만</th></tr></thead><tbody>
   ${P.map(o=>`<tr><td>${o.y}년</td><td>${w(o.inv)}</td><td>${w(o.now)}<small>${r(o.now,o.inv)}</small></td><td>${w(o.strat)}<small>${r(o.strat,o.inv)}</small></td><td>${w(o.qqq)}<small>${r(o.qqq,o.inv)}</small></td></tr>`).join('')}
   </tbody></table></div>
   <p class="note">수익률은 넣은 돈 대비 지금 평가액이에요(${last} 종가 기준). 세금·수수료·환율은 넣지 않았어요. QLD·TQQQ가 없던 때는 QQQ 수익률로 만들어 계산해요.</p>${real}`}
window.renderMySim=renderMySim;

window.drawStrategy=()=>{if(D){renderTable();renderBuy();try{renderSell()}catch(e){}try{renderDca();renderMySim()}catch(e){}setSub(SUB)}};
}
