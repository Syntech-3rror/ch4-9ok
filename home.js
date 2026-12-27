// 홈 화면과 투자 탭의 '내 투자' 카드
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 한국 주식 앱 기준: 0 이상 빨강(up), 0 미만 파랑(dn). 표시 반올림 뒤 부호로 판단
const r1=x=>Math.round(x*1000)/10||0,pc=x=>{const v=r1(x);return (v>0?'+':'')+v.toFixed(1)+'%'},pcls=x=>r1(x)>=0?'up':'dn';
// 큰 숫자의 단위(억·만·원)는 작게
const uh=s=>esc(s).replace(/(\d)(억|만원|만|원)/g,'$1<em class="u">$2</em>');
const set=(id,num,small)=>{const c=$(id);c.querySelector('.num').innerHTML=uh(num);c.querySelector('small').innerHTML=small||''};

// 오늘 적립(매일 줄)과 주식모으기가 겹쳐 보이지 않게: 적립액은 모으기 금액을 이미 뺀 남는 돈이라 '모으기 말고 더 사는 몫'
const dcaNote=T=>{const a=T.acts.find(x=>x.daily);if(!a)return '';const KD=window.stackPlan&&stackPlan();
  if(!KD)return " 시트 '주식모으기' 탭이 비어 있으면 모으기 금액을 빼지 못해서, 모으기와 겹칠 수 있어요.";
  const d=KD.list.filter(x=>x.cycle==='매일'),day=d.reduce((s,x)=>s+x.each,0),add=Math.round(a.man*1e4/1000)*1000,same=d.some(x=>x.sym===a.sym);
  return ` 주식모으기${day?`(하루 ${day.toLocaleString('ko-KR')}원)`:''}는 이 금액에 안 들어 있어요. 모으기는 그대로 두고, 이건 남는 돈으로 <b>더</b> 사는 몫이에요. 매일 따로 사기 귀찮으면 ${same?`${a.sym} 모으기 하루 금액을 ${(d.filter(x=>x.sym===a.sym).reduce((s,x)=>s+x.each,0)+add).toLocaleString('ko-KR')}원으로 올려 두세요.`:`${a.sym} 모으기를 하루 ${add.toLocaleString('ko-KR')}원으로 하나 더 만들어 두세요.`}`};
