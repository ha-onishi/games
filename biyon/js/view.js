// ===== 描画・操作・音 =====
{
const T=THREE,S=SIM,{clamp,mix,smooth,mod,wrap,hash,B}=S,$=id=>document.getElementById(id),col=c=>new T.Color(c);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,2,.25,2600);scene.fog=new T.Fog(0xffffff,1,2);

// --- 画面。縦持ちのときは横向きに回して描く ---
let VW=800,VH=400,turned=false,dpr=Math.min(devicePixelRatio||1,2);const stage=$('stage');
function resize(){const w=innerWidth,h=innerHeight;turned=h>w;VW=turned?h:w;VH=turned?w:h;stage.style.width=VW+'px';stage.style.height=VH+'px';stage.style.transform=turned?`translateX(${w}px) rotate(90deg)`:'';
  renderer.setPixelRatio(dpr);renderer.setSize(VW,VH,false);camera.aspect=VW/VH;camera.updateProjectionMatrix();if(typeof restPads==='function')restPads()}
const local=e=>turned?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY];

// ===== 空と霞。空の色の式を、霞とガラスの映り込みでも使う =====
const U={uTop:{value:col('#2c86dc')},uHor:{value:col('#cdeaf6')},uSunC:{value:col('#fff0cf')},uSun:{value:new T.Vector3()},uNight:{value:0},uFar:{value:310},uClL:{value:col('#fff')},uClD:{value:col('#9cc3e2')},uT:{value:0}};
const SKY=`uniform vec3 uTop,uHor,uSunC,uSun;uniform float uNight,uFar;
vec3 skyC(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uTop,1.-exp(-y*3.1));float s=max(dot(d,uSun),0.);return c+uSunC*(.10*pow(s,5.)+.30*pow(s,60.));}
`;
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFD;\n#endif\n';
T.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFD=mvPosition.xyz*mat3(viewMatrix);\n#endif\n';
T.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFD;\n'+SKY+'#endif\n';
T.ShaderChunk.fog_fragment='#ifdef USE_FOG\nfloat fd=length(vFD)/uFar;gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(skyC(normalize(vFD)),1.)).rgb,1.-exp(-fd*fd));\n#endif\n';
let mid=0;const mat=(m,f)=>{const key='m'+(f?++mid:0);m.customProgramCacheKey=()=>key;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);if(f)f(s)};return m};

// 入道雲: たくさんの球を重ねて、光の当たり方ごと1枚の絵に焼く（赤=明るさ 緑=濃さ）
function cloudTex(){const W=2048,H=512,px=new Uint8Array(W*H*4),z=new Float32Array(W*H).fill(-1e9);let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const ball=(x,y,r,d,g)=>{for(let j=Math.max(0,Math.floor(y-r));j<Math.min(H,y+r);j++)for(let i=Math.floor(x-r);i<x+r;i++){const a=(i-x)/r,b=(j-y)/r,q=a*a+b*b;if(q>=1)continue;const n=Math.sqrt(1-q),h=d+n*r,k=j*W+mod(i,W);if(h<=z[k])continue;z[k]=h;
      const w=(Math.sin(i*.19+j*.11+r)+Math.sin(j*.23-i*.07+x))*.045,l=clamp(.5*(.44+.5*(-a*.55+b*.72+n*.42))+.5*g+w*.7,0,1);px[k*4]=l*255;px[k*4+1]=Math.min(255,(1-q)*r*46)}};
  for(let c=0;c<26;c++){const far=c<15,x=R()*W,base=far?16+R()*26:52+R()*40,w=far?50+R()*90:110+R()*170,h=far?24+R()*40:70+R()*190,n=far?40:120,d=far?0:600;
    for(let k=0;k<n;k++){const t=R()*2-1,env=(1-t*t)*(.55+.45*Math.sin(t*5+c)),yy=Math.pow(R(),1.5)*Math.max(.1,env),s=k%3?1:.45,r=(far?8:21)*(1+R())*(1.25-yy*.5)*s;ball(x+t*w*.5*(s<1?1.06:1),base+r*.5+yy*h*(s<1?1.12:1),r,d+(1-yy)*40+(s<1?r*.8:0),clamp(.30+yy*1.05-t*.28,0,1))}}
  const t=new T.DataTexture(px,W,H,T.RGBAFormat);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
const dome=new T.Mesh(new T.SphereGeometry(1800,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{...U,tC:{value:cloudTex()}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:SKY+`uniform sampler2D tC;uniform vec3 uClL,uClD;varying vec3 d;float h(float n){return fract(sin(n*91.7)*4357.3);}
  float line(float a,float n,float lo,float hi,float s){float x=a*n,i=floor(x);return lo+(hi-lo)*pow(h(i+s),2.2)*step(.15,h(i+s+3.));}
  void main(){vec3 n=normalize(d);vec3 c=skyC(n);float az=atan(n.x,n.z)/6.28318+.5,el=asin(clamp(n.y,-1.,1.));
    float v=(el+.01)/.86;vec4 k=textureLod(tC,vec2(az,clamp(v,.002,.998)),.3);
    if(v>0.&&v<1.)c=mix(c,mix(uClD,uClL,smoothstep(.18,.86,k.r)),k.g*mix(.94,.55,smoothstep(.12,0.,el)));
    c+=uSunC*smoothstep(.9992,.9996,dot(n,uSun))*(1.-uNight*.3);
    if(uNight>.1&&el>.02){vec2 g=vec2(az*900.,el*190.);vec2 i=floor(g);float r=h(i.x+i.y*137.);c+=uNight*step(.985,r)*(1.-k.g)*smoothstep(.32,.05,length(fract(g)-.5))*vec3(.8,.85,1.);}
    float a1=line(az,210.,.006,.075,0.),a2=line(az+.3,150.,.004,.045,50.);               // 遠くの街並み
    c=mix(c,mix(uHor,uTop,.20),smoothstep(a1+.0012,a1-.0012,el)*.75);c=mix(c,mix(uHor,uTop,.34),smoothstep(a2+.0012,a2-.0012,el)*.8);
    if(el<0.)c=mix(c,uHor,smoothstep(0.,-.04,el));
    gl_FragColor=linearToOutputTexel(vec4(c,1.));}`}));dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome);

const SUN=new T.Vector3(.52,.66,-.54).normalize(),hemi=new T.HemisphereLight(0xffffff,0xffffff,1.5),sun=new T.DirectionalLight(0xffffff,3);
sun.castShadow=true;{const c=sun.shadow.camera;c.left=-135;c.right=135;c.top=135;c.bottom=-135;c.near=20;c.far=760;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.35;sun.shadow.bias=-.0004}scene.add(hemi,sun,sun.target);
const TIME={day:{top:'#2480dc',hor:'#cfeaf4',sun:'#fff1d6',si:3.1,sk:'#bcdcf4',gr:'#cdb692',hi:1.75,cl:'#ffffff',cd:'#93bfe2',n:0,d:[.52,.66,-.54]},
 eve:{top:'#5a69b4',hor:'#ffc496',sun:'#ffb36e',si:3.0,sk:'#b3a8da',gr:'#c08468',hi:1.5,cl:'#ffe0bd',cd:'#c77f8f',n:.42,d:[.74,.30,.60]},
 night:{top:'#101c48',hor:'#55549a',sun:'#a9bdff',si:1.05,sk:'#6f7fc4',gr:'#54466e',hi:1.15,cl:'#7f86c4',cd:'#33376f',n:1,d:[-.45,.62,.64]}};
function setTime(k){const t=TIME[k];U.uTop.value.set(t.top);U.uHor.value.set(t.hor);U.uSunC.value.set(t.sun);U.uNight.value=t.n;U.uClL.value.set(t.cl);U.uClD.value.set(t.cd);SUN.set(...t.d).normalize();U.uSun.value.copy(SUN);sun.color.set(t.sun);sun.intensity=t.si;hemi.color.set(t.sk);hemi.groundColor.set(t.gr);hemi.intensity=t.hi}

