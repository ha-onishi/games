{
const $=i=>document.getElementById(i),stage=$('stage');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// ===== 画面: 縦持ちのスマホでは、舞台ごと90度回して横画面にする =====
let VW=1,VH=1,rot=false;
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
let dpr=Math.min(devicePixelRatio||1,2);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(62,2,.14,16000);
function resize(){const w=innerWidth,h=innerHeight;rot=h>w*1.05&&matchMedia('(pointer:coarse)').matches;VW=rot?h:w;VH=rot?w:h;stage.style.width=VW+'px';stage.style.height=VH+'px';stage.style.transform=rot?`translateX(${w}px) rotate(90deg)`:'';
  renderer.setPixelRatio(dpr);renderer.setSize(VW,VH,false);camera.aspect=VW/VH;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
const local=e=>rot?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY];

// ===== 車（架空のフォーミュラカー） =====
const car=new T.Group();scene.add(car);const WH=[],IN={};
{const Y='#ffc814',N='#14233f',K='#15181c',G='#2b3036',W='#f7f8f8',R='#e8352b',M='#9aa4ad';
 const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:95,specular:col('#6f7277')}),carbon=new T.MeshPhongMaterial({vertexColors:true,shininess:40,specular:col('#3a4047'),side:T.DoubleSide});
 const P=[],D=[];
 // 鼻先〜座席
 P.push([loft([[2.80,-.085,.10,.035,.035,2.6],[2.66,-.07,.15,.055,.05,2.6],[2.3,-.035,.175,.085,.08,2.8],[1.8,.01,.215,.125,.13,3],[1.3,.055,.265,.165,.20,3],[.85,.085,.315,.185,.26,3],[.45,.095,.36,.185,.29,3.2],[-.05,.10,.385,.19,.30,3.2],[-.45,.10,.37,.20,.30,3.2]],28),Y]);
 // エンジンの覆い
 P.push([loft([[-.34,.42,.165,.235,.30,2.5],[-.62,.40,.165,.235,.34,2.4],[-1.0,.33,.145,.215,.34,2.3],[-1.45,.22,.115,.175,.30,2.2],[-1.85,.12,.085,.12,.22,2.2],[-2.15,.06,.06,.07,.12,2]],24),Y]);
 D.push([new T.CircleGeometry(.118,18),K,at(0,.515,-.332,0,0,0,1,1.05,1)]);
 // 両脇の箱。下がえぐれている
 for(const s of[-1,1]){P.push([loft([[.62,.06,.20,.115,.10,3],[.42,.055,.235,.135,.125,3],[0,.04,.245,.14,.14,3],[-.5,.01,.235,.13,.135,2.8],[-1.0,-.04,.18,.11,.11,2.6],[-1.5,-.08,.11,.075,.08,2.4],[-1.85,-.10,.06,.05,.05,2]],22,s*.50),Y]);
  D.push([new T.PlaneGeometry(.31,.15),K,at(s*.50,.065,.623)]);
  P.push([loft([[.30,.035,.012,.085,.02,2],[-.4,.02,.014,.06,.03,2],[-1.0,-.02,.012,.04,.03,2]],10,s*.742),N]);
  // 鏡
  P.push([loft([[.66,.345,.075,.035,.035,3],[.56,.345,.085,.042,.042,3]],14,s*.60),Y]);D.push([new T.PlaneGeometry(.15,.07),'#a9c6d8',at(s*.60,.345,.555,0,Math.PI)],tube([s*.34,.27,.56],[s*.55,.335,.61],.010,K,6))}
 // 床
 {const sh=new T.Shape();sh.moveTo(-.30,1.25);sh.lineTo(-.72,.62);sh.lineTo(-.76,-.6);sh.lineTo(-.70,-1.15);sh.lineTo(-.44,-1.5);sh.lineTo(-.46,-2.05);sh.lineTo(.46,-2.05);sh.lineTo(.44,-1.5);sh.lineTo(.70,-1.15);sh.lineTo(.76,-.6);sh.lineTo(.72,.62);sh.lineTo(.30,1.25);const g=new T.ExtrudeGeometry(sh,{depth:.022,bevelEnabled:false});g.rotateX(Math.PI/2);D.push([g,G,at(0,-.212,0)]);for(const s of[-1,1])D.push(B(.012,.07,1.5,N,s*.755,-.185,-.15));for(const x of[-.34,-.12,.12,.34])D.push(B(.012,.16,.62,K,x,-.13,-1.9,.22))}
 // 前の翼
 {const el=(z,y,c,tilt,w0,w1)=>{for(const s of[-1,1]){const g=new T.BoxGeometry(w1-w0,.014,c,6,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=(p.getX(i)*s+(w1-w0)/2)/(w1-w0);p.setY(i,p.getY(i)+.045*(1-u)*(1-u)-.01);p.setZ(i,p.getZ(i)-.10*u*u)}g.computeVertexNormals();D.push([g,el.c,at(s*(w0+w1)/2,y,z,tilt)])}};
  el.c=N;el(2.86,-.235,.24,.05,0,.90);el.c=Y;el(2.68,-.195,.17,.28,.14,.90);el.c=W;el(2.55,-.145,.14,.44,.16,.90);el.c=Y;el(2.45,-.095,.11,.58,.18,.90);
  for(const s of[-1,1]){const sh=new T.Shape();sh.moveTo(2.94,-.265);sh.lineTo(2.40,-.265);sh.lineTo(2.30,-.03);sh.quadraticCurveTo(2.72,-.04,2.94,-.20);const g=new T.ExtrudeGeometry(sh,{depth:.014,bevelEnabled:false});g.rotateY(-Math.PI/2);P.push([g,N,at(s*.905,0,0,0,0,s*-.06)]);D.push(tube([s*.09,-.07,2.62],[s*.09,-.20,2.72],.014,K,6))}}
 // 後ろの翼
 for(const s of[-1,1]){const sh=new T.Shape();sh.moveTo(-1.98,.66);sh.quadraticCurveTo(-1.94,.3,-2.08,.05);sh.lineTo(-2.32,.03);sh.lineTo(-2.42,.66);const g=new T.ExtrudeGeometry(sh,{depth:.014,bevelEnabled:false});g.rotateY(-Math.PI/2);P.push([g,N,at(s*.50,0,0)])}
 D.push(B(1.0,.016,.26,N,0,.50,-2.10,.16),B(.98,.012,.14,K,0,.11,-2.16,.3),tube([0,.16,-1.98],[0,.50,-2.08],.016,K,6));
 // 頭を守る輪
 {const c=new T.CatmullRomCurve3([[.36,.34,-.44],[.375,.44,-.22],[.315,.545,.16],[.16,.592,.44],[0,.602,.50],[-.16,.592,.44],[-.315,.545,.16],[-.375,.44,-.22],[-.36,.34,-.44]].map(p=>new T.Vector3(...p)));D.push([new T.TubeGeometry(c,40,.021,8),K],tube([0,.602,.50],[0,.27,.86],.015,K))}
 // 座席の穴と背中の当て物
 {const g=new T.CircleGeometry(1,24);g.rotateX(-Math.PI/2);D.push([g,'#0b0d10',at(0,.292,.10,0,0,0,.27,1,.50)]);P.push([loft([[-.30,.38,.25,.11,.10,3],[-.44,.38,.24,.12,.10,3]],16),N])}
 // ひれ
 {const sh=new T.Shape();sh.moveTo(-.95,.53);sh.lineTo(-1.95,.47);sh.lineTo(-1.95,.16);sh.lineTo(-1.4,.34);const g=new T.ExtrudeGeometry(sh,{depth:.012,bevelEnabled:false});g.translate(0,0,-.006);g.rotateY(-Math.PI/2);P.push([g,N])}
 D.push(B(.10,.075,.03,R,0,.02,-2.33),[new T.CylinderGeometry(.055,.06,.16,12,1,true),M,at(0,.10,-2.22,Math.PI/2)]);
 P.push(B(.055,.006,1.15,W,0,.235,1.1,.088));
 // 足回りの棒
 for(let i=0;i<4;i++){const s=i&1?-1:1,z=S.WZ[i],f=i<2,x=S.WX[i]-.15,bx=f?.20:.17,q=f?[.34,-.30]:[.42,-.22];for(const h of[.10,-.085])for(const e of q)D.push(tube([s*bx,(f?.07:.0)+h*.9,z+e],[s*x,.055+h,z],.0125,K,6));D.push(tube([s*bx,f?.17:-.05,z-.05],[s*x,f?-.03:.13,z],.0125,K,6),tube([s*bx,.05,z+.14],[s*x,.05,z+.10],.010,K,6))}
 const body=new T.Mesh(merge(P),paint),det=new T.Mesh(merge(D),carbon);body.castShadow=det.castShadow=body.receiveShadow=det.receiveShadow=true;car.add(body,det);
 // 可動の羽根
 {const h=new T.Group(),m=new T.Mesh(merge([B(.97,.013,.20,Y,0,0,-.10)]),carbon);m.castShadow=true;h.add(m);h.position.set(0,.60,-2.18);h.rotation.x=.85;car.add(h);IN.flap=h}
 // 番号
 const num=canvas(128,128,(x,w)=>{x.clearRect(0,0,w,w);x.fillStyle='#14233f';x.font='900 112px "Dela Gothic One",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('8',64,70)}),nm=new T.MeshLambertMaterial({map:num,transparent:true,depthWrite:false});
 {const a=new T.Mesh(new T.PlaneGeometry(.20,.24),nm);a.rotation.set(-Math.PI/2+.10,0,Math.PI);a.position.set(0,.082,2.22);car.add(a);for(const s of[-1,1]){const b=new T.Mesh(new T.PlaneGeometry(.26,.26),nm);b.position.set(s*.168,.40,-.72);b.rotation.set(0,s*(Math.PI/2+.05),0);b.rotation.order='YXZ';b.rotation.x=-.05;car.add(b)}}
 // 運転手
 {const g=new T.SphereGeometry(.142,20,14),h=new T.Mesh(merge([[g,W],[new T.SphereGeometry(.1445,20,6,0,6.2832,1.18,.42),'#1b2129'],[new T.SphereGeometry(.1435,20,4,0,6.2832,.0,.42),R],[new T.CylinderGeometry(.16,.24,.14,14),N,at(0,-.17,-.02)]]),paint);h.position.set(0,.455,-.12);h.castShadow=true;car.add(h);IN.head=h}
 // ハンドル（計器つき）と手袋
 {const w=new T.Group(),q=[B(.20,.115,.022,K,0,0,0),B(.05,.13,.034,K,-.125,-.004,0),B(.05,.13,.034,K,.125,-.004,0)];for(const[x,y,c]of[[-.075,-.036,R],[-.045,-.043,Y],[.045,-.043,'#36a8ff'],[.075,-.036,'#36e06a'],[-.082,.0,W],[.082,.0,W]])q.push([new T.CylinderGeometry(.0085,.0085,.01,10),c,at(x,y,-.014,Math.PI/2)]);w.add(new T.Mesh(merge(q),carbon));
  const c=document.createElement('canvas');c.width=256;c.height=128;IN.cv=c;IN.tx=new T.CanvasTexture(c);IN.tx.colorSpace=T.SRGBColorSpace;const s=new T.Mesh(new T.PlaneGeometry(.118,.059),new T.MeshBasicMaterial({map:IN.tx}));s.position.set(0,.018,-.0125);s.rotation.y=Math.PI;w.add(s);
  const hg=merge([...[-1,1].flatMap(k=>[[new T.SphereGeometry(.030,12,9),N,at(k*.134,-.012,-.004,0,0,k*.25,.72,1.35,1)],[new T.SphereGeometry(.015,8,6),N,at(k*.116,.030,-.014,0,0,k*.5,1,1.5,1)],[new T.CylinderGeometry(.026,.030,.03,10),W,at(k*.150,-.052,-.008,0,0,k*.5)]])]),h=new T.Mesh(hg,carbon);w.add(h);
  const t=new T.Group();t.position.set(0,.325,.32);t.rotation.x=.42;t.add(w);car.add(t);IN.wheel=w;
  const a=new T.Mesh(merge([tube([.30,.20,-.06],[.165,.285,.25],.030,W,10),tube([-.30,.20,-.06],[-.165,.285,.25],.030,W,10)]),carbon);car.add(a);IN.arm=a}
 // 車輪
 const wheel=w=>{const Rr=S.RW,Q=[],pr=[[.235,-w/2+.012],[.30,-w/2+.002],[Rr-.022,-w/2+.012],[Rr,-w/2+.045],[Rr,w/2-.045],[Rr-.022,w/2-.012],[.30,w/2-.002],[.235,w/2-.012]].map(p=>new T.Vector2(p[0],p[1])),t=new T.LatheGeometry(pr,36);t.rotateZ(Math.PI/2);Q.push([t,'#1a1b1d']);
  for(const s of[-1,1]){const r=new T.RingGeometry(.262,.276,36);Q.push([r,R,at(s*(w/2+.0015),0,0,0,s*Math.PI/2)]);const c=new T.CylinderGeometry(.238,.16,.05,30,1,true);c.rotateZ(-s*Math.PI/2);Q.push([c,'#23272c',at(s*(w/2-.03),0,0)]);Q.push([new T.CircleGeometry(.17,24),'#2e343a',at(s*(w/2-.055),0,0,0,s*Math.PI/2)],[new T.CylinderGeometry(.034,.034,.03,8),Y,at(s*(w/2-.045),0,0,0,0,Math.PI/2)]);for(let i=0;i<9;i++){const a=i/9*6.283;Q.push([new T.BoxGeometry(.012,.17,.028),'#aab2b9',at(s*(w/2-.038),Math.cos(a)*.135,Math.sin(a)*.135,a,0,0)])}}return merge(Q)};
 const gf=wheel(.31),gr=wheel(.40),wm=new T.MeshPhongMaterial({vertexColors:true,shininess:16,specular:col('#2a2d31'),side:T.DoubleSide});for(let i=0;i<4;i++){const h=new T.Group(),w=new T.Mesh(i<2?gf:gr,wm);w.castShadow=w.receiveShadow=true;h.add(w);h.spin=w;car.add(h);WH.push(h)}}
car.traverse(o=>o.layers.enable(1));
const vA=new T.Vector3(),vB=new T.Vector3(),vC=new T.Vector3(),UPV=new T.Vector3(0,1,0);

// ===== 煙・砂ぼこり・火花 =====
const NP=640,pp=new Float32Array(NP*3),pc=new Float32Array(NP*4),ps=new Float32Array(NP),PV=[...Array(NP)].map(()=>({l:0,L:1,x:0,y:0,z:0,g:0,s:0,grow:0,a:0}));let pi=0;
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('color',new T.BufferAttribute(pc,4));pg.setAttribute('size',new T.BufferAttribute(ps,1));
const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:400}},vertexShader:'attribute vec4 color;attribute float size;uniform float h;varying vec4 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/-p.z,h*.9);}',fragmentShader:'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=c.a*(c.a>.9?step(r,1.):1.-smoothstep(.1,1.,r));if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);\n#include <colorspace_fragment>\n}'});
const pts=new T.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
function puff(x,y,z,vx,vy,vz,life,size,grow,c,a,g){const i=pi=(pi+1)%NP,q=PV[i];q.l=q.L=life;q.x=vx;q.y=vy;q.z=vz;q.g=g;q.s=size;q.grow=grow;q.a=a;pp[i*3]=x;pp[i*3+1]=y;pp[i*3+2]=z;pc[i*4]=c.r;pc[i*4+1]=c.g;pc[i*4+2]=c.b}
function particles(dt){for(let i=0;i<NP;i++){const q=PV[i];if(q.l<=0){pc[i*4+3]=0;ps[i]=0;continue}q.l-=dt;const dr=q.g>1?1:Math.exp(-1.9*dt);q.x*=dr;q.z*=dr;q.y=q.y*dr-q.g*dt;pp[i*3]+=q.x*dt;pp[i*3+1]+=q.y*dt;pp[i*3+2]+=q.z*dt;const t=clamp(q.l/q.L,0,1);ps[i]=q.s+q.grow*(1-t);pc[i*4+3]=q.a>.9?(q.l>0?1:0):q.a*t*Math.min(1,(1-t)*8)}for(const k of['position','color','size'])pg.attributes[k].needsUpdate=true}
const PC={smoke:col('#eef0f2'),grass:col('#9a8f5e'),sand:col('#d6bd90'),salt:col('#ffffff'),spark:col('#ffb347'),spark2:col('#fff0b8'),clod:col('#5c6b34'),water:col('#f1f8fd'),rose:col('#ffd3da'),rock:col('#b98d6a')};
// ===== タイヤの跡 =====
const NT=420,tg=new T.BufferGeometry(),tp=new Float32Array(4*NT*4*3),tcA=new Float32Array(4*NT*4*4),TR=[0,1,2,3].map(()=>({i:0,on:false}));
{const ix=[];for(let i=0;i<4*NT;i++){const q=i*4;ix.push(q,q+1,q+2,q+1,q+3,q+2)}tg.setIndex(ix);tg.setAttribute('position',new T.BufferAttribute(tp,3));tg.setAttribute('color',new T.BufferAttribute(tcA,4))}
const tmM=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});tmM.onBeforeCompile=s=>lift(s,2.3);const tm=new T.Mesh(tg,tmM);tm.frustumCulled=false;tm.renderOrder=1;scene.add(tm);
function tracks(c){let up=false;for(let w=0;w<4;w++){const q=c.W[w],t=TR[w],soft=q.t===0||q.t===3||q.t===4||q.t===7;if(q.air||q.N<300||q.t===6||(!soft&&q.slip<1.7)){t.on=false;continue}const hw=w<2?.14:.18,l=Math.hypot(c.R[0],c.R[2])||1,hx=c.R[0]/l*hw,hz=c.R[2]/l*hw,y=q.y+.018;if(!t.on){Object.assign(t,{on:true,x:q.x,y,z:q.z,hx,hz});continue}
   if(Math.hypot(q.x-t.x,q.z-t.z)<clamp(c.speed*.02,.35,1.6))continue;const k=(w*NT+t.i)*4,a=soft?clamp(.20+q.slip*.03,0,.5):clamp((q.slip-1.5)*.10,0,.55),C=q.t===4?[.50,.47,.42]:q.t===0?[.14,.11,.05]:q.t===3||q.t===7?[.34,.20,.12]:[.012,.012,.014];tp.set([t.x-t.hx,t.y,t.z-t.hz,t.x+t.hx,t.y,t.z+t.hz,q.x-hx,y,q.z-hz,q.x+hx,y,q.z+hz],k*3);for(let j=0;j<4;j++)tcA.set([...C,a],(k+j)*4);t.i=(t.i+1)%NT;Object.assign(t,{x:q.x,y,z:q.z,hx,hz});up=true}
  if(up){tg.attributes.position.needsUpdate=true;tg.attributes.color.needsUpdate=true}}