window.renderHome=()=>{
  const K=window.fmtKRW,M=window.fmtMan;
  // 적립 종목
  const S=window.signalInfo&&signalInfo();
  if(S){const c={QQQ:'--q',QLD:'--l2',TQQQ:'--l3'}[S.name];$('h-sig').querySelector('.num').innerHTML=`<span class="tag" style="--c:var(${c})">${S.name}</span>`;
    const BP=window.buyPlan&&buyPlan();$('h-sig').querySelector('small').textContent=BP?([BP.repay?`마통 월 ${Math.round(BP.repay)}만원`:'',...BP.L.map(x=>x.id==='ma'?`모으기 외 매일 ${(Math.round(x.man*12/252*100)*100).toLocaleString('ko-KR')}원(월 ${Math.round(x.man)}만)`:`${x.sym} 추가 ${Math.round(x.man)}만원`)].filter(Boolean).join(' + ')||'이번 달 적립 0원'):`QQQ $${S.px.toFixed(2)} · 200일선 ${pc(S.px/S.m2-1)}`;}
  const Q=window.qldWeekly&&qldWeekly();
  if(Q){const z={above:['대기','--mut'],between:['매수 구간','--l2'],below:['강한 매수','--l3']}[Q.zone];$('h-qw').querySelector('.num').innerHTML=`<span class="tag" style="--c:var(${z[1]})">${z[0]}</span>`;
    $('h-qw').querySelector('small').textContent=`QLD $${Q.close.toFixed(2)} · 120주선 ${pc(Q.close/Q.ma120-1)} · 200주선 ${pc(Q.close/Q.ma200-1)}`}

  const T=window.todayPlan&&todayPlan();
  if(T){const K2=x=>x<100?(Math.round(x*100)*100).toLocaleString('ko-KR')+'원':Math.round(x).toLocaleString('ko-KR')+'만원',shs=x=>x.sh!=null?`약 ${x.sh<10?Math.floor(x.sh*10)/10:Math.floor(x.sh)}주`:'';
    let h=`<span class="lbl">오늘 살 것 · ${T.today}</span>`;
    if(T.acts.length){const tot=T.acts.reduce((a,x)=>a+x.man,0);
      h+=`<b class="num">${uh(K2(tot))}</b><ul class="list">${T.acts.map(a=>`<li><span class="n"><b>${a.sym}</b><small>${esc(a.why)}</small></span><span class="r"><b>${K2(a.man)}</b><small>${a.loan?'계좌로 넣기':shs(a)+' · $'+a.price.toFixed(2)}</small></span><button class="btn ghost sm" onclick="markBought('${a.key}')">샀어요</button></li>`).join('')}</ul>
      <small>${T.isDay?'오늘 밤 미국장에서 사요(한국 시간 23:30 개장).'+dcaNote(T):'오늘은 미국장이 쉬어요. 추가 매수 신호는 여유 자금이 있을 때만.'} 주 수는 전날 종가·환율 기준 대략값.</small>`}
    else{const dd=T.daily?`${T.daily.sym} 하루 ${K2(T.daily.man*12/252)}`:'';
      h+=!T.daily&&!T.P.R.length?`<b class="num">살 것 없음</b><small>이번 달은 적립 가능액이 0원이에요. 수입·지출은 자산 탭 '돈 흐름 · 적립 계획'에서 볼 수 있어요.</small>`:T.isDay?(dd?`<b class="num">오늘 적립 끝</b><small>다음 거래일(${T.nextDay})에도 ${dd}씩 사요.</small>`:`<b class="num">오늘 할 일 끝</b><small>이번 달은 적립액을 마통 갚기에 써서 매일 살 건 없어요.</small>`):`<b class="num">오늘은 쉬어요</b><small>미국장이 쉬는 날이에요. 다음 거래일 ${T.next}(${T.dleft}일 뒤)에 ${dd?dd+'씩 사요.':'다시 확인해요.'}</small>`}
    // 신고가 날: 맨 위를 '오늘 할 일'(가진 QLD·TQQQ → QQQ)로 바꾸고, 살 것은 그 아래
    let SP=null;try{SP=T.ath&&window.sellPlan&&sellPlan()}catch(e){}$('h-today').classList.toggle('sell',!!(SP&&SP.show));
    if(SP&&SP.show)h=`<span class="lbl">오늘 할 일 · ${T.today}</span><span class="sx-bdg">매도 신호</span>${sellBody(SP,true)}<hr class="sx-sep">`+h;
    else if(SP&&SP.lev&&SP.done)h+=`<p class="note" style="margin-top:10px">${SP.d} 신고가 날 QLD·TQQQ를 QQQ로 옮겼어요.</p>`;
    const DA=window.dcaAdvice&&dcaAdvice();if(DA&&DA.out.length)h+=`<p class="note" style="margin-top:10px">주식모으기: ${DA.out[0].t}</p>`;
    $('h-today').innerHTML=h}
  const KD=window.stackPlan&&stackPlan();
  if(KD){const day=KD.list.filter(x=>x.cycle==='매일').reduce((s,x)=>s+x.each,0);$('h-dca').hidden=false;$('h-dca').querySelector('.fr-a b').textContent='주식모으기'+(KD.est?' (추정)':'');
    set('h-dca','하루 '+day.toLocaleString('ko-KR')+'원',`월 약 ${Math.round(KD.month/1e4)}만 · ${KD.list.map(x=>`${esc(x.sym)} ${x.cycle==='매일'?'':x.cycle+' '}${(x.each/1e4).toFixed(x.each%10000?1:0)}만`).join(', ')}`)}
  const B=window.budgetSummary&&budgetSummary();
  const CK=window.numChecks&&numChecks(),cw=CK?CK.filter(x=>x.lvl==='warn'):[];$('h-chk').hidden=!cw.length;
  if(cw.length)$('h-chk').innerHTML=`<span class="lbl">숫자 점검 · 확인할 것 ${cw.length}개</span><small>${esc(cw[0].t)}${cw.length>1?` 외 ${cw.length-1}개`:''}</small>`;
  // 연결 전: 빈 칸 대신 '연결 필요' 배지, 누르면 설정으로
  const nc=document.body.classList.contains('noconn');
  for(const id of ['h-spend','h-nw','h-hold']){const c=$(id);if(!c.dataset.href){c.dataset.href=c.getAttribute('href');c.dataset.sm=c.querySelector('small').innerHTML}c.setAttribute('href',nc?'#settings':c.dataset.href);
    const n=c.querySelector('.num');if(nc)set(id,'','눌러서 연결'),n.innerHTML='<span class="need">연결 필요 ›</span>';else if(n.querySelector('.need'))set(id,'–',c.dataset.sm)}
  // 홈 카드 → 투자 탭의 맞는 하위 탭으로
  const go=(id,sub,sel)=>{$(id).onclick=()=>{if(!document.body.classList.contains('noconn')||id==='h-sig'||id==='h-qw'||id==='h-dca')window.invGo&&invGo(sub,sel)}};
  go('h-hold','hold');go('h-qw','strat','qw');go('h-sig','now');go('h-dca','now');
  $('h-spend').hidden=!nc&&!!B;
  if(nc||!B){Fig.put($('h-ring'));Fig.put($('h-due'));return}
  // 퍼센트로 말하는 것(이번 달 예산·은퇴·목표)을 고리 하나로. 누르면 풀려서 막대가 됨
  const r=B.budget>0?B.spent/B.budget:B.fb&&B.spent>0?1:0,over=B.fb&&B.budget<=0||r>1,pt=p=>`${p>0&&p<1?p.toFixed(1):Math.round(p)}%`,btn=(h,t)=>`<p><a class="btn ghost" href="#${h}">${t} ›</a></p>`;
  const R=[{c:over?'var(--up)':'var(--q)',v:1,p:r*100,k:'budget',n:'이번 달 예산',ls:`${K(B.spent)} / ${K(Math.max(0,B.budget))}`,s:`${K(B.spent)} / ${K(Math.max(0,B.budget))}`,t:B.budget>0?pt(r*100):'예산 없음',
    d:`<p>${B.fb&&B.budget<=0?`고정비를 빼면 남는 돈이 없어요(${K(B.budget)}).`:B.budget?`${B.days}일 남았어요. ${B.spent>B.budget?`예산보다 <b>${K(B.spent-B.budget)}</b> 더 썼어요.`:`하루 <b>${K((B.budget-B.spent)/Math.max(1,B.days))}</b>까지 쓸 수 있어요.`}`:'시트 예산 탭을 채우면 비교해요.'} (${B.P.label})</p>${btn('budget','가계부로')}`}];
  const RT=window.retireFig&&retireFig();if(RT)R.push({c:'var(--l2)',v:1,k:'retire',n:'은퇴 목표',s:RT.s,p:RT.p,t:pt(RT.p),d:RT.d+btn('assets','자산 탭으로')});
  const GC=['var(--g1)','var(--l3)','var(--g2)','var(--g3)'];
  B.goals.filter(g=>!/은퇴|금융자산/.test(g.name)).forEach((g,i)=>R.push({c:GC[i%4],v:1,k:'g:'+i+g.name,n:esc(g.name),s:`${M(g.cu)} → ${M(g.go)}`,p:g.p*100,t:pt(g.p*100),d:`<p>${g.p>=1?'다 왔어요.':`앞으로 <b>${M(Math.abs(g.go-g.cu))}</b> 남았어요.`}${g.due?` 기한 ${esc(String(g.due).slice(0,10))}.`:''}</p>${btn('assets','자산 탭으로')}`}));
  Fig.put($('h-ring'),'home',{fig:'rings',items:R});
  const hint=[RT?'':"시트 '목표' 탭에 이름에 '은퇴'가 들어간 줄을 넣으면 은퇴 목표도 보여요.",B.goals.length?'':"시트 '목표' 탭을 채우면 목표도 고리로 보여요."].filter(Boolean).pop();if(hint)$('h-ring').insertAdjacentHTML('beforeend',`<p class="note">${hint}</p>`);
  if(B.nw)set('h-nw',M(B.nw.val),`${esc(String(B.nw.last[0]).slice(0,10))} 기록${B.nw.diff!=null?` · 직전 대비 ${B.nw.diff>=0?'+':''}${M(B.nw.diff)}`:''}`);
  const H=window.holdings&&holdings();
  if(H&&H.items.length)set('h-hold',K(H.total),H.cost?`산 돈 대비 <i class="${pcls(H.costV/H.cost-1)}">${pc(H.costV/H.cost-1)}</i> · ${H.items.filter(x=>x.live).length?'시세 반영':'시트 평가액 기준'}`:'');
  // 다가오는 7일: 날짜 줄 위 막대. 기한이 지났는데 기록이 없는 것은 맨 앞 '지남' 칸
  const today=new Date();today.setHours(0,0,0,0);const md=d=>(d.getMonth()+1)+'/'+d.getDate();
  const BL=B.late||{rows:[],pend:0},L0=BL.rows.length?1:0,col=f=>f.kind==='수입'?'var(--q)':f.kind==='이체'?'var(--g3)':'light-dark(#56636f,#8996a3)',sg=f=>f.kind==='수입'?'+':f.kind==='이체'?'↔':'−';
  const days=[...(L0?['지남']:[]),...Array.from({length:8},(_,i)=>{const d=new Date(today);d.setDate(d.getDate()+i);return i?String(d.getDate()):'오늘'})];
  const its=[...BL.rows.map((f,i)=>({c:'var(--warn)',v:f.amt,at:0,k:'late'+i,n:esc(f.name),s:`${md(f.date)} · ${esc(f.acct)}`,tag:paidTag(f,true),t:sg(f)+K(f.amt)})),
   ...B.due.map((f,i)=>{const dd=Math.round((f.date-today)/864e5),ok=f.st&&f.st.k==='done',a=ok?f.st.real:f.amt;return {c:ok?'var(--g3)':col(f),v:a,at:dd+L0,k:'due'+i,n:esc(f.name),s:`${dd===0?'오늘':dd===1?'내일':md(f.date)} · ${esc(f.acct)}${f.src==='추정'?' · 추정':f.stale?' · ⚠ 지난 값':''}`,tag:ok?paidTag(f,true):'',t:`<i class="${f.kind==='수입'?'up':''}">${sg(f)}${K(a)}</i>`}})];
  const left=B.due.filter(f=>f.kind==='지출'&&!(f.st&&f.st.k==='done')),pend=BL.pend?`<p class="note">뱅샐 기록이 ${BL.ex?md(BL.ex):'?'}까지라 지난 결제 ${BL.pend}건은 아직 확인 전이에요.</p>`:'';
  if(its.length)Fig.put($('h-due'),'due7',{fig:'days',head:1,n:'다가오는 7일',s:`${B.due.length}건 · 나갈 돈 ${K(left.reduce((a,f)=>a+f.amt,0))}${L0?` · 기한 지남 ${BL.rows.length}건`:''}`,days,items:its});
  else{Fig.put($('h-due'));$('h-due').innerHTML='<p class="note">7일 안에 정해진 결제나 입금이 없어요.</p>'}
  $('h-due').insertAdjacentHTML('beforeend',pend);
};