// ===== 街。箱ひとつひとつの窓は、シェーダーで描く =====
const O={x:0,z:0};                              // 描画の原点。遠くへ行っても揺れないよう、ときどき移す
const FACADE_V=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iS;attribute float iK;varying vec3 vL,vS,vNo;flat varying vec2 vK;varying float vWy;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position*iS.xyz;vS=iS.xyz;vNo=normal;vK=vec2(iS.w,iK);vWy=(instanceMatrix*vec4(position,1.)).y;');
 s.fragmentShader=s.fragmentShader.replace('#include <fog_pars_fragment>',`#include <fog_pars_fragment>
 varying vec3 vL,vS,vNo;flat varying vec2 vK;varying float vWy;
 float fp(float x,float d,float w){x-=(1.-d)*.5;vec2 a=vec2(x-.5*w,x+.5*w);vec2 i=floor(a)*d+min(fract(a),vec2(d));return clamp((i.y-i.x)/w,0.,1.);}
 float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec3 pick(float r){return r<.25?vec3(.86,.16,.07):r<.5?vec3(.02,.42,.38):r<.75?vec3(.94,.55,.07):vec3(.08,.16,.32);}`)
 .replace('#include <color_fragment>',`#include <color_fragment>
 bool shop=vK.x>9.5;float st=floor(vK.x-(shop?10.:0.)+.5),G=0.;vec3 Gc=vec3(0.),dc=diffuseColor.rgb,vd=normalize(vFD);
 if(vNo.y<.5&&vNo.y>-.5){
  bool sx=abs(vNo.x)>.5;float u=sx?vL.z:vL.x,W=sx?vS.z:vS.x,v=vL.y;
  if(st<2.5){
   float cw=st<.5?3.3:st<1.5?4.4:2.2,fh=st<1.5?3.7:3.9,n=max(1.,floor(W/cw+.5)),cu=(u/W+.5)*n,cv=v/fh;
   float wu=max(fwidth(cu),1e-3),wv=max(fwidth(cv),1e-3),e=W*.5-abs(u);
   G=fp(cu,st<.5?.93:st<1.5?.58:.92,wu)*fp(cv-.04,st<.5?.52:st<1.5?.54:.88,wv)*smoothstep(vS.y-.7,vS.y-1.5,v)*smoothstep(.5,.9,e);
   vec2 id=vec2(floor(cu),floor(cv));float sd=vK.y*97.,r=h1(id+sd),det=clamp(1.1-max(wu,wv)*1.3,0.,1.);
   vec3 rf=skyC(normalize(reflect(vd,vNo)+vec3(0.,.06,0.)));float fr=pow(1.-abs(dot(vd,vNo)),3.);
   vec3 ins=mix(vec3(.025,.055,.085),vec3(.34,.30,.24),step(.74,r)*det)*(1.-.75*uNight);
   Gc=mix(ins,rf,clamp((st>1.5?.50:.30)+.5*fr+(r-.5)*.22*det,0.,1.));
   float on=mix(.40,step(.60,h1(id+sd+7.)),det);Gc+=uNight*on*mix(vec3(1.,.52,.18),vec3(.95,.82,.58),r)*.80;
   float sl=fp(cv+.46,.15,wv);dc=st>.5&&st<1.5?mix(dc*.96,dc*1.10+.02,sl):dc*mix(1.,.84,sl*.8);
   if(st>1.5)dc=mix(dc,vec3(.80,.84,.84),.35);
   dc*=mix(.90,1.,smoothstep(.0,.5,e));
   if(shop&&v<4.7){float cs=u/5.2,ws=max(fwidth(cs),1e-3),h=h1(vec2(floor(cs),sd+3.));G=fp(cs,.90,ws)*step(.35,v)*step(v,3.2);Gc=mix(vec3(.30,.22,.13)*(.6+.8*h),rf,.22)+uNight*vec3(1.,.66,.32)*.9;
    if(v>3.2){dc=pick(h);dc=mix(dc,vec3(.95,.90,.80),step(4.2,v));}}
  }else if(st>4.5&&st<5.5){ // 電車
   float cu=(u/W+.5)*(sx?8.:1.),w1=max(fwidth(cu),1e-3);dc=vec3(.93,.90,.83);if(v>.55&&v<1.05)dc=vec3(.90,.20,.06);
   if(v>1.7&&v<3.){G=fp(cu,sx?.74:.80,w1);Gc=mix(vec3(.05,.08,.10),skyC(reflect(vd,vNo)),.45)+uNight*vec3(1.,.86,.60)*.8;}dc*=mix(.8,1.,smoothstep(0.,.3,W*.5-abs(u)));if(v<.4)dc=vec3(.22,.24,.27);
  }else if(st<3.5){float f=fp(v/3.1+.5,.03,max(fwidth(v/3.1),1e-3));dc*=1.-.22*f;}
 }else if(vNo.y>.5&&st<2.5){ // 屋上
   vec2 q=vS.xz*.5-abs(vL.xz);float e=min(q.x,q.y);vec3 rc=mix(vec3(.50,.49,.46),vec3(.66,.62,.54),fract(vK.y*7.));
   if(vK.y>.80&&min(vS.x,vS.z)>14.)rc=mix(rc,vec3(.25,.42,.14),step(3.,e));else if(vK.y>.62)rc=vec3(.20,.40,.37);
   dc=mix(rc,mix(dc,vec3(.88,.85,.78),.5),step(e,.55));dc*=mix(.74,1.,step(e,.55)+smoothstep(.55,1.5,e));
 }else if(st>5.5){dc*=.86+.28*h1(floor(vL.xz*.45));}
 else if(st>4.5)dc=vec3(.70,.72,.72);
 dc*=mix(.66,1.,smoothstep(0.,17.,vWy));diffuseColor.rgb=dc*(1.-G);`)
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=G*Gc;')};
function pool(geo,m,n,{cast=true,recv=true,extra={}}={}){const g=geo.clone();for(const k in extra)g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(n*extra[k]),extra[k]));
  const o=new T.InstancedMesh(g,m,n);o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);o.castShadow=cast;o.receiveShadow=recv;o.frustumCulled=false;o.count=0;scene.add(o);
  return{o,M:o.instanceMatrix.array,C:o.instanceColor.array,g,n:0,max:n,done(){o.count=this.n;o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;for(const k in extra)g.attributes[k].needsUpdate=true}}}
const ubox=new T.BoxGeometry(1,1,1);ubox.translate(0,.5,0);
const bmat=mat(new T.MeshLambertMaterial(),FACADE_V);
const boxes=pool(ubox,bmat,9000,{extra:{iS:4,iK:1}}),cars5=pool(ubox,bmat,120,{extra:{iS:4,iK:1}});
const cc={},lin=c=>cc[c]||(cc[c]=col(c).toArray());
function putBox(P,b){const i=P.n;if(i>=P.max)return;P.n++;const m=i*16,M=P.M,w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0;M.fill(0,m,m+16);M[m]=w;M[m+5]=h;M[m+10]=d;M[m+12]=(b.x0+b.x1)/2-O.x;M[m+13]=b.y0;M[m+14]=(b.z0+b.z1)/2-O.z;M[m+15]=1;
  P.C.set(lin(b.c||'#fff'),i*3);P.g.attributes.iS.array.set([w,h,d,b.st+(b.shop?10:0)],i*4);P.g.attributes.iK.array[i]=b.seed||0}