// ===== 音（すべて合成） =====
let AC=null,A={},muted=false;
function audio(){if(AC){AC.resume();return}const X=window.AudioContext||window.webkitAudioContext;if(!X)return;try{AC=new X()}catch(e){return}
  const g=(v,to)=>{const n=AC.createGain();n.gain.value=v;n.connect(to);return n},f=(t,fr,q,to)=>{const n=AC.createBiquadFilter();n.type=t;n.frequency.value=fr;n.Q.value=q;n.connect(to);return n};
  const cp=AC.createDynamicsCompressor();cp.connect(AC.destination);A.out=g(muted?0:.85,cp);
  const len=AC.sampleRate*2,b=AC.createBuffer(1,len,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;A.noise=b;
  const nz=(to,r=1)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=r;s.connect(to);s.start(0,Math.random());return s};
  A.eg=g(0,A.out);A.lp=f('lowpass',1500,.5,A.eg);A.pk=[];A.eq=[1,2,3,4].reduce(to=>{const n=f('peaking',500,1,to);n.gain.value=0;A.pk.push(n);return n},A.lp);
  const room=AC.createConvolver(),ir=AC.createBuffer(2,AC.sampleRate*.30|0,AC.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);let w=0;for(let i=0;i<q.length;i++){w+=((Math.random()*2-1)-w)*.35;q[i]=w*Math.exp(-i/AC.sampleRate*20)}}room.buffer=ir;room.connect(g(.20,A.out));A.eg.connect(room);setEngine();
  A.sq=g(0,A.out);A.s1=f('bandpass',820,2.2,A.sq);nz(A.s1,.8);                       // タイヤのこすれ
  A.gv=g(0,A.out);nz(f('bandpass',520,.5,A.gv));                                      // 草・砂利・塩
  A.sc=g(0,A.out);A.s2=f('bandpass',1500,.7,A.sc);nz(A.s2,1.1);                        // 床のこすれ
  A.wd=g(0,A.out);A.w1=f('lowpass',500,.3,A.wd);nz(A.w1,.7);                          // 風
  A.kb=g(0,A.out);A.k0=AC.createOscillator();A.k0.type='sawtooth';A.k0.connect(f('lowpass',420,.6,A.kb));A.k0.start(); // 縁石
  A.jt=g(0,A.out);A.j1=f('bandpass',300,.4,A.jt);nz(A.j1,.6);nz(f('bandpass',2400,5,g(.16,A.jt)),.9)}              // 旅客機
function thump(v){if(!AC||muted)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(44,t+.16);g.gain.setValueAtTime(clamp(v,0,1)*.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g).connect(A.out);o.start(t);o.stop(t+.26);const s=AC.createBufferSource(),q=AC.createBiquadFilter(),h=AC.createGain();s.buffer=A.noise;q.type='bandpass';q.frequency.value=620;q.Q.value=.8;h.gain.setValueAtTime(clamp(v,0,1)*.45,t);h.gain.exponentialRampToValueAtTime(.001,t+.16);s.connect(q).connect(h).connect(A.out);s.start(t,Math.random());s.stop(t+.2)}
const LOOPS={};function bake(k,done){if(LOOPS[k]&&LOOPS[k].length===RPMS.length)return done&&done();const L=LOOPS[k]=LOOPS[k]||[];if(L.busy)return void setTimeout(()=>bake(k,done),60);L.busy=true;(function go(){if(L.length===RPMS.length){L.busy=false;return done&&done()}L.push([0,1].map(v=>engineLoop(ENGINES[k],RPMS[L.length],v)));setTimeout(go,4)})()}
let ekey='';function setEngine(){const k=cfg.sound==='off'?'v12':cfg.sound;if(!AC||ekey===k)return;ekey=k;bake(k,()=>{if(ekey!==k)return;const E=ENGINES[k],old=A.src,t=AC.currentTime+.06;A.pk.forEach((n,i)=>{const q=E.eq[i];n.frequency.value=q[0];n.Q.value=q[1];n.gain.value=q[2]});
  A.src=LOOPS[k].map(pair=>pair.map(L=>{const b=AC.createBuffer(2,L.len,ESR);b.copyToChannel(L.out[0],0);b.copyToChannel(L.out[1],1);const n=AC.createBufferSource(),v=AC.createGain();n.buffer=b;n.loop=true;v.gain.value=0;n.playbackRate.value=er/L.rpm;n.connect(v).connect(A.eq);n.start(t);return{n,v,rpm:L.rpm,g:0}}));if(old)for(const p of old)for(const q of p){q.v.gain.setTargetAtTime(0,AC.currentTime,.03);q.n.stop(AC.currentTime+.2)}})}
