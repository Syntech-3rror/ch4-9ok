// 풀리는 그림(홈·가계부·투자·자산 탭, 사용자 12/27): 도넛·고리·돈 띠·쌓인 기둥 같은 그림을 누르면 조각이 풀려 목록의 막대가 됨.
// 쓰는 법: Fig.put(상자, 이름, {fig, items, ...}). 움직임 값은 카드 탭(budget.js cuMount)과 같음.
// 조각(item): c 색 · v 크기 · n 이름 · s 작은 글자 · t 오른쪽 값 · u 값 아래 · p 목록 막대 길이% · d 누르면 나오는 글(HTML) · tap 누르면 할 일 · k 줄 이름
// n·s·t·u·d는 HTML로 그대로 들어가므로 부르는 쪽에서 esc를 거쳐야 함
{
const PI=Math.PI,c01=v=>Math.max(0,Math.min(1,v)),still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const spring=(a,to,dt,k,c)=>{a.v+=((to-a.p)*k-a.v*c)*dt;a.p+=a.v*dt;return Math.abs(to-a.p)>.002*(1+Math.abs(to))||Math.abs(a.v)>.02};
// 조각 = 굵은 선 한 토막: 시작점 x,y · 방향 a · 휘어진 각 t · 길이 L · 굵기 w
const arc=(cx,cy,R,f,sp,w)=>({x:cx+R*Math.sin(f),y:cy-R*Math.cos(f),a:f>PI?f-2*PI:f,t:sp,L:R*sp,w});
// 아주 작은 조각도 보이게 최소 몫을 줌(0은 0 그대로). 목록 막대와 글자는 실제 값
const share=(I,min)=>{const T=I.reduce((a,x)=>a+Math.max(0,x.v),0);if(!(T>0))return I.map(()=>0);const q=I.map(x=>x.v>0?Math.max(min,x.v/T):0),S=q.reduce((a,b)=>a+b,0);return q.map(v=>v/S)};
const lg=(x,st,b,sm)=>`<span class="lg" style="--c:${x.c};${st}"><em>${x.ln||x.n}${sm?`<small>${sm}</small>`:''}</em><b>${b}</b></span>`;
const LAY={
 donut(s,W){const I=s.items,q=share(I,.014),R=W<330?56:68,cx=R+18,n=Math.min(I.length,8),more=I.length>8,rows=more?7:n,h=Math.max(2*R+44,n*30+8),cy=h/2,T=I.reduce((a,x)=>a+x.v,0),gap=I.length>1?.012:0,x0=cx*2+20;let f=0;
  return {h,P:q.map(z=>{const sp=z*2*PI,g=Math.min(gap,sp/8),o=arc(cx,cy,R,f+g,I.length>1?Math.max(0,sp-2*g):2*PI+.1,z?32:0);f+=sp;return o}),
   lab:`<span style="left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);text-align:center;font-size:13px">${s.mid[0]}<b style="display:block;font-size:${String(s.mid[1]).length>7?15:18}px">${s.mid[1]}</b></span>`
    +I.slice(0,rows).map((x,i)=>lg(x,`left:${x0}px;right:0;top:${cy-n*15+i*30}px;height:30px`,`${!(T>0)?'–':x.v>0&&x.v/T<.005?'1% 미만':Math.round(x.v/T*100)+'%'}`)).join('')+(more?`<span class="lg no" style="left:${x0}px;right:0;top:${cy-n*15+rows*30}px;height:30px"><em>그 외 ${I.length-rows}개</em></span>`:'')}},
 rings(s,W){const I=s.items,n=Math.min(I.length,4),f=W<330?.68:1,cx=88*f,w=(n>3?13:18)*f,st=(n>3?17:22)*f,R0=(n>3?77:74)*f,rh=n>3?46:54,h0=Math.max(184,n*rh+14),h=h0+(I.length>n?18:0),cy=h0/2;
  return {h,P:I.map((x,i)=>i<n?arc(cx,cy,R0-i*st,0,Math.max(.03,Math.min(99.9,x.p)/50*PI),x.p>0?w:0):{x:cx,y:cy,a:0,t:0,L:0,w:0}),
   lab:`<svg width="${cx*2}" height="${h}" style="position:absolute;left:0;top:0">${I.slice(0,n).map((_,i)=>`<circle cx="${cx}" cy="${cy}" r="${R0-i*st}" fill="none" stroke="var(--fill)" stroke-width="${w}"/>`).join('')}</svg>`+(I.length>n?`<span style="right:0;bottom:0;font-size:12.5px">펼치면 ${I.length-n}개 더</span>`:'')+I.slice(0,n).map((x,i)=>lg(x,`left:${cx*2+16*f}px;right:0;top:${cy-n*rh/2+i*rh}px;height:${rh}px`,x.t,x.ls||x.s)).join('')}},
 // 첫 조각 = 받은 돈(얇은 띠), 나머지 = 그 돈이 나간 곳. 쓴 돈이 더 많으면 쓴 돈 전체를 화면 폭에 맞춤
 flow(s,W){const [a,...r]=s.items,T=Math.max(a.v,r.reduce((t,x)=>t+Math.max(0,x.v),0))||1,k=W/T;let u=0;const P=[{x:0,y:32,a:0,t:0,L:a.v*k,w:a.v>0?8:0},...r.map(x=>{const L=Math.max(0,x.v)*k,q={x:u,y:68,a:0,t:0,L:Math.max(L?1.5:0,L-1.5),w:L?52:0};u+=L;return q})];
  return {h:0,P,lab:`<span style="left:0;top:4px">${a.n} <b>${a.lt||a.t}</b></span><div class="lw" style="top:104px">${r.filter(x=>x.v>0).map(x=>`<span style="--c:${x.c}">${x.ln||x.n} <b>${x.lt||x.t}</b></span>`).join('')}</div>`}},
 pile(s,W){const q=share(s.items,.03),n=s.items.length,H=Math.max(200,n*38);let u=6,ly=-40;const P=q.map(z=>{const h=z*H,o={x:0,y:u+h/2,a:0,t:0,L:Math.min(128,W*.36),w:h?Math.max(2,h-2):0};u+=h;return o});
  const Y=P.map(p=>ly=Math.max(ly+36,p.y-18,0));for(let i=n-1,m=H-24;i>=0;i--,m-=36)Y[i]=Math.max(0,Math.min(Y[i],m));
  return {h:Math.max(H+12,Y[n-1]+38),P,lab:s.items.map((x,i)=>lg(x,`left:${Math.min(128,W*.36)+20}px;right:0;top:${Y[i]}px;height:36px`,x.t)).join('')}},
 cols(s,W){const H=150,n=s.items.length,c=W/n,m=Math.max(...s.items.map(x=>x.v),1e-9);return {h:218,P:s.items.map((x,i)=>({x:c*i+c/2,y:190,a:-PI/2,t:0,L:Math.max(2,x.v/m*H),w:c-26})),
  lab:s.items.map((x,i)=>`<span style="left:${c*i}px;width:${c}px;text-align:center;top:${190-Math.max(2,x.v/m*H)-28}px"><b style="font-size:16px">${x.lt||x.t}</b></span><span style="left:${c*i}px;width:${c}px;text-align:center;top:196px">${x.n}</span>`).join('')}},
 lamps(s,W){const n=s.items.length,k=W/n,N=['매수','일부 충족','대기','매도·과열'];return {h:86,P:s.items.map((x,i)=>({x:i*k+2,y:20,a:0,t:0,L:k-4,w:28})),
  lab:N.map((t,j)=>{const a=s.items.findIndex(x=>x.sig===j),q=s.items.filter(x=>x.sig===j).length;return q?`<span style="left:${a*k+2}px;top:42px;font-size:13px"><b style="display:block;font-size:18px">${q}개</b>${q===1&&j===1?'일부':q===1&&j===3?'매도':t}</span>`:''}).join('')}},
 band(s,W){const T=Math.max(s.max||0,s.items.reduce((a,x)=>a+Math.max(0,x.v),0))||1,k=W/T;let u=0;return {h:92,P:s.items.map(x=>{const L=Math.max(0,x.v)*k,q={x:u,y:70,a:0,t:0,L:Math.max(L?1:0,L-1.5),w:L?16:0};u+=L;return q}),lab:`<span style="left:0;right:0;top:62px;height:16px;background:var(--fill)"></span>`}},
 // 날짜 줄: 같은 날은 위로 쌓음. 큰돈일수록 길게(제곱근 눈금)
 days(s,W){const n=s.days.length,k=W/n,m=Math.max(...s.items.map(x=>x.v),1),B=112,len=x=>6+Math.sqrt(Math.max(0,x.v)/m)*36,sum={};s.items.forEach(x=>sum[x.at]=(sum[x.at]||0)+len(x)+1.5);const z=Math.min(1,48/Math.max(...Object.values(sum),1)),up={};
  return {h:142,P:s.items.map(x=>{const L=len(x)*z,q={x:x.at*k+k/2,y:B-(up[x.at]||0),a:-PI/2,t:0,L,w:Math.min(14,k*.8)};up[x.at]=(up[x.at]||0)+L+1.5;return q}),
   lab:`<span style="left:0;right:0;top:${B}px;height:1px;background:var(--line)"></span>`+s.days.map((d,i)=>d?`<span style="left:${i*k+k/2}px;top:${B+4}px;transform:translateX(${i===0&&k<20?'-6px':i===n-1&&k<20?'calc(-100% + 6px)':'-50%'});font-size:13px">${d}</span>`:'').join('')}},
 // 제목 줄 오른쪽의 짧은 띠
 mini(s,W){const T=Math.max(s.max||0,s.items.reduce((a,x)=>a+Math.max(0,x.v),0))||1,k=100*(s.w!=null?Math.min(1,s.w):1)/T,l=s.items.map(x=>x.v>0?Math.max(2,x.v*k-1.5):0),S=l.reduce((a,b)=>a+(b?b+1.5:0),0),z=Math.min(1,100/(S||1));let u=0;return {h:60,P:l.map(v=>{const q={x:W-126+u,y:30,a:0,t:0,L:v*z,w:v?14:0};if(v)u+=(v+1.5)*z;return q}),lab:''}}};
const LAMP=['mini','days','lamps'];
const icon=o=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${o?'<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/>':'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'}</svg>`;
const attr=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 맨 위 머리: 작은 글자 · 큰 글자 · 둥근 버튼
const head=(k,t,ic=true)=>`<div class="fg-hd"><div><small>${k}</small><b class="num">${t}</b></div>${ic?'<button type="button" class="cu-ic fg-ic"></button>':''}</div>`;
function html(key,s){const lm=LAMP.includes(s.fig);
 return (s.hd?head(...s.hd)+(s.nt?`<p class="note cu-nt">${s.nt}</p>`:''):'')+`<div class="fg f-${s.fig}${s.head?' hh':''}" data-fg="${attr(key)}">${s.head?`<button type="button" class="fg-mh"><span><b>${s.n}</b><small>${s.s||''}</small></span></button>`:''}<div class="fg-fo" aria-hidden="${s.fig!=='donut'&&s.fig!=='rings'&&s.fig!=='pile'}"></div><div class="fg-ls">${s.items.map((x,i)=>{const B=x.d||x.tap;
  return `<${B?`button type="button"${x.d?' aria-expanded="false"':''}`:'div'} class="fr${lm?' lm':''}${x.cls?' '+x.cls:''}" data-k="${attr(x.k??x.n)}"><span class="fr-a"><b>${x.n}</b>${x.s?`<small>${x.s}</small>`:''}${x.tag||''}</span><span class="fr-b"><strong>${x.t||''}</strong>${x.u?`<small>${x.u}</small>`:''}</span>${lm?'':`<span class="fr-t${s.fig==='flow'?' no':''}"></span>`}</${B?'button':'div'}>${x.d?`<div class="fr-d" hidden>${x.d}</div>`:''}`}).join('')}</div><svg class="fg-sv" aria-hidden="true">${s.items.map(x=>`<path fill="none" style="stroke:${x.c}"/>`).join('')}</svg></div>${s.head?'':'<button type="button" class="cu-tg fg-tg"></button>'}`}
// 펼친 상태는 메모리에만 둠(카드 탭과 같음): 다시 그려도 그대로, 앱을 다시 켜면 접힌 채 시작
const ST={},M=new Map();
function mount(st,s){const key=st.dataset.fg,Z=ST[key]||(ST[key]={open:!!s.open,exp:new Set()}),box=st.parentElement;M.get(key)?.off();
 const ls=st.querySelector('.fg-ls'),fo=st.querySelector('.fg-fo'),mh=st.querySelector('.fg-mh'),tg=s.head?null:st.nextElementSibling,ic=s.head?null:box.querySelector('.fg-ic'),rows=[...ls.querySelectorAll('.fr')],el=[...st.querySelectorAll('.fg-sv path')],N=el.length,K=['x','y','a','t','L','w','o'],lm=LAMP.includes(s.fig),h0=s.head?60:0;
 const det=rows.map(r=>r.nextElementSibling?.classList.contains('fr-d')?r.nextElementSibling:null),parts=rows.map((r,i)=>[...r.children].concat(det[i]||[]));
 let pile,list,W=0,cur=[],hh,plan=[],T=0,raf=0,last=0;
 function mPile(){W=st.clientWidth;if(!W)return false;const g=LAY[s.fig](s,W);fo.innerHTML=g.lab;let h=g.h;if(!h){const w=fo.querySelector('.lw');h=104+(w?w.offsetHeight:0)}fo.style.height=h+'px';pile={P:g.P.map(p=>({...p,L:Math.max(0,p.L),o:0})),h};return true}
 function mList(){const was=ls.hidden;ls.hidden=false;const top=st.getBoundingClientRect().top,A=s.fig==='flow'?Math.max(s.items[0].v,s.items.slice(1).reduce((t,x)=>t+Math.max(0,x.v),0))||1:1;let u=0;
  list={P:rows.map((r,i)=>{const x=s.items[i];if(lm){const b=r.getBoundingClientRect();return {x:4,y:b.top-top+13,a:PI/2,t:0,L:Math.max(8,b.height-27),w:7,o:1}}
   const b=r.querySelector('.fr-t').getBoundingClientRect(),y=b.top-top+4;if(s.fig==='flow'){const v=Math.max(0,x.v),q={x:i?u/A*W:0,y,a:0,t:0,L:v?Math.max(2,v/A*W):0,w:v?8:0,o:1};if(i)u+=v;return q}
   const p=Math.max(0,Math.min(100,x.p||0));return {x:0,y,a:0,t:0,L:p?Math.max(2,p/100*W):0,w:p?8:0,o:1}}),h:h0+ls.offsetHeight};ls.hidden=was}
 const path=c=>{let x=c.x.p,y=c.y.p,d=`M${x.toFixed(1)} ${y.toFixed(1)}`;const L=Math.max(0,c.L.p),n=Math.abs(c.t.p)<.01?1:36;for(let i=0;i<n;i++){const a=c.a.p+c.t.p*(i+.5)/n;x+=Math.cos(a)*L/n;y+=Math.sin(a)*L/n;d+=`L${x.toFixed(1)} ${y.toFixed(1)}`}return d};
 function draw(){let m=0;cur.forEach((c,i)=>{el[i].setAttribute('d',path(c));el[i].setAttribute('stroke-width',Math.max(0,c.w.p).toFixed(1));const q=c01(c.o.p);m=Math.max(m,q);parts[i].forEach(p=>p.style.opacity=q)});fo.style.opacity=c01(1-m*2.5);st.style.height=hh.p+'px'}
 function snap(){raf=0;if(!Z.open)Z.exp.clear();det.forEach((d,i)=>{if(d){const x=Z.exp.has(rows[i].dataset.k);d.hidden=!x;rows[i].setAttribute('aria-expanded',x)}});
  if(!mPile())return;ls.hidden=!Z.open;if(Z.open)mList();const A=Z.open?list:pile;cur=A.P.map(p=>Object.fromEntries(K.map(k=>[k,{p:p[k],v:0}])));hh={p:A.h,v:0};draw()}
 // 스프링: 도중에 다시 눌러도 그 자리, 그 속도에서 이어짐
 function tick(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000)),n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;last=now;let on=false;const A=Z.open?list:pile,B=Z.open?pile:list;
  for(let q=n;q--;){T+=h;on=false;cur.forEach((c,i)=>{const w=T<plan[i],to=(w?B:A).P[i];if(w)on=true;for(const k of K)if(spring(c[k],to[k],h,...(k==='o'?(Z.open?[260,32]:[900,60]):k==='a'||k==='t'?[150,21]:[105,19])))on=true});if(spring(hh,A.h,h,120,22))on=true}
  if(on){draw();raf=requestAnimationFrame(tick)}else snap()}
 function ui(){for(const b of [tg,ic,mh])b&&b.setAttribute('aria-expanded',Z.open);ls.inert=!Z.open;st.classList.toggle('fold',!Z.open);if(tg){tg.textContent=Z.open?'접기':'펼치기';tg.classList.toggle('up',Z.open)}if(ic){ic.innerHTML=icon(Z.open);ic.setAttribute('aria-label',Z.open?'다시 모으기':'목록으로 펼치기')}s.ui&&s.ui()}
 function toggle(){if(!W)return;Z.open=!Z.open;ui();if(still())return snap();if(!raf){mPile();mList()}ls.hidden=false;T=0;const g=Math.min(.085,.5/N);plan=el.map((_,i)=>g*(Z.open?N-1-i:i));if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}}
 const go=()=>{if(Z.open&&!s.head){const y=box.getBoundingClientRect().top;if(y<0)scrollTo({top:Math.max(0,scrollY+y-140),behavior:'smooth'})}toggle()};
 if(mh)mh.onclick=e=>{e.stopPropagation();toggle()};if(tg)tg.onclick=ic?ic.onclick=go:go;st.onclick=()=>{if(!Z.open)toggle()};
 rows.forEach((r,i)=>{const x=s.items[i];if(x.d)r.onclick=e=>{e.stopPropagation();if(!Z.open)return;const k=r.dataset.k,o=!Z.exp.has(k);Z.exp[o?'add':'delete'](k);det[i].hidden=!o;r.setAttribute('aria-expanded',o);if(!raf)snap()};else if(x.tap)r.onclick=e=>{e.stopPropagation();if(Z.open)x.tap(e)}});
 // 숨은 탭이었다가 보이거나 폭·목록 높이가 바뀌면 자리를 다시 잼
 const ro=new ResizeObserver(()=>{const w=st.clientWidth;if(!w){cancelAnimationFrame(raf);raf=0;W=0;return}if(w!==W){cancelAnimationFrame(raf);snap()}else if(Z.open&&!raf&&list&&Math.abs(h0+ls.offsetHeight-list.h)>.5)snap()});ro.observe(st);ro.observe(ls);
 M.set(key,{st,toggle,set(o){if(Z.open===o)return;Z.open=o;cancelAnimationFrame(raf);ui();snap()},open:()=>Z.open,off(){ro.disconnect();cancelAnimationFrame(raf);raf=0}});ui();snap()}
// 상자 안을 새로 그림. s가 배열이면 [이름, 그림]을 차례로
function put(box,key,s){if(!box)return;for(const [k,m] of M)if(box.contains(m.st)||!m.st.isConnected){m.off();M.delete(k)}
 if(!s||!s.items||!s.items.length){box.innerHTML='';return}box.innerHTML=html(key,s);mount(box.querySelector('.fg'),s)}
function many(box,L,pre='',post=''){for(const [k,m] of M)if(box.contains(m.st)){m.off();M.delete(k)}box.innerHTML=pre+L.map(([k,s])=>html(k,s)).join('')+post;box.querySelectorAll('.fg').forEach((st,i)=>mount(st,L[i][1]))}
const live=()=>[...M.values()].filter(m=>m.st.isConnected&&m.st.clientWidth);
window.Fig={put,many,head,icon,live,still,reset:p=>{for(const k in ST)if(k.startsWith(p))delete ST[k]},isOpen:k=>!!ST[k]?.open,
 // 여럿을 한꺼번에: 화면에 보이는 것만 움직이고 나머지는 바로 바꿈
 all(keys,o){const L=keys.map(k=>M.get(k)).filter(m=>m&&m.open()!==o),vis=new Set(L.filter(m=>{const b=m.st.getBoundingClientRect();return b.bottom>0&&b.top<innerHeight}).slice(0,12));L.forEach(m=>vis.has(m)?m.toggle():m.set(o))}};

// ── 손짓: 가로로 밀면 옆 하위 탭, 맨 위에서 한 번 더 당기면 펼친 그림을 다시 모음(카드 탭과 같은 기준) ──
const SUBT={'tab-budget':['budget','spend','analysis'],'tab-spend':['budget','spend','analysis'],'tab-analysis':['budget','spend','analysis']},INV=['now','strat','bt','hold'];
const body=t=>[...t.children].filter(e=>!e.classList.contains('subnav')),move=(t,x,y)=>body(t).forEach(e=>e.style.transform=x||y?`translate(${x}px,${y}px)`:'');
const slide=(t,from,ms)=>{if(still())return;body(t).forEach(e=>e.offsetParent&&e.animate([{transform:from},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.22,.8,.3,1)'}))};
// 옆으로 훑는 그래프·가로로 미는 표·버튼 줄·입력 칸에서 시작하면 탭을 넘기지 않음
const own=e=>{for(let n=e;n&&n.id!=='tab-invest'&&n.nodeType===1&&!n.classList.contains('tab');n=n.parentElement){if(n.matches('input,select,textarea,.chart,.chips,.subnav,.an-seg'))return true;if(n.scrollWidth>n.clientWidth+2&&/auto|scroll/.test(getComputedStyle(n).overflowX))return true}return false};
const near=(t,d)=>{if(document.body.classList.contains('noconn')&&t.id!=='tab-invest')return null;if(t.id==='tab-invest'){const a=document.querySelector('#isub [aria-current=page]'),n=INV[INV.indexOf(a?.dataset.it)+d];return n?()=>document.querySelector(`#isub [data-it=${n}]`).click():null}const L=SUBT[t.id],n=L&&L[L.indexOf(t.id.slice(4))+d];return n?()=>{location.hash=n}:null};
let g=null;
for(const id of ['home','budget','spend','analysis','invest','assets']){const t=document.getElementById('tab-'+id);if(!t)continue;
 t.addEventListener('touchstart',e=>{if(e.touches.length>1){if(g){move(t,0,0);g=null}return}const p=e.touches[0];g={x:p.clientX,y:p.clientY,top:scrollY<=1,k:'',own:own(e.target),dx:0,lx:p.clientX,lt:e.timeStamp,v:0}},{passive:true});
 t.addEventListener('touchmove',e=>{if(!g||g.k==='v')return;const p=e.touches[0],dx=p.clientX-g.x,dy=p.clientY-g.y;
  if(!g.k){if(Math.hypot(dx,dy)<5)return;g.k=Math.abs(dx)>Math.abs(dy)*1.2?(g.own||!(near(t,1)||near(t,-1))?'v':'h'):dy>0&&g.top&&live().some(m=>m.open())?'p':'v';if(g.k==='v')return}
  if(e.cancelable)e.preventDefault();
  if(g.k==='h'){g.go=near(t,dx<0?1:-1);g.dx=g.go?dx:dx*.22;const h=e.timeStamp-g.lt;if(h>0){g.v=.6*(p.clientX-g.lx)/h+.4*g.v;g.lx=p.clientX;g.lt=e.timeStamp}move(t,g.dx,0)}
  else if(g.k==='p'){const y=Math.max(0,dy);if(y>64){g.k='done';move(t,0,0);slide(t,`translateY(${y*.35}px)`,320);live().filter(m=>m.open()).forEach(m=>m.toggle())}else move(t,0,g.py=y*.35)}},{passive:false});
 const end=e=>{const q=g;g=null;if(!q)return;if(q.k==='p'){move(t,0,0);slide(t,`translateY(${q.py||0}px)`,320)}if(q.k!=='h')return;move(t,0,0);
  const v=e.timeStamp-q.lt<80?q.v:0,d=q.dx<0?1:-1,ok=q.go&&e.type==='touchend'&&(-q.dx*d>innerWidth*.3||(-v*d>.35&&-q.dx*d>20));
  if(!ok)return slide(t,`translateX(${q.dx}px)`,300);q.go();requestAnimationFrame(()=>requestAnimationFrame(()=>{const n=[...document.querySelectorAll('main>.tab')].find(x=>!x.hidden);if(n)slide(n,`translateX(${d*innerWidth*.8}px)`,300)}))};
 t.addEventListener('touchend',end);t.addEventListener('touchcancel',end)}
}
