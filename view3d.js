/* 새달랩 커스텀 · 실시간 3D 미리보기 (시험판)
   기존 입체 SVG(#vw-iso) 위에 three.js 캔버스를 겹쳐 그려요. 치수·색·모양은 페이지의 M, S, C, SH, rr(), worldCap() 등을 그대로 씁니다.
   돌리기·선택은 기존 코드(camS, endDrag)를 그대로 따르고, 버튼 고르기는 window.pick3D 로 연결해요.
   스위치 축 단계도 3D로 보여 주고, 버튼별 축 이름표는 3D 위에 겹친 SVG(swLab3d)로 그려요. WebGL이 안 되면 아무것도 바꾸지 않아요. */
(function(){
  if(window.SEDAL_VIEW)return;
  // three.js 는 우리 저장소 사본을 먼저 받아요(연결이 한 번 줄고, 다음 방문부터는 저장된 것을 써요). 안 되면 cdnjs 에서 받아요
  const SRC=[new URL('vendor/three.r128.min.js',document.currentScript.src).href,'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
  const RF=1.7,WF=13.4;// 실물 초콜릿 버튼: 폭 19.5 중 평평한 윗면 약 13(0.67배)
const XM=/\/xmas\//.test(location.pathname); // 크리스마스 페이지(흰 배경·톤 그대로). 일반 커스텀도 이제 K()가 있어서 K로 구분하면 안 돼요
// 커스텀 페이지는 2D가 기본이에요. 3D를 직접 누른 기기에서만 다음에도 3D로 열려요(예전 기본값 때 저장된 'sedal3d'는 보지 않아요)
const DIM=XM?'sedal3d':'sedal-dim';
let use3d=(()=>{try{const v=localStorage.getItem(DIM);return XM?v!=='0':v==='1'}catch(_){return XM}})();
let lab=null,T,renderer,scene,camera,group,ground,dirL,canvas,stage,on=false,lost=false,key='',caps=[],bodies=[],texCache={},matCache={},raf=0;
  const NBn=()=>typeof NB==='function'?NB():8;
  const P=(x,y,z)=>[x,z,-y]; // world (z up) -> three (y up)

  function boot(){
    try{const c=document.createElement('canvas');if(!(c.getContext('webgl')||c.getContext('experimental-webgl')))return}catch(_){return}
    const get=k=>{if(!SRC[k])return;const s=document.createElement('script');s.src=SRC[k];s.onload=init;s.onerror=()=>get(k+1);document.head.appendChild(s)};get(0);
  }
  function init(){
    T=window.THREE;if(!T)return;stage=document.getElementById('stage');if(!stage)return;
    const css=document.createElement('style');
    css.textContent='.stage canvas.gl3d{position:absolute;inset:0;width:100%;height:100%;z-index:1;cursor:grab;display:none;touch-action:pan-y}.stage.gl canvas.gl3d{display:block}.stage.grabbing canvas.gl3d{cursor:grabbing}.stage.gl #vw-iso{visibility:hidden}.stage.gl .floor{display:none}.stage svg.sw3d{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:none}.stage.gl svg.sw3d{display:block}'+(XM?'':'.stage.gl{background:radial-gradient(ellipse 75% 70% at 50% 42%,#DDD4C9 0%,#CFC5B8 55%,#BDB1A2 100%)}');
    document.head.appendChild(css);
    canvas=document.createElement('canvas');canvas.className='gl3d';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','클리커 3D 미리보기');
    stage.insertBefore(canvas,document.getElementById('vw-iso'));
    lab=document.createElementNS('http://www.w3.org/2000/svg','svg');lab.setAttribute('class','sw3d');lab.setAttribute('aria-hidden','true');stage.insertBefore(lab,document.getElementById('vw-iso'));
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:false});
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
    renderer.outputEncoding=T.sRGBEncoding;if(!XM){renderer.toneMapping=T.LinearToneMapping;renderer.toneMappingExposure=0.92}renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene=new T.Scene();
    camera=new T.PerspectiveCamera(24,1,10,2000);
    scene.add(new T.HemisphereLight(0xfffaf2,0x7a6a5e,0.5));
    scene.add(new T.AmbientLight(0xffffff,0.1));
    dirL=new T.DirectionalLight(0xffffff,0.95);dirL.position.set(-60,140,90);dirL.castShadow=true;
    const SM=Math.min(screen.width,screen.height)<600?1024:2048;dirL.shadow.mapSize.set(SM,SM);const sc=dirL.shadow.camera;sc.left=-90;sc.right=90;sc.top=90;sc.bottom=-90;sc.near=10;sc.far=400;dirL.shadow.radius=6;dirL.shadow.bias=-0.0006;
    scene.add(dirL);
    const fill=new T.DirectionalLight(0xfff1e6,0.25);fill.position.set(80,60,-60);scene.add(fill);
    ground=new T.Mesh(new T.PlaneGeometry(600,600),new T.ShadowMaterial({opacity:XM?0.16:0.22}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
    group=new T.Group();scene.add(group);
    new ResizeObserver(()=>{size();paint()}).observe(stage);size();
    canvas.addEventListener('pointermove',e=>{if(stage.classList.contains('grabbing'))return;const h=hit(e);canvas.style.cursor=h&&h.i!=null?'pointer':''});
    // 기존 drawView 를 감싸서 입체 보기가 다시 그려질 때마다 3D도 같이 그려요
    const dv=window.drawView;
    // 3D가 보이는 동안에는 뒤에 가려진 그림(SVG)을 만들지 않아요 (끌어서 돌릴 때 휴대폰이 버벅이지 않게)
    window.drawView=function(v,fe){if(on&&v===VIEWS[1]&&!fe&&!EXPORTING){try{update();return''}catch(err){console.warn('3D',err)}}const r=dv.apply(this,arguments);try{if(!fe&&!EXPORTING)update()}catch(err){console.warn('3D',err)}return r};
    // 휴대폰이 메모리를 아끼려고 3D를 끊으면 빈 화면 대신 그림으로 보여 주고, 돌아오면 다시 3D로
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;on=false;stage.classList.remove('gl');dv(VIEWS[1],false)});
    canvas.addEventListener('webglcontextrestored',()=>{lost=false;key='';window.drawView(VIEWS[1],false)});
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{key='';update()});   // 로고 글꼴이 늦게 오면 로고를 다시 그려요
    window.pick3D=e=>{if(!on)return null;return hit(e)};
    // 화살표로 돌리기: 짧게 누르면 한 칸(좌우 30°, 위아래 10°), 길게 누르면 계속 돌아가요
    const pad=document.createElement('div');pad.className='cam-pad';pad.setAttribute('role','group');pad.setAttribute('aria-label','입체 보기 돌리기');
    const B=[['up','위에서 보기',0,1,'M4 10l4-4 4 4'],['left','왼쪽으로 돌리기',-1,0,'M10 4l-4 4 4 4'],['right','오른쪽으로 돌리기',1,0,'M6 4l4 4-4 4'],['down','옆에서 보기',0,-1,'M4 6l4 4 4-4']];
    pad.innerHTML=B.map(([k,l,,, d])=>`<button type="button" class="cp-${k}" data-cam="${k}" aria-label="${l}" title="${l}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`).join('');
    stage.appendChild(pad);
    const cs=document.createElement('style');cs.textContent='.cam-pad{position:absolute;right:12px;top:50%;transform:translateY(-50%);z-index:3;display:grid;grid-template-columns:repeat(3,34px);grid-template-rows:repeat(3,34px);gap:2px}.cam-pad[hidden]{display:none}.cam-pad button{appearance:none;border:1px solid #E6DFD8;background:rgba(255,255,255,.92);color:#1B1512;border-radius:999px;cursor:pointer;display:grid;place-items:center;padding:0;touch-action:none;-webkit-user-select:none;user-select:none}.cam-pad button:active{background:#F1EAE3}.cam-pad svg{width:16px;height:16px}.cp-up{grid-column:2;grid-row:1}.cp-left{grid-column:1;grid-row:2}.cp-right{grid-column:3;grid-row:2}.cp-down{grid-column:2;grid-row:3}@media (max-width:600px){.cam-pad{right:8px;grid-template-columns:repeat(3,30px);grid-template-rows:repeat(3,30px)}}';document.head.appendChild(cs);
    const PH0=16*Math.PI/180,PH1=72*Math.PI/180,cl=p=>Math.min(PH1,Math.max(PH0,p));
    let hold=null;
    const stopHold=()=>{if(!hold)return;cancelAnimationFrame(hold.raf);const h=hold;hold=null;if(performance.now()-h.t0<200){const dx=h.dx,dy=h.dy;turnCam({th:camS.th+dx*Math.PI/6,ph:cl(camS.ph+dy*Math.PI/18)},350)}};
    pad.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-cam]');if(!b)return;e.preventDefault();e.stopPropagation();const d=B.find(x=>x[0]===b.dataset.cam);
      cancelAnimationFrame(camAnim);hold={dx:d[2],dy:d[3],t0:performance.now(),last:performance.now(),raf:0};try{b.setPointerCapture(e.pointerId)}catch(_){}
      const step=now=>{if(!hold)return;const dt=Math.min(50,now-hold.last)/1000;hold.last=now;if(now-hold.t0>200){camS.th+=hold.dx*dt*1.6;camS.ph=cl(camS.ph+hold.dy*dt*0.7);setCam();drawView(VIEWS[1],false)}hold.raf=requestAnimationFrame(step)};hold.raf=requestAnimationFrame(step)});
    pad.addEventListener('pointerup',stopHold);pad.addEventListener('pointercancel',()=>{if(hold){cancelAnimationFrame(hold.raf);hold=null}});
    pad.addEventListener('click',e=>{if(e.detail!==0)return;const b=e.target.closest('[data-cam]');if(!b)return;const d=B.find(x=>x[0]===b.dataset.cam);turnCam({th:camS.th+d[2]*Math.PI/6,ph:cl(camS.ph+d[3]*Math.PI/18)},350)});
    // 입체 보기 오른쪽 위: 3D / 2D 고르기(고른 값은 이 기기에 기억)
    const tools=stage.querySelector('.stage-tools'),dd=document.createElement('div');dd.className='dim-seg';dd.setAttribute('role','group');dd.setAttribute('aria-label','입체 보기 방식');
    dd.innerHTML='<button type="button" data-dim="3">3D</button><button type="button" data-dim="2">2D</button>';
    const syncDim=()=>dd.querySelectorAll('[data-dim]').forEach(x=>x.setAttribute('aria-pressed',String((x.dataset.dim==='3')===use3d)));syncDim();
    dd.addEventListener('click',e=>{const x=e.target.closest('[data-dim]');if(!x)return;use3d=x.dataset.dim==='3';try{localStorage.setItem(DIM,use3d?'1':'0')}catch(_){}syncDim();update();if(typeof drawView==='function')drawView(VIEWS[1],false)});
    if(tools)tools.insertBefore(dd,tools.firstChild);else stage.appendChild(dd);
    const ds=document.createElement('style');ds.textContent='.dim-seg{display:flex;border:1px solid #E6DFD8;background:#fff;border-radius:999px;padding:2px;height:34px;box-sizing:border-box}.dim-seg[hidden]{display:none}.dim-seg button{appearance:none;border:0;background:none;color:#6E625B;font:700 12px/1 Montserrat,Arial,sans-serif;letter-spacing:.04em;padding:0 11px;border-radius:999px;cursor:pointer;width:auto;height:auto}.dim-seg button[aria-pressed="true"]{background:#1B1512;color:#fff}';document.head.appendChild(ds);
    const iso=document.getElementById('vw-iso'),syncPad=()=>{pad.hidden=iso.hidden;dd.hidden=iso.hidden;update()};new MutationObserver(syncPad).observe(iso,{attributes:true,attributeFilter:['hidden']});syncPad();
    if(!use3d&&S.step==='sw'&&!iso.hidden)window.drawView(VIEWS[1],false);   // 돌리기 버튼이 생긴 뒤 이름표 자리를 다시 맞춰요
  }
  function size(){if(!stage)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}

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
    // 버튼은 묶음(Group) 안에 있어서 안쪽까지 비워요. 안 비우면 고를 때마다 메모리가 쌓여요
    group.traverse(o=>{if(o.geometry&&!o.isSprite)o.geometry.dispose();if(o.userData.tmp){if(o.material.map)o.material.map.dispose();o.material.dispose()}});while(group.children.length)group.remove(group.children[0]);
    caps=[];bodies=[];
    if(typeof setM==='function')setM();
    const top=M.bh,fz=M.fill,b=S.body,bm=matFor(b),dark=colMat(mix(hexOf(b),-0.45));
    const ins=(o,z,minR=0.6)=>rr(0,0,M.bw-2*o,M.bl-2*o,Math.max(minR,M.br-o),z,10);
    // body: bottom chamfer → wall → rounded lip → inner wall
    const dIn=6.1,FR=6,zw=dIn+0.4142*FR,zch=dIn-0.2929*FR,insAt=z=>z<=zch?dIn-z:FR-Math.sqrt(Math.max(0,FR*FR-(zw-z)*(zw-z)));
    const side=[];for(let k=0;k<=12;k++){const z=zw*k/12,o=insAt(z);side.push(rr(0,0,M.bw-2*o,M.bl-2*o,Math.max(2.5,M.br-o*0.6),z,10))}
    side.push(ins(0,top-1.6),ins(0.12,top-0.55),ins(0.45,top-0.12),ins(0.9,top),ins(1.6,top-0.04),ins(2.3,top-0.2),ins(2.8,top-0.6),ins(2.8,fz));
    bodies.push(add(new T.Mesh(ringsGeo(side),bm),[]));
    // 버튼 칸: 실물처럼 버튼 사이에는 곧은 벽이 없고, 버튼 모서리가 만나는 곳만 본체가 별 모양으로 채워요
    const pocket=i=>{const[x,y]=worldCap(i);return rr(x,y,M.capW+2*M.gap,M.capW+2*M.gap,M.capR+M.gap,0,10)};
    const CC=[];for(let i=0;i<NBn();i++)CC.push(worldCap(i));
    const ux=[...new Set(CC.map(c=>+c[0].toFixed(2)))].sort((a,b)=>a-b),uy=[...new Set(CC.map(c=>+c[1].toFixed(2)))].sort((a,b)=>a-b);
    const pitch=Math.max(ux.length>1?ux[1]-ux[0]:0,uy.length>1?uy[1]-uy[0]:0)||M.capP,ha=pitch/2,cr=Math.min(M.capR+M.gap,ha-0.5),AN=8;
    const arc=(cx,cy,a0,a1,out)=>{out.push({c:[cx,cy],a0,a1});return out};
    // 호들을 이어 점 목록으로: 두 호가 맞닿아 뾰족해지는 곳(서로 접하는 원)은 작은 필렛(FL)으로 둥글게
    const FL=0.5,build=(A)=>{const n=A.length,pt=(o,t)=>[o.c[0]+cr*Math.cos(t),o.c[1]+cr*Math.sin(t)],near=(t,ref)=>{while(t-ref>Math.PI)t-=2*Math.PI;while(ref-t>Math.PI)t+=2*Math.PI;return t},fil=[];
      for(let k=0;k<n;k++){const o=A[k],q=A[(k+1)%n],e=pt(o,o.a1),st=pt(q,q.a0),dx=q.c[0]-o.c[0],dy=q.c[1]-o.c[1],dd=Math.hypot(dx,dy);fil[k]=null;
        if(Math.hypot(e[0]-st[0],e[1]-st[1])<1e-3&&Math.abs(dd-2*cr)<1e-3){const T=e,pr=pt(o,o.a1-(o.a1-o.a0)*0.05);let ux=-dy/dd,uy=dx/dd;if((pr[0]-T[0])*ux+(pr[1]-T[1])*uy<0){ux=-ux;uy=-uy}
          const L=Math.sqrt(2*cr*FL+FL*FL),F=[T[0]+ux*L,T[1]+uy*L];o.a1=near(Math.atan2(F[1]-o.c[1],F[0]-o.c[0]),o.a1);q.a0=near(Math.atan2(F[1]-q.c[1],F[0]-q.c[0]),q.a0);
          const t1=Math.atan2(o.c[1]-F[1],o.c[0]-F[0])+Math.PI,t2=Math.atan2(q.c[1]-F[1],q.c[0]-F[0])+Math.PI,tm=Math.atan2(-uy,-ux);let b1=near(t1,tm),b2=near(t2,tm);fil[k]={F,b1,b2}}}
      const out=[];for(let k=0;k<n;k++){const o=A[k];for(let j=0;j<=AN;j++){const t=o.a0+(o.a1-o.a0)*j/AN;out.push([o.c[0]+cr*Math.cos(t),o.c[1]+cr*Math.sin(t),0])}
        const f=fil[k];if(f)for(let j=1;j<6;j++){const t=f.b1+(f.b2-f.b1)*j/6;out.push([f.F[0]+FL*Math.cos(t),f.F[1]+FL*Math.sin(t),0])}}
      return out.filter((p,k)=>k===0||Math.hypot(p[0]-out[k-1][0],p[1]-out[k-1][1])>1e-4)};
    const wall=(L)=>{const c=L.concat([L[0]]);bodies.push(add(new T.Mesh(ringsGeo([c.map(p=>[p[0],p[1],fz]),c.map(p=>[p[0],p[1],fz-1.6])]),dark),[]))};
    if(ux.length*uy.length===NBn()&&ux.length&&uy.length){
      const X0=ux[0]-ha,X1=ux[ux.length-1]+ha,Y0=uy[0]-ha,Y1=uy[uy.length-1]+ha,H=[],PI=Math.PI;
      // 칸 전체 바깥선(반시계): 아래 → 오른쪽 → 위 → 왼쪽, 버튼 사이 이음매마다 두 모서리 호가 만나 안쪽으로 파인 홈
      arc(X0+cr,Y0+cr,PI,1.5*PI,H);
      for(let c=0;c<ux.length-1;c++){const jx=(ux[c]+ux[c+1])/2;arc(jx-cr,Y0+cr,1.5*PI,2*PI,H);arc(jx+cr,Y0+cr,PI,1.5*PI,H)}
      arc(X1-cr,Y0+cr,1.5*PI,2*PI,H);
      for(let r=0;r<uy.length-1;r++){const jy=(uy[r]+uy[r+1])/2;arc(X1-cr,jy-cr,0,0.5*PI,H);arc(X1-cr,jy+cr,1.5*PI,2*PI,H)}
      arc(X1-cr,Y1-cr,0,0.5*PI,H);
      for(let c=ux.length-2;c>=0;c--){const jx=(ux[c]+ux[c+1])/2;arc(jx+cr,Y1-cr,0.5*PI,PI,H);arc(jx-cr,Y1-cr,0,0.5*PI,H)}
      arc(X0+cr,Y1-cr,0.5*PI,PI,H);
      for(let r=uy.length-2;r>=0;r--){const jy=(uy[r]+uy[r+1])/2;arc(X0+cr,jy+cr,PI,1.5*PI,H);arc(X0+cr,jy-cr,0.5*PI,PI,H)}
      const HH=build(H);
      bodies.push(add(new T.Mesh(shapeGeo(ins(2.8,0),[HH],fz),bm),[]));wall(HH);
      // 안쪽 이음매(버튼 4개가 만나는 곳): 오목한 네 갈래 별
      for(let c=0;c<ux.length-1;c++)for(let r=0;r<uy.length-1;r++){const jx=(ux[c]+ux[c+1])/2,jy=(uy[r]+uy[r+1])/2,St=[];
        arc(jx+cr,jy-cr,PI,0.5*PI,St);arc(jx+cr,jy+cr,1.5*PI,PI,St);arc(jx-cr,jy+cr,2*PI,1.5*PI,St);arc(jx-cr,jy-cr,0.5*PI,0,St);
        const SS=build(St);
        bodies.push(add(new T.Mesh(shapeGeo(SS,null,fz),bm),[]));wall(SS)}
    }else{
      const holes=[];for(let i=0;i<NBn();i++)holes.push(pocket(i));
      bodies.push(add(new T.Mesh(shapeGeo(ins(2.8,0),holes,fz),bm),[]));
      for(let i=0;i<NBn();i++){const pk=pocket(i);bodies.push(add(new T.Mesh(ringsGeo([pk.map(p=>[p[0],p[1],fz]),pk.map(p=>[p[0],p[1],fz-1.6])]),dark),[]))}}
    bodies.push(add(new T.Mesh(shapeGeo(ins(2.8,0),null,fz-1.6),dark),[]));
    bodies.push(add(new T.Mesh(shapeGeo(side[0],null,0.02),bm),[]));
    // key-ring loop on the corner (4구는 고리가 본체 안쪽에 있어서 밖으로 나온 고리를 그리지 않아요)
    if(typeof loopIn==='function'?!loopIn():NBn()!==4){const lc=[M.bw/2-M.br+(M.br+1.3)*0.7071,M.bl/2-M.br+(M.br+1.3)*0.7071],Lz=top-0.6;
      const tor=new T.Mesh(new T.TorusGeometry(2.3,0.85,14,40),bm);tor.rotation.x=Math.PI/2;tor.scale.set(1,1,1.35);tor.position.set(...P(lc[0],lc[1],Lz-1.25));bodies.push(add(tor,[]))}
    // 안쪽 고리(4구 고정, 8구 선택): 바깥 고리 대신 모서리 안쪽으로 'ㄱ'자 끈 구멍이 지나가요.
    // 실물(4구.stl): 모서리 양쪽 평평한 옆면에 둥근 네모 입구(폭 3.0 × 높이 3.5mm, 모서리에서 6.8mm, 윗면에서 5.2mm 아래) → 미리보기 비율로 줄여 그려요
    else{const hm=colMat(mix(hexOf(b),lum(hexOf(b))<90?0.3:-0.55)),hw=2.7,hh=3.0,hr=0.7,off=6.0,hz=top-4.45;
      const rs=new T.Shape(),x0=-hw/2,x1=hw/2,y0=-hh/2,y1=hh/2;rs.moveTo(x0+hr,y0);rs.lineTo(x1-hr,y0);rs.quadraticCurveTo(x1,y0,x1,y0+hr);rs.lineTo(x1,y1-hr);rs.quadraticCurveTo(x1,y1,x1-hr,y1);rs.lineTo(x0+hr,y1);rs.quadraticCurveTo(x0,y1,x0,y1-hr);rs.lineTo(x0,y0+hr);rs.quadraticCurveTo(x0,y0,x0+hr,y0);
      const hg=new T.ShapeGeometry(rs,6);
      for(const[n,c]of[[[1,0],[M.bw/2+0.04,M.bl/2-off]],[[0,1],[M.bw/2-off,M.bl/2+0.04]]]){const d=new T.Mesh(hg,hm);d.position.set(...P(c[0],c[1],hz));d.rotation.y=Math.atan2(n[0],-n[1]);bodies.push(add(d,[]))}}
    // SE:DAL logo on the long wall
    {const cv=document.createElement('canvas');cv.width=512;cv.height=140;const g=cv.getContext('2d'),lc=S.logo?hexOf(S.logo):mix(hexOf(b),lum(hexOf(b))<120?0.22:-0.18);
      // 2D와 같은 비율: 판 17×4.6mm(512×140px, 약 30px/mm), 글자 3.8mm·자간 0.25mm·기준선 가운데+1.35mm
      g.font='700 89px Montserrat, Arial, sans-serif';g.textAlign='center';g.textBaseline='alphabetic';try{g.letterSpacing='6px'}catch(_){}
      const TX=256,TY=104;
      // 실물: 판·안쪽 테두리·글자 모두 같은 색(로고색, 없으면 본체가 비침). 글자와 테두리는 그림자·빛 음영으로만 보여요
      const face=(fn)=>{if(S.logo){g.fillStyle=g.strokeStyle=lc;fn()}else{g.globalCompositeOperation='destination-out';g.fillStyle=g.strokeStyle='#000';fn();g.globalCompositeOperation='source-over'}};
      if(S.logo){g.fillStyle=lc;g.fillRect(0,0,512,140)}
      g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=6;g.strokeRect(3,3,506,134);
      const e=17,fw=12,FR=(dx,dy)=>g.strokeRect(e+dx,e+dy,512-2*e,140-2*e);g.lineWidth=fw;
      g.strokeStyle='rgba(0,0,0,.32)';FR(3,4);g.strokeStyle='rgba(255,255,255,.5)';FR(-2,-2);face(()=>FR(0,0));
      g.fillStyle='rgba(0,0,0,.34)';g.fillText('SE:DAL',TX+3,TY+4);g.fillStyle='rgba(255,255,255,.55)';g.fillText('SE:DAL',TX-2,TY-2);face(()=>g.fillText('SE:DAL',TX,TY));
      const t=new T.CanvasTexture(cv);t.encoding=T.sRGBEncoding;t.anisotropy=4;
      const pl=new T.Mesh(new T.PlaneGeometry(17,4.6),new T.MeshStandardMaterial({map:t,transparent:true,roughness:0.6,depthWrite:false}));pl.userData.tmp=1;
      const LY=typeof K==='function'&&K().logo==='y';if(LY){pl.position.set(...P(0,-M.bl/2-0.06,10.9))}else{pl.rotation.y=-Math.PI/2;pl.position.set(...P(-M.bw/2-0.06,typeof K==='function'?M.bl/2-21:20,10.9))}group.add(pl)}
    // optional rim frame
    if(S.rim&&typeof rimRings==='function'){const RM=rimOf(),R=rimRings(top),RR=[R.FoB,R.FoM,R.FoT,R.FiT,R.FiR,R.FiB];
      // 실물처럼 각진 테두리: 면(옆면·사선 모따기·윗면·안쪽)마다 따로 만들어 모서리가 또렷하게 보여요
      const hard=(L,m,uv)=>{for(let k=0;k<L.length-1;k++)bodies.push(add(new T.Mesh(ringsGeo([L[k],L[k+1]],uv),m),[]))};
      if(RM.stripe){// 줄무늬: 경사면·윗면은 45° 사선, 맨 아래층은 그린, 안쪽 옆면과 안쪽 얇은 띠(FiL~FiT)는 그린
        const sm=std({map:stripeTex(hexOf(RM.stripe[0]),hexOf(RM.stripe[1]))}),g0=colMat(hexOf(RM.stripe[0])),sd=g0;
        const G=R.FoB.map((p,k)=>p.map((u,d)=>u+(R.FoM[k][d]-u)*0.35));// 맨 아래 몇 층만 그린, 옆면부터 사선 줄무늬
        bodies.push(add(new T.Mesh(ringsGeo([R.FoB,G]),sd),[]));
        hard([G,R.FoM,R.FoT,R.FiL],sm,'stripe');
        hard([R.FiL,R.FiT,R.FiR,R.FiB],g0);
      }else{const rm=RM.col&&C[RM.col]?matFor(RM.col):colMat(RM.hex);hard(RR,rm)}}
    // buttons
    const selOn=S.part==='btn'&&S.step!=='code';
    for(let i=0;i<NBn();i++){const[x,y]=worldCap(i),id=dispBtn(i),m=matFor(id),list=[];
      const z0=fz-1.4,z1=top+0.2,zt=M.capH,wt=14.9,rt=4.2,R=[rr(x,y,M.capW,M.capW,M.capR,z0,10),rr(x,y,M.capW,M.capW,M.capR,z1,10)];
      // 곧은 테이퍼: 바닥 폭에서 윗면 폭까지 일정하게 좁아지고, 윗모서리만 살짝 둥글게
      const PW=1.3,sl=t=>[M.capW-(M.capW-wt)*Math.pow(t,PW),M.capR-(M.capR-rt)*t,z1+(zt-z1)*t]; // 옆면은 살짝 볼록(실물처럼)
      // 옆면은 곧게 좁아지다가 윗면과 큰 라운드(RF)로 부드럽게 이어져요. 윗면 평평한 부분 폭은 WF
      const zs=zt-RF,ts=(zs-z1)/(zt-z1),[ws,rs]=sl(ts),wc=Math.max(WF+0.2,ws-(M.capW-wt)*PW*Math.pow(ts,PW-1)/(zt-z1)*RF);[0.2,0.4,0.6,0.8,1].map(k=>k*ts).forEach(t=>{const[w,r,z]=sl(t);R.push(rr(x,y,w,w,r,z,10))});
      for(let k=1;k<=10;k++){const u=k/10,A=(1-u)*(1-u),B=2*u*(1-u),Cq=u*u,w=A*ws+B*wc+Cq*WF,z=A*zs+B*zt+Cq*zt,r=Math.max(3.2,rs-(ws-w)*0.45);R.push(rr(x,y,w,w,r,z,10))}
      list.push(new T.Mesh(ringsGeo(R.slice(0,2)),m),new T.Mesh(ringsGeo(R.slice(1)),m));list.push(new T.Mesh(shapeGeo(R[R.length-1],null,zt),m));
      relief(i,x,y,zt,m,list);
      const g=new T.Group();list.forEach(o=>{o.castShadow=true;o.receiveShadow=true;o.userData.i=i;g.add(o)});
      g.userData.i=i;caps.push(g);group.add(g);
      if(selOn&&S.sel===i){g.position.y=2.2;const red=matCache.red||(matCache.red=new T.MeshBasicMaterial({color:0xD6432F}));[[M.capW+0.9,M.capR+0.4,z1+0.25]].forEach(([w,r,zz])=>{const pts=rr(x,y,w,w,r,zz,10).map(p=>new T.Vector3(...P(...p)));g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),96,0.32,6,true),red))});
        const sp=numSprite(i+1);sp.position.set(...P(x,y,zt+9));g.add(sp)}}
  }
  function relief(i,x,y,z,m,list){const sh=S.shp[i],h=0.7;
    if(sh==='P')return;
    if(sh==='B'){// 실물: 테두리는 살짝(0.25) 솟은 띠, 가운데 네모는 낮게(0.35) 솟음, 모두 버튼과 같은 색
      const o=rr(x,y,WF-0.3,WF-0.3,3.0,0,10),n=rr(x,y,WF-2.9,WF-2.9,1.9,0,10),rh=0.25;
      list.push(new T.Mesh(shapeGeo(o,[n],z+rh),m),new T.Mesh(ringsGeo([o.map(p=>[p[0],p[1],z]),o.map(p=>[p[0],p[1],z+rh])]),m),new T.Mesh(ringsGeo([n.map(p=>[p[0],p[1],z]),n.map(p=>[p[0],p[1],z+rh])]),m));
      prism(rr(x,y,6.2,6.2,1.1,0,8),z,z+0.35,m,list,i);return}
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
    const t=new T.CanvasTexture(cv);t.encoding=T.sRGBEncoding;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false}));s.userData.tmp=1;s.scale.set(7,7,1);s.renderOrder=9;return s}

  // ── camera from the page's camS (same angles as the SVG view) ──
  function placeCam(){const th=camS.th,ph=camS.ph,ct=Math.cos(th),st=Math.sin(th),cp=Math.cos(ph),sp=Math.sin(ph);
    const span=Math.max(M.bl,M.bw*1.6)+18,dist=span/(2*Math.tan(camera.fov*Math.PI/360))/Math.min(1,camera.aspect*0.92)*1.14*(stage.clientWidth<600?0.8:1);
    const d=[-st*cp,-ct*cp,sp],tgt=P(0,0,9);camera.position.set(tgt[0]+d[0]*dist,tgt[1]+d[2]*dist,tgt[2]-d[1]*dist);camera.up.set(0,1,0);camera.lookAt(...tgt)}

  function update(){
    const iso=document.getElementById('vw-iso'),want=!iso.hidden&&use3d&&!lost;
    if(want!==on){on=want;stage.classList.toggle('gl',on)}
    if(!on)return;
    const k=JSON.stringify([S.body,S.btn,S.shp,S.tone,S.acc,S.rim,S.logo,S.kind,S.loop,S.step==='shape',S.part==='btn'&&S.step!=='code'?S.sel:-1]);
    if(k!==key){key=k;build()}
    placeCam();paint()}
  function paint(){if(!on||raf)return;raf=requestAnimationFrame(()=>{raf=0;renderer.render(scene,camera);try{swLab3d()}catch(err){console.warn('3D labels',err)}})}
  // 스위치 축 단계: 2D 화면의 swLabels 와 같은 모양의 이름표를 3D 화면 좌표(px)로 그려요
  function swLab3d(){if(!lab)return;if(S.step!=='sw'||typeof SWM==='undefined'){lab.innerHTML='';return}
    const W=stage.clientWidth,H=stage.clientHeight;lab.setAttribute('viewBox',`0 0 ${W} ${H}`);
    // 오른쪽 돌리기 버튼(cam-pad)과 겹치지 않게 이름표 오른쪽 끝을 그 앞에서 멈춰요
    const pd=stage.querySelector('.cam-pad'),pb=pd&&pd.offsetParent?pd.getBoundingClientRect():null,sb=stage.getBoundingClientRect(),strip=pb&&pb.height<pb.width*0.6,pr0=pb&&!strip?pb.left-sb.left-8:W,WR=Math.min(W,pr0),y0=strip?pb.bottom-sb.top+10:-1e9;   // 휴대폰은 돌리기 버튼이 위 한 줄이라 그 아래부터 이름표를 놓아요
    const pr=(x,y,z)=>{const v=new T.Vector3(...P(x,y,z)).project(camera);return[(v.x+1)/2*W,(1-v.y)/2*H]};
    const box=[];for(const x of [-M.bw/2,M.bw/2])for(const y of [-M.bl/2,M.bl/2])for(const z of [0,M.capH])box.push(pr(x,y,z));
    const xs=box.map(p=>p[0]),fs=12,gap=fs*1.6,mx0=Math.min(...xs),mx1=Math.max(...xs),cx=(mx0+mx1)/2,L=[],R=[];
    for(let i=0;i<NBn();i++){const[x,y]=worldCap(i),p=pr(x,y,M.capH);(p[0]<cx?L:R).push({i,p,y:p[1]})}
    const lay=a=>{a.sort((u,v)=>u.y-v.y);if(a.length&&a[0].y<y0)a[0].y=y0;for(let k=1;k<a.length;k++)if(a[k].y<a[k-1].y+gap)a[k].y=a[k-1].y+gap;const lim=H-fs*1.2;if(a.length&&a[a.length-1].y>lim){const d=a[a.length-1].y-lim;a.forEach(q=>q.y-=d)}};
    lay(L);lay(R);
    const tw=t=>[...t].reduce((w,ch)=>w+(/[ㄱ-힝]/.test(ch)?fs:fs*0.62),0);let g='';
    const one=(it,left)=>{const x=SWM[S.sw[it.i]];if(!x)return;const sel=S.sel===it.i,nm=(it.i+1)+' '+x.name,Wd=tw(nm)+fs*1.1;
      const edge=left?Math.max(mx0-fs*0.8,fs*0.6+Wd):Math.min(mx1+fs*0.8,WR-fs*0.6-Wd),col=sel?'#D95F7C':'#8E7A70',dotX=left?edge-fs*0.35:edge+fs*0.35,txtX=left?edge-fs*0.95:edge+fs*0.95;
      g+=`<line x1="${(left?edge+fs*0.2:edge-fs*0.2).toFixed(1)}" y1="${it.y.toFixed(1)}" x2="${it.p[0].toFixed(1)}" y2="${it.p[1].toFixed(1)}" stroke="${col}" stroke-width="${sel?1.4:0.9}" ${sel?'':'stroke-dasharray="3 2.5"'}/>`
        +`<circle cx="${it.p[0].toFixed(1)}" cy="${it.p[1].toFixed(1)}" r="2.2" fill="${col}"/>`
        +`<circle cx="${dotX.toFixed(1)}" cy="${it.y.toFixed(1)}" r="${(fs*0.36).toFixed(1)}" fill="${x.hex}" stroke="#6E5A52" stroke-width=".6"/>`
        +`<text x="${txtX.toFixed(1)}" y="${(it.y+fs*0.36).toFixed(1)}" font-size="${fs}" font-weight="${sel?700:500}" fill="${sel?'#D95F7C':'#3A2E2A'}" text-anchor="${left?'end':'start'}" paint-order="stroke" stroke="#FBF8F5" stroke-width="3" stroke-linejoin="round">${nm}</text>`};
    L.forEach(it=>one(it,true));R.forEach(it=>one(it,false));lab.innerHTML=g}
  function hit(e){if(!on)return null;const r=canvas.getBoundingClientRect(),x=((e.clientX-r.left)/r.width)*2-1,y=-((e.clientY-r.top)/r.height)*2+1;
    const rc=new T.Raycaster();rc.setFromCamera({x,y},camera);const ob=[];caps.forEach(g=>g.traverse(o=>{if(o.isMesh)ob.push(o)}));bodies.forEach(o=>ob.push(o));
    const h=rc.intersectObjects(ob,false)[0];if(!h)return null;let o=h.object;while(o&&o.userData.i==null&&o.parent)o=o.parent;return o&&o.userData.i!=null?{i:o.userData.i}:'body'}

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