const top=()=>ENGINES[cfg.sound]?.top||15000,revs=c=>3400+(c.rpm-3600)/(S.RED-3600)*(top()-3400);
let er=3400,el=0,sf=0;
function sound(c,fx,dt,pre){if(!AC)return;const t=AC.currentTime,s=(p,v,k=.04)=>p.setTargetAtTime(v,t,k),tp=top(),tg=pre?pre[0]:revs(c),th=pre?pre[1]:c.thr*(c.shift>0?.15:1);er+=(tg-er)*(1-Math.exp(-dt*(pre?30:c.shift>0||Math.abs(tg-er)>1500?24:12)));el+=(th-el)*(1-Math.exp(-dt*18));
  if(A.src&&(sf^=1)){const r=Math.max(2600,er*(1+(er<4200?.006*Math.sin(t*9):0))),E=ENGINES[ekey],on=clamp(el*1.7,0,1);let m=0;while(m<RPMS.length-2&&r>RPMS[m+1])m++;const w=clamp(Math.log(r/RPMS[m])/Math.log(RPMS[m+1]/RPMS[m]),0,1);
    A.src.forEach((p,i)=>{const h=i===m?1-w:i===m+1?w:0;p.forEach((q,l)=>{q.n.playbackRate.setTargetAtTime(r/q.rpm,t,.014);const v=h*(l?on:1-on);if(Math.abs(v-q.g)>.004||(!v&&q.g)){q.g=v;s(q.v.gain,v,.018)}})});const x=clamp(er/tp,0,1);s(A.lp.frequency,E.lp[0]+E.lp[1]*(.30*x+.70*el)*(.40+.60*x));s(A.eg.gain,title&&!pre?0:E.vol*(.42+.42*el+.42*x),.04)}
  if(pre)return;const sp=c.speed;s(A.sq.gain,fx.squeal*.30,.05);s(A.s1.frequency,640+sp*5+fx.squeal*160,.05);s(A.gv.gain,fx.soft*clamp(sp/40,0,1)*.42);s(A.sc.gain,fx.scrape*.40,.02);s(A.s2.frequency,1100+700*Math.random(),.03);s(A.wd.gain,.40*clamp((sp-14)/80,0,1)**1.3,.12);s(A.w1.frequency,320+sp*9,.1);
  s(A.k0.frequency,clamp(sp/1.1,8,110),.03);s(A.kb.gain,fx.kerb*clamp(sp/25,0,1)*.34,.02);const q=MOVE.p?Math.hypot(MOVE.p.x-c.px,MOVE.p.y-c.py,MOVE.p.z-c.pz):1e4;s(A.jt.gain,(MOVE.v>0?.30+MOVE.v/110:.16)*clamp(1-q/900,0,1)**2*1.5,.1)}

// ===== 曲がりの目安線: 緑ならそのまま、黄は少し速い、赤は速すぎ =====
const NG=46,gp3=new Float32Array(NG*12),gc4=new Float32Array(NG*16),guide=(()=>{const g=new T.BufferGeometry(),ix=[];for(let i=0;i<NG;i++){const q=i*4;ix.push(q,q+1,q+2,q+1,q+3,q+2)}g.setIndex(ix);g.setAttribute('position',new T.BufferAttribute(gp3,3));g.setAttribute('color',new T.BufferAttribute(gc4,4));const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});m.onBeforeCompile=s=>lift(s,2.6);const e=new T.Mesh(g,m);e.frustumCulled=false;e.renderOrder=2;e.visible=false;scene.add(e);return e})();
const GG=[col('#2dff92'),col('#ffe12b'),col('#ff2a1a')];let gN=0;
function guideline(){if(title||cfg.guide==='off'){guide.visible=false;return}if(gN++%2&&guide.visible)return;const A=S.advise(c);guide.visible=A.on;if(!A.on)return;const R=S.TRACK,P=R.P,n=P.length,v=Math.max(c.fs,0),pt=(j,o,out,k)=>{const q=(j+n*2)%n,p=P[q],d=mix(cd,R.line[q],smooth(0,34,Math.abs(j-A.i)))+o,x=p.x+p.tz*d,z=p.z-p.tx*d;out[k]=x;out[k+1]=p.h-p.bank*d+.03;out[k+2]=z};
  S.nearest(c.px,c.pz);const cd=clamp(S.Q.d,-R.w/2+1,R.w/2-1),par=((A.i%2)+2)%2;for(let i=0;i<NG;i++){const j=2+i*2-par*A.dir*A.dir,J=A.i+A.dir*j,k=i*12;const W=.34+j*.011;pt(J,-W,gp3,k);pt(J,W,gp3,k+3);pt(J+A.dir,-W,gp3,k+6);pt(J+A.dir,W,gp3,k+9);const r=v/Math.max(A.v[Math.min(90,Math.max(0,j))],5);c2.copy(GG[0]).lerp(GG[1],smooth(.90,.99,r)).lerp(GG[2],smooth(1.0,1.08,r));const a=.94*smooth(0,5,j)*smooth(90,62,j)*smooth(3,14,v);for(let q=0;q<4;q++)gc4.set([c2.r,c2.g,c2.b,a],(i*4+q)*4)}
  guide.geometry.attributes.position.needsUpdate=guide.geometry.attributes.color.needsUpdate=true}

// ===== 操作 =====
const inp={steer:0,pedal:0},keys={};let yawOff=0,pitOff=0,lookT=0;
const kn=document.querySelector('#steer b'),pk=document.querySelector('#lever b'),pu=document.querySelectorAll('#lever u'),PH=196;
let tS=0,tP=0,round=false,turn=0;const LOCK=270;   // くるくる回すハンドル: 右回りが正、左右に3/4回転ずつ
const held={};
const mid=el=>{if(el.offsetLeft===undefined){const r=getComputedStyle(el),w=parseFloat(r.width),h=parseFloat(r.height);return[VW-parseFloat(r.right)-w/2,VH-parseFloat(r.bottom)-h/2,w]}return[el.offsetLeft+el.offsetWidth/2,el.offsetTop+el.offsetHeight/2,el.offsetWidth]};
const angle=(x,y,m)=>Math.hypot(x-m[0],y-m[1])<m[2]*.09?null:Math.atan2(y-m[1],x-m[0]);let tap=0;
function zone(el,role){const go=(h,x,y)=>{if(role==='L'){const d=h.y-y;tP=d>0?clamp((d-3)/104,0,1):-clamp((-d-3)/50,0,1)}else if(role==='M'){yawOff=h.yo-(x-h.x)*.0115;pitOff=clamp(h.po+(y-h.y)*.0062,-.55,1.15);lookT=0;h.mv=Math.max(h.mv,Math.hypot(x-h.x,y-h.y))}
    else if(round){const a=angle(x,y,h.m);if(a!==null&&h.a!==null){let d=a-h.a;d-=Math.round(d/6.28319)*6.28319;turn=clamp(turn+d*57.2958,-LOCK,LOCK)}h.a=a}else tS=clamp(-(x-h.cx)/76,-1,1)};
  el.addEventListener('pointerdown',e=>{if(held[role])return;e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=local(e),h=held[role]={id:e.pointerId,x,y,yo:yawOff,po:pitOff,mv:0};if(role==='R'){if(round){h.m=mid($('wheel'));h.a=angle(x,y,h.m)}else{const m=mid($('steer'));h.cx=Math.abs(x-m[0])<m[2]/2+14&&Math.abs(y-m[1])<62?m[0]:x;go(h,x,y)}}});
  el.addEventListener('pointermove',e=>{const h=held[role];if(h&&h.id===e.pointerId)go(h,...local(e))});
  const up=e=>{const h=held[role];if(!h||h.id!==e.pointerId)return;held[role]=null;if(role==='L')tP=0;if(role==='R')tS=0;if(role==='M'&&h.mv<8){const n=performance.now();if(n-tap<380)yawOff=pitOff=0;tap=n}};for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)}
zone($('zL'),'L');zone($('zR'),'R');zone($('zM'),'M');
const letGo=()=>{held.L=held.R=held.M=null;tP=0;tS=0};for(const n of['touchend','touchcancel'])document.addEventListener(n,e=>{if(!e.touches.length)letGo()});addEventListener('blur',letGo);document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo()});
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
const drs=()=>{if(!c.drs&&c.fs<20)return tip('DRSは時速72km以上で開く',1600);c.drs=!c.drs};$('drs').addEventListener('pointerdown',e=>{e.preventDefault();drs()});
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;keys[e.code]=true;if(/Arrow|Space/.test(e.code)&&!title)e.preventDefault();if(title||e.repeat)return;if(e.code==='KeyR')recover();if(e.code==='KeyC')nextCam();if(e.code==='KeyM')mute();if(e.code==='Space')drs()});addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
let kS=0,kP=0;const deep=x=>x**1.15;
function controls(dt){const L=(keys.ArrowLeft||keys.KeyA?1:0)-(keys.ArrowRight||keys.KeyD?1:0),U=(keys.ArrowUp||keys.KeyW?1:0),D=(keys.ArrowDown||keys.KeyS?1:0),soft=keys.ShiftLeft||keys.ShiftRight;kS+=clamp(L-kS,-3.6*dt,3.6*dt);const kt=U?(soft?.5:1):D?-1:0;kP+=clamp(kt-kP,-6*dt,(U?2.6:6)*dt);
  // 手を離して走ると、進んだ距離に応じてハンドルが中央へ戻る
  if(round&&!held.R&&turn){const v=Math.abs(c.fs),q=8*(1-Math.exp(-1.3*v/8)),n=Math.abs(turn)*Math.exp(-q*dt)-Math.min(v,40)*dt*4;turn=Math.sign(turn)*Math.max(0,n)}if(round)tS=-turn/LOCK;
  let s=tS||kS,p=tP||kP;const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(g=>g);if(gp){const x=gp.axes[0]||0;if(Math.abs(x)>.08)s=-x;const g=gp.buttons[7]?.value||0,b=gp.buttons[6]?.value||0;if(g>.02)p=g;else if(b>.02)p=-b}
  inp.steer=Math.sign(s)*Math.abs(s)**(round?1.1:1.35);inp.pedal=p>0?deep(p):p;IN.turn=-s*LOCK;
  if(round){$('rot').setAttribute('transform',`rotate(${IN.turn})`);const a=-s*135*Math.PI/180;$('arc').setAttribute('d',Math.abs(s)<.01?'':`M0-94A94 94 0 0 ${a>0?1:0} ${94*Math.sin(a)} ${-94*Math.cos(a)}`)}else kn.style.transform=`translateX(${-s*71}px)`;
  const z=PH*.33,o=p>0?p*(PH-z-18):p*(z-18);pk.style.transform=`translateY(${-o}px)`;pu[0].style.height=Math.max(0,o)+'px';pu[1].style.height=Math.max(0,-o)+'px'}

