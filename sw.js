// 앱 화면과 시세 data.json은 캐시해 두고 캐시로 바로 연다(오프라인에서도 열림). 그와 동시에 뒤에서 새로 받아 캐시를 바꿔 둠(다음에 열 때 반영).
// data.json이 새로 바뀌었으면 열린 화면에 알려서 바로 다시 그리게 함. 앱 코드 새 버전은 V가 바뀌면 설치→화면 새로 고침(index.html).
const V='ch4-9ok-v162';
// 여기 적은 파일이 하나라도 서버에 없으면 설치가 통째로 실패해 폰이 옛 버전에 머묾. 새 파일은 .github/workflows의 '공개할 파일만 모으기' 목록에도 넣을 것
const SHELL=['./','index.html','style.css','strategy.js','budget.js','home.js','data.json','manifest.webmanifest','icons/icon-192.png',...['bliss','ppum','woori','naver','zero','coupang','bliss-c','ppum-c','woori-c','naver-c','coupang-c'].map(n=>`icons/cards/${n}.jpg`)];
// 깃허브 페이지는 파일을 10분 동안 브라우저 캐시에 두라고 해서, 그냥 받으면 배포 직후에도 옛 파일이 옴 → 항상 서버에 새 버전인지 물어봄(cache:'no-cache')
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))));self.clients.claim()});
// 설정 화면 '앱 버전': 지금 이 폰에서 도는 버전을 알려 줌
self.addEventListener('message',e=>{if(e.data==='ver'&&e.source)e.source.postMessage({ver:V})});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // 구글시트 요청은 캐시하지 않음
  if(u.pathname.endsWith('/sw.js'))return; // 설정 '앱 버전'이 서버 최신 sw.js를 직접 확인
  const isData=u.pathname.endsWith('/data.json');
  e.respondWith(caches.open(V).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true}),old=isData&&hit?hit.clone():null; // 화면에 넘기기 전에 복사(넘긴 뒤엔 본문을 못 읽음)
    const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{
      if(!r.ok)return r;
      let changed=false;
      if(old){try{changed=(await old.text())!==(await r.clone().text())}catch(_){}}
      await c.put(e.request,r.clone());
      if(changed)new BroadcastChannel('chagok').postMessage({type:'data'});
      return r});
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}
    return net.catch(()=>caches.match(e.request,{ignoreSearch:true}));
  }));
});