// 形をまとめる道具
function merge(L){const P=[],N=[],C=[];for(const[g0,c,m]of L){let g=g0.index?g0.toNonIndexed():g0.clone();if(m)g.applyMatrix4(m);const p=g.attributes.position.array,n=g.attributes.normal.array,k=lin(c);for(let i=0;i<p.length;i++){P.push(p[i]);N.push(n[i]);C.push(k[i%3])}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g}
const at=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const vmat=mat(new T.MeshLambertMaterial({vertexColors:true}));
const struts=pool(new T.BoxGeometry(1,1,1),mat(new T.MeshLambertMaterial()),7000);
const tanks=pool(merge([[new T.CylinderGeometry(1,1,1.9,14),'#f7efe0',at(0,1.75)],[new T.CylinderGeometry(1.02,1.02,.22,14),'#12a79d',at(0,1.3)],[new T.ConeGeometry(1.12,.5,14),'#e06a45',at(0,2.95)],...[[.6,.6],[-.6,.6],[.6,-.6],[-.6,-.6]].map(([x,z])=>[new T.BoxGeometry(.14,.9,.14),'#6b7478',at(x,.4,z)])]),vmat,500);
const ico=new T.IcosahedronGeometry(1,1),trees=pool(merge([[new T.CylinderGeometry(.16,.24,2.6,5),'#8a6142',at(0,1.3)],[ico,'#5f9f3c',at(0,3.7,0,.3,0,0,1.75,1.55,1.75)],[ico,'#79b84a',at(.55,4.6,.35,1,.4,0,1.15,1.05,1.15)]]),vmat,1100);
const ctr=merge([[new T.BoxGeometry(1.75,.62,4.2),'#fff',at(0,.72)],[new T.BoxGeometry(1.5,.55,2.2),'#22303a',at(0,1.28,-.15)],[new T.BoxGeometry(1.42,.1,1.9),'#fff',at(0,1.58,-.15)],[new T.BoxGeometry(1.8,.4,.9),'#1c2226',at(0,.38,1.35)],[new T.BoxGeometry(1.8,.4,.9),'#1c2226',at(0,.38,-1.35)],[new T.BoxGeometry(1.5,.14,.06),'#fff4cf',at(0,.78,2.11)],[new T.BoxGeometry(1.5,.14,.06),'#e0301a',at(0,.78,-2.11)]]);
const autos=pool(ctr,vmat,520),ACOL=['#f6f1e6','#f6f1e6','#d9dde0','#2b3a48','#e4572e','#1fa69c','#f2b233','#5b87b8'];

// --- 看板。架空の店の名前を1枚の絵にまとめる ---
const AT=document.createElement('canvas');AT.width=AT.height=1024;const atx=new T.CanvasTexture(AT);atx.colorSpace=T.SRGBColorSpace;atx.anisotropy=4;
function paintSigns(){const x=AT.getContext('2d'),F='"Dela Gothic One","Hiragino Sans",sans-serif';x.fillStyle='#fff';x.fillRect(0,0,1024,1024);x.textAlign='center';x.textBaseline='middle';
  const H=[['びよん堂','#e8452a','#fff6e4'],['ネジ百貨店','#fff6e4','#10324a'],['ツバメ珈琲','#5b3320','#ffe2a8'],['まるしか電器','#ffc23a','#c8321a'],['カミナリ食堂','#10324a','#ffc23a'],['そらまめ製菓','#3f9a52','#fffbe8'],['くも印の糸','#12a79d','#fff'],['ゆげ温泉','#fff6e4','#e8452a']];
  H.forEach(([t,b,f],i)=>{const X=(i%4)*256,Y=Math.floor(i/4)*128;x.fillStyle=b;x.fillRect(X,Y,256,128);x.strokeStyle=f;x.lineWidth=5;x.strokeRect(X+9,Y+9,238,110);x.fillStyle=f;let z=70;x.font=`${z}px ${F}`;const w=x.measureText(t).width;z=Math.min(70,z*212/w);x.font=`${z}px ${F}`;x.fillText(t,X+128,Y+67)});
  const V=[['ラーメン','#e8452a','#fff'],['純喫茶','#5b3320','#ffe2a8'],['歯科','#fff','#1a6fb0'],['質屋','#10324a','#fff'],['歌声','#ffc23a','#10324a'],['すし','#fff6e4','#c8321a'],['写真館','#12a79d','#fff'],['くすり','#fff','#2f8f46'],['英会話','#e8452a','#ffe9a8'],['碁会所','#3a2a20','#fff6e4'],['金物店','#fff6e4','#10324a'],['うらない','#6a3f8f','#ffe2a8']];
  V.forEach(([t,b,f],i)=>{const X=i*85,Y=256,w=85,h=470;x.fillStyle=b;x.fillRect(X,Y,w,h);x.fillStyle=f;const n=t.length,z=Math.min(66,(h-40)/n*.86);x.font=`${z}px ${F}`;for(let k=0;k<n;k++){const y=Y+h*(k+.5)/n*.94+h*.03;if(t[k]==='ー'){x.save();x.translate(X+w/2,y);x.rotate(Math.PI/2);x.fillText('ー',0,0);x.restore()}else x.fillText(t[k],X+w/2,y)}x.strokeStyle=f;x.lineWidth=3;x.strokeRect(X+5,Y+5,w-10,h-10)});atx.needsUpdate=true}
paintSigns();document.fonts?.load('40px "Dela Gothic One"','びよん堂ラーメン').then(paintSigns).catch(()=>{});
const signs=pool(new T.BoxGeometry(1,1,1),mat(new T.MeshLambertMaterial({map:atx,emissiveMap:atx,emissive:0xffffff}),s=>{s.vertexShader=s.vertexShader.replace('#include <uv_pars_vertex>','#include <uv_pars_vertex>\nattribute vec4 iU;').replace('#include <uv_vertex>','#include <uv_vertex>\nvec2 q=iU.xy+(abs(normal.z)>.5?uv:vec2(.06,.5))*iU.zw;vMapUv=q;vEmissiveMapUv=q;');
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance=texture2D(emissiveMap,vEmissiveMapUv).rgb*(.10+.75*uNight);')}),1500,{extra:{iU:4}});
const uvOf=k=>k<8?[(k%4)/4,1-(Math.floor(k/4)+1)/8,.25,.125]:[(k-8)*85/1024,1-726/1024,85/1024,470/1024];

// --- 地面: 車道・歩道・横断歩道 ---
const ground=new T.Mesh(new T.PlaneGeometry(3400,3400).rotateX(-Math.PI/2),mat(new T.MeshLambertMaterial(),s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=position.xz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec2 vG;float fq(float x,float d,float w){x-=(1.-d)*.5;vec2 a=vec2(x-.5*w,x+.5*w);vec2 i=floor(a)*d+min(fract(a),vec2(d));return clamp((i.y-i.x)/w,0.,1.);}
 float bd(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}
 float marks(float a,float s,float h,float hs,float w){ // a=道の中心からの横位置 s=交差点からの距離
  float r=h-4.,out1=smoothstep(hs,hs+.1,s),m=0.;
  m+=bd(s,hs-3.3,hs-.5,w)*fq(a/1.1,.5,w/1.1)*step(abs(a),r-.4)*step(hs-4.,s);
  float ds=fq(s/9.,.5,w/9.);m+=out1*(h>15.?bd(abs(a),.16,.34,w)+bd(abs(a),7.4,7.6,w)*ds:bd(abs(a),-.1,.1,w)*ds);return m;}`)
 .replace('#include <color_fragment>',`vec2 L=floor(vG/${B}.+.5),D=vG-L*${B}.;vec2 av=step(mod(L+.01,4.),vec2(.5)),H=mix(vec2(13.),vec2(20.),av),R=H-4.,A=abs(D);float w=max(length(fwidth(vG))*.6,.02);
  float ra=max(smoothstep(R.x+w,R.x-w,A.x),smoothstep(R.y+w,R.y-w,A.y));
  float cu=max(bd(A.x,R.x,R.x+.35,w)*step(R.y,A.y),bd(A.y,R.y,R.y+.35,w)*step(R.x,A.x));
  vec2 tl=vG/1.5;float tf=clamp(1.2-w*1.2,0.,1.),ti=1.-.10*tf*(1.-fq(tl.x,.94,w/1.5)*fq(tl.y,.94,w/1.5));
  vec3 c=mix(vec3(.60,.55,.46)*ti,vec3(.145,.16,.18),ra);c=mix(c,vec3(.78,.76,.70),cu);
  float mk=step(A.x,R.x)*marks(D.x,A.y,H.x,H.y,w)*step(R.y,A.y)+step(A.y,R.y)*marks(D.y,A.x,H.y,H.x,w)*step(R.x,A.x);
  c=mix(c,vec3(.86,.85,.80),clamp(mk,0.,1.)*ra);
  diffuseColor.rgb=c*.9;`)}));ground.receiveShadow=true;ground.frustumCulled=false;scene.add(ground);

// --- 見える範囲の街を並べる ---
const RAD=8;let fk='';const qa=new T.Quaternion(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),UP=new T.Vector3(0,1,0),m4=new T.Matrix4();
function strut(P,a,b,w,c){const i=P.n;if(i>=P.max)return;P.n++;va.set(a[0]-O.x,a[1],a[2]-O.z);vb.set(b[0]-O.x,b[1],b[2]-O.z);vc.subVectors(vb,va);const l=vc.length();qa.setFromUnitVectors(UP,vc.divideScalar(l));va.add(vb).multiplyScalar(.5);m4.compose(va,qa,vb.set(w,l,w)).toArray(P.M,i*16);P.C.set(lin(c),i*3)}
function spot(P,x,y,z,sx,sy,sz,ry,c){const i=P.n;if(i>=P.max)return-1;P.n++;const M=P.M,m=i*16,C=Math.cos(ry),s=Math.sin(ry);M.fill(0,m,m+16);M[m]=C*sx;M[m+2]=-s*sx;M[m+5]=sy;M[m+8]=s*sz;M[m+10]=C*sz;M[m+12]=x-O.x;M[m+13]=y;M[m+14]=z-O.z;M[m+15]=1;if(c)P.C.set(c,i*3);return i}
function fill(px,pz,force){const ci=Math.floor(px/B),cj=Math.floor(pz/B),k=ci+','+cj;if(k===fk&&!force)return;fk=k;
  for(const P of[boxes,struts,tanks,trees,signs])P.n=0;
  for(let r=0;r<=RAD;r++)for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r||Math.hypot(i-ci,j-cj)>RAD+.5)continue;const o=S.block(i,j),D=o.D;
    for(const b of o.S)if(!b.ghost&&!(b.soft&&r>3))putBox(boxes,b);
    if(r<7||o.kind==='tower')for(const s of D.strut)if(s.w>.25||r<4)strut(struts,s.a,s.b,s.w,s.c);
    if(r<6)for(const t of D.tank)spot(tanks,t.x,t.y,t.z,t.s,t.s,t.s,t.t);
    if(r<5)for(const t of D.tree)spot(trees,t.x,t.y,t.z,t.s,t.s*(.9+.3*t.t),t.s,t.t*6.28,[.85+.3*t.t,.9+.2*t.t,.85]);
    if(r<6)for(const s of D.sign){const n=spot(signs,s.x,s.y,s.z,s.w,s.h,s.d,s.ax?Math.PI/2:0);if(n>=0)signs.g.attributes.iU.array.set(uvOf(s.k),n*4)}}
  for(const P of[boxes,struts,tanks,trees,signs])P.done()}
// 動く物: 電車と車。車は信号にあわせて、街じゅうが1区画ずつ進む
const ease=t=>t*t*(3-2*t),crawl=t=>B*(Math.floor(t/16)+ease(clamp(mod(t,16)/8,0,1)));
const dimT={};
function movers(px,pz,t){cars5.n=0;S.trains(px,pz,t,620,(i,dir,k,x,z)=>{for(let c=-2;c<=2;c++){const q=z+c*20.2;putBox(cars5,Object.assign(dimT,{x0:x-1.5,x1:x+1.5,y0:S.TY0,y1:S.TY1,z0:q-9.9,z1:q+9.9,st:5,seed:.5,c:'#fff'}))}});cars5.done();
  autos.n=0;const ci=Math.round(px/B),cj=Math.round(pz/B);
  for(let ax=0;ax<2;ax++){const q=crawl(t+(ax?8:0)),turnN=Math.floor((t+(ax?8:0))/16),c0=ax?cj:ci,s0=ax?ci:cj;
    for(let l=c0-3;l<=c0+3;l++){const wide=mod(l,4)===0;for(const off of wide?[4.2,10.6]:[4.4])for(const dir of[1,-1])for(let n=s0-4;n<=s0+3;n++)for(let m=0;m<3;m++){
      const id=(dir>0?n:-n-1)-turnN;if(hash(id*3+m,l*2+ax,(dir>0?501:502)+Math.round(off))>.44)continue;
      const f=27+m*8+2*hash(id,m,l+9),s=(id+0)*B+f+q,along=dir*s,side=l*B+(ax?-1:1)*dir*off,h=hash(id+m*17,l,503);
      spot(autos,ax?along:side,0,ax?side:along,1,h>.86?1.5:1,h>.86?1.25:1,ax?dir*Math.PI/2:dir>0?0:Math.PI,lin(ACOL[Math.floor(hash(id,l+m,504)*8)]))}}}
  autos.done()}

// ===== ロボット。左腕は青緑、右腕は朱 =====
function rbox(w,h,d,r=.06){const s=new T.Shape(),x=w/2-r,y=h/2-r,k=Math.min(r*1.2,x,y)*.9;s.moveTo(-x+k,-y);s.lineTo(x-k,-y);s.quadraticCurveTo(x,-y,x,-y+k);s.lineTo(x,y-k);s.quadraticCurveTo(x,y,x-k,y);s.lineTo(-x+k,y);s.quadraticCurveTo(-x,y,-x,y-k);s.lineTo(-x,-y+k);s.quadraticCurveTo(-x,-y,-x+k,-y);
  const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:4});g.translate(0,0,-(d-2*r)/2);return g}
const WHITE='#fbf3e2',NAVY='#21405a',DARK='#16242f',YEL='#f7b52b',COLR=['#12b5aa','#ff5a36'],HPI=Math.PI/2;
const rmat=mat(new T.MeshPhongMaterial({vertexColors:true,shininess:55,specular:col('#56606a')})),glow=mat(new T.MeshBasicMaterial({vertexColors:true}));
const mesh=(L,m=rmat)=>{const o=new T.Mesh(merge(L),m);o.castShadow=m===rmat;o.receiveShadow=m===rmat;return o};
const cap=(r,l)=>new T.CapsuleGeometry(r,l,5,14),cyl=(a,b,h,n=18)=>new T.CylinderGeometry(a,b,h,n),sph=(r,n=16)=>new T.SphereGeometry(r,n,Math.ceil(n*.7));
const robo=new T.Group(),body=new T.Group(),head=new T.Group();robo.add(body);scene.add(robo);
{ // 胴
 const L=[[rbox(.92,.74,.60,.13),WHITE,at(0,.34,0)],[rbox(.64,.34,.10,.045),YEL,at(0,.40,.305)],[cyl(.115,.115,.05),DARK,at(0,.40,.36,HPI)],[rbox(.70,.16,.50,.06),NAVY,at(0,-.06,0)],[rbox(.62,.30,.46,.10),WHITE,at(0,-.25,0)],[rbox(.20,.22,.10,.04),YEL,at(0,-.25,.215)],[cyl(.15,.18,.14),NAVY,at(0,.74,0)],[rbox(.52,.46,.24,.07),NAVY,at(0,.38,-.36)]];
 for(const k of[1,-1]){L.push([cyl(.205,.205,.17,22),COLR[k>0?0:1],at(k*.26,.46,-.56,0,0,HPI)],[cyl(.235,.235,.045,22),WHITE,at(k*.36,.46,-.56,0,0,HPI)],[cyl(.235,.235,.045,22),WHITE,at(k*.16,.46,-.56,0,0,HPI)],[cyl(.06,.06,.30),DARK,at(k*.27,.46,-.56,0,0,HPI)],[cyl(.085,.13,.20,14),DARK,at(k*.20,.10,-.44)],[sph(.21),NAVY,at(k*.53,.50,0)])}
 body.add(mesh(L),mesh([[cyl(.085,.085,.06),'#7ff3ea',at(0,.40,.362,HPI)]],glow));
 // 頭: 丸いかぶと、横長の黒い窓、縦長の目ふたつ
 head.position.set(0,.80,.02);body.add(head);
 head.add(mesh([[new T.SphereGeometry(.37,24,16),WHITE,at(0,.27,0,0,0,0,1.06,.92,1)],[rbox(.60,.27,.16,.075),DARK,at(0,.25,.30)],[rbox(.10,.20,.52,.04),YEL,at(0,.57,-.05,-.12)],[cyl(.10,.10,.12),COLR[0],at(.40,.26,0,0,0,HPI)],[cyl(.10,.10,.12),COLR[1],at(-.40,.26,0,0,0,HPI)],[cyl(.016,.022,.34,8),NAVY,at(.42,.50,-.03,-.25,0,-.12)],[sph(.045,10),COLR[0],at(.44,.68,-.07)]]),
  mesh([[cap(.036,.075),'#8ffcf2',at(.115,.255,.385)],[cap(.036,.075),'#8ffcf2',at(-.115,.255,.385)]],glow))}
const ARM=[1,-1].map((k,i)=>{const sh=new T.Group(),el=new T.Group(),no=new T.Object3D();sh.position.set(k*.60,.50,0);el.position.set(0,-.46,0);no.position.set(0,-.66,0);const c=COLR[i];
 sh.add(mesh([[sph(.20),c,at(k*.02,0,0)],[cap(.105,.22),NAVY,at(0,-.25,0)],[sph(.125,12),DARK,at(0,-.46,0)]]));
 el.add(mesh([[cyl(.165,.145,.40,18),c,at(0,-.28,0)],[cyl(.185,.185,.07,18),WHITE,at(0,-.12,0)],[cyl(.175,.175,.06,18),WHITE,at(0,-.46,0)],[cyl(.065,.10,.15,14),DARK,at(0,-.57,0)],[rbox(.09,.26,.10,.03),WHITE,at(k*.15,-.28,0)]]));sh.add(el);el.add(no);body.add(sh);return{sh,el,no,q:new T.Quaternion()}});
const LEG=[1,-1].map(k=>{const hp=new T.Group(),kn=new T.Group(),an=new T.Group();hp.position.set(k*.23,-.36,0);kn.position.set(0,-.48,0);an.position.set(0,-.50,0);
 hp.add(mesh([[sph(.15,12),DARK,at()],[cap(.125,.22),NAVY,at(0,-.24,0)]]));
 kn.add(mesh([[sph(.14,12),YEL,at(0,0,.02)],[cyl(.145,.195,.40,18),WHITE,at(0,-.26,0)],[cyl(.20,.20,.07,18),YEL,at(0,-.43,0)],[rbox(.13,.24,.10,.03),DARK,at(0,-.28,-.17)]]));
 an.add(mesh([[rbox(.28,.17,.52,.06),WHITE,at(0,-.05,.08)],[rbox(.30,.06,.55,.02),DARK,at(0,-.14,.08)]]));hp.add(kn);kn.add(an);body.add(hp);return{hp,kn,an}});
// 姿勢: [胴の前傾, 左腕x, 左腕z, 左ひじ, 右腕x, 右腕z, 右ひじ, 左もも, 左ひざ, 右もも, 右ひざ, 頭, 開脚]
const PO={idle:[0,.05,.16,-.25,.05,-.16,-.25,0,.05,0,.05,0,.06],fall:[.10,-1.1,1.25,-.5,-1.1,-1.25,-.5,.35,.9,-.55,1.0,-.15,.28],dive:[.15,.75,.35,-.1,.75,-.35,-.1,.12,.15,.28,.35,-.55,.05],tuck:[.45,-1.0,.25,-1.5,-1.0,-.25,-1.5,-1.75,2.1,-1.75,2.1,.35,.08],
 front:[-.12,.5,.75,-.5,.5,-.75,-.5,-1.15,.45,-.75,.75,.1,.10],back:[.18,.7,.65,-.3,.7,-.65,-.3,.75,1.05,.35,.55,-.3,.10],pull:[.12,-2.8,.2,0,-2.8,-.2,0,.55,.9,.85,1.1,-.25,.14],land:[.62,.2,1.05,-.4,.2,-1.05,-.4,-1.35,1.95,-.55,1.65,-.35,.22]};
const cur=PO.idle.slice(),goal=PO.idle.slice();let flip=0,flipD=0,runP=0,landT=0,jetT=0;
const rq=new T.Quaternion(),rU=new T.Vector3(0,1,0),rF=new T.Vector3(0,0,1),eu=new T.Euler(),tq=new T.Quaternion(),DOWN=new T.Vector3(0,-1,0),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),hand=[new T.Vector3(),new T.Vector3()];
function animate(r,dt){const v=r.v,sp=r.speed,sh=Math.hypot(v[0],v[2]),[a,b]=r.W,on=[a.st===2,b.st===2],any=on[0]||on[1],wall=r.wall&&r.wallA<.12&&!any&&sp>5;
  let P=PO.fall;X.set(0,0,0);let n=0;for(const w of r.W)if(w.st===2){X.x+=(w.a[0]-r.p[0])/w.d;X.y+=(w.a[1]-r.p[1])/w.d;X.z+=(w.a[2]-r.p[2])/w.d;n++}
  const fx=Math.sin(r.yaw),fz=Math.cos(r.yaw);
  if(n){X.normalize();const fw=X.x*fx+X.z*fz;P=n===2?PO.pull:null;if(!P){const t=clamp(.5+fw*1.1,0,1);for(let i=0;i<13;i++)goal[i]=mix(PO.front[i],PO.back[i],t)}rU.lerp(Y.set(X.x,Math.max(X.y,.1)+.35,X.z).normalize(),1-Math.exp(-dt*9)).normalize()}
  else if(wall){const w=r.wall;rU.lerp(Y.set(w[0],.22,w[2]).normalize(),1-Math.exp(-dt*12)).normalize();P=0}
  else{const pt=r.ground?0:clamp(Math.atan2(v[1],sh+4),-1.15,.5),lean=pt<0?pt*.75:pt*.35;Y.set(fx*Math.sin(-lean),Math.cos(lean),fz*Math.sin(-lean));rU.lerp(Y,1-Math.exp(-dt*(r.ground?14:5))).normalize();
    P=r.ground?PO.idle:v[1]<-19?PO.dive:PO.fall}
  // 走る（壁でも屋上でも）
  const rel=r.ground?Math.hypot(v[0],v[2]-r.gv):sp;
  if((r.ground&&rel>1.2||wall)&&landT<=0){runP+=dt*clamp(5+rel*.42,5,19);const s=Math.sin(runP),c=Math.cos(runP),k=clamp(rel/9,.3,1);const g=[.16+.10*k,-s*1.0*k,.14,-1.2,s*1.0*k,-.14,-1.2,-s*1.05*k-.15,.35+Math.max(0,c)*1.3*k,s*1.05*k-.15,.35+Math.max(0,-c)*1.3*k,-.12,.03];for(let i=0;i<13;i++)goal[i]=g[i]}
  else if(P)for(let i=0;i<13;i++)goal[i]=P[i];
  if(landT>0){landT-=dt;for(let i=0;i<13;i++)goal[i]=PO.land[i]}
  // 宙返り
  if(flip!==0){const s=Math.sign(flip)*Math.min(Math.abs(flip),dt*(flipD));flip-=s;if(Math.abs(flip)>.9)for(let i=0;i<13;i++)goal[i]=PO.tuck[i];if(any||r.ground||wall)flip*=Math.exp(-dt*16);if(Math.abs(flip)<.02)flip=0}
  const k=1-Math.exp(-dt*(landT>0?22:12)),t=r.time;for(let i=0;i<13;i++)cur[i]+=(goal[i]-cur[i])*k;
  if(!any&&!r.ground&&!wall&&flip===0){const w=Math.sin(t*7)*.10;cur[2]+=w*k*3;cur[5]+=w*k*3}
  // 体の向き: 頭はワイヤーの方、前は進む方
  if(wall)Z.set(v[0],v[1],v[2]);else Z.set(sh>2?v[0]:fx,n?v[1]:0,sh>2?v[2]:fz);Z.normalize();
  Y.copy(rU);Z.addScaledVector(Y,-Z.dot(Y));if(Z.lengthSq()<.02)Z.copy(rF);Z.normalize();rF.lerp(Z,1-Math.exp(-dt*12));rF.addScaledVector(Y,-rF.dot(Y)).normalize();X.crossVectors(Y,rF);m4.makeBasis(X,Y,rF);rq.setFromRotationMatrix(m4);
  robo.position.set(r.p[0]-O.x,r.p[1]+(r.ground?-.02+.30-.30:0),r.p[2]-O.z);robo.quaternion.copy(rq);
  const sink=r.ground||wall?-.02-Math.max(0,cur[8]*.16-.1)*(landT>0?1.5:.25):0;body.position.y=.05+sink;body.rotation.set(cur[0]+flip,0,0);head.rotation.set(cur[11]-cur[0]*.5,0,0);
  robo.updateMatrixWorld(true);
  for(let i=0;i<2;i++){const A=ARM[i],w=r.W[i],o=i*3+1;let fast=12;
    if(w.st){A.sh.getWorldPosition(va);vb.set(w.a[0]-O.x,w.a[1],w.a[2]-O.z).sub(va).normalize();body.getWorldQuaternion(qa).invert();vb.applyQuaternion(qa);tq.setFromUnitVectors(DOWN,vb);fast=30;A.el.rotation.x+=(0-A.el.rotation.x)*(1-Math.exp(-dt*26))}
    else{tq.setFromEuler(eu.set(cur[o],0,cur[o+1]));A.el.rotation.x+=(cur[o+2]-A.el.rotation.x)*(1-Math.exp(-dt*14))}
    A.sh.quaternion.slerp(tq,1-Math.exp(-dt*fast));
    const L=LEG[i],j=7+i*2;L.hp.rotation.set(cur[j],0,(i?-1:1)*cur[12]);L.kn.rotation.x=cur[j+1];L.an.rotation.x=r.ground||wall?clamp(-(cur[j]+cur[j+1]+cur[0]),-.7,.7):.45}
  robo.updateMatrixWorld(true);for(let i=0;i<2;i++)ARM[i].no.getWorldPosition(hand[i])}

// --- 黄色いマフラー。ひもの物理で、風になびく ---
const SN=11,sc=[...Array(SN)].map(()=>({p:new T.Vector3(),o:new T.Vector3()})),sg=new T.BufferGeometry(),sp3=new Float32Array(SN*2*3);{const ix=[];for(let i=0;i<SN-1;i++){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}sg.setIndex(ix);sg.setAttribute('position',new T.BufferAttribute(sp3,3))}
const scm=new T.Mesh(sg,mat(new T.MeshLambertMaterial({color:col('#ffc21f'),side:T.DoubleSide,emissive:col('#7a4a00'),emissiveIntensity:.5})));scm.frustumCulled=false;scm.castShadow=true;scene.add(scm);let scInit=true;
function scarf(r,dt,t){head.getWorldPosition(va);vb.set(0,0,-1).applyQuaternion(rq);va.addScaledVector(vb,.26).addScaledVector(rU,-.06);if(scInit){for(const q of sc){q.p.copy(va);q.o.copy(va)}scInit=false}
  const sp=r.speed,h=Math.min(dt,.033);sc[0].p.copy(va);
  for(let i=1;i<SN;i++){const q=sc[i];vc.subVectors(q.p,q.o).multiplyScalar(.90);q.o.copy(q.p);const w=(1+sp*.5)*h*.10,ph=t*(9+sp*.25)-i*.95;
    q.p.add(vc).add(vb.set((Math.sin(ph)*w)-.0,-9*h*h*1.6+Math.cos(ph*.83+1)*w*.8,Math.sin(ph*1.1+2)*w));q.p.x-=r.v[0]*h*.02;q.p.z-=r.v[2]*h*.02}
  for(let n=0;n<4;n++){sc[0].p.copy(va);for(let i=1;i<SN;i++){vc.subVectors(sc[i].p,sc[i-1].p);const l=vc.length()||1e-4;vc.multiplyScalar((l-.27)/l);if(i>1){sc[i-1].p.addScaledVector(vc,.4);sc[i].p.addScaledVector(vc,-.6)}else sc[i].p.sub(vc)}}
  X.set(1,0,0).applyQuaternion(rq);for(let i=0;i<SN;i++){const a=sc[Math.max(0,i-1)].p,b=sc[Math.min(SN-1,i+1)].p;vc.subVectors(b,a).normalize();vb.crossVectors(vc,rU);if(vb.lengthSq()<.05)vb.copy(X);vb.normalize().lerp(X,.35).normalize();const w=mix(.10,.21,smooth(0,2,i)),p=sc[i].p;
    sp3[i*6]=p.x+vb.x*w;sp3[i*6+1]=p.y+vb.y*w;sp3[i*6+2]=p.z+vb.z*w;sp3[i*6+3]=p.x-vb.x*w;sp3[i*6+4]=p.y-vb.y*w;sp3[i*6+5]=p.z-vb.z*w}
  sg.attributes.position.needsUpdate=true;sg.computeVertexNormals()}

// --- ワイヤー。つないだ瞬間にふるえ、離すと巻き戻る ---
const WN=25,ROPE=[0,1].map(i=>{const g=new T.BufferGeometry(),p=new Float32Array(WN*6);const ix=[];for(let k=0;k<WN-1;k++){const q=k*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}g.setIndex(ix);g.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.Mesh(g,mat(new T.MeshBasicMaterial({color:col(i?'#ff6a45':'#1fd0c3'),side:T.DoubleSide})));m.frustumCulled=false;m.visible=false;scene.add(m);
  const hk=mesh([[new T.ConeGeometry(.16,.42,10),DARK,at(0,.05,0)],[cyl(.20,.20,.10,12),COLR[i],at(0,-.16,0)]]);hk.visible=false;scene.add(hk);return{m,p,g,hk,out:0,end:new T.Vector3(),amp:0,ph:0}});
function ropes(r,dt){for(let i=0;i<2;i++){const w=r.W[i],R=ROPE[i],h=hand[i];let show=true;
   if(w.st){vb.set(w.a[0]-O.x,w.a[1],w.a[2]-O.z);if(w.st===1){vc.subVectors(vb,h);const l=vc.length();R.end.copy(h).addScaledVector(vc,Math.min(1,w.t*250/l));R.amp=1.1}else R.end.copy(vb);R.out=.22}
   else if(R.out>0){R.out-=dt;R.end.lerp(h,1-Math.exp(-dt*15));R.end.y-=dt*9;R.amp=.9}else show=false;
   R.m.visible=R.hk.visible=show;if(!show)continue;
   R.amp*=Math.exp(-dt*(w.st===2?5:.5));R.ph+=dt*46;vc.subVectors(R.end,h);const L=vc.length()||1;vc.divideScalar(L);X.crossVectors(vc,UP).normalize();Y.crossVectors(X,vc);
   const slack=w.st===2?clamp((w.L-w.d)*.35,0,4):0,amp=R.amp*Math.min(1,L*.05);
   for(let k=0;k<WN;k++){const t=k/(WN-1),env=Math.sin(t*Math.PI),s=Math.sin(t*(w.st===2?9.42:22)-R.ph)*env*amp;va.copy(h).addScaledVector(vc,L*t).addScaledVector(Y,s).addScaledVector(X,s*.5);va.y-=slack*env;
     Z.subVectors(camera.position,va);const dc=Z.length();Z.cross(vc).normalize();const wd=clamp(dc*.0021,.010,.15);R.p[k*6]=va.x+Z.x*wd;R.p[k*6+1]=va.y+Z.y*wd;R.p[k*6+2]=va.z+Z.z*wd;R.p[k*6+3]=va.x-Z.x*wd;R.p[k*6+4]=va.y-Z.y*wd;R.p[k*6+5]=va.z-Z.z*wd}
   R.g.attributes.position.needsUpdate=true;R.hk.position.copy(R.end);R.hk.quaternion.setFromUnitVectors(UP,vc);const s=clamp(camera.position.distanceTo(R.end)*.035,1,2.2);R.hk.scale.setScalar(s)}}

// ===== 煙・火花・風の筋 =====
const NP=420,pp=new Float32Array(NP*3),pc=new Float32Array(NP*4),ps=new Float32Array(NP),PV=[...Array(NP)].map(()=>({l:0,L:1,x:0,y:0,z:0,g:0,s:0,grow:0,a:0}));let pi=0;
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('color',new T.BufferAttribute(pc,4));pg.setAttribute('size',new T.BufferAttribute(ps,1));
const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:400}},vertexShader:'attribute vec4 color;attribute float size;uniform float h;varying vec4 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/-p.z,h*.7);}',
 fragmentShader:'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=c.a*(c.a>.9?step(r,1.):1.-smoothstep(.2,1.,r));if(a<.01)discard;gl_FragColor=linearToOutputTexel(vec4(c.rgb,a));}'});
const pts=new T.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
function puff(x,y,z,vx,vy,vz,life,size,grow,c,a,g){const i=pi=(pi+1)%NP,q=PV[i];q.l=q.L=life;q.x=vx;q.y=vy;q.z=vz;q.g=g;q.s=size;q.grow=grow;q.a=a;pp[i*3]=x;pp[i*3+1]=y;pp[i*3+2]=z;pc.set(c,i*4)}
function particles(dt){for(let i=0;i<NP;i++){const q=PV[i];if(q.l<=0){pc[i*4+3]=0;ps[i]=0;continue}q.l-=dt;const dr=q.g>1?1:Math.exp(-2.6*dt);q.x*=dr;q.z*=dr;q.y=q.y*dr-q.g*dt;pp[i*3]+=q.x*dt;pp[i*3+1]+=q.y*dt;pp[i*3+2]+=q.z*dt;const t=clamp(q.l/q.L,0,1);ps[i]=q.s+q.grow*(1-t);pc[i*4+3]=q.a>.9?(q.l>0?1:0):q.a*t*Math.min(1,(1-t)*9)}
  for(const k of['position','color','size'])pg.attributes[k].needsUpdate=true}
const DUST=lin('#f1e4cc'),SPK=lin('#ffd060'),FIRE=lin('#ffb52e'),SMK=lin('#ffffff'),rnd=()=>Math.random()-.5;
const WS=54,wg=new T.BufferGeometry(),wp=new Float32Array(WS*6),WV=[...Array(WS)].map(()=>new T.Vector3(1e5,0,0));wg.setAttribute('position',new T.BufferAttribute(wp,3));
const wm=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,fog:false}),wl=new T.LineSegments(wg,wm);wl.frustumCulled=false;wl.renderOrder=6;scene.add(wl);
function streaks(r){const a=smooth(27,58,r.speed)*.46;wm.opacity=a;wl.visible=a>.01;if(!wl.visible)return;va.set(r.v[0],r.v[1],r.v[2]);const s=r.speed;vb.copy(va).divideScalar(s);
  for(let i=0;i<WS;i++){const p=WV[i];vc.subVectors(p,camera.position);const f=vc.dot(vb);if(f<-4||f>75||vc.lengthSq()>6400){const n=Math.random()*6.28,d=5+Math.random()*16;X.crossVectors(vb,UP).normalize();Y.crossVectors(X,vb);p.copy(camera.position).addScaledVector(vb,20+Math.random()*50).addScaledVector(X,Math.cos(n)*d).addScaledVector(Y,Math.sin(n)*d)}
    const l=s*.045;wp[i*6]=p.x;wp[i*6+1]=p.y;wp[i*6+2]=p.z;wp[i*6+3]=p.x-vb.x*l;wp[i*6+4]=p.y-vb.y*l;wp[i*6+5]=p.z-vb.z*l}wg.attributes.position.needsUpdate=true}

// ===== 音（すべて合成） =====
let AC=null,A={},muted=false;
function audio(){if(AC){AC.resume();return}const K=window.AudioContext||window.webkitAudioContext;if(!K)return;try{AC=new K()}catch(e){return}
  const g=(v,to)=>{const n=AC.createGain();n.gain.value=v;n.connect(to);return n},f=(t,fr,q,to)=>{const n=AC.createBiquadFilter();n.type=t;n.frequency.value=fr;n.Q.value=q;n.connect(to);return n};A.mk={g,f};
  const cp=AC.createDynamicsCompressor();cp.connect(AC.destination);A.out=g(muted?0:.9,cp);
  const len=AC.sampleRate*2,b=AC.createBuffer(1,len,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;A.noise=b;
  const nz=(to,r=1)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=r;s.connect(to);s.start(0,Math.random())};
  A.wv=g(0,A.out);A.wf=f('bandpass',500,.55,A.wv);nz(A.wf);A.wh=g(0,A.out);nz(f('highpass',2600,.4,A.wh),1.2);       // 風
  A.ct=g(0,A.out);nz(f('lowpass',260,.3,A.ct),.5);                                                                    // 街のざわめき
  A.rl=g(0,A.out);A.ro=AC.createOscillator();A.ro.type='sawtooth';A.ro.frequency.value=180;A.ro.connect(f('bandpass',900,1.4,A.rl));A.ro.start(); // 巻き取り
  A.tr=g(0,A.out);nz(f('lowpass',180,.5,A.tr),.6)}
const ok=()=>AC&&!muted;
function hiss(fr0,fr1,q,v,len,when=0){if(!ok())return;const t=AC.currentTime+when,s=AC.createBufferSource(),b=AC.createBiquadFilter(),h=AC.createGain();s.buffer=A.noise;b.type='bandpass';b.Q.value=q;b.frequency.setValueAtTime(fr0,t);b.frequency.exponentialRampToValueAtTime(fr1,t+len);h.gain.setValueAtTime(.0001,t);h.gain.linearRampToValueAtTime(v,t+.008);h.gain.exponentialRampToValueAtTime(.0008,t+len);s.connect(b).connect(h).connect(A.out);s.start(t,Math.random());s.stop(t+len+.02)}
function tone(type,f0,f1,v,len,when=0){if(!ok())return;const t=AC.currentTime+when,o=AC.createOscillator(),h=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);h.gain.setValueAtTime(v,t);h.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(h).connect(A.out);o.start(t);o.stop(t+len+.02)}
// ビヨーン: 口琴のように、こもった音の明るさを揺らす
function boing(f0,v,up){if(!ok())return;const t=AC.currentTime,L=up?.62:.8,o=AC.createOscillator(),o2=AC.createOscillator(),b=AC.createBiquadFilter(),h=AC.createGain(),n=24,c=new Float32Array(n),p=new Float32Array(n);
  for(let i=0;i<n;i++){const x=i/(n-1),w=Math.exp(-2.6*x);p[i]=f0*(up?1+.55*x:1.12-.12*x)*(1+.13*w*Math.sin(x*L*2*Math.PI*11));c[i]=mix(500,1500,.5+.5*Math.sin(x*L*2*Math.PI*11))*(1+.5*w)}
  o.type='sawtooth';o2.type='triangle';o.frequency.setValueCurveAtTime(p,t,L);o2.frequency.setValueCurveAtTime(p,t,L);b.type='bandpass';b.Q.value=2.2;b.frequency.setValueCurveAtTime(c,t,L);h.gain.setValueAtTime(.0001,t);h.gain.linearRampToValueAtTime(v,t+.012);h.gain.exponentialRampToValueAtTime(.0006,t+L);
  const h2=AC.createGain();h2.gain.value=.35;o.connect(b);o2.connect(h2).connect(h);b.connect(h).connect(A.out);o.start(t);o2.start(t);o.stop(t+L);o2.stop(t+L)}
const SND={fire(i){hiss(3200,700,1.2,.34,.17);tone('square',i?880:990,220,.05,.07)},hook(i){hiss(2600,1800,5,.30,.05);tone('triangle',i?1500:1680,900,.12,.06);boing(i?92:104,.20,false)},rel(p){hiss(900,2400,.9,.10+.14*p,.22);boing(mix(130,180,p),.10+.12*p,true)},
 burst(){hiss(420,1700,.6,.55,.34);tone('sine',120,48,.45,.2)},jump(){hiss(380,1200,.7,.30,.20);tone('sine',150,60,.35,.15)},land(v){const k=clamp(v/30,.15,1);tone('sine',110,36,.75*k,.26);hiss(700,220,.7,.45*k,.18);if(k>.4)tone('triangle',420,180,.08,.08,.02)},wall(v){const k=clamp(v/30,.2,1);tone('sine',160,60,.5*k,.16);hiss(1100,400,.8,.3*k,.12)},step(k){hiss(k?1300:1100,520,1.6,.13,.05);tone('sine',170,80,.14,.05)},miss(){tone('square',300,180,.04,.06)}};
function sound(r,dt){if(!AC)return;const t=AC.currentTime,s=(p,v,k=.06)=>p.setTargetAtTime(v,t,k),x=clamp(r.speed/60,0,1.2);s(A.wv.gain,title?.05:.02+.50*x*x);s(A.wf.frequency,330+1000*x);s(A.wh.gain,title?0:.10*x*x*x);s(A.ct.gain,.16*clamp(1-r.p[1]/130,.15,1),.3);
  let q=0;for(const w of r.W)if(w.st===2)q=Math.max(q,.25+.75*clamp(I.reel+(r.W[0].st===2&&r.W[1].st===2?.8:0),0,1));s(A.rl.gain,title?0:.035*q,.03);s(A.ro.frequency,150+230*q+r.speed*2.2,.05);
  let n=1e9;S.trains(r.p[0],r.p[2],r.time,120,(i,d,k,tx,tz)=>{n=Math.min(n,Math.hypot(tx-r.p[0],12-r.p[1],Math.max(0,Math.abs(tz-r.p[2])-S.TL/2)))});s(A.tr.gain,n<120?.75*Math.pow(1-n/120,2)*(.8+.2*Math.sin(t*22)):0,.12)}

// ===== 操作 =====
const I={hold:[false,false],steer:0,reel:0,jump:false,aim:S.SPAWN.yaw},keys={},held={};let jumpQ=0;
const pad=[$('pL'),$('pR')],PK=pad.map(p=>p.querySelector('i')),TH=[{x:0,y:0},{x:0,y:0}];
function restPads(){const r=getComputedStyle($('intro')),s=Math.max(14,parseFloat(r.paddingLeft)-14||14);pad.forEach((p,i)=>{if(!held[i])p.style.transform=`translate(${i?VW-s-76:s+76}px,${VH-82}px)`})}
function zone(el,i){
  el.addEventListener('pointerdown',e=>{if(held[i])return;e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=local(e);held[i]={id:e.pointerId,x,y};
    if(i===2){lookT=0;return}TH[i].x=TH[i].y=0;I.hold[i]=true;pad[i].classList.add('on');pad[i].style.transform=`translate(${clamp(x,66,VW-66)}px,${clamp(y,70,VH-66)}px)`});
  el.addEventListener('pointermove',e=>{const h=held[i];if(!h||h.id!==e.pointerId)return;const[x,y]=local(e);
    if(i===2){cy-=(x-h.x)*.0098;cpo=clamp(cpo+(y-h.y)*.0055,-.9,1.1);h.x=x;h.y=y;lookT=0;return}
    const dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy),k=d>56?56/d:1;PK[i].style.transform=`translate(${dx*k}px,${dy*k}px)`;const dz=v=>Math.sign(v)*clamp((Math.abs(v)-7)/46,0,1);TH[i].x=-dz(dx);TH[i].y=-dz(dy)});
  const up=e=>{const h=held[i];if(!h||h.id!==e.pointerId)return;drop(i)};for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)}
function drop(i){held[i]=null;if(i===2){lookT=0;return}I.hold[i]=false;TH[i].x=TH[i].y=0;PK[i].style.transform='';pad[i].classList.remove('on');restPads()}
zone($('zL'),0);zone($('zR'),1);zone($('zM'),2);
const letGo=()=>{for(const i of[0,1,2])if(held[i])drop(i);for(const k in keys)keys[k]=false;$('jet').classList.remove('on')};
for(const n of['touchend','touchcancel'])document.addEventListener(n,e=>{if(!e.touches.length)letGo()});addEventListener('blur',letGo);
$('jet').addEventListener('pointerdown',e=>{e.preventDefault();jumpQ=.18;$('jet').classList.add('on')});for(const n of['pointerup','pointercancel','pointerleave'])$('jet').addEventListener(n,()=>$('jet').classList.remove('on'));
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('touchmove',e=>{if(!e.target.closest?.('#set'))e.preventDefault()},{passive:false});
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;if(/Arrow|Space/.test(e.code)&&!title&&!paused)e.preventDefault();if(title||paused||e.repeat)return;keys[e.code]=true;if(e.code==='Space')jumpQ=.18;if(e.code==='KeyC')nextCam()});addEventListener('keyup',e=>{keys[e.code]=false});
function controls(dt){const kx=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0),ky=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);I.hold[0]=!!held[0]||!!keys.KeyA;I.hold[1]=!!held[1]||!!keys.KeyD;
  const s=clamp(TH[0].x+TH[1].x+kx,-1,1);I.steer+=(s-I.steer)*(1-Math.exp(-dt*12));if(Math.abs(I.steer)<.01)I.steer=0;const a=Math.abs(TH[0].y)>Math.abs(TH[1].y)?TH[0].y:TH[1].y;I.reel=clamp(a+ky,-1,1);
  jumpQ-=dt;I.jump=jumpQ>0;I.aim=cy}

// ===== 状態 =====
let title=true,ready=false,paused=false,cam=0;const r=S.newBot(),P={line:0,dir:0},aims=[null,null];
const cfg={time:'day',speed:'mid',str:'mid',roll:'on',sound:'on',cam:0};
try{const v=JSON.parse(localStorage.getItem('biyon1')||'{}');if(TIME[v.time])cfg.time=v.time;if(S.SPEED[v.speed])cfg.speed=v.speed;if(S.STRETCH[v.str])cfg.str=v.str;for(const k of['roll','sound'])if(v[k]==='off')cfg[k]='off';cfg.cam=clamp(v.cam|0,0,2)}catch(e){}
const save=()=>{try{localStorage.setItem('biyon1',JSON.stringify(cfg))}catch(e){}};
function apply(){S.SET.vmax=S.SPEED[cfg.speed];S.SET.k=S.STRETCH[cfg.str];setTime(cfg.time);muted=cfg.sound==='off';if(A.out)A.out.gain.value=muted||paused?0:.9;for(const g of document.querySelectorAll('[data-set]'))for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.v===cfg[g.dataset.set])}
function tip(t,ms=3200){const e=$('tip');e.textContent=t;e.classList.add('on');clearTimeout(tip.t);tip.t=setTimeout(()=>e.classList.remove('on'),ms)}
const CAMS=['うしろ','近く','ロボの目'];function nextCam(){cam=cfg.cam=(cam+1)%3;save();tip('視点: '+CAMS[cam],1200)}
function begin(){S.place(r,S.SPAWN.p,S.SPAWN.yaw);cy=S.SPAWN.yaw;cpo=.12;snap=true;scInit=true;flip=0;landT=0;origin(true);hints()}
// 最初の数手だけ、いまやることを1つずつ出す
let hint=0;function hints(){hint=1;tip('ジャンプを押して、街へ飛びおりる',9000)}
function onEvent(e){const p=robo.position,v=r.v;
  if(e.k==='fire'){if(!title)SND.fire(e.i)}
  if(e.k==='hook'){if(!title){SND.hook(e.i);navigator.vibrate?.(12)}const x=e.a[0]-O.x,y=e.a[1],z=e.a[2]-O.z;for(let i=0;i<9;i++)puff(x+e.n[0]*.3,y+e.n[1]*.3,z+e.n[2]*.3,e.n[0]*5+rnd()*8,e.n[1]*5+rnd()*8+2,e.n[2]*5+rnd()*8,.35+Math.random()*.3,.16,0,[...SPK,1],1,16);for(let i=0;i<3;i++)puff(x,y,z,e.n[0]*2+rnd()*2,1,e.n[2]*2+rnd()*2,.6,.6,2.2,[...DUST,.5],.5,-.3);
    if(hint&&hint<3&&!title){hint=3;tip('ゆれて上がりはじめたら、離す',4200)}}
  if(e.k==='rel'){if(!title)SND.rel(e.pow);if(v[1]>11&&r.speed>21&&!flip&&!r.ground){flip=(Math.random()<.8?-1:1)*6.283*(v[1]>24&&Math.random()<.4?2:1);flipD=Math.abs(flip)/.78}
    if(hint===3&&!title){hint=4;tip('落ちてきたら、反対の親指で次のワイヤー',4200)}else if(hint===4&&!title){hint=5;setTimeout(()=>{if(!title)tip('両方押すと急加速。押したまま左右にずらすと曲がる',5200)},2600)}}
  if(e.k==='jump'||e.k==='burst'){if(!title)SND[e.k]();jetT=.22;for(let i=0;i<(e.k==='burst'?16:8);i++)puff(p.x+rnd(),p.y-1,p.z+rnd(),v[0]*.35+rnd()*6,-7-Math.random()*6,v[2]*.35+rnd()*6,.5+Math.random()*.35,.5,1.9,[...(i%3?SMK:FIRE),.6],.6,-.5);if(hint===1&&!title){hint=2;tip('右か左の親指を押しっぱなし。壁にワイヤーが刺さる',5200)}}
  if(e.k==='land'){if(!title)SND.land(e.v);if(e.v>9){landT=clamp(e.v*.012,.14,.42);shake=clamp(e.v*.02,0,.8);for(let i=0;i<14;i++){const a=i/14*6.28;puff(p.x+Math.cos(a)*.7,p.y-1,p.z+Math.sin(a)*.7,Math.cos(a)*(3+e.v*.16)+v[0]*.3,.8+Math.random(),Math.sin(a)*(3+e.v*.16)+v[2]*.3,.7,.6,2.4,[...DUST,.5],.5,-.1)}}}
  if(e.k==='wall'){if(!title)SND.wall(e.v);shake=Math.max(shake,clamp(e.v*.012,0,.4));for(let i=0;i<8;i++)puff(p.x-e.n[0],p.y-.4,p.z-e.n[2],e.n[0]*3+rnd()*5,1+rnd()*4,e.n[2]*3+rnd()*5,.6,.5,1.8,[...DUST,.5],.5,-.1)}
  if(e.k==='miss'&&!title)SND.miss()}

// ===== カメラ =====
let cy=S.SPAWN.yaw,cp=0,cpo=.12,lookT=9,snap=true,shake=0,roll=0,cd=10,lag=new T.Vector3(),latS=0;
function origin(force){if(force||Math.abs(r.p[0]-O.x)>B*10||Math.abs(r.p[2]-O.z)>B*10){const nx=Math.round(r.p[0]/(B*8))*B*8,nz=Math.round(r.p[2]/(B*8))*B*8,dx=O.x-nx,dz=O.z-nz;O.x=nx;O.z=nz;
  for(let i=0;i<NP;i++){pp[i*3]+=dx;pp[i*3+2]+=dz}for(const q of sc){q.p.x+=dx;q.p.z+=dz;q.o.x+=dx;q.o.z+=dz}for(const q of WV){q.x+=dx;q.z+=dz}for(const R of ROPE){R.end.x+=dx;R.end.z+=dz}lag.x+=dx;lag.z+=dz;fk=''}}
function view(dt,t){const v=r.v,sp=r.speed,sh=Math.hypot(v[0],v[2]);lookT+=dt;const k=q=>snap?1:1-Math.exp(-dt*q);
  // 指で見回していないときは、進む向きへゆっくり戻る
  if(lookT>.7&&!held[2]&&sh>5){const e=wrap(Math.atan2(v[0],v[2])+I.steer*.22-cy);cy+=e*(1-Math.exp(-dt*(title?3:3.4)*smooth(4,16,sh)*smooth(.7,1.5,lookT)));cpo+=(.12-cpo)*(1-Math.exp(-dt*1.6))}
  const wp=-clamp(Math.atan2(v[1],sh+7),-1.1,1.1)*(cam===2?.62:.36);cp+=((r.ground?0:wp)-cp)*k(2.7);
  const pt=clamp(cp+cpo,-1.2,1.35),fx=Math.sin(cy)*Math.cos(pt),fy=-Math.sin(pt),fz=Math.cos(cy)*Math.cos(pt);
  const lat=(r.g[0]*Math.cos(cy)-r.g[2]*Math.sin(cy));latS+=(lat-latS)*k(5);const rt=cfg.roll==='on'&&!calm?clamp(latS*.0042+I.steer*.13,-.24,.24):0;roll+=(rt-roll)*k(4);
  va.set(r.p[0]-O.x,r.p[1],r.p[2]-O.z);let fov;
  if(title){const a=.55+Math.sin(t*.13)*1.15+2.6,D=6.8;lag.lerp(va,k(9));camera.position.set(lag.x+Math.sin(a)*D,Math.max(1.5,lag.y+1.0+Math.sin(t*.21)*1.6),lag.z+Math.cos(a)*D);vb.subVectors(va,camera.position).normalize();vc.crossVectors(vb,UP).normalize();camera.up.set(0,1,0);camera.lookAt(va.x-vc.x*2.5,va.y+.1,va.z-vc.z*2.5);fov=60}
  else if(cam===2){robo.visible=false;head.getWorldPosition(vb);lag.copy(va);camera.position.copy(vb).addScaledVector(rU,.28).addScaledVector(rF,.5);camera.up.set(0,1,0);vc.set(fx,fy,fz);camera.up.applyAxisAngle(vc,-roll*1.5);camera.lookAt(vb.copy(camera.position).add(vc));fov=mix(76,98,smooth(14,62,sp))}
  else{const near=cam===1;lag.lerp(va,k(near?17:12));if(lag.distanceTo(va)>7)lag.sub(va).setLength(7).add(va);const D=near?5.4:mix(8.6,11.4,smooth(8,50,sp)),hgt=near?1.0:1.75;
    vb.copy(lag);vb.y+=hgt;let d=S.ray(vb.x+O.x,vb.y,vb.z+O.z,-fx,-fy,-fz,D+.8);d=d<0?D:Math.max(1.6,d-.7);cd=d<cd?d:cd+(d-cd)*k(3);
    camera.position.set(vb.x-fx*cd,Math.max(.5,vb.y-fy*cd),vb.z-fz*cd);camera.up.set(0,1,0);vc.set(fx,fy,fz);camera.up.applyAxisAngle(vc,-roll);camera.lookAt(vb.add(vc.multiplyScalar(8)));fov=mix(62,near?88:86,smooth(12,60,sp))}
  if(cam!==2||title)robo.visible=cd>1.9||title;scm.visible=robo.visible;
  if(!calm&&shake>.003){camera.position.x+=rnd()*shake*.5;camera.position.y+=rnd()*shake*.9}shake*=Math.exp(-dt*8);
  camera.fov+=(fov-camera.fov)*k(4);camera.updateProjectionMatrix();camera.updateMatrixWorld();snap=false;
  dome.position.copy(camera.position);ground.position.set(0,0,0);
  const g=270/2048*6;va.set(Math.round((r.p[0]-O.x+fx*40)/g)*g,Math.min(40,r.p[1]*.3),Math.round((r.p[2]-O.z+fz*40)/g)*g);sun.target.position.copy(va);sun.position.copy(va).addScaledVector(SUN,400);
  pm.uniforms.h.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360))}
// 狙いの印: 次に押したら刺さる場所
const AE=[$('aL'),$('aR')],AP=[new T.Vector3(),new T.Vector3()],AL=[0,0];let af=0;
function reticles(dt){af^=1;{const w=r.W[af];aims[af]=w.st===2?null:S.target(r,af,I.steer)}
  for(let i=0;i<2;i++){const a=aims[i],e=AE[i];let on=!!a&&!r.W[i].st&&!title;if(on){if(a.tr)a.p[2]+=a.tr.dir*S.TV*dt;va.set(a.p[0]-O.x,a.p[1],a.p[2]-O.z);if(AL[i]<=0||AP[i].distanceTo(va)>60)AP[i].copy(va);else AP[i].lerp(va,1-Math.exp(-dt*16));vb.copy(AP[i]).project(camera);if(vb.z>1||Math.abs(vb.x)>.99||Math.abs(vb.y)>.97)on=false;else{const d=AP[i].distanceTo(camera.position),s=clamp(34/d,.55,1.1);e.style.transform=`translate(${((vb.x+1)*VW/2).toFixed(1)}px,${((1-vb.y)*VH/2).toFixed(1)}px) scale(${s.toFixed(2)})`}AL[i]=1}else AL[i]=0;e.classList.toggle('on',on)}}
let hudT=0,jl='';function hud(dt){hudT-=dt;if(hudT>0)return;hudT=.08;$('spd').textContent=Math.round(r.speed*3.6);$('alt').textContent=Math.max(0,Math.round(r.p[1]-S.HR));const l=r.ground||(r.wall&&r.wallA<.2)?'ジャンプ':'噴射',q=l+r.burst;if(q!==jl){jl=q;$('jet').firstChild.textContent=l;document.querySelectorAll('#jet u i').forEach((e,i)=>e.classList.toggle('no',i>=r.burst))}}

// ===== 毎フレーム =====
const DT=1/120;let acc=0,last=0,avg=16,qWait=240,qPrev=0,qD=1,qLock=false,stepN=0;
function tick(ms){requestAnimationFrame(tick);const raw=(ms-last)/1000||0,dt=clamp(raw,.001,.05);last=ms;if(!ready)return;const t=ms/1000;
  avg+=(raw*1000-avg)*.03;if(!qLock&&!document.hidden&&--qWait<0){qWait=150;if(qPrev){if(avg>qPrev*.86){dpr=qD;resize();qLock=true}qPrev=0}else if(avg>23){if(dpr>1.01){qPrev=avg;qD=dpr;dpr=Math.max(1,dpr-.5);resize()}else{sun.castShadow=false;qLock=true}}}
  if(paused){renderer.render(scene,camera);return}
  frame(dt,t);renderer.render(scene,camera)}
function frame(dt,t){if(!title)controls(dt);acc+=dt;let n=0;while(acc>=DT&&n<7){const q=title?S.pilot(r,P):I;S.step(r,q,DT);if(r.cd>.2)jumpQ=0;acc-=DT;n++}if(acc>DT)acc=0;
  origin();for(const e of r.ev)onEvent(e);r.ev.length=0;
  const s0=Math.floor(runP/Math.PI);animate(r,dt);if(Math.floor(runP/Math.PI)!==s0&&!title)SND.step((stepN^=1));
  if(jetT>0){jetT-=dt;for(const L of LEG){L.an.getWorldPosition(va);puff(va.x,va.y,va.z,r.v[0]*.5+rnd()*2,-9,r.v[2]*.5+rnd()*2,.22,.55,.3,[...FIRE,.8],.8,0)}}
  if(r.wall&&r.wallA<.1&&r.speed>10&&Math.random()<dt*26)puff(robo.position.x-r.wall[0],robo.position.y-.5,robo.position.z-r.wall[2],r.wall[0]*2+rnd()*2,rnd()*2,r.wall[2]*2+rnd()*2,.5,.35,1.4,[...DUST,.45],.45,-.1);
  fill(r.p[0],r.p[2]);movers(r.p[0],r.p[2],r.time);view(dt,t);scarf(r,dt,t);ropes(r,dt);particles(dt);streaks(r);reticles(dt);hud(dt);sound(r,dt)}

// ===== 始める =====
const panel=v=>{paused=v;letGo();$('set').hidden=!v;if(A.out)A.out.gain.value=v||muted?0:.9};
$('cfg').addEventListener('click',()=>panel(true));$('back').addEventListener('click',()=>panel(false));$('home').addEventListener('click',()=>{panel(false);begin()});$('cam').addEventListener('click',nextCam);
for(const g of document.querySelectorAll('[data-set]'))g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cfg[g.dataset.set]=b.dataset.v;apply();save()});
function start(){audio();title=false;cam=cfg.cam;document.body.classList.remove('title');restPads();begin()}
$('go').addEventListener('click',()=>{if(ready)start()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo();if(AC)document.hidden?AC.suspend():AC.resume()});addEventListener('pointerdown',()=>{if(AC&&AC.state!=='running')AC.resume()});
addEventListener('resize',resize);addEventListener('orientationchange',()=>setTimeout(resize,200));resize();apply();
function demo(){S.place(r,[0,72,-20],0);r.ground=false;r.v=[0,2,22];cy=0;P.line=0;P.dir=0;P.side=0;P.I=null}
function boot(d){demo();origin(true);setTimeout(()=>{fill(r.p[0],r.p[2]);ready=true;const b=$('go');b.disabled=false;b.textContent='飛びに行く';
  if(d&&d.p&&!d.title){title=false;document.body.classList.remove('title');cam=cfg.cam;S.place(r,d.p,d.yaw);r.ground=false;r.v=d.v;cy=d.yaw;snap=true;origin(true);restPads()}requestAnimationFrame(tick)},30)}
window.GAME={r,S,I,P,cfg,apply,start,frame,panel,keys,render:()=>renderer.render(scene,camera),get cam(){return cam},set cam(v){cam=v;snap=true},set cy(v){cy=v;lookT=0},get cy(){return cy},stop(){ready=false},shot(){snap=true},boxes,struts,trees,signs,autos,info:()=>({...renderer.info.render,dpr,n:[boxes.n,struts.n,tanks.n,trees.n,signs.n,autos.n]})};
boot({});
}