// ===== 状態と設定 =====
let title=true,cam=0,ready=false,paused=false;const c=S.newCar();
const cfg={wheel:'slide',char:'mid',sound:'v12',sky:'day',guide:'on'};
try{const v=JSON.parse(localStorage.getItem('formula1')||'{}');if(S.CHAR[v.char])cfg.char=v.char;if(v.sound==='off'||ENGINES[v.sound])cfg.sound=v.sound;if(v.wheel==='round')cfg.wheel='round';if(v.sky==='eve')cfg.sky='eve';if(v.guide==='off')cfg.guide='off'}catch(e){}
const save=()=>{try{localStorage.setItem('formula1',JSON.stringify(cfg))}catch(e){}},press=(id,v)=>{for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.v===v)};
function apply(){c.char=cfg.char;round=cfg.wheel==='round';muted=cfg.sound==='off';document.body.classList.toggle('round',round);tS=0;turn=0;if(A.out)A.out.gain.value=muted?0:.85;setSky(cfg.sky);for(const g of document.querySelectorAll('[data-set]'))for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.v===cfg[g.dataset.set])}
function tip(t,ms=2600){const e=$('tip');e.textContent=t;e.classList.add('on');clearTimeout(tip.t);tip.t=setTimeout(()=>e.classList.remove('on'),ms)}
let camYaw=0,camP=new T.Vector3(),snap=true,shake=0;
const clearMarks=()=>{for(const t of TR)t.on=false};
const TIPS={track:'路面の線が赤くなったら、曲がる前に減速',air:'滑走路は3.6km。旅客機の離陸と並んで走れる',salt:'走るほど景色が変わる。塩の山やサボテンは倒せる',ring:'一周17km。空港、サーキット、塩湖へつながる'};
function go(spot){const p=S.SPOT[spot];S.place(c,p);camYaw=p.yaw;snap=true;yawOff=pitOff=0;clearMarks();press('spots',spot);if(spot==='air')jt=0;if(!title)tip(TIPS[spot],4200);ready=false;prep(c.px,c.pz,()=>{snap=true})}
function recover(){let yaw=Math.atan2(c.R[6],c.R[8]),x=c.px,z=c.pz;if(S.nearest(x,z)&&S.Q.e<22){const r=S.Q.road,p=r.P[S.Q.i];x=p.x;z=p.z;const d=Math.cos(p.yaw-yaw);yaw=p.yaw+(d<0?Math.PI:0)}S.place(c,{x,z,yaw});clearMarks();snap=true}
const CAMS=['うしろ','頭の上','運転席','地面すれすれ'];
function setCam(n){cam=n;snap=true;yawOff=pitOff=0;const v=cam===2&&!title;IN.head.visible=!v;for(const q of[IN.head])q.castShadow=!v}
function nextCam(){setCam((cam+1)%4);tip('視点: '+CAMS[cam],1200)}
let wasOn='v12';function mute(){if(!muted)wasOn=cfg.sound;cfg.sound=muted?wasOn:'off';apply();save();if(!muted)setEngine()}
function start(spot){audio();title=false;pv=0;document.body.classList.remove('title');go(spot);setCam(cam)}
document.querySelector('.go').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&ready)start(b.dataset.v)});$('spots').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)});
let pv=0;const RV=[[0,.22,0],[.08,.22,1],[.55,.72,1],[.75,.55,0],[1.05,.26,0],[1.15,.28,1],[1.75,.99,1],[2.25,.99,1],[2.9,.40,0],[3.4,.22,0]];   // 試し聞きの空ぶかし
for(const g of document.querySelectorAll('[data-set]'))g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=g.dataset.set;cfg[k]=b.dataset.v;if(!title||k==='sound')audio();apply();save();if(k==='sound'&&!muted){setEngine();pv=3.4;A.out.gain.value=.85}});
const panel=v=>{paused=v;pv=0;letGo();$('set').hidden=!v;if(A.out)A.out.gain.value=v||muted?0:.85};
$('cfg').addEventListener('click',()=>panel(true));$('back').addEventListener('click',()=>panel(false));$('cam').addEventListener('click',nextCam);$('fix').addEventListener('click',recover);
document.addEventListener('visibilitychange',()=>{if(!AC)return;document.hidden?AC.suspend():AC.resume()});addEventListener('pointerdown',()=>{if(AC&&AC.state!=='running')AC.resume()});
apply();press('spots','track');$('leds').innerHTML='<i></i>'.repeat(12);const led=[...$('leds').children];

// ===== 自動運転（タイトル画面） =====
let ak=0;function auto(){const P=S.TRACK.P,n=P.length;let b=1e9,bi=ak;for(let k=0;k<12;k++){const p=P[(ak+k)%n],d=Math.hypot(p.x-c.px,p.z-c.pz);if(d<b){b=d;bi=ak+k}}ak=bi%n;const q=P[(ak+Math.round((7+c.speed*.34)/4))%n];let e=Math.atan2(q.x-c.px,q.z-c.pz)-Math.atan2(c.R[6],c.R[8]);e=Math.atan2(Math.sin(e),Math.cos(e));let v=62;for(let k=0;k<50;k++){const a=Math.abs(P[(ak+k)%n].k);if(a<.001)continue;const l=Math.sqrt(11/a);v=Math.min(v,Math.sqrt(l*l+30*Math.max(0,k*4-4)))}
  if(c.up<.3||b>60){ak=1330;S.place(c,{x:P[ak].x,z:P[ak].z,yaw:P[ak].yaw})}return{steer:clamp(e*3.1/Math.max(.25,1-c.speed*.006),-1,1),pedal:clamp((v-c.fs)*.2,-1,1)}}

// ===== 毎フレーム =====
const DT=1/240;let acc=0,last=0,hudT=0,flip=0,airT=0,avg=16,cool=0,qWait=260,qPrev=0,qD=1,qLock=false;const FX={squeal:0,soft:0,scrape:0,kerb:0};
const V=(x,y,z)=>new T.Vector3(x,y,z),look=V(0,0,0),want=V(0,0,0),f3=V(0,0,0),u3=V(0,1,0),hF=V(0,0,1),hU=V(0,1,0);let hy=0,hB=0;
function effects(dt){const sp=c.speed;let scr=0,hard=0;for(const h of c.hits){if(h.floor){const k=clamp(h.N/9000,0,1)*clamp(h.v/14,0,1);scr=Math.max(scr,k);if(h.v>16&&(h.t===1||h.t===5||h.t===2)&&Math.random()<.45*k+.08)for(let i=0;i<2;i++)puff(h.x,h.y+.02,h.z,c.vx*.72+(Math.random()-.5)*5,.5+Math.random()*3.2,c.vz*.72+(Math.random()-.5)*5,.35+Math.random()*.45,.022+Math.random()*.02,0,Math.random()<.5?PC.spark:PC.spark2,1,9)}if(h.vn<-.9&&(h.wall||h.N>14000))hard=Math.max(hard,h.N/60000*clamp(-h.vn/3,0,1.2))}
  FX.scrape+=(scr-FX.scrape)*Math.min(1,dt*18);cool-=dt;if(hard>.10&&cool<0){thump(hard);cool=.14;shake=Math.max(shake,hard*.8);if(navigator.vibrate)try{navigator.vibrate(20)}catch(e){}}
  let sq=0,so=0,kb=0;for(let i=0;i<4;i++){const w=c.W[i];if(w.air||w.N<250)continue;const hard=w.t===1||w.t===5||w.t===2,sl=(w.w*S.RW-(w.vl||0));if(w.t===2)kb=1;
    if(hard){sq=Math.max(sq,clamp((w.slip-1.2)/7,0,1));if(w.slip>4&&Math.random()<(w.slip-3)*3.4*dt)puff(w.x-c.R[6]*.2,w.y+.14,w.z-c.R[8]*.2,c.vx*.30-c.R[6]*sl*.10+(Math.random()-.5)*1.6,.5+Math.random()*.9,c.vz*.30-c.R[8]*sl*.10+(Math.random()-.5)*1.6,.9+Math.random()*1.0,.45,2.6+w.slip*.10,PC.smoke,.26,-.25)}
    else if(w.t===6){so=Math.max(so,.55);const P=S.featAt(w.x,w.z)?.t==='pink'?PC.rose:PC.water,k=sp*.020+w.slip*.10;for(let m=Math.min(4,Math.floor(k*60*dt+Math.random()));m>0&&sp>2;m--){const a=Math.random()<.45;puff(w.x-c.R[6]*.3,w.y+.08,w.z-c.R[8]*.3,c.vx*.42+(Math.random()-.5)*(2+sp*.09),.9+Math.random()*(1.2+sp*.060),c.vz*.42+(Math.random()-.5)*(2+sp*.09),a?.5+Math.random()*.6:.45+Math.random()*.5,a?.05+Math.random()*.05:.35,a?0:1.5+sp*.035,P,a?1:.24,a?9:2.2)}}
    else{so=1;const salt=w.t===4,k=(sp*.014+w.slip*.10)*(salt?1.15:1),col=salt?PC.salt:w.t===7?PC.rock:w.t===3?PC.sand:PC.grass;for(let m=Math.min(4,Math.floor(k*60*dt+Math.random()));m>0&&sp+w.slip>3;m--)puff(w.x-c.R[6]*.3,w.y+.14,w.z-c.R[8]*.3,c.vx*.34-c.R[6]*sl*.12+(Math.random()-.5)*(1.6+sp*.05),.7+Math.random()*(1+sp*.022),c.vz*.34-c.R[8]*sl*.12+(Math.random()-.5)*(1.6+sp*.05),.9+Math.random()*(salt?1.6:.9),.5,2+sp*.055,col,salt?.34:.28,-.12);
     if(!salt&&Math.random()<(sp*.02+w.slip*.12)*30*dt)puff(w.x,w.y+.06,w.z,c.vx*.6+(Math.random()-.5)*5,1.5+Math.random()*4,c.vz*.6+(Math.random()-.5)*5,.5+Math.random()*.4,.03+Math.random()*.05,0,w.t===7?PC.rock:w.t===3?PC.sand:PC.clod,1,9)}}
  const r=Math.min(1,dt*12);FX.squeal+=(sq-FX.squeal)*r;FX.soft+=(so-FX.soft)*r;FX.kerb+=(kb-FX.kerb)*Math.min(1,dt*25);const air=c.W.every(w=>w.air);if(air)airT+=dt;else{if(airT>.22){thump(clamp(airT,0,1));shake=Math.max(shake,clamp(airT*.7,0,.8))}airT=0}
  shake=Math.max(shake,kb*clamp(sp/60,0,1)*.28,so*clamp(sp/70,0,1)*.22,clamp((sp-55)/60,0,1)*.09)}
