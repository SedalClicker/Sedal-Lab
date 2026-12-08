/* 새달랩 주문 관리 · 엽서 출력용 3D 그림
   orders.html 이 check.html / xmas/check.html 을 숨은 iframe 으로 열 때 끼워 넣어요.
   커스텀 페이지 3D 시험판(view3d.js)의 모델 만드는 부분(재질·형상·build)을 그대로 옮겨 와서,
   화면 대신 보이지 않는 캔버스에 한 장 찍고, 버튼 윗면 중심이 그림의 어디에 오는지(px)도 같이 돌려줘요.
   3D 시험판의 모델을 고치면 아래 "모델" 부분도 같이 바꿔 주세요. WebGL 을 못 쓰면 null 을 돌려줘요(그때는 예전 선 그림을 써요). */
(function(){
  const SRC='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const RF=1.9,WF=10.4,CW=1800,CH=1300;let T,renderer,scene,camera,group,canvas,caps=[],bodies=[],texCache={},matCache={},ready=null;
  const NBn=()=>typeof NB==='function'?NB():8;
  const P=(x,y,z)=>[x,z,-y]; // world (z up) -> three (y up)

  // ───── 모델 (view3d.js 와 같음) ─────
  // ── materials ──
  function hexOf(id){return C[id]?C[id].hex:'#cccccc'}
  function dotsTex(id){if(texCache[id])return texCache[id];const c=C[id],cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
    g.fillStyle=c.hex;g.fillRect(0,0,256,256);let seed=([...id].reduce((a,ch)=>a+ch.charCodeAt(0),0))*97+13;const r=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
    const n=c.fin==='우드'?70:52;for(let k=0;k<n;k++){g.fillStyle=c.dots[k%2];g.beginPath();g.arc(r()*256,r()*256,(c.fin==='우드'?1.2+r()*1.3:1.6+r()*2.1),0,7);g.fill()}
    const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return texCache[id]=t}
  function stripeTex(a,b){const k='st'+a+b;if(texCache[k])return texCache[k];const cv=document.createElement('canvas');cv.width=64;cv.height=4;const g=cv.getContext('2d');
    g.fillStyle=a;g.fillRect(0,0,32,4);g.fillStyle=b;g.fillRect(32,0,32,4);const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.magFilter=T.LinearFilter;return texCache[k]=t}
  function std(o){return new T.MeshStandardMaterial(Object.assign({roughness:0.62,metalness:0,side:T.DoubleSide},o))}
  function colMat(hex){const k='h'+hex;if(matCache[k])return matCache[k];const c=new T.Color(hex);c.convertSRGBToLinear();return matCache[k]=std({color:c})}
  function matFor(id,shade=0){const c=C[id];if(!c)return colMat('#cccccc');const k='m'+id+shade;if(matCache[k])return matCache[k];
    if(c.dots){const m=std({map:dotsTex(id)});if(shade)m.color.setScalar(1+shade);return matCache[k]=m}
    return matCache[k]=colMat(shade?mix(c.hex,shade):c.hex)}

  // ── geometry helpers (world mm, z up) ──
  function ringsGeo(R,uvMode){ // loft between consecutive rings (same point count)
    const N=R[0].length,pos=[],uv=[],idx=[];
    R.forEach((ring,k)=>{let acc=0;for(let i=0;i<=N;i++){const p=ring[i%N],q=ring[(i+N-1)%N];if(i)acc+=Math.hypot(p[0]-q[0],p[1]-q[1]);pos.push(...P(p[0],p[1],p[2]));
      if(uvMode==='stripe')uv.push((p[0]+p[1])*Math.SQRT1_2/6,0);else uv.push(acc/20,p[2]/20)}});
    for(let k=0;k<R.length-1;k++)for(let i=0;i<N;i++){const a=k*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
  function shapeGeo(outer,holes,z,uvMode){const sh=new T.Shape(outer.map(p=>new T.Vector2(p[0],p[1])));(holes||[]).forEach(h=>sh.holes.push(new T.Path(h.map(p=>new T.Vector2(p[0],p[1])))));
    const g=new T.ShapeGeometry(sh);const a=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i);a.setXYZ(i,...P(x,y,z));if(uvMode==='stripe')uv.setXY(i,(x+y)*Math.SQRT1_2/6,0);else uv.setXY(i,x/20,y/20)}
    a.needsUpdate=true;g.computeVertexNormals();return g}
  function prism(pts,z0,z1,mat,list,i){ // raised relief: side + top
    const m1=new T.Mesh(ringsGeo([pts.map(p=>[p[0],p[1],z0]),pts.map(p=>[p[0],p[1],z1])]),mat),m2=new T.Mesh(shapeGeo(pts,null,z1),mat);
    [m1,m2].forEach(m=>{m.castShadow=true;m.receiveShadow=true;m.userData.i=i;list.push(m)});}
  function add(m,list,i){m.castShadow=true;m.receiveShadow=true;if(i!=null)m.userData.i=i;list.push(m);group.add(m);return m}

  // ── build model from the page state ──
  function build(){
    while(group.children.length){const c=group.children.pop();c.geometry&&c.geometry.dispose()}
    caps=[];bodies=[];
    if(typeof setM==='function')setM();
    const top=M.bh,fz=M.fill,b=S.body,bm=matFor(b),dark=colMat(mix(hexOf(b),-0.45));
    const ins=(o,z,minR=0.6)=>rr(0,0,M.bw-2*o,M.bl-2*o,Math.max(minR,M.br-o),z,10);
    // body: bottom chamfer → wall → rounded lip → inner wall
    const dIn=6.1,FR=6,zw=dIn+0.4142*FR,zch=dIn-0.2929*FR,insAt=z=>z<=zch?dIn-z:FR-Math.sqrt(Math.max(0,FR*FR-(zw-z)*(zw-z)));
    const side=[];for(let k=0;k<=12;k++){const z=zw*k/12,o=insAt(z);side.push(rr(0,0,M.bw-2*o,M.bl-2*o,Math.max(2.5,M.br-o*0.6),z,10))}
    side.push(ins(0,top-1.6),ins(0.12,top-0.55),ins(0.45,top-0.12),ins(0.9,top),ins(1.6,top-0.04),ins(2.3,top-0.2),ins(2.8,top-0.6),ins(2.8,fz));
    bodies.push(add(new T.Mesh(ringsGeo(side),bm),[]));
    const pocket=i=>{const[x,y]=worldCap(i);return rr(x,y,M.capW+2*M.gap,M.capW+2*M.gap,M.capR+M.gap,0,10)};
    const holes=[];for(let i=0;i<NBn();i++)holes.push(pocket(i));
    bodies.push(add(new T.Mesh(shapeGeo(ins(2.8,0),holes,fz),bm),[]));
    bodies.push(add(new T.Mesh(shapeGeo(ins(2.8,0),null,fz-1.6),dark),[]));
    for(let i=0;i<NBn();i++){const pk=pocket(i);bodies.push(add(new T.Mesh(ringsGeo([pk.map(p=>[p[0],p[1],fz]),pk.map(p=>[p[0],p[1],fz-1.6])]),dark),[]))}
    bodies.push(add(new T.Mesh(shapeGeo(side[0],null,0.02),bm),[]));
    // key-ring loop on the corner
    {const lc=[M.bw/2-M.br+(M.br+1.3)*0.7071,M.bl/2-M.br+(M.br+1.3)*0.7071],Lz=top-0.6;
      const tor=new T.Mesh(new T.TorusGeometry(2.3,0.85,14,40),bm);tor.rotation.x=Math.PI/2;tor.scale.set(1,1,1.35);tor.position.set(...P(lc[0],lc[1],Lz-1.25));bodies.push(add(tor,[]))}
    // SE:DAL logo on the long wall
    {const cv=document.createElement('canvas');cv.width=512;cv.height=140;const g=cv.getContext('2d'),lc=S.logo?hexOf(S.logo):mix(hexOf(b),lum(hexOf(b))<120?0.22:-0.18);
      if(S.logo){g.strokeStyle=lc;g.lineWidth=12;g.strokeRect(10,10,492,120)}// 실물: 로고 색 = 글자 + 테두리 사각
      g.fillStyle=lc;g.font='700 90px Montserrat, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('SE:DAL',256,76);
      const t=new T.CanvasTexture(cv);t.encoding=T.sRGBEncoding;t.anisotropy=4;
      const pl=new T.Mesh(new T.PlaneGeometry(17,4.6),new T.MeshStandardMaterial({map:t,transparent:true,roughness:0.6,depthWrite:false}));
      const LY=typeof K==='function'&&K().logo==='y';if(LY){pl.position.set(...P(0,-M.bl/2-0.06,10.9))}else{pl.rotation.y=-Math.PI/2;pl.position.set(...P(-M.bw/2-0.06,typeof K==='function'?M.bl/2-21:20,10.9))}group.add(pl)}
    // optional rim frame
    if(S.rim&&typeof rimRings==='function'){const RM=rimOf(),R=rimRings(top),RR=[R.FoB,R.FoM,R.FoT,R.FiT,R.FiR,R.FiB];
      if(RM.stripe){// 줄무늬: 경사면·윗면은 45° 사선, 맨 아래층은 그린, 안쪽 옆면과 안쪽 얇은 띠(FiL~FiT)는 그린
        const sm=std({map:stripeTex(hexOf(RM.stripe[0]),hexOf(RM.stripe[1]))}),g0=colMat(hexOf(RM.stripe[0])),sd=g0;
        const G=R.FoB.map((p,k)=>p.map((u,d)=>u+(R.FoM[k][d]-u)*0.35));// 맨 아래 몇 층만 그린, 옆면부터 사선 줄무늬
        bodies.push(add(new T.Mesh(ringsGeo([R.FoB,G]),sd),[]));
        bodies.push(add(new T.Mesh(ringsGeo([G,R.FoM,R.FoT,R.FiL],'stripe'),sm),[]));
        bodies.push(add(new T.Mesh(ringsGeo([R.FiL,R.FiT,R.FiR,R.FiB]),g0),[]));
      }else{const rm=RM.col&&C[RM.col]?matFor(RM.col):colMat(RM.hex);bodies.push(add(new T.Mesh(ringsGeo(RR),rm),[]))}}
    // buttons
    const selOn=S.part==='btn'&&S.step!=='code';
    for(let i=0;i<NBn();i++){const[x,y]=worldCap(i),id=dispBtn(i),m=matFor(id),list=[];
      const z0=fz-1.4,z1=top+0.2,zt=M.capH,wt=15.8,rt=4.4,R=[rr(x,y,M.capW,M.capW,M.capR,z0,10),rr(x,y,M.capW,M.capW,M.capR,z1,10)];
      // 곧은 테이퍼: 바닥 폭에서 윗면 폭까지 일정하게 좁아지고, 윗모서리만 살짝 둥글게
      const PW=2.0,sl=t=>[M.capW-(M.capW-wt)*Math.pow(t,PW),M.capR-(M.capR-rt)*t,z1+(zt-z1)*t]; // 옆면은 살짝 볼록(실물처럼)
      // 옆면은 곧게 좁아지다가 윗면과 큰 라운드(RF)로 부드럽게 이어져요. 윗면 평평한 부분 폭은 WF
      const zs=zt-RF,ts=(zs-z1)/(zt-z1),[ws,rs]=sl(ts),wc=Math.max(WF+0.2,ws-(M.capW-wt)*PW*Math.pow(ts,PW-1)/(zt-z1)*RF);[0.2,0.4,0.6,0.8,1].map(k=>k*ts).forEach(t=>{const[w,r,z]=sl(t);R.push(rr(x,y,w,w,r,z,10))});
      for(let k=1;k<=10;k++){const u=k/10,A=(1-u)*(1-u),B=2*u*(1-u),Cq=u*u,w=A*ws+B*wc+Cq*WF,z=A*zs+B*zt+Cq*zt,r=Math.max(3.2,rs-(ws-w)*0.45);R.push(rr(x,y,w,w,r,z,10))}
      list.push(new T.Mesh(ringsGeo(R.slice(0,2)),m),new T.Mesh(ringsGeo(R.slice(1)),m));list.push(new T.Mesh(shapeGeo(R[R.length-1],null,zt),m));
      relief(i,x,y,zt,m,list);
      const g=new T.Group();list.forEach(o=>{o.castShadow=true;o.receiveShadow=true;o.userData.i=i;g.add(o)});
      g.userData.i=i;caps.push(g);group.add(g);
      if(selOn&&S.sel===i){g.position.y=2.2;const red=new T.MeshBasicMaterial({color:0xD6432F});[[M.capW+0.9,M.capR+0.4,z1+0.25]].forEach(([w,r,zz])=>{const pts=rr(x,y,w,w,r,zz,10).map(p=>new T.Vector3(...P(...p)));g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),96,0.32,6,true),red))});
        const sp=numSprite(i+1);sp.position.set(...P(x,y,zt+9));g.add(sp)}}
  }
  function relief(i,x,y,z,m,list){const sh=S.shp[i],h=0.7;
    if(sh==='P')return;
    if(sh==='B'){const g=rr(x,y,WF-0.3,WF-0.3,3.0,0,10);list.push(new T.Mesh(ringsGeo([g.map(p=>[p[0],p[1],z+0.01]),g.map(p=>[x+(p[0]-x)*0.9,y+(p[1]-y)*0.9,z+0.01])]),colMat(mix(C[dispBtn(i)].hex,-0.22))));
      prism(rr(x,y,6.2,6.2,1.1,0,8),z,z+h,m,list,i);return}
    const a=accOf(i),am=matFor(a),wt=M.capTopIso,ri=1.4,bw=0.6;
    const o=rr(x,y,WF-0.2,WF-0.2,3.1,0,10),n=rr(x,y,WF-2.2,WF-2.2,2.2,0,10);
    list.push(new T.Mesh(shapeGeo(o,[n],z+0.25),am),new T.Mesh(ringsGeo([o.map(p=>[p[0],p[1],z]),o.map(p=>[p[0],p[1],z+0.25])]),am),new T.Mesh(ringsGeo([n.map(p=>[p[0],p[1],z]),n.map(p=>[p[0],p[1],z+0.25])]),am));
    const hs=7.6;let pts=null;
    if(typeof iconPts==='function'&&SH[sh]&&SH[sh].icon)pts=iconPts(sh,x,y,hs*0.68,0);
    else if(sh==='H'&&typeof heart==='function')pts=heart(x,y,hs,0);
    else if(sh==='S'&&typeof star==='function')pts=star(x,y+hs*0.03,hs*1.12,0);
    if(pts&&pts.length>2){let A=0;for(let k=0;k<pts.length;k++){const p=pts[k],q=pts[(k+1)%pts.length];A+=p[0]*q[1]-q[0]*p[1]}if(A<0)pts=pts.slice().reverse();prism(pts,z,z+h,am,list,i)}
  }
  function numSprite(n){const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');g.fillStyle='#D6432F';g.beginPath();g.arc(64,64,52,0,7);g.fill();
    g.fillStyle='#fff';g.font='700 64px Montserrat, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),64,69);
    const t=new T.CanvasTexture(cv);t.encoding=T.sRGBEncoding;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false}));s.scale.set(7,7,1);s.renderOrder=9;return s}

  // ───── 찍기 ─────
  function load(){
    if(ready)return ready;
    ready=new Promise((ok,bad)=>{if(window.THREE)return ok();const s=document.createElement('script');s.src=SRC;s.onload=ok;s.onerror=()=>bad(new Error('three.js'));document.head.appendChild(s)}).then(setup);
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
