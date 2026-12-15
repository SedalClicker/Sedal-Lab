/* 새달랩 주문 관리 · 엽서 출력용 3D 그림
   orders.html 이 check.html / xmas/check.html 을 숨은 iframe 으로 열 때 끼워 넣어요.
   3D 모델은 커스텀 페이지가 쓰는 view3d.js 를 그때그때 불러와서 그 안의 모델 부분("── materials ──"부터 "── camera from" 앞까지)과
   RF·WF 값을 그대로 써요. 그래서 커스텀 페이지 3D 모델을 고치면 엽서 그림도 저절로 같아져요.
   (view3d.js 에서 위 두 표시 줄이나 build() 이름을 바꾸면 여기도 같이 바꿔 주세요.)
   화면 대신 보이지 않는 캔버스에 한 장 찍고, 버튼 윗면 중심이 그림의 어디에 오는지(px)도 같이 돌려줘요.
   WebGL 이나 view3d.js 를 못 쓰면 null 을 돌려줘요(그때는 예전 선 그림을 써요). */
(function(){
  const SRC='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const CW=1800,CH=1300;let T,renderer,scene,camera,group,canvas,ready=null;
  const NBn=()=>typeof NB==='function'?NB():8;
  const P=(x,y,z)=>[x,z,-y]; // world (z up) -> three (y up)

  // ───── 모델: view3d.js 에서 가져와요 ─────
  const ROOT=(document.currentScript&&document.currentScript.src||location.href).replace(/[^/]*$/,'');
  let MODEL=null;
  async function loadModel(){
    const src=await (await fetch(ROOT+'view3d.js',{cache:'no-cache'})).text();
    const a=src.indexOf('// ── materials ──'),b=src.indexOf('// ── camera from'),rw=src.match(/const RF=[^;]+;/);
    if(a<0||b<a||!rw)throw new Error('view3d.js 모양이 달라요');
    // 모델 부분만 감싸서 이 iframe 안에 인라인 스크립트로 넣어요(eval 을 쓰지 않아요)
    const code=`window.__SEDAL3D_MODEL=(function(){${rw[0]}const T=window.THREE,NBn=()=>typeof NB==='function'?NB():8,P=(x,y,z)=>[x,z,-y];let group=null,caps=[],bodies=[],texCache={},matCache={};
${src.slice(a,b)}
return{build:g=>{group=g;build()}}})();`;
    const el=document.createElement('script');el.textContent=code;document.head.appendChild(el);
    if(!window.__SEDAL3D_MODEL)throw new Error('3D 모델을 불러오지 못했어요');
    MODEL=window.__SEDAL3D_MODEL}
  function build(){MODEL.build(group)}

  // ───── 찍기 ─────
  function load(){
    if(ready)return ready;
    ready=new Promise((ok,bad)=>{if(window.THREE)return ok();const s=document.createElement('script');s.src=SRC;s.onload=ok;s.onerror=()=>bad(new Error('three.js'));document.head.appendChild(s)}).then(setup).then(loadModel);
    ready.catch(()=>{ready=null});return ready}
  function setup(){
    T=window.THREE;canvas=document.createElement('canvas');
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){throw new Error('WebGL')}
    renderer.setPixelRatio(1);renderer.setSize(CW,CH,false);renderer.setClearColor(0xffffff,0);
    renderer.outputEncoding=T.sRGBEncoding;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene=new T.Scene();camera=new T.PerspectiveCamera(24,CW/CH,10,2000);
    scene.add(new T.HemisphereLight(0xfffaf2,0x7a6a5e,0.5));scene.add(new T.AmbientLight(0xffffff,0.12));
    const dirL=new T.DirectionalLight(0xffffff,0.95);dirL.position.set(-60,140,90);dirL.castShadow=true;
    dirL.shadow.mapSize.set(2048,2048);const sc=dirL.shadow.camera;sc.left=-90;sc.right=90;sc.top=90;sc.bottom=-90;sc.near=10;sc.far=400;dirL.shadow.radius=6;dirL.shadow.bias=-0.0006;
    scene.add(dirL);const fill=new T.DirectionalLight(0xfff1e6,0.3);fill.position.set(80,60,-60);scene.add(fill);
    const ground=new T.Mesh(new T.PlaneGeometry(600,600),new T.ShadowMaterial({opacity:0.13}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
    group=new T.Group();scene.add(group)}
  // 로고가 있는 옆면이 보이게 비스듬히 위에서 찍어요. TURN 만큼 오른쪽으로 더 돌려요(12/9 사용자 요청 45°, 커스텀 페이지 → 버튼과 같은 방향)
  const TURN=Math.PI/4;
  function placeCam(){const th=CAM0.th+Math.PI+TURN,ph=CAM0.ph,ct=Math.cos(th),st=Math.sin(th),cp=Math.cos(ph),sp=Math.sin(ph);
    const span=Math.max(M.bl,M.bw*1.6)+18,dist=span/(2*Math.tan(camera.fov*Math.PI/360))*1.02;
    const d=[-st*cp,-ct*cp,sp],tgt=P(0,0,9);camera.position.set(tgt[0]+d[0]*dist,tgt[1]+d[2]*dist,tgt[2]-d[1]*dist);camera.up.set(0,1,0);camera.lookAt(...tgt);camera.updateMatrixWorld()}
  const px=v=>{const p=v.clone().project(camera);return[(p.x+1)/2*CW,(1-p.y)/2*CH]};
  function shoot(){
    build();placeCam();renderer.render(scene,camera);
    // 모델 둘레(그림자 조금 포함)만 잘라내요
    const bb=new T.Box3().setFromObject(group),xs=[],ys=[];
    for(const x of[bb.min.x,bb.max.x])for(const y of[bb.min.y,bb.max.y])for(const z of[bb.min.z,bb.max.z]){const q=px(new T.Vector3(x,y,z));xs.push(q[0]);ys.push(q[1])}
    const m=24,x0=Math.max(0,Math.floor(Math.min(...xs)-m)),y0=Math.max(0,Math.floor(Math.min(...ys)-m)),x1=Math.min(CW,Math.ceil(Math.max(...xs)+m)),y1=Math.min(CH,Math.ceil(Math.max(...ys)+m*1.6));
    const out=document.createElement('canvas');out.width=x1-x0;out.height=y1-y0;out.getContext('2d').drawImage(canvas,x0,y0,out.width,out.height,0,0,out.width,out.height);
    const pts=[];for(let i=0;i<NBn();i++){const[x,y]=worldCap(i),q=px(new T.Vector3(...P(x,y,M.capH+0.7)));pts.push([q[0]-x0,q[1]-y0])}
    return{url:out.toDataURL('image/png'),w:out.width,h:out.height,pts}}
  window.SEDAL_PRINT3D=async raw=>{
    const r=parseCode(raw);if(r.err)return null;
    try{await load()}catch(e){return null}
    const th=CAM0.th;
    try{return withState(r.st,()=>shoot())}catch(e){console.warn('print3d',e);return null}
    finally{CAM0.th=th;try{draw(false)}catch(e){}}};
})();