function pose(dt){car.position.set(c.px,c.py,c.pz);car.quaternion.set(...c.q);IN.wheel.rotation.z=(IN.turn||0)*.55*Math.PI/180;IN.flap.rotation.x=mix(.85,.06,c.wing);for(let i=0;i<4;i++){const w=c.W[i],h=WH[i],k=i&1?-1:1;h.c=h.c===undefined?w.c:h.c+(w.c-h.c)*.6;h.position.set(k*S.WX[i],S.HUBY+h.c,S.WZ[i]);h.rotation.y=i<2?c.steer:0;h.spin.rotation.x=w.ang%6.2832}}
function view(dt,t){const yaw=Math.atan2(c.R[6],c.R[8]),sp=c.speed;f3.set(c.R[6],c.R[7],c.R[8]);u3.set(c.R[3],c.R[4],c.R[5]);let fov=62,k=snap?1:1-Math.exp(-dt*6);const spring=(a,b,r)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(snap?1:1-Math.exp(-dt*r)),hF1=smooth(10,85,sp);
  lookT+=dt;hy+=(c.py-hy)*(snap?1:1-Math.exp(-dt*9));if(!held.M&&lookT>1.6&&sp>1.5){yawOff*=Math.exp(-dt*2.4);pitOff*=Math.exp(-dt*2.4)}
  if(title){const a=yaw+.66+Math.sin(t*.16)*.30,D=6.6;want.set(c.px+Math.sin(a)*D,0,c.pz+Math.cos(a)*D);want.y=Math.max(c.py+.35,S.ground(want.x,want.z)+.45);camP.copy(want);camera.position.copy(camP);vC.set(c.px-camP.x,0,c.pz-camP.z).normalize();const s=VW/VH>1.3?2.15:0;camera.up.set(0,1,0);camera.lookAt(c.px+vC.z*s,c.py+.15,c.pz-vC.x*s);fov=46}
  else if(cam===1||cam===2){const seat=cam===2,q=snap?1:1-Math.exp(-dt*(seat?24:30));vA.set(f3.x,f3.y*.9,f3.z).normalize();vB.copy(u3).lerp(UPV,.15).normalize();hF.lerp(vA,q).normalize();hU.lerp(vB,q).normalize();const E=seat?[0,.468,-.17]:[0,.86,-.50];
    hB+=(clamp(c.gl*-.010,-.04,.04)-hB)*Math.min(1,dt*8);camera.position.set(c.px,c.py,c.pz).addScaledVector(vC.set(c.R[0],c.R[1],c.R[2]),E[0]+hB).addScaledVector(u3,E[1]).addScaledVector(f3,E[2]-clamp(c.ga,-3,2)*(seat?.006:.012));
    vC.crossVectors(hF,hU).normalize();look.copy(hF).applyAxisAngle(vC,-(seat?.07:.13)-clamp(pitOff,-.6,.7)).applyAxisAngle(hU,yawOff+(seat?clamp(inp.steer*.10,-.1,.1):0));camera.up.copy(hU);camera.lookAt(look.add(camera.position));fov=mix(seat?64:60,seat?78:76,hF1)}
  else{const va=Math.atan2(c.vx,c.vz),rev=c.fs<-.5,low=cam===3;let tgt=yaw;if(sp>6&&!rev)tgt=yaw+Math.atan2(Math.sin(va-yaw),Math.cos(va-yaw))*.35;camYaw=spring(camYaw,tgt,low?14:mix(6,11,hF1));const a=camYaw+yawOff+(low?.50:0),D=low?3.3:mix(5.5,6.3,hF1),H=(low?-.06:mix(1.55,1.28,hF1))+Math.sin(pitOff)*D,cp=Math.cos(Math.max(0,pitOff)*.8);
    want.set(c.px-Math.sin(a)*D*cp,hy+H,c.pz-Math.cos(a)*D*cp);const gy=S.ground(want.x,want.z)+(low?.16:.5);if(snap)camP.copy(want);camP.x=want.x;camP.z=want.z;camP.y+=(want.y-camP.y)*(snap?1:1-Math.exp(-dt*12));camP.y=Math.max(camP.y,gy);const fw=(low?.9:2.6)*Math.max(0,Math.cos(yawOff));look.set(c.px+Math.sin(camYaw)*fw,mix(hy,c.py,.5)+(low?-.02:.42),c.pz+Math.cos(camYaw)*fw);camera.position.copy(camP);camera.up.set(0,1,0);camera.lookAt(look);fov=low?mix(62,82,hF1):mix(56,82,hF1)}
  if(!calm&&shake>.002&&!title){const s=shake*(cam===2?.035:.10);camera.position.x+=(Math.random()-.5)*s;camera.position.y+=(Math.random()-.5)*s*1.4;camera.position.z+=(Math.random()-.5)*s}shake*=Math.exp(-dt*10);
  camera.fov+=(fov-camera.fov)*k;camera.updateProjectionMatrix();snap=false;sky.position.copy(camera.position);
  const g=52/1536*4,sx=Math.round(c.px/g)*g,sz=Math.round(c.pz/g)*g;sunL.target.position.set(sx,c.py,sz);sunL.position.copy(sunL.target.position).addScaledVector(SUN,95);pm.uniforms.h.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360))}
// 地図
const MC={mirror:'#4fb4f0',pink:'#ff8fb0',island:'#a0623f',spire:'#c56a42',pile:'#ffffff',train:'#70452f',balloon:'#ffa62b',dune:'rgba(255,255,255,.7)',crystal:'#9d8cf0'};
const mx=$('map').getContext('2d'),RP=S.ROADS.map(r=>{const p=new Path2D();r.P.forEach((q,i)=>{if(i%3===0||i===r.P.length-1)i?p.lineTo(-q.x,-q.z):p.moveTo(-q.x,-q.z)});if(r.closed)p.closePath();return[r.name,p]}),shoreP=(()=>{const p=new Path2D();for(let z=-9000;z<=9000;z+=120)z>-9000?p.lineTo(-S.shore(z),-z):p.moveTo(-S.shore(z),-z);p.lineTo(40000,-9000);p.lineTo(40000,9000);p.closePath();return p})();
function map(){const W=264,H=216,k=.052+.05*(1-smooth(20,70,c.speed));mx.setTransform(1,0,0,1,0,0);mx.clearRect(0,0,W,H);mx.save();mx.beginPath();mx.roundRect?mx.roundRect(0,0,W,H,24):mx.rect(0,0,W,H);mx.clip();mx.translate(W/2,H*.62);mx.rotate(Math.atan2(c.R[6],c.R[8]));mx.scale(k,k);mx.translate(c.px,c.pz);
  mx.fillStyle='rgba(255,255,255,.34)';mx.fill(shoreP);mx.fillStyle='rgba(255,255,255,.55)';for(const[a,b,z0,z1,t]of S.PAVE)if(t!=='apron')mx.fillRect(-b,-z1,b-a,z1-z0);mx.fillStyle='rgba(255,255,255,.28)';mx.fillRect(236,-1120,404,1740);mx.lineJoin='round';for(const[n,p]of RP){mx.lineWidth=(n==='circuit'?6.5:4)/k;mx.strokeStyle=n==='circuit'?'#ffd12b':'rgba(255,255,255,.9)';mx.stroke(p)}
  for(const{f}of FEATS.values()){mx.fillStyle=MC[f.t];mx.beginPath();mx.arc(-f.x,-f.z,f.r*.62,0,7);mx.fill()}
  if(MOVE.v>0){mx.fillStyle='#ff7a1a';mx.beginPath();mx.arc(-MOVE.p.x,-MOVE.p.z,7/k,0,7);mx.fill()}mx.restore();mx.fillStyle='#e8352b';mx.strokeStyle='#fff';mx.lineWidth=3;mx.beginPath();mx.moveTo(W/2,H*.62-15);mx.lineTo(W/2+10,H*.62+11);mx.lineTo(W/2,H*.62+5);mx.lineTo(W/2-10,H*.62+11);mx.closePath();mx.fill();mx.stroke()}
function hud(dt){hudT-=dt;const r=clamp((c.rpm-5600)/(S.RED-5900),0,1)*12.6;led.forEach((e,i)=>{e.style.background=i<r?(r>12.2?'#36a8ff':i>7?'#e8352b':i>3?'#ffd12b':'#36e06a'):''});if(hudT>0)return;hudT=.08;const v=Math.round(Math.abs(c.fs)*3.6),g=c.gear<0?'R':c.speed<.4&&c.thr===0?'N':String(c.gear);$('spd').textContent=v;$('gear').textContent=g;$('drs').classList.toggle('on',c.drs);$('drs').setAttribute('aria-pressed',c.drs);map();
  if(cam===2&&!title){const x=IN.cv.getContext('2d');x.fillStyle='#06090d';x.fillRect(0,0,256,128);for(let i=0;i<12;i++){x.fillStyle=i<r?(r>12.2?'#36a8ff':i>7?'#ff4433':i>3?'#ffd12b':'#36e06a'):'#1c232c';x.fillRect(8+i*20.2,6,16,15)}x.textBaseline='alphabetic';x.textAlign='center';x.fillStyle='#ffd12b';x.font='900 78px "Dela Gothic One",Arial,sans-serif';x.fillText(g,128,104);x.fillStyle='#fff';x.font='700 40px Arial,sans-serif';x.fillText(v,48,82);x.font='700 17px Arial,sans-serif';x.fillText('km/h',48,106);x.fillStyle=c.drs?'#36e06a':'#33404d';x.fillRect(184,52,62,34);x.fillStyle=c.drs?'#04230d':'#8b98a5';x.font='900 22px Arial,sans-serif';x.fillText('DRS',215,77);IN.tx.needsUpdate=true}
  if(c.up<.25&&c.speed<2){flip+=.08;if(flip>1.2&&flip<1.4)tip('「復帰」で起き上がる',3000)}else flip=0}
function tick(ms){requestAnimationFrame(tick);const raw=(ms-last)/1000||0,dt=clamp(raw,.001,.05);last=ms;if(!ready)return;
  // 重いときは解像度を下げる。下げても速くならなければ（省電力の30fps制限など）元に戻す
  avg+=(raw*1000-avg)*.03;if(!qLock&&!document.hidden&&--qWait<0){qWait=150;if(qPrev){if(avg>qPrev*.86){dpr=qD;resize();qLock=true}qPrev=0}else if(avg>23){if(dpr>1.01){qPrev=avg;qD=dpr;dpr=Math.max(1,dpr-.5);resize()}else{sunL.castShadow=false;qLock=true}}}
  controls(paused?0:dt);if(pv>0&&A.src){pv-=dt;const t=3.4-pv;let j=0;while(j<RV.length-2&&t>RV[j+1][0])j++;const a=RV[j],b=RV[j+1],f=clamp((t-a[0])/(b[0]-a[0]),0,1);sound(c,FX,dt,[(a[1]+(b[1]-a[1])*f)*top(),a[2]+(b[2]-a[2])*f]);if(pv<=0){A.eg.gain.setTargetAtTime(0,AC.currentTime,.05);if(paused)setTimeout(()=>{if(paused&&pv<=0)A.out.gain.value=0},250)}}
  if(paused){renderer.render(scene,camera);return}
  acc+=dt;c.hits.length=0;const I=title?auto():inp;let n=0;while(acc>=DT&&n<14){S.step(c,I,DT);acc-=DT;n++}if(acc>DT)acc=0;
  movers(dt,ms/1000);effects(dt);particles(dt);tracks(c);pose(dt);view(dt,ms/1000);sights(dt,ms/1000,false);guideline();hud(dt);if(pv<=0)sound(c,FX,dt);const p=camera.position;terrain(p.x,p.z,3);trees.update(c.px,c.pz,1.6);mirror();renderer.render(scene,camera)}
// ===== 塩湖の見どころ =====
// 近くにあるものだけを作り、遠ざかったら片づける
const FEATS=new Map(),c2=new T.Color(),m4=new T.Matrix4(),H4=(a,b)=>S.hash(a,b,57);
const layer=o=>{o.traverse(q=>q.layers.enable(1));return o};[sunL,hemi,...RINGS,...PEAKS].forEach(o=>o.layers.enable(1));
const rough=(g,amp,fr,k)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=S.noise(x*fr+k*7.3,z*fr+y*fr*.83+k),w=S.noise(x*fr*2.3+k,y*fr*2.1-z*fr*1.7);p.setXYZ(i,x+amp*(q+.5*w),y+amp*.35*w,z+amp*(S.noise(z*fr+k*3.1,x*fr-y*fr*.71)+.5*w))}return flat(g)};
const inst=(g,mat,n)=>{const m=new T.InstancedMesh(g,mat,n);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;return m};