// 은퇴 목표: 금융자산(현금·예금·청약·투자 열) 진행률과 도달 예상
const RK='retire';
function retireCfg(){try{return Object.assign({save:100,ret:5},JSON.parse(localStorage.getItem(RK)||'{}'))}catch(e){return {save:100,ret:5}}}
function finOf(head,row){let s=0,n=0;head.forEach((h,i)=>{if(/현금|예금|적금|청약|투자|주식|연금|ISA|코인/i.test(h)&&!/빚|대출|집|받을|순자산/.test(h)){const v=parseFloat(String(row[i]).replace(/,/g,''));if(!isNaN(v)){s+=v;n++}}});return n?s:NaN}
function monthsTo(P,goal,C,yr){const r=Math.pow(1+yr/100,1/12)-1;let v=P;for(let m=0;m<=720;m++){if(v>=goal)return m;v=v*(1+r)+C}return null}
// 홈 고리의 '은퇴 목표' 조각: 진행률과 자세한 설명
window.retireFig=()=>{
  const S=window.savingPlan&&savingPlan(),M=window.fmtMan;if(!S||isNaN(S.goal))return null;
  const P=S.P0||0,p=Math.max(0,Math.min(1,P/S.goal)),ymTxt=m=>`${m.slice(0,4)}년 ${+m.slice(5)}월`;
  const yrs=m=>{const [a,b]=m.split('-').map(Number),[c,d]=S.ym.split('-').map(Number);const k=(a-c)*12+(b-d);return `${Math.floor(k/12)}년 ${k%12}개월 뒤`};
  return {p:p*100,s:`${M(P)} / ${M(S.goal)}`,d:`<p>금융자산 목표의 <b>${(p*100).toFixed(1)}%</b> 왔어요. 이번 달 적립 가능액은 <b>${M(S.auto)}</b>${S.now.surplus<0?`(매달 ${M(-S.now.surplus)} 모자람)`:''}이에요.</p>
   ${S.target!=null?`<p>${S.rAge}세 ${M(S.goal)} 목표 월 적립 <b>${M(S.target)}</b> (매년 목돈 전부 투자 포함) · 지금 가능 ${M(S.auto)}</p>`:''}<p>지금 계획(적립 계산 탭)대로면 ${S.free?`마통은 <b>${ymTxt(S.free)}</b>에 다 갚고, `:''}목표 ${M(S.goal)}엔 ${S.eta?`<b>${ymTxt(S.eta)}</b>(${yrs(S.eta)})`:'50년 안에 못'} 닿아요. 연 ${S.ret}% 가정.</p>
   <p class="note">${S.need!=null?`${S.birth+S.rAge}년(${S.rAge}세) 은퇴까지 닿으려면 매년 목돈(성과급 등)을 다 투자한다고 치고 매달 ${M(S.need)}씩 더 필요해요(목돈 없이 적립만이면 ${M(S.needPure)}).`:`적립 계산 탭에 출생연도를 넣으면 ${S.rAge}세 은퇴까지 매달 얼마가 필요한지 보여 드려요.`} 남는 돈은 매달 여유분을 뺀 금액이고, 목돈은 마통부터 갚는 걸로 쳐요.</p>`};
};

