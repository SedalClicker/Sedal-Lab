// 개발용 측정: #v=<커밋>&s=<화면,화면> 로 여러 휴대폰 폭에서 단계별 배치를 재요. 손님 페이지와는 관계없어요.
const q=new URLSearchParams(location.hash.slice(1)),base=q.get('b')||('../../'+q.get('v')+'/'),page=q.get('p')||'index.html';
const V=(q.get('s')||'320x454,360x560,375x547,390x664,412x732,740x330,844x340,768x960').split(',').map(x=>x.split('x').map(Number));
const o=document.getElementById('o'),log=s=>{o.textContent+='\n'+s};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const A=`(()=>{const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.opacity!=='0'};
const nm=e=>(e.id?'#'+e.id:'.'+String(e.className.baseVal??e.className).split(' ')[0])+(e.closest('.mini')?'(mini)':'');
const T={},F={},K={};document.querySelectorAll('button,input,a,summary').forEach(e=>{if(!vis(e)||e.type==='checkbox'||e.id==='sdl-mark')return;const r=e.getBoundingClientRect(),a=getComputedStyle(e,'::before');let w=r.width,h=r.height;if(a.content!=='none'&&a.position==='absolute'){w=Math.max(w,parseFloat(a.width)||0);h=Math.max(h,parseFloat(a.height)||0)}if(Math.min(w,h)<${q.get('t')||36})T[nm(e)]=Math.round(w)+'x'+Math.round(h)});
const L=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m},lin=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4},Y=m=>.2126*lin(m[0])+.7152*lin(m[1])+.0722*lin(m[2]);
const bg=e=>{while(e){const m=L(getComputedStyle(e).backgroundColor);if(m.length<4||m[3]>.9)return m;e=e.parentElement}return[255,255,255]};
const w=document.createTreeWalker(document.body,4);while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(!t.data.trim()||e.closest('svg,script,style,[hidden]')||!vis(e)||e.closest('#sdl-mark'))continue;const c=getComputedStyle(e),z=parseFloat(c.fontSize);if(z<12)F[nm(e)+'<'+nm(e.parentElement)]=z;
const a=Y(L(c.color)),b=Y(bg(e)),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),big=z>=24||(z>=18.6&&+c.fontWeight>=700);if(k<(big?3:4.5)&&!e.closest('[disabled]')&&!e.closest('.best-item'))K[nm(e)]=k.toFixed(1)}
const s=document.querySelector('.stage-col').getBoundingClientRect(),n=document.querySelector('.panel-nav').getBoundingClientRect(),d=document.documentElement;
const two=document.querySelector('.panel').getBoundingClientRect().left>s.left+50;
return JSON.stringify({stageBottom:Math.round(s.bottom),navTop:Math.round(n.top),free:Math.round((two?n.top-(document.querySelector('.steps').getBoundingClientRect().bottom>0?document.querySelector('.steps').getBoundingClientRect().bottom:0):n.top-s.bottom)),two,overX:d.scrollWidth-d.clientWidth,pageH:d.scrollHeight,stageH:Math.round(document.querySelector('#stage').getBoundingClientRect().height),T,F,K})})()`;
(async()=>{log('webgl '+!!document.createElement('canvas').getContext('webgl')+' UA '+navigator.userAgent.slice(-60));
for(const[w,h]of V){localStorage.removeItem('sedal-choco-v3');const f=document.createElement('iframe');f.style.cssText=`width:${w}px;height:${h}px;border:1px solid #999`;const t0=performance.now();f.src=base+page;document.getElementById('f').replaceChildren(f);await new Promise(r=>f.onload=r);await wait(400);const W=f.contentWindow,ev=s=>W.eval(s);const errs=[];W.addEventListener('error',e=>errs.push(e.message));
 log(`\n■ ${w}x${h}  load ${Math.round(performance.now()-t0)}ms`);
 const steps=ev('typeof KINDS')==='undefined'?['body','shape','btn','sw','code']:['kind','body','shape','btn','sw','code'];
 for(const s of steps){ev(`S.step='${s}';S.shp[0]='H';render()`);await wait(60);W.scrollTo({top:300,behavior:'instant'});await wait(120);const r=JSON.parse(ev(A));log(`${s.padEnd(5)} 고르는칸 높이 ${r.free} (${Math.round(r.free/h*100)}%) 그림 ${r.stageH} 위 ${r.stageBottom} 가로넘침 ${r.overX} 전체 ${r.pageH}${r.two?' 2단':''}`);for(const[n,x]of[['작은버튼',r.T],['작은글자',r.F],['흐린글자',r.K]])if(Object.keys(x).length)log('   '+n+' '+JSON.stringify(x))}
 if(errs.length)log('오류 '+errs.join('|'))}
log('\n끝')})();