// --- 水面: 空と、近くのもの・自分の車が映る ---
const mirT=new T.WebGLRenderTarget(512,256,{type:T.HalfFloatType}),mirC=new T.PerspectiveCamera(),mirM=new T.Matrix4(),WY=-1.17;
const waterU={...skyU,rt:{value:mirT.texture},tm:{value:mirM},on:{value:0},tt:{value:0},car:{value:new T.Vector4()},fn:{value:700},ff:{value:7200}};
const waterMat=pink=>new T.ShaderMaterial({uniforms:{...waterU,pk:{value:pink?1:0},crack:{value:crack}},
  vertexShader:`attribute float fr;varying float vF;varying vec3 vP;varying vec4 vQ;uniform mat4 tm;void main(){vF=fr;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vQ=tm*w;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
   float D=length(mvPosition.xyz),b=min(D*D*.0004,D*.014)*1.1/D;vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-b),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`,
  fragmentShader:`varying float vF;varying vec3 vP;varying vec4 vQ;uniform sampler2D rt,crack;uniform float on,tt,pk,fn,ff;uniform vec4 car;${SKYF}
  void main(){vec3 v=vP-cameraPosition;float D=length(v);v/=D;float cd=length(vP.xz-car.xy),wk=car.z*exp(-cd*.16);
   vec2 a=vec2(N(vP.xz*.55+tt*.35),N(vP.xz*.55-tt*.30+9.))-.5,b=vec2(N(vP.xz*2.6+tt*1.3+3.),N(vP.xz*2.6-tt*1.1+17.))-.5;
   vec2 r=(a*.030+b*(.012+.34*wk))/(1.+D*.012);r+=normalize(vP.xz-car.xy+.001)*sin(cd*2.1-tt*11.)*wk*.06;
   vec3 R=reflect(v,normalize(vec3(r.x,1.,r.y)));R.y=abs(R.y);vec3 k=skyc(normalize(R));
   vec4 q=vQ;q.xy+=r*vec2(1.3,2.6)*min(D,60.)*.5;vec4 o=texture2DProj(rt,q);vec2 uv=q.xy/q.w;float ok=on*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);k=mix(k,o.rgb/max(o.a,.001),clamp(o.a,0.,1.)*ok);
   float f=.34+.66*pow(1.-clamp(-v.y,0.,1.),2.6);float ck=texture2D(crack,vP.xz*.052).r*.6+texture2D(crack,vP.xz*.0113+.37).r*.4;
   vec3 lit=mix(h,vec3(1.),.45);vec3 bed=mix(vec3(.62,.74,.76),mix(vec3(.90,.33,.42),vec3(.78,.20,.33),N(vP.xz*.013)),pk)*(.35+.75*ck)*lit;
   vec3 c1=mix(bed,k*mix(vec3(.97,.985,1.),vec3(1.,.66,.72),pk),f*mix(1.,.62,pk));
   float e=vF+.030*(N(vP.xz*.21)-.5)+.016*(N(vP.xz*.9)-.5);float cr=smoothstep(.945,.985,e);c1=mix(c1,vec3(.93,.92,.90)*lit*(.55+.5*ck),cr);
   c1=mix(c1,h,smoothstep(fn,ff,D));gl_FragColor=vec4(c1,1.);\n#include <colorspace_fragment>\n}`});
const WATER=[waterMat(0),waterMat(1)];
function lake(f,pk){const n=132,R=[0,.35,.7,.9,1],p=[],e=[],ix=[];for(let j=0;j<R.length;j++)for(let i=0;i<=n;i++){const a=i/n*6.28319,r=S.shoreR(f,a)*R[j];p.push(f.x+Math.cos(a)*r,WY,f.z+Math.sin(a)*r);e.push(R[j]);if(j&&i<n){const q=j*(n+1)+i,o=q-n-1;ix.push(o,o+1,q,o+1,q+1,q)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('fr',new T.Float32BufferAttribute(e,1));g.setIndex(ix);const m=new T.Mesh(g,WATER[pk]);m.material.side=T.DoubleSide;m.matrixAutoUpdate=false;return m}
let wetF=null;
function mirror(){ // 水面に映すための、上下を返した1枚
  let b=1e9;wetF=null;for(const o of FEATS.values())if(o.f.t==='mirror'||o.f.t==='pink'){const d=Math.hypot(o.f.x-camera.position.x,o.f.z-camera.position.z)-o.f.r;if(d<b){b=d;wetF=o.f}}
  const on=b<700&&camera.position.y>WY+.05;waterU.on.value=on?1:0;if(!on)return;
  const w=renderer.domElement,asp=w.width/w.height,tw=Math.round(Math.min(640,w.width/2)),th=Math.round(tw/asp);if(mirT.width!==tw||mirT.height!==th)mirT.setSize(tw,th);
  const P=camera.position,d=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion),u=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion);mirC.position.set(P.x,2*WY-P.y,P.z);mirC.up.set(u.x,-u.y,u.z);
  // 上下を返した向き。左右が入れ替わらないように、上向きの軸も返してから符号を戻す
  mirC.up.set(-u.x,u.y,-u.z);mirC.lookAt(P.x+d.x,2*WY-P.y-d.y,P.z+d.z);mirC.projectionMatrix.copy(camera.projectionMatrix);mirC.projectionMatrixInverse.copy(camera.projectionMatrixInverse);mirC.layers.set(1);mirC.updateMatrixWorld();mirC.matrixWorldInverse.copy(mirC.matrixWorld).invert();
  mirM.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirC.projectionMatrix).multiply(mirC.matrixWorldInverse);
  const bg=scene.background,a=renderer.getClearAlpha(),sh=renderer.shadowMap.autoUpdate;scene.background=null;renderer.setClearAlpha(0);renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(mirT);renderer.clear();renderer.render(scene,mirC);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=sh;renderer.setClearAlpha(a);scene.background=bg}

// --- 気球 ---
const BAL=[['#e8352b','#ffd12b'],['#1b8be0','#f7f8f8'],['#ff7a1a','#6a2c8f'],['#1c8f6a','#ffe27a'],['#e84f8a','#fbd3a5'],['#f7f8f8','#e8352b']].map(([a,b],k)=>{const A=col(a),Bc=col(b),pr=[];for(let i=0;i<=14;i++){const t=i/14,an=t*2.62;pr.push(new T.Vector2(Math.max(.9,Math.sin(Math.min(an,1.57))*8.4*(an>1.57?Math.cos((an-1.57)*1.28)**.85:1)),21-(1-Math.cos(Math.min(an,1.57)))*8.2-(an>1.57?(an-1.57)*9.2:0)))}pr[0].x=.01;
  const g=new T.LatheGeometry(pr,24),f=(x,y,z)=>{const s=Math.floor((Math.atan2(z,x)/6.28319+1)*12+.001);return k===1?(Math.floor(y/2.6)&1?A:Bc):k===3?((s+Math.floor(y/2.9))&1?A:Bc):k===5?(y>9&&y<15?Bc:A):s&1?A:Bc};
  return merge([[g,f],[new T.BoxGeometry(1.5,1.1,1.5),'#8a5a33',at(0,.6,0)],B(1.62,.16,1.62,'#4e3119',0,1.18,0),tube([.6,1.2,.6],[1.5,3.4,1.5],.03,'#3a3f45',4),tube([-.6,1.2,.6],[-1.5,3.4,1.5],.03,'#3a3f45',4),tube([.6,1.2,-.6],[1.5,3.4,-1.5],.03,'#3a3f45',4),tube([-.6,1.2,-.6],[-1.5,3.4,-1.5],.03,'#3a3f45',4)])});
// --- サボテン ---
const cactus=(()=>{const P=[],c=(x,y,z)=>{const s=Math.floor((Math.atan2(z,x)/6.283+1)*9);return c2.set(s&1?'#6f8a45':'#8ba25a').multiplyScalar(.8+.35*clamp(y,0,1))},rib=(r,h)=>{const g=new T.CylinderGeometry(r*.92,r,h,9,1);return g};
  P.push([rib(.085,.94),c,at(0,.47,0)],[new T.SphereGeometry(.078,9,5,0,6.283,0,1.57),'#a8b46e',at(0,.94,0)]);for(const[a,y,h,o]of[[.4,.38,.34,.17],[2.7,.48,.30,.16],[4.6,.30,.26,.15]]){const x=Math.cos(a)*o,z=Math.sin(a)*o;P.push(tube([0,y,0],[x,y+.06,z],.05,'#6f8a45',7),[rib(.055,h),c,at(x,y+.05+h/2,z)],[new T.SphereGeometry(.05,8,4,0,6.283,0,1.57),'#a8b46e',at(x,y+.05+h,z)])}return merge(P)})();