window.renderHold=()=>{
  window.renderStk&&renderStk(); // 가계부 탭 '지금 주식 잔액'도 같은 값으로
  const H=window.holdings&&holdings(),K=window.fmtKRW;if(!H||!H.items.length)return;
  const q=window.MARKET?.quotes||{};
  const PC=['var(--q)','#2b72d8','#f0803c','#17b592','#eda90f','#ec86b4','var(--l3)','#a34d2a','#4aa8c9','#7d8a2e'],md=s=>esc(String(s||'').slice(5).replace('-','/')),L=H.items.slice().sort((a,b)=>b.v-a.v),mx=Math.max(...L.map(x=>x.v),1);
  const its=L.map((x,i)=>{const coin=COINRE.test(x.sym),cash=x.sym==='CASH',src=cash?(x.src==='뱅샐'?`뱅샐 ${md(x.base)} 기록`:''):x.live?(x.src==='시트'?'시트 수량 × 시세':`${x.src} ${md(x.base)} 기준 수량 × 시세`):'시트 평가액';
    const has=!isNaN(x.cost)&&x.cost&&!cash,g=x.v-x.cost;
    return {c:cash?'var(--g3)':PC[i%PC.length],v:Math.max(0,x.v),k:i+x.acct+'|'+x.name,ln:esc(x.name),n:esc(x.name),s:`${esc(x.acct)}${has?` · <span class="${pcls(g)}">${g>=0?'+':'−'}${K(Math.abs(g))} (${pc(x.v/x.cost-1)})</span>`:''}`,t:K(x.v),u:`비중 ${!(H.total>0)?'–':x.v/H.total<.005?'1% 미만':Math.round(x.v/H.total*100)+'%'}`,p:x.v/mx*100,
     d:`${has?`<p>산 돈 <b>${K(x.cost)}</b> → 지금 <b>${K(x.v)}</b></p>`:''}${x.live?`<p>${+x.qty.toFixed(coin?6:4)}${coin?'':'주'}${x.avg>0?` · 평단 ${K(x.avg)}`:''} · 지금 ${K(x.px)}</p>`:''}<p>${[src,x.auto?`그 뒤 모으기 ${x.auto}회(${K(x.autoSum)}) 더함`:''].filter(Boolean).join(' · ')||'현금'}</p>`}});
  Fig.put($('hold'),'hold',{hd:['평가액 합계',uh(K(H.total))],nt:`${H.cost?`산 돈 ${K(H.cost)} 대비 <b class="${pcls(H.costV/H.cost-1)}">${pc(H.costV/H.cost-1)}</b>`:''}${H.fx?` · 환율 ${H.fx.toFixed(0)}원`:''}`,fig:'donut',mid:[`${L.length}종목`,K(H.total)],items:its});
  $('hold').insertAdjacentHTML('beforeend',`
  <p class="note">증권사 로그인 없이 공개 시세로 계산해요: 수량 × 종가(매일 아침 7시 야후) × 환율, BTC는 앱을 열 때 업비트 공개 시세. 수량·산 돈은 '보유 기록'(토스 API는 정확한 수량, 뱅샐 메일은 평가금액 ÷ 그날 시세, 최신 ${esc(H.snap||'없음')})에서 가져오고, '보유' 탭에 기준일과 수량을 적은 줄이 더 최근이면 그걸 써요. 기준일 뒤 '주식모으기' 회차는 자동으로 더해요. 지원: ${Object.keys(q).filter(k=>k!=='KRW=X').map(k=>k.replace('-USD','')).join(', ')}</p>`);
};
const COINRE=/^(BTC|ETH|XRP|SOL)$/;
addEventListener('load',()=>{window.renderHome();window.renderHold()});
}