// --- フラミンゴ（立つ・飛ぶ） ---
const PK='#f2849b',PL='#f9b3bd';
const birdS=merge([[new T.SphereGeometry(.24,9,6),PK,at(0,.98,0,.18,0,0,.78,.80,1.45)],[new T.ConeGeometry(.12,.35,6),'#d85f7c',at(0,.98,-.42,-1.75,0,0)],tube([0,1.06,.28],[0,1.38,.44],.045,PL,5),tube([0,1.38,.44],[0,1.66,.34],.042,PL,5),tube([0,1.66,.34],[0,1.80,.44],.042,PL,5),[new T.SphereGeometry(.075,7,5),PL,at(0,1.81,.49,0,0,0,1,1,1.3)],[new T.ConeGeometry(.04,.19,5),'#2a2226',at(0,1.74,.63,2.4,0,0)],tube([.06,0,0],[.06,.82,.02],.018,'#e0657f',4),tube([-.05,0,.03],[-.05,.82,.0],.018,'#e0657f',4)]);
const birdF=(()=>{const w=s=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([[0,0,.24],[s*.55,0,.27],[0,0,-.20],[s*.55,0,.27],[s*.50,0,-.20],[0,0,-.20],[s*.55,0,.27],[s*1.25,0,.02],[s*.50,0,-.20]].flat(),3));g.computeVertexNormals();return g};return merge([[new T.SphereGeometry(.2,8,5),PK,at(0,0,0,0,0,0,.8,.75,1.6)],[w(1),PK],[w(-1),PK],tube([0,.03,.25],[0,.05,.95],.038,PL,5),[new T.SphereGeometry(.07,6,4),PL,at(0,.05,1.0)],[new T.ConeGeometry(.035,.2,5),'#2a2226',at(0,.02,1.15,1.7,0,0)],tube([0,-.02,-.25],[0,-.02,-1.05],.022,'#e0657f',4)])})();
const birdMat=new T.MeshLambertMaterial({vertexColors:true,emissive:col('#7a3440')}),flapU={value:0},flyMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:col('#7a3440')});flyMat.onBeforeCompile=s=>{s.uniforms.ft=flapU;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float ft;').replace('#include <begin_vertex>','vec3 transformed=vec3(position);transformed.y+=sin(ft*9.+instanceMatrix[3].x*.7)*max(0.,abs(position.x)-.1)*.62;')};
// --- 塩の山 ---
const pileG=(()=>{const g=new T.ConeGeometry(1.35,1,15,4,true);g.translate(0,.5,0);const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),r=1+.13*S.noise(p.getX(i)*3.1+3,p.getZ(i)*3.1+y*2),b=y>.97?.90:y;p.setXYZ(i,p.getX(i)*r,b,p.getZ(i)*r)}return merge([[flat(g),(x,y)=>c2.set('#ffffff').multiplyScalar(.80+.2*y)]])})();
// --- 岩の塔と門 ---
const BANDS=['#a8573a','#c97b4e','#dca876','#8f4632','#d08d5e','#b9633f'].map(col),strata=(k)=>(x,y,z)=>{const q=y/5.2+k+.5*S.noise(x/9+k,z/9),i=Math.floor(q);return c2.copy(BANDS[((i%6)+6)%6]).lerp(BANDS[(((i+1)%6)+6)%6],smooth(.7,1,q-i)).multiplyScalar(.86+.28*S.hash(Math.round(x*2),Math.round(y*2+z*3),5))};
const spire=(o,k)=>{const g=new T.CylinderGeometry(.5,1,1,11,Math.max(6,Math.round(o.h/5)),false),p=g.attributes.position,w=o.w;for(let i=0;i<p.count;i++){const y=p.getY(i)+.5,t=1+.20*S.noise(y*6+k*3,k)+.55*Math.pow(1-y,5)+.18*Math.exp(-((y-.86)**2)/.006);p.setXYZ(i,p.getX(i)*w*t,y*o.h,p.getZ(i)*w*t)}return[rough(g,w*.24,1.25/w,k),strata(k*.7),at(o.x,-1.6,o.z,0,o.a,0)]};
const gateR=(o,k)=>{const P=[];for(let i=0;i<=12;i++){const a=i/12*Math.PI;P.push(new T.Vector3(Math.cos(a)*21*(i===0||i===12?1.06:1),Math.sin(a)**.8*25-2,0))}const g=new T.TubeGeometry(new T.CatmullRomCurve3(P),30,5,10,false);const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setZ(i,p.getZ(i)*.9);if(y>18)p.setY(i,18+(y-18)*1.25)}return[rough(g,1.7,.16,k),strata(k),at(o.x,-1.4,o.z,0,o.yaw,0)]};
// --- 列車の墓場 ---
const RU=['#8a4526','#6d3520','#a65a30','#5a2f20','#934f33','#7a5a48'];
function wagon(o,k,y){const P=[],r=i=>H4(k*31+i,i+3),c=i=>RU[Math.floor(r(i)*6)],M=at(o.x,y,o.z,0,o.yaw,o.tilt),q=(w,h,d,C,X,Y,Z,a=0,b=0,e=0)=>P.push(B(w,h,d,C,X,Y,Z,a,b,e)),L=o.l,wh=z=>{for(const s of[-1,1]){P.push([new T.CylinderGeometry(.48,.48,.14,12),'#4a2a1e',at(s*.78,.42,z,0,0,Math.PI/2)]);P.push([new T.TorusGeometry(.47,.05,4,12),'#8a5a40',at(s*.86,.42,z,0,Math.PI/2,0)])}P.push(tube([-.8,.42,z],[.8,.42,z],.07,'#3a241c',5))};
  if(o.loco){q(2.0,.35,L-1,c(1),0,1.05,0);P.push([new T.CylinderGeometry(1.02,1.02,8.4,14),(x,yy,z)=>c2.set(RU[Math.floor(S.hash(Math.round(yy*.8),Math.round(x*1.5),k)*3)]),at(0,2.25,1.8,Math.PI/2)]);for(const z of[-.6,1.6,3.8])P.push([new T.CylinderGeometry(1.06,1.06,.12,14,1,true),'#4d2c20',at(0,2.25,z,Math.PI/2)]);P.push([new T.CircleGeometry(.98,14),'#2c1a15',at(0,2.25,6.02)],[new T.CylinderGeometry(.36,.27,1.3,10),c(3),at(0,3.75,4.9)],[new T.SphereGeometry(.46,9,6),c(4),at(0,3.2,2.4)]);
    for(const s of[-1,1]){q(.12,1.7,2.9,c(5),s*1.18,2.1,-3.7);q(.10,1.35,.24,c(6),s*1.18,3.5,-2.4);q(.10,1.35,.24,c(6),s*1.18,3.5,-5.0)}q(2.7,.14,3.4,c(7),0,4.22,-3.7,0,0,.03);q(2.4,1.9,.12,c(8),0,2.2,-2.3);q(2.2,1.5,2.0,c(9),0,2.0,-6.4);for(const z of[-5.6,-3.4,-.8,1.1,3.0,4.9])wh(z)}
  else{const kind=Math.floor(r(2)*3);q(2.3,.26,L-.4,c(1),0,1.05,0);for(const z of[-L/2+1.2,-L/2+2.5,L/2-2.5,L/2-1.2])wh(z);const h=kind===1?2.5:1.35;
    for(const s of[-1,1])for(let i=0;i<5;i++){const z=-L/2+.3+(i+.5)*(L-.6)/5;q(.10,h,.13,'#54301f',s*1.16,1.15+h/2,z-(L-.6)/10);if(r(20+i+s*7)<.74)q(.07,h-.1,(L-.6)/5-.12,c(30+i+s*9),s*1.14,1.15+h/2,z,0,0,(r(40+i)-.5)*.08)}
    for(const s of[-1,1])if(r(50+s)<.7)q(2.2,h-.1,.08,c(52+s),0,1.15+h/2,s*(L/2-.3));if(kind===1)for(let i=0;i<4;i++)if(r(60+i)<.7)q(2.4,.08,(L-.6)/4-.1,c(60+i),0,1.2+h,-L/2+.3+(i+.5)*(L-.6)/4,0,0,(r(70+i)-.5)*.1);if(kind===2)P.push([new T.CylinderGeometry(1.0,1.0,L-1.2,13),(x,yy)=>c2.set(RU[Math.floor(S.hash(Math.round(yy),Math.round(x*2),k)*4)]),at(0,2.2,0,Math.PI/2)],[new T.CylinderGeometry(.35,.35,.4,9),c(80),at(0,3.3,0)])}
  for(const p of P)p[2]=p[2]?M.clone().multiply(p[2]):M;return P}
// --- 塩の結晶 ---
const cryMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:150,specular:col('#ffffff'),emissive:col('#27465a')}),CR=[['#5fb6d8','#e9fbff'],['#8a7fd6','#f1ecff'],['#e07fa8','#fff0f4'],['#58c2b0','#effff9']].map(a=>a.map(col));
const crystal=(o,i,k)=>{const P=[],one=(x,z,h,w,t,u,a)=>{const M=at(x,-1.5,z,t,a,u),[lo,hi]=CR[(k+(i%5===0?1:0))%4],c=(X,Y)=>c2.copy(lo).lerp(hi,clamp(Y/h,0,1));const b=new T.CylinderGeometry(w*.82,w,h*.80,6,3,true);b.translate(0,h*.4,0);const g=new T.ConeGeometry(w*.82,h*.22,6,1,true);g.translate(0,h*.91,0);for(const q of[b,g])P.push([q,c,M])};one(o.x,o.z,o.h,o.w,o.t*.55,o.u*.55,o.a);for(let j=0;j<4;j++){const a=H4(i*9+j,k)*6.283,h=o.h*mix(.22,.55,H4(i*9+j,k+5)),d=o.w*1.25;one(o.x+Math.cos(a)*d,o.z+Math.sin(a)*d,h,o.w*.5,Math.sin(a)*.55,-Math.cos(a)*.55,a)}return P};

const gateMat=new T.MeshPhongMaterial({vertexColors:true,shininess:60,specular:col('#55504c'),emissive:col('#a02015')});
// 形は最初に数種類だけ作り、並べるときは使い回す（走行中に引っかからないように）
const rep8=(n,f)=>[...Array(n)].map((_,i)=>f(i)),O0={x:0,z:0,a:0,yaw:0,tilt:0,t:0,u:0};
const V_SP=rep8(6,i=>merge([(q=>(q[2]=at(0,0,0),q))(spire({...O0,w:17,h:80},i*5+2))])),V_AR=rep8(2,i=>merge([(q=>(q[2]=at(0,0,0),q))(gateR(O0,i*7+3))])),
  V_TR=rep8(7,i=>merge(wagon({...O0,l:i<2?15:11,loco:i<2},i*13+5,0))),V_CR=rep8(8,i=>merge(crystal({...O0,h:16,w:3.5},i%2?5:1,i>>1).map(q=>(q[2].premultiply(at(0,1.5,0)),q)))),V_RK=rep8(3,i=>merge([[rough(new T.IcosahedronGeometry(1,1),.3,1.2,i*4),'#8e5537',at(0,0,0)]])),V_RA=merge([-.78,.78].map(x=>[new T.BoxGeometry(.09,.12,270),'#7a4630',at(x,0,0)]));