// 화면 테마: 시스템 / 화이트 / 블랙 / 시간 (localStorage 'theme', 시간 모드는 'theme.from'·'theme.to'에 자정 기준 분)
{const root=document.documentElement,meta=[...document.querySelectorAll('meta[name=theme-color]')],L=localStorage,DEF={from:1140,to:420};
 const raw=k=>{const v=parseInt(L.getItem('theme.'+k),10);return v>=0&&v<1440&&v%10===0?v:DEF[k]};
 const mins=k=>raw('from')===raw('to')?DEF[k]:raw(k); // 시작=끝로 저장돼 있으면 기본값(오후 7시~오전 7시)
 const fmt=m=>{const h=Math.floor(m/60),mm=m%60;return`${h<12?'오전':'오후'} ${h%12||12}:${String(mm).padStart(2,'0')}`};
 const nowMin=()=>{const d=new Date;return d.getHours()*60+d.getMinutes()};
 const inDark=(n,a,b)=>a<b?n>=a&&n<b:n>=a||n<b; // 시작>끝이면 자정을 넘기는 구간
 const mode=()=>{const t=L.getItem('theme');return t==='light'||t==='dark'||t==='time'?t:'system'};
 const resolve=m=>m==='time'?(inDark(nowMin(),mins('from'),mins('to'))?'dark':'light'):m==='system'?null:m;
 let timer=0;
 // 시간 모드 행(시작·끝)과 안내
 const seg=document.getElementById('theme'),box=document.createElement('div');box.id='thtime';box.hidden=true;
 box.innerHTML=`<button type="button" class="tp-row" data-k="from"><span>시작</span><b></b></button><button type="button" class="tp-row" data-k="to"><span>끝</span><b></b></button><p class="note tp-now"></p>`;
 seg.after(box);
 const paint=()=>{const a=mins('from'),b=mins('to');box.querySelector('[data-k=from] b').textContent=fmt(a);box.querySelector('[data-k=to] b').textContent=fmt(b);
   const on=inDark(nowMin(),a,b);box.querySelector('.tp-now').textContent=on?`지금은 블랙이에요. ${fmt(b)}에 화이트로 바뀌어요.`:`지금은 화이트예요. ${fmt(a)}에 블랙으로 바뀌어요.`};
 const apply=()=>{const m=mode(),r=resolve(m),cur=root.dataset.theme||null;
   if(r!==cur){if(r)root.dataset.theme=r;else delete root.dataset.theme}
   const c=r==='light'?'#f2f4f6':r==='dark'?'#0f1115':null;meta.forEach(x=>x.setAttribute('content',c||(x.media.includes('dark')?'#0f1115':'#f2f4f6')));
   seg.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-checked',b.dataset.t===m));
   box.hidden=m!=='time';if(m==='time')paint();
   clearTimeout(timer);if(m==='time'){const n=nowMin(),d=new Date,s=d.getSeconds()*1000+d.getMilliseconds();let w=Infinity;
     for(const e of[mins('from'),mins('to')]){const g=(e-n+1440)%1440||1440;w=Math.min(w,g)}timer=setTimeout(apply,w*60000-s+1000)}
   if(r!==cur)window.dispatchEvent(new Event('themechange'))};
 seg.querySelectorAll('[data-t]').forEach(b=>{b.setAttribute('role','radio');b.onclick=()=>{const t=b.dataset.t;if(t==='system')L.removeItem('theme');else L.setItem('theme',t);apply()}});
 addEventListener('visibilitychange',()=>{if(!document.hidden)apply()});addEventListener('pageshow',apply);
 addEventListener('storage',e=>{if(!e.key||e.key.startsWith('theme'))apply()});
 apply();
 addEventListener('themechange',()=>{try{window.renderHome&&renderHome()}catch(e){}});

 // ── 시간 고르기 시트: 오전/오후 · 시(1~12, 계속 넘기면 오전↔오후가 바뀜) · 분(10분 단위) ──
 const H=44,HREP=21,MREP=41,sh=document.createElement('div');sh.id='tpsheet';sh.className='rc';sh.hidden=true;document.body.append(sh);
 const col=(cls,items,label,max)=>`<div class="tp-col ${cls}" role="spinbutton" tabindex="0" aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}">${items.map((t,i)=>`<div class="tp-it" data-i="${i}" aria-hidden="true">${t}</div>`).join('')}</div>`;
 const HOURS=[...Array(24*HREP)].map((_,i)=>(i%24)%12||12),MINS=[...Array(6*MREP)].map((_,i)=>String((i%6)*10).padStart(2,'0'));
 let key='from',shutT=null,back=null;
 const openSheet=k=>{key=k;back=document.activeElement;const v=mins(k),h24=Math.floor(v/60),mi=(v%60)/10;
   sh.innerHTML=`<div class="rc-in tp-in" role="dialog" aria-modal="true" aria-label="블랙 ${k==='from'?'시작':'끝'} 시간"><div class="rc-grab"></div>
    <div class="rc-h"><b>블랙 ${k==='from'?'시작':'끝'} 시간</b><span class="tp-val"></span><span class="tp-live" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></span></div>
    <div class="tp-wheel"><div class="tp-band" aria-hidden="true"></div>${col('ap',['오전','오후'],'오전 오후',1)}${col('hr',HOURS,'시',23)}<div class="tp-colon" aria-hidden="true">:</div>${col('mn',MINS,'분',50)}</div>
    <p class="note tp-err" hidden>시작과 끝이 같아요. 다른 시간을 골라 주세요.</p>
    <div class="rc-f"><button class="btn ghost" type="button" data-x="no">취소</button><button class="btn" type="button" data-x="ok">확인</button></div></div>`;
   sh.hidden=false;document.body.classList.add('rc-open');
   if(!(history.state&&history.state.tp))history.pushState({tp:1},'');
   const ap=sh.querySelector('.ap'),hr=sh.querySelector('.hr'),mn=sh.querySelector('.mn'),out=sh.querySelector('.tp-val'),err=sh.querySelector('.tp-err');
   const idx=c=>Math.round(c.scrollTop/H),to=(c,i,sm)=>c.scrollTo({top:i*H,behavior:sm?'smooth':'instant'});
   let apDirty=false,apWant=-1;const down=new Set;
   const hrRaw=()=>((idx(hr)%24)+24)%24,h24n=()=>apDirty?hrRaw()%12+(idx(ap)?12:0):hrRaw(),mnn=()=>(((idx(mn)%6)+6)%6)*10,val=()=>h24n()*60+mnn();
   const show=()=>{const v=val(),h=Math.floor(v/60);out.textContent=fmt(v)+(v===720?' (정오)':v===0?' (자정)':'');err.hidden=true;
     ap.setAttribute('aria-valuetext',h<12?'오전':'오후');hr.setAttribute('aria-valuetext',(h%12||12)+'시');mn.setAttribute('aria-valuetext',mnn()+'분');ap.setAttribute('aria-valuenow',h<12?0:1);hr.setAttribute('aria-valuenow',h);mn.setAttribute('aria-valuenow',mnn());
     sh.querySelectorAll('.tp-it.on').forEach(x=>x.classList.remove('on'));[[ap,idx(ap)],[hr,idx(hr)],[mn,idx(mn)]].forEach(([c,i])=>c.children[i]&&c.children[i].classList.add('on'))};
   // 시 열이 움직이면 오전/오후 열이 따라감
   const syncAp=()=>{if(apDirty||down.has(ap))return;const want=hrRaw()<12?0:1;if(want!==apWant){apWant=want;if(idx(ap)!==want)to(ap,want,true)}};
   // 멈춘 뒤에만 가운데 묶음으로 되돌림(관성 스크롤이 끊기지 않게). 같은 글자라 눈에 안 보임
   const recenter=(c,n,rep)=>{const i=idx(c),j=Math.floor(rep/2)*n+((i%n)+n)%n;if(i!==j)to(c,j,false)};
   const live=()=>{sh.querySelector('.tp-live').textContent=out.textContent};
   // 손가락을 대고 있는 동안은 멈춘 걸로 보지 않음
   const settle=(c,fn)=>{let t=0;const go=()=>{clearTimeout(t);if(down.has(c))return;fn()},later=()=>{clearTimeout(t);t=setTimeout(go,140)};c.addEventListener('scroll',later,{passive:true});if('onscrollend'in window)c.addEventListener('scrollend',go);
     c.addEventListener('touchstart',()=>down.add(c),{passive:true});['touchend','touchcancel'].forEach(e=>c.addEventListener(e,()=>{down.delete(c);later()},{passive:true}))};
   let raf=0;const onScroll=()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;show()})};
   [ap,hr,mn].forEach(c=>c.addEventListener('scroll',onScroll,{passive:true}));
   hr.addEventListener('scroll',()=>requestAnimationFrame(syncAp),{passive:true});
   settle(hr,()=>{recenter(hr,24,HREP);syncAp();show();live()});settle(mn,()=>{recenter(mn,6,MREP);show();live()});
   // 오전/오후를 직접 바꾸면 시 열을 12칸 옮김(같은 숫자라 그대로 보임)
   const userAp=()=>{apDirty=true};ap.addEventListener('touchstart',userAp,{passive:true});ap.addEventListener('pointerdown',userAp);ap.addEventListener('wheel',userAp,{passive:true});ap.addEventListener('keydown',userAp);
   settle(ap,()=>{if(apDirty&&!down.has(hr)){const got=idx(ap),cur=hrRaw();if((cur<12?0:1)!==got)to(hr,idx(hr)+(got?12:-12),false);apDirty=false;apWant=got}show();live()});
   // 항목 누르기, 키보드 위아래
   [ap,hr,mn].forEach(c=>{c.addEventListener('click',e=>{const it=e.target.closest('.tp-it');if(it)to(c,+it.dataset.i,true)});
     c.addEventListener('keydown',e=>{const d=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(!d)return;e.preventDefault();const n=c===ap?2:c.children.length;to(c,Math.min(n-1,Math.max(0,idx(c)+d)),true)})});
   requestAnimationFrame(()=>{apWant=h24<12?0:1;to(ap,apWant);to(hr,Math.floor(HREP/2)*24+h24);to(mn,Math.floor(MREP/2)*6+mi);show();hr.focus({preventScroll:true})});
   const close=()=>{shut();if(history.state&&history.state.tp)history.back()};
   shutT=()=>{sh.hidden=true;sh.innerHTML='';document.body.classList.remove('rc-open');shutT=null;if(back&&back.focus)back.focus({preventScroll:true})};
   sh.onkeydown=e=>{if(e.key==='Escape')close()};
   const shut=()=>shutT&&shutT();
   sh.onclick=e=>{if(e.target===sh)close()};
   sh.querySelector('[data-x=no]').onclick=close;
   sh.querySelector('[data-x=ok]').onclick=()=>{const v=val(),other=mins(key==='from'?'to':'from');if(v===other){err.hidden=false;return}L.setItem('theme.'+key,String(v));close();apply()};
   const pane=sh.querySelector('.rc-in');let y0=null,dy=0;
   sh.querySelectorAll('.rc-grab,.rc-h').forEach(el=>{
     el.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;dy=0;pane.style.transition='none'},{passive:true});
     el.addEventListener('touchmove',e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);pane.style.transform=`translateY(${dy}px)`;e.preventDefault()},{passive:false});
     el.addEventListener('touchend',()=>{if(y0==null)return;y0=null;pane.style.transition='transform .18s ease-out';
       if(dy>80){pane.style.transform='translateY(100%)';setTimeout(close,170)}else pane.style.transform=''})})};
 box.querySelectorAll('.tp-row').forEach(b=>b.onclick=()=>openSheet(b.dataset.k));
 addEventListener('popstate',()=>{if(!sh.hidden&&shutT)shutT()});}