const KEEP=new Set([cactus,birdS,birdF,pileG,V_RA,...BAL,...V_SP,...V_AR,...V_TR,...V_CR,...V_RK]);
// 同じ形ごとにまとめて並べる。list: [形の番号, 行列]
function many(g,shapes,mat,list){shapes.forEach((q,i)=>{const L=list.filter(l=>l[0]===i);if(!L.length)return;const m=inst(q,mat,L.length);L.forEach((l,j)=>m.setMatrixAt(j,l[1]));g.add(m)})}
const CACT=col('#7f9a52');
// --- 組み立て ---
const NAMES={mirror:'鏡の湖',island:'サボテンの島',pile:'塩の山',pink:'桃色の湖',spire:'岩の塔',train:'列車の墓場',balloon:'気球の空',dune:'塩の波',crystal:'塩の結晶'};
function makeFeat(f){const g=new T.Group(),o={f,g,up:null},add=m=>{g.add(m);return m},mesh=(P,mat=solidMat)=>{const m=add(new T.Mesh(merge(P),mat));m.castShadow=m.receiveShadow=true;return m};
  if(f.t==='mirror'){const w=lake(f,0);const G=f.gate,P=[],q=new T.TorusGeometry(34,1.25,10,64,Math.PI);P.push([q,'#e8352b']);for(const s of[-1,1])P.push([new T.CylinderGeometry(2.1,2.6,1.3,14),'#f6f3ec',at(s*34,.1,0)]);const m=mesh(P,gateMat);m.position.set(G.x,WY-.05,G.z);m.rotation.y=G.yaw;layer(g);g.add(w)}
  else if(f.t==='pink'){const w=lake(f,1),A=inst(birdS,birdMat,f.o.length),F=inst(birdF,flyMat,f.o.length);A.castShadow=F.castShadow=true;g.add(A,F);layer(g);g.add(w);const Z=new T.Matrix4().makeScale(0,0,0),st=f.o.map(()=>({t:-1}));let dirty=true;const e=new T.Euler(0,0,0,'YXZ'),Qn=new T.Quaternion(),p=new T.Vector3(),s1=new T.Vector3(1.55,1.55,1.55);
    o.up=(dt,now,d)=>{if(d>f.r+700){if(dirty){dirty=false;f.o.forEach((b,i)=>{st[i].t=-1;A.setMatrixAt(i,at(b.x,WY-.08,b.z,0,b.a,0,1.55));F.setMatrixAt(i,Z)});A.instanceMatrix.needsUpdate=F.instanceMatrix.needsUpdate=true}return}let ch=false,up=false;
      f.o.forEach((b,i)=>{const q=st[i];if(q.t<0){if(!q.set){A.setMatrixAt(i,at(b.x,WY-.08,b.z,0,b.a,0,1.55));F.setMatrixAt(i,Z);q.set=true;up=true}const l=Math.hypot(b.x-c.px,b.z-c.pz);if(!title&&l<70+c.speed*1.1&&c.speed>3){q.w=(q.w===undefined?(l*.010+H4(i,9)*.5):q.w)-dt;if(q.w<0){q.t=0;q.w=undefined;q.a=Math.atan2(b.x-c.px,b.z-c.pz)+(H4(i,4)-.5)*.9;q.x=b.x;q.z=b.z;q.y=WY+1.4;A.setMatrixAt(i,Z);up=true;dirty=true}}return}
        q.t+=dt;ch=true;const v=Math.min(19,6+q.t*5);q.a+=(H4(i,5)-.35)*.10*dt;q.x+=Math.sin(q.a)*v*dt;q.z+=Math.cos(q.a)*v*dt;q.y+=(q.t<9?3.3*Math.min(1,q.t):.2)*dt;if(q.t>48){F.setMatrixAt(i,Z);if(l0(q)>500||q.t>90){q.t=-1;q.set=false}return}e.set(-.16,q.a,Math.sin(q.t+i)*.10);F.setMatrixAt(i,m4.compose(p.set(q.x,q.y,q.z),Qn.setFromEuler(e),s1))});if(up)A.instanceMatrix.needsUpdate=true;if(up||ch)F.instanceMatrix.needsUpdate=true};const l0=q=>Math.hypot(f.x-c.px,f.z-c.pz)}
  else if(f.t==='island'){const m=inst(cactus,solidMat,f.o.length);const ax=new T.Vector3(),q1=new T.Quaternion(),q2=new T.Quaternion(),pv3=new T.Vector3(),sc=new T.Vector3();
    const setC=(q,i)=>{const k=Math.min(1,q.f||0),t=1.5*k*k;q1.setFromAxisAngle(ax.set(Math.cos(q.d||0),0,-Math.sin(q.d||0)),t);q2.setFromAxisAngle(UPV,q.a);m.setMatrixAt(i,m4.compose(pv3.set(q.x,q.y+(k?1.1*k:0),q.z),q1.multiply(q2),sc.set(q.h*.92,q.h,q.h*.92)))};f.o.forEach((q,i)=>{q.f=0;setC(q,i)});add(m);
    // 当たると倒れる
    o.up=(dt,now,d)=>{if(d>f.r+700)return;let ch=false;f.o.forEach((q,i)=>{if(q.f>0){if(q.f<1){q.f=Math.min(1,q.f+dt*(1.1+q.f*2.4));setC(q,i);ch=true;if(q.f>=1){const u=q.h*.55;for(let j=0;j<9;j++)puff(q.x+Math.sin(q.d)*u*Math.random()*1.6,q.y+1.4,q.z+Math.cos(q.d)*u*Math.random()*1.6,(Math.random()-.5)*3,1+Math.random()*1.5,(Math.random()-.5)*3,1.1,.7,2.6,PC.rock,.34,-.1)}}return}if(title)return;const x=c.px+c.R[6]*1.5-q.x,z=c.pz+c.R[8]*1.5-q.z,x2=c.px-q.x,z2=c.pz-q.z;if(Math.min(x*x+z*z,x2*x2+z2*z2)<1.5&&Math.abs(c.py-q.y-1.2)<2.5){q.f=.05;q.d=Math.atan2(c.vx,c.vz);ch=true;const v=c.speed;c.vx*=.94;c.vz*=.94;thump(clamp(.3+v/70,0,.9));shake=Math.max(shake,.45);for(let j=0;j<14;j++)puff(q.x,q.y+1.4+Math.random(),q.z,c.vx*.5+(Math.random()-.5)*6,2+Math.random()*4,c.vz*.5+(Math.random()-.5)*6,.7+Math.random()*.5,.06+Math.random()*.10,0,CACT,1,9)}});if(ch)m.instanceMatrix.needsUpdate=true};const P=[];for(let i=0;i<46;i++){const a=H4(i,f.seed)*6.283,d=Math.sqrt(H4(i,f.seed+1))*f.r*.95,x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d,y=S.base(x,z);if(y<-.6)continue;const r=mix(.5,1.5,H4(i,f.seed+2));P.push([i%3,at(x,y+r*.05,z,0,a,0,r,r*.7,r)])}many(g,V_RK,solidMat,P);layer(g)}
  else if(f.t==='pile'){const m=add(inst(pileG,new T.MeshLambertMaterial({vertexColors:true,emissive:col('#1b2028')}),f.o.length));const setM=(q,i)=>{const k=q.hit;m.setMatrixAt(i,at(q.x,-1.24,q.z,0,i,0,q.h*(1+.22*k),q.h*(1-.88*k),q.h*(1+.22*k)))};f.o.forEach((q,i)=>{q.hit=0;setM(q,i)});layer(g);
    o.up=(dt,now,d)=>{if(d>f.r+900)return;f.o.forEach((q,i)=>{if(q.hit||title)return;const dx=c.px-q.x,dz=c.pz-q.z,r=q.h*1.1+.9;if(dx*dx+dz*dz<r*r&&c.py<q.h+1){q.hit=1;setM(q,i);m.instanceMatrix.needsUpdate=true;const v=c.speed;for(let j=0;j<46;j++){const a=Math.random()*6.283,h=Math.random();puff(q.x+Math.cos(a)*q.h*.7*Math.random(),-1+h*q.h,q.z+Math.sin(a)*q.h*.7*Math.random(),c.vx*.55*Math.random()+Math.cos(a)*(2+v*.10),1.5+Math.random()*(3+v*.13),c.vz*.55*Math.random()+Math.sin(a)*(2+v*.10),j<26?1.2+Math.random()*1.5:.9+Math.random()*.6,j<26?.9:.08+Math.random()*.12,j<26?4.5+v*.04:0,PC.salt,j<26?.44:1,j<26?-.1:9)}c.vx*=.965;c.vz*=.965;thump(clamp(.25+v/90,0,.9));shake=Math.max(shake,.5)}})}}
  else if(f.t==='spire'){many(g,V_SP,solidMat,f.o.map((q,i)=>[(f.seed+i)%6,at(q.x,-1.6,q.z,0,q.a,0,q.w/17,q.h/80,q.w/17)]));many(g,V_AR,solidMat,f.arch.map((q,i)=>[i%2,at(q.x,-1.4,q.z,0,q.yaw,0)]));layer(g)}
  else if(f.t==='train'){many(g,V_TR,dbl,f.o.map((q,i)=>[q.loco?i%2:2+(f.seed+i)%5,at(q.x,-1.3,q.z,0,q.yaw,q.tilt)]));many(g,[V_RA],solidMat,[-1,0,1].map(r=>[0,at(f.x+Math.cos(f.s)*r*30,-1.17,f.z-Math.sin(f.s)*r*30,0,f.s,0)]));layer(g)}
  else if(f.t==='crystal'){many(g,V_CR,cryMat,f.o.map((q,i)=>{const k=((f.seed%4)+(i%5===0?1:0))%4;return[k*2+i%2,at(q.x,-1.5,q.z,q.t*.55,q.a,q.u*.55,q.w/3.5,q.h/16,q.w/3.5)]}));layer(g)}
  else if(f.t==='dune'){const P=[];for(let i=0;i<9;i++){const a=i/9*6.283+f.s,d=f.r*(i%3===0?.25:.66),x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d,y=S.base(x,z);P.push(tube([x,y-.3,z],[x,y+7,z],.06,'#e9edf0',5),B(2.3,1.15,.05,['#ff6a13','#1b8be0','#ffd12b'][i%3],x+1.2,y+6.3,z))}mesh(P);layer(g)}
  else if(f.t==='balloon'){const M=BAL.map(b=>{const m=inst(b,solidMat,8);m.count=0;g.add(m);return m});const at2=(b,now)=>{const u=b.y>0?1:0;return at(b.x+u*Math.sin(now*.05+b.p)*9,(b.y>0?b.y+Math.sin(now*.21+b.p)*3:-1.2),b.z+u*Math.cos(now*.043+b.p)*9,0,b.p+now*.02*u,0,b.s)};const put=now=>{for(const m of M)m.count=0;for(const b of f.o){const m=M[b.c];if(m.count<8)m.setMatrixAt(m.count++,at2(b,now))}for(const m of M)m.instanceMatrix.needsUpdate=true};put(0);o.up=(dt,now,d)=>{if(d<3200)put(now)};layer(g)}
  scene.add(g);return o}
const dropFeat=o=>{scene.remove(o.g);o.g.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.geometry&&!KEEP.has(m.geometry))m.geometry.dispose()})};
let hereF=null,featN=0;const SEE=4600,FAR={mirror:4600,pink:3200,island:4200,pile:2400,spire:5000,train:2400,balloon:4600,crystal:3000,dune:2200},frus=new T.Frustum(),sph=new T.Sphere();
// 1回に1つずつ作る。残りの数を返す
function sights(dt,now,all){const x=camera.position.x,z=camera.position.z;featN++;let left=0;camera.updateMatrixWorld();frus.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  if(x<S.SALTX+SEE&&(all||featN%6===0)){const i0=Math.floor(x/S.FC),j0=Math.floor(z/S.FC),L=[];for(let i=i0-4;i<=i0+4;i++)for(let j=j0-4;j<=j0+4;j++){const f=S.feat(i,j);if(!f||FEATS.has(f.k))continue;const d=Math.hypot(f.x-x,f.z-z);if(d<SEE)L.push([d,f])}left=L.length;if(L.length){L.sort((a,b)=>a[0]-b[0]);FEATS.set(L[0][1].k,makeFeat(L[0][1]))}}
  for(const[k,o]of FEATS){const d=Math.hypot(o.f.x-x,o.f.z-z);if(d>SEE+900){dropFeat(o);FEATS.delete(k);continue}const R=o.f.r;sph.center.set(o.f.x,o.f.t==='balloon'?90:20,o.f.z);sph.radius=R*1.25+(o.f.t==='balloon'?130:o.f.t==='spire'?90:40)+(o.f.t==='pink'&&d<2500?600:0);o.g.visible=d<FAR[o.f.t]+R&&(d<R+120||title||frus.intersectsSphere(sph));
    const n=d<R+110;if(n!==o.near){o.near=n;o.g.traverse(m=>{if(m.isMesh){if(m.userData.cs===undefined)m.userData.cs=m.castShadow;m.castShadow=n&&m.userData.cs}})}if(o.up)o.up(dt,now,d)}
  waterU.tt.value=now%1000;flapU.value=now%1000;const w=c.W.some(q=>q.t===6&&!q.air);waterU.car.value.set(c.px,c.pz,(waterU.car.value.z+((w?clamp(c.speed/22,0.05,1):0)-waterU.car.value.z)*Math.min(1,dt*4)),0);
  const f=title?null:S.featAt(c.px,c.pz),h=f&&Math.hypot(f.x-c.px,f.z-c.pz)<f.r*1.25?f:null;if(h!==hereF){hereF=h;if(h)tip(NAMES[h.t],2200)}return left}
// ===== 準備して始める =====
function prep(x,z,done){const bar=$('load').firstElementChild;let most=1;(function go(){camera.position.x=x;camera.position.z=z;const left=terrain(x,z,24)+trees.update(x,z,10)+sights(.01,0,true);most=Math.max(most,left);bar.style.width=(4+96*(1-left/most))+'%';if(left>0)return void setTimeout(go,0);ready=true;done()})()}
function boot(d){buildRoads();buildSites();ak=1330;const P=S.TRACK.P[ak];S.place(c,P);c.vx=c.R[6]*30;c.vz=c.R[8]*30;for(const w of c.W)w.w=30/S.RW;c.gear=3;
  prep(c.px,c.pz,()=>{$('load').style.visibility='hidden';for(const b of document.querySelectorAll('.go button'))b.disabled=false;bake(cfg.sound==='off'?'v12':cfg.sound);if(d&&d.x!==undefined&&!d.title){title=false;document.body.classList.remove('title');S.place(c,{x:d.x,z:d.z,yaw:d.yaw});camYaw=d.yaw;setCam(d.cam|0);ready=false;prep(c.px,c.pz,()=>{snap=true})}});requestAnimationFrame(tick)}
window.GAME={c,S,go,start,inp,FX,feats:FEATS,get cam(){return cam},set cam(v){setCam(v)},info:()=>({...renderer.info.render,nodes:nodes.size,dpr,ready}),held,cfg,apply,revs,get er(){return er},get yaw(){return yawOff},set yaw(v){yawOff=v;lookT=0},get turn(){return turn},get jt(){return jt},set jt(v){jt=v},move:MOVE,setT:(s,p)=>{tS=s;tP=p;turn=-s*LOCK;held.R=held.R||(s?{id:-9}:null);if(!s&&held.R&&held.R.id===-9)held.R=null}};
boot({});
}
