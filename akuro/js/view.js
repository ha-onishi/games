{
const S=SIM,{clamp,mix,smooth}=S,T=THREE,$=i=>document.getElementById(i),stage=$('stage');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const col=h=>new T.Color(h);

// ===== 画面: 縦持ちのスマホでは、舞台ごと90度回して横画面にする =====
let VW=1,VH=1,rot=false;
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
let dpr=Math.min(devicePixelRatio||1,2);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,2,.1,3200);
const HORIZON=col('#ecd2a6');
scene.fog=new T.Fog(HORIZON,140,1050);scene.background=HORIZON;
function resize(){const w=innerWidth,h=innerHeight;rot=h>w*1.05&&matchMedia('(pointer:coarse)').matches;
  VW=rot?h:w;VH=rot?w:h;stage.style.width=VW+'px';stage.style.height=VH+'px';stage.style.transform=rot?`translateX(${w}px) rotate(90deg)`:'';
  renderer.setPixelRatio(dpr);renderer.setSize(VW,VH,false);camera.aspect=VW/VH;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
const local=e=>rot?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY];

// ===== 光と空 =====
const SUN=new T.Vector3(-.62,.50,.60).normalize();
scene.add(new T.HemisphereLight(col('#cfe2f0'),col('#b98a5c'),1.6));
const sun=new T.DirectionalLight(col('#ffe2b0'),2.3);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
{const c=sun.shadow.camera;c.left=c.bottom=-24;c.right=c.top=24;c.near=10;c.far=150;sun.shadow.bias=-.0006;sun.shadow.normalBias=.05}
scene.add(sun,sun.target);
const sky=new T.Group();scene.add(sky);
{const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:SUN},h:{value:HORIZON},t:{value:col('#3d86b8')},m:{value:col('#a9cdd6')}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 s,h,t,m;
  float H(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(h,m,smoothstep(.0,.20,y));c=mix(c,t,smoothstep(.12,.75,y));
  float g=max(dot(n,s),0.);c+=vec3(1.,.72,.36)*(.34*pow(g,9.)+.5*pow(g,160.));
  if(n.y>.02){vec2 p=n.xz/(n.y+.16)*1.5;float q=N(p*vec2(1.1,2.6))*.5+N(p*vec2(2.5,5.1)+4.)*.3+N(p*vec2(5.,11.)+9.)*.2;c=mix(c,vec3(1.,.95,.86),smoothstep(.52,.80,q)*.72*smoothstep(.02,.16,n.y));}
  gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
 const d=new T.Mesh(new T.SphereGeometry(2600,32,20),m);d.renderOrder=-10;d.frustumCulled=false;sky.add(d);
 // 遠くの山なみ（奥ほど淡い）
 [[2300,.145,'#b9c3bd',5,3],[1900,.095,'#a8a98f',9,8]].forEach(([r,a,c,f,o],k)=>{const n=220,p=[],ix=[];
  for(let i=0;i<=n;i++){const t=i/n*6.28318,x=Math.cos(t),z=Math.sin(t);let h=.5+.9*S.noise(x*f+o,z*f+o)+.45*S.noise(x*f*2.7+o,z*f*2.7)+.18*S.noise(x*f*8,z*f*8+o);h=Math.max(.06,h);
   p.push(x*r,-160,z*r,x*r,r*a*h,z*r);if(i<n){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);
  const me=new T.Mesh(g,new T.MeshBasicMaterial({color:col(c),fog:false,side:T.DoubleSide,depthWrite:false}));me.renderOrder=-9+k;me.frustumCulled=false;sky.add(me)})}

// ===== 地面: 近いほど細かい網目（四分木） =====
const grain=(()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,n,n);
  for(let i=0;i<5200;i++){const v=S.hash(i,1,7),x=S.hash(i,2,7)*n,y=S.hash(i,3,7)*n,r=.6+S.hash(i,4,7)**3*4.2,l=v>.5?150+v*80:40+v*130;
   g.fillStyle=`rgba(${l},${l},${l},.42)`;for(const ox of[0,-n,n])for(const oy of[0,-n,n]){if(x+ox<-6||x+ox>n+6||y+oy<-6||y+oy>n+6)continue;g.beginPath();g.ellipse(x+ox,y+oy,r,r*.72,v*6,0,7);g.fill()}}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t})();
const groundMat=new T.MeshLambertMaterial({vertexColors:true});
groundMat.onBeforeCompile=s=>{s.uniforms.grain={value:grain};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;uniform sampler2D grain;')
   .replace('#include <color_fragment>','#include <color_fragment>\nfloat gr=texture2D(grain,vW*.42).r*.55+texture2D(grain,vW*.083+.3).r*.45;diffuseColor.rgb*=.30+1.40*gr;')};
const C={g1:col('#c19a45'),g2:col('#8f8a3c'),g3:col('#d8b25c'),soil:col('#8a5b3a'),road:col('#c79566'),road2:col('#a06f48'),rock:col('#a3917e'),rock2:col('#7f7468'),mud:col('#5b3c28'),loose:col('#9a7450'),slab:col('#c4bbae'),path:col('#d9ad74'),riser:col('#4a3a30')};
const NC=32,NV=NC+1,hg=new Float32Array((NC+3)*(NC+3)),tmpC=new T.Color();
const gIdx=(()=>{const a=[];for(let j=0;j<NC;j++)for(let i=0;i<NC;i++){const p=j*NV+i;a.push(p,p+NV,p+1,p+1,p+NV,p+NV+1)}
  let b=NV*NV;const side=(f,flip)=>{for(let i=0;i<NC;i++){const p=f(i),q=f(i+1),r=b+i,s=b+i+1;flip?a.push(p,r,q,q,r,s):a.push(p,q,r,q,s,r)}b+=NV};
  side(i=>i,false);side(i=>NC*NV+i,true);side(i=>i*NV,true);side(i=>i*NV+NC,false);return new T.BufferAttribute(new Uint16Array(a),1)})();
function paint(x,z,slope,out){const G=S.G,v=S.noise(x/33+9,z/33),u=S.noise(x/6.3,z/6.3+2);
  out.copy(C.g1).lerp(v>0?C.g3:C.g2,clamp(Math.abs(v)*2.1,0,1)).lerp(C.soil,clamp((slope-.26)*3.2,0,.85));
  if(G.rock>0)out.lerp(tmpC.copy(C.rock).lerp(C.rock2,clamp(.5+u*1.2,0,1)),G.rock*.88);
  if(G.loose>0)out.lerp(tmpC.copy(C.loose).multiplyScalar(1+.25*u),G.loose*.85);if(G.slab>0)out.lerp(tmpC.copy(C.slab).multiplyScalar(1+.10*u),G.slab*.9);
  const n=G.rock>.9&&G.d<7.5?S.stepAt(x,z):-1;
  if(n>=0){ // 岩登り: 段の側面は濃く。踏み跡はすき間を通る（上の段ほど薄れる）
    const k=S.kindOf(n),q=z-n*S.SL-S.LAND;if((k===1||k===4)&&q>-2&&q<22.5){const e=Math.abs(x-S.lineX(z)-S.trailX(n,z));out.lerp(tmpC.copy(C.path),clamp(1.5-e*1.15,0,1)*.62*clamp(1-n/15,.12,1))}
    out.lerp(C.riser,clamp((slope-.78)*2.2,0,.78))}
  if(G.road>0&&S.inA(x,z)&&G.d<7){const k=S.obAt(z);tmpC.copy(C.road).lerp(C.road2,clamp(.30+u*.7,0,1));if(G.loose>0)tmpC.lerp(C.slab,G.loose*.55);if(G.rock>0)tmpC.lerp(C.rock,G.rock*.55);tmpC.lerp(C.riser,clamp((slope-.30)*1.25,0,.72));out.lerp(tmpC,G.road);if(k>=0){const e=Math.min(S.obV,S.OL-S.obV);if(e<.16&&G.d<4.4)out.lerp(C.path,.55)}}
  else if(G.road>0){tmpC.copy(C.road).lerp(C.road2,clamp(.38+u*.9,0,1));
   if(G.plaza<.5){const r=Math.abs(G.d-.85);if(r<.45)tmpC.lerp(C.road2,.5*(1-r/.45));if(G.d<.34&&G.rock<.3)tmpC.lerp(C.g2,.42)}
   if(G.mud>0)tmpC.lerp(C.mud,G.mud*.82);if(G.rock>0)tmpC.lerp(C.rock,G.rock*.6);out.lerp(tmpC,G.road)}
  out.multiplyScalar(1+.16*u)}
function buildGeo(x0,z0,size){const s=size/NC,W=NC+3,n=NV*NV+4*NV,P=new Float32Array(n*3),Nn=new Float32Array(n*3),Co=new Float32Array(n*3),meta=[];
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){const k=j*W+i;hg[k]=S.ground(x0+(i-1)*s,z0+(j-1)*s);if(i&&j&&i<W-1&&j<W-1){const G=S.G;meta.push(G.d,G.road,G.rock,G.plaza,G.mud,G.loose,G.slab)}}
  const G=S.G;let lo=1e9,hi=-1e9;
  for(let j=0;j<NV;j++)for(let i=0;i<NV;i++){const k=(j+1)*W+i+1,p=j*NV+i,h=hg[k],a=(hg[k-1]-hg[k+1])/(2*s),b=(hg[k-W]-hg[k+W])/(2*s),l=1/Math.hypot(a,1,b);
   P[p*3]=i*s;P[p*3+1]=h;P[p*3+2]=j*s;Nn[p*3]=a*l;Nn[p*3+1]=l;Nn[p*3+2]=b*l;lo=Math.min(lo,h);hi=Math.max(hi,h);
   const M=p*7;G.d=meta[M];G.road=meta[M+1];G.rock=meta[M+2];G.plaza=meta[M+3];G.mud=meta[M+4];G.loose=meta[M+5];G.slab=meta[M+6];paint(x0+i*s,z0+j*s,Math.hypot(a,b),col0);
   if(s<=1)col0.multiplyScalar(clamp(1-(hg[k-1]+hg[k+1]+hg[k-W]+hg[k+W]-4*h)/(s*s)*.075,.66,1.16)); /* くぼみは暗く、出っぱりは明るく */
   Co[p*3]=col0.r;Co[p*3+1]=col0.g;Co[p*3+2]=col0.b}
  let b=NV*NV;const dp=.25+size*(size>32?.09:.035),ed=f=>{for(let i=0;i<NV;i++,b++){const p=f(i);for(let c=0;c<3;c++){P[b*3+c]=P[p*3+c];Nn[b*3+c]=Nn[p*3+c];Co[b*3+c]=Co[p*3+c]}P[b*3+1]-=dp}};
  ed(i=>i);ed(i=>NC*NV+i);ed(i=>i*NV);ed(i=>i*NV+NC);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(Nn,3));g.setAttribute('color',new T.BufferAttribute(Co,3));g.setIndex(gIdx);
  g.boundingSphere=new T.Sphere(new T.Vector3(size/2,(lo+hi)/2,size/2),Math.hypot(size*.71,(hi-lo)/2+dp));return g}
const col0=new T.Color(),ROOT=512,nodes=new Map();let frame=0,queue=[];
function node(x,z,size){const k=x+','+z+','+size;let n=nodes.get(k);if(!n){n={x,z,size,mesh:null,used:0,k};nodes.set(k,n)}return n}
function ensure(n,d){n.used=frame;if(n.mesh)return true;queue.push([d-n.size*2,n]);return false}
function dist(n,x,z){return Math.hypot(Math.max(n.x-x,0,x-n.x-n.size),Math.max(n.z-z,0,z-n.z-n.size))}
const show=[];
function walk(n,x,z){const d=dist(n,x,z),ok=ensure(n,d);if(!ok)return;
  if(n.size>8&&d<n.size*1.15){const h=n.size/2,k=[node(n.x,n.z,h),node(n.x+h,n.z,h),node(n.x,n.z+h,h),node(n.x+h,n.z+h,h)];let all=true;for(const c of k)if(!ensure(c,dist(c,x,z)))all=false;
   if(all){for(const c of k)walk(c,x,z);return}}
  show.push(n)}
function terrain(x,z,budget){frame++;queue=[];show.length=0;const R=1050;
  for(let i=Math.floor((x-R)/ROOT);i<=Math.floor((x+R)/ROOT);i++)for(let j=Math.floor((z-R)/ROOT);j<=Math.floor((z+R)/ROOT);j++)walk(node(i*ROOT,j*ROOT,ROOT),x,z);
  for(const n of nodes.values())if(n.mesh)n.mesh.visible=false;for(const n of show)n.mesh.visible=true;
  if(queue.length){queue.sort((a,b)=>a[0]-b[0]);const t=performance.now();for(const[,n]of queue){n.mesh=new T.Mesh(buildGeo(n.x,n.z,n.size),groundMat);n.mesh.position.set(n.x,0,n.z);n.mesh.receiveShadow=true;n.mesh.visible=false;n.mesh.matrixAutoUpdate=false;n.mesh.updateMatrix();scene.add(n.mesh);if(performance.now()-t>budget)break}}
  if(frame%90===0)for(const[k,n]of nodes)if(frame-n.used>240){if(n.mesh){scene.remove(n.mesh);n.mesh.geometry.dispose()}nodes.delete(k)}
  return queue.length}

// ===== 形をまとめる小道具 =====
function merge(parts){let n=0;const L=parts.map(([g,c,m])=>{let q=g.index?g.toNonIndexed():g.clone();if(m)q.applyMatrix4(m);n+=q.attributes.position.count;return[q,col(c)]});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3);let o=0;
  for(const[q,c]of L){P.set(q.attributes.position.array,o*3);N.set(q.attributes.normal.array,o*3);for(let i=0;i<q.attributes.position.count;i++){K[(o+i)*3]=c.r;K[(o+i)*3+1]=c.g;K[(o+i)*3+2]=c.b}o+=q.attributes.position.count}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(K,3));return g}
const at=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const flat=g=>{g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g};

// ===== 散らばるもの: 岩・木・草 =====
const shrink=(m,a,b)=>{m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  {float q=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,cameraPosition.xz);transformed*=1.-smoothstep(${a.toFixed(1)},${b.toFixed(1)},q);}`)};return m};
class Scatter{ // 升目ごとに作り置きし、動いたら並べ直す
  constructor(tile,rad,kinds,gen){Object.assign(this,{tile,rad,gen,map:new Map(),key:'',dirty:false});
    this.m=kinds.map(([g,mat,max,cast])=>{const i=new T.InstancedMesh(g,mat,max);i.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3);i.count=0;i.frustumCulled=false;i.castShadow=cast;i.receiveShadow=true;i.max=max;scene.add(i);return i})}
  update(x,z,budget){const t=this.tile,cx=Math.floor(x/t),cz=Math.floor(z/t),r=Math.ceil(this.rad/t),k=cx+','+cz;
    if(k!==this.key){this.key=k;this.want=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(Math.hypot(i,j)*t<=this.rad+t*.5)this.want.push([cx+i,cz+j,Math.hypot(i,j)]);this.want.sort((a,b)=>a[2]-b[2]);this.dirty=true;
      if(this.map.size>this.want.length*3){const keep=new Set(this.want.map(w=>w[0]+','+w[1]));for(const q of this.map.keys())if(!keep.has(q))this.map.delete(q)}}
    if(!this.dirty)return 0;const s=performance.now();let miss=0;
    for(const w of this.want){const q=w[0]+','+w[1];if(this.map.has(q))continue;if(performance.now()-s>budget){miss++;continue}
      const L=this.m.map(()=>[[],[]]);this.gen(w[0]*t,w[1]*t,t,(kind,mat,c)=>{L[kind][0].push(...mat);L[kind][1].push(c[0],c[1],c[2])});this.map.set(q,L.map(l=>[new Float32Array(l[0]),new Float32Array(l[1])]))}
    if(miss)return miss;this.dirty=false;
    this.m.forEach((im,i)=>{let n=0;for(const w of this.want){const d=this.map.get(w[0]+','+w[1])[i],c=d[1].length/3;if(n+c>im.max)break;im.instanceMatrix.array.set(d[0],n*16);im.instanceColor.array.set(d[1],n*3);n+=c}
      im.count=n;im.instanceMatrix.needsUpdate=im.instanceColor.needsUpdate=true});return 0}}
const rockGeo=S.TILT.map((t,k)=>{const rs=[0,.34,.62,.82,.94,1,1.05],n=11,p=[],ix=[];
  rs.forEach((r,i)=>{for(let j=0;j<n;j++){const a=(j+(i%2)*.5+(S.hash(i,j,k)-.5)*.5)/n*6.2832,u=Math.cos(a)*r,v=Math.sin(a)*r;p.push(u,i===6?-.9:S.shape(u,v,t),v)}});
  for(let i=0;i<rs.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;ix.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);return flat(g)});
const rockMat=new T.MeshLambertMaterial(),rockMat2=shrink(new T.MeshLambertMaterial(),46,58);
const rkTone=o=>{const v=.50+.30*o.tone;return o.loose?[v*.86,v*.62,v*.43]:[v*.98,v*.82,v*.68]};
const rkMat=o=>[o.c*o.a,(o.c*o.gx+o.s*o.gz)*o.a,o.s*o.a,0, 0,o.H,0,0, -o.s*o.b,(o.c*o.gz-o.s*o.gx)*o.b,o.c*o.b,0, o.x,o.y,o.z,1];
const inTile=(o,x,z,t)=>o.x>=x&&o.x<x+t&&o.z>=z&&o.z<z+t;
const small=new Scatter(10,56,rockGeo.map(g=>[g,rockMat2,1400,true]),(x,z,t,put)=>S.rocksIn(x-1,z-1,x+t+1,z+t+1,false,o=>{if(inTile(o,x,z,t))put(o.t,rkMat(o),rkTone(o))}));
const large=new Scatter(40,300,rockGeo.map(g=>[g,rockMat,900,true]),(x,z,t,put)=>S.rocksIn(x-4,z-4,x+t+4,z+t+4,true,o=>{if(inTile(o,x,z,t))put(o.t,rkMat(o),rkTone(o))}));
const logG=(()=>{const a=merge([[new T.CylinderGeometry(1,1,2,10,1,true),'#6b4a34'],[new T.CircleGeometry(1,10),'#d9b07a',at(0,1,0,-Math.PI/2)],[new T.CircleGeometry(1,10),'#d9b07a',at(0,-1,0,Math.PI/2)]]);return flat(a)})();
const logs=new Scatter(24,130,[[logG,new T.MeshLambertMaterial({vertexColors:true}),420,true]],(x,z,t,put)=>S.logsIn(x-1,z-1,x+t+1,z+t+1,o=>{if(!inTile(o,x,z,t))return;const v=.75+.4*o.tone;put(0,[-o.uz*o.r,0,o.ux*o.r,0, o.ux*o.L,(o.y1-o.y0)/2,o.uz*o.L,0, 0,o.r,0,0, o.x,(o.y0+o.y1)/2,o.z,1],[v,v,v])}));
const pudG=new T.CircleGeometry(1,18);pudG.rotateX(-Math.PI/2);
const isPud=(i,j)=>{const o=S.hole(i,j);if(!o||!o.wet)return null;if(o.lv===undefined){S.ground(o.x,o.z);const G=S.G;o.lv=G.road>.7&&G.plaza<.05&&G.rock<.2?G.h+o.d*.45:null}return o.lv===null?null:o};
const pud=new Scatter(S.CH*3,95,[[pudG,new T.MeshPhongMaterial({color:col('#8fb0b8'),transparent:true,opacity:.66,shininess:160,specular:col('#fff0cf'),depthWrite:false}),900,false]],(x,z,t,put)=>{const a=Math.round(x/S.CH),b=Math.round(z/S.CH);for(let i=0;i<3;i++)for(let j=0;j<3;j++){const o=isPud(a+i,b+j);if(o){const r=o.r*.80;put(0,[r,0,0,0,0,1,0,0,0,0,r,0,o.x,o.lv,o.z,1],[1,1,1])}}});
const cone=(r,h,y,c,k,n=7)=>{const g=new T.ConeGeometry(r,h,n,1,true),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<0){const q=.84+.34*S.hash(i%n,k,77);p.setX(i,p.getX(i)*q);p.setZ(i,p.getZ(i)*q);p.setY(i,p.getY(i)-.14*h*S.hash(i%n,k,78))}return[flat(g),c,at(0,y,0,0,k*1.3,0)]};
const trunk=c=>[flat(new T.CylinderGeometry(.09,.20,2.2,5)),c,at(0,.9,0)];
const cedar=merge([trunk('#4d3626'),cone(1.75,2.7,2.5,'#22402f',1),cone(1.42,2.5,4.0,'#2a4d36',2),cone(1.05,2.3,5.5,'#33593c',3),cone(.64,2.0,6.9,'#3f6742',4)]);
const larch=merge([trunk('#5b4230'),cone(1.5,2.5,2.9,'#b87420',5),cone(1.25,2.4,4.3,'#cf8a25',6),cone(.95,2.2,5.7,'#dd9e33',7),cone(.56,1.9,7.0,'#e8b54b',8)]);
const treeMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
// カメラのすぐ前の木は網目状に透かして、車を隠さない
treeMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat nr=length(vViewPosition);if(nr<7.5&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25))+.125)>nr/7.5-.25)discard;')};
const trees=new Scatter(44,340,[[cedar,treeMat,2600,true],[larch,treeMat,2600,true]],(x,z,t,put)=>S.treesIn(x-4,z-4,x+t+4,z+t+4,o=>{if(!inTile(o,x,z,t))return;const c=Math.cos(o.rot)*o.s,s=Math.sin(o.rot)*o.s,h=o.s*(.9+.3*o.tone),v=.82+.34*o.tone;
  put(o.k,[c,0,-s,0,0,h,0,0,s,0,c,0,o.x,o.y-.15,o.z,1],[v,v,v*.96])}));
const blade=(n,w,h,sp,c,k)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*6.283+k,l=h*(.6+.5*S.hash(i,k,31)),x=Math.cos(a),z=Math.sin(a);p.push(-z*w,0,x*w,z*w,0,-x*w,x*sp*l,l,z*sp*l)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));const nn=new Float32Array(p.length);for(let i=1;i<nn.length;i+=3)nn[i]=1;g.setAttribute('normal',new T.BufferAttribute(nn,3));return[g,c]};
const tuft=merge([blade(7,.045,.48,.55,'#ffffff',1)]),susuki=merge([blade(8,.03,1.05,.34,'#c9a955',2),[blade(5,.07,1.0,.30,'#fff',3)[0],'#fff0d2',at(0,.32,0,0,0,0,.9,1,.9)]]);
const grassMat=shrink(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),44,62);
const grass=new Scatter(9,60,[[tuft,grassMat,5200,false],[susuki,grassMat,1500,false]],(x,z,t,put)=>{const ix=Math.round(x/t),iz=Math.round(z/t);
  for(let i=0;i<46;i++){const X=x+S.hash(ix,iz,i*4+200)*t,Z=z+S.hash(ix,iz,i*4+201)*t,y=S.ground(X,Z),G=S.G;if(G.road>.12||G.rock>S.hash(ix,iz,i*4+202))continue;
   const s=.7+.9*S.hash(ix,iz,i*4+203),sus=i<10&&S.noise(X/26+5,Z/26)>.02,v=S.noise(X/33+9,Z/33);put(sus?1:0,[s,0,0,0,0,s,0,0,0,0,s,0,X,y-.04,Z,1],sus?[1,1,1]:v>0?[.72,.48,.13]:[.42,.38,.08])}});

// ===== 車 =====
const car=new T.Group();scene.add(car);
// 車ごとの部品と、視点の位置。cam: 距離(遅い,速い,止まる) 高さ(速い,遅い) foot:足もと(距離,高さ,見る高さ) title:題名画面(距離,高さ)
const rig=o=>{const g=new T.Group();g.visible=false;car.add(g);return{g,WH:[],ARM:[],COIL:[],DIFF:[],LINK:[],INN:{},...o}};
const RIGS={rally:rig({D:[5.2,6.6,4.7],H:[1.75,2.15],ly:.35,foot:[3.5,.30,-.18],seat:[-.35,.662,-.15],hood:[0,.70,.62],title:[5.0,.10],tw:.11}),
  suv:rig({D:[6.1,7.5,5.7],H:[2.05,2.55],ly:.42,foot:[4.2,.18,-.28],seat:[-.38,.80,-.14],hood:[0,.90,.84],title:[5.9,.26],tw:.13,coil:[.50,.08,.56,.04]}),
  crawl:rig({D:[5.9,7.3,5.5],H:[2.0,2.5],ly:.40,foot:[4.0,.18,-.24],seat:[0,.745,-.30],hood:[0,.80,.70],title:[5.5,.22],tw:.15,coil:[.43,.46,.62,.05]})};
// 架空のラリーカー
{const{g:grp,WH,ARM,COIL,INN}=RIGS.rally,teal='#12a098',cream='#fbf0d8',red='#ea4a2a',dark='#1d1a19',grey='#55504b',metal='#b9b3a8';
 const side=(pts,depth,bev,w)=>{const s=new T.Shape();pts(s);const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:2,curveSegments:10});g.translate(0,0,-depth/2);g.rotateY(-Math.PI/2);if(w)w(g);return g};
 const body=side(s=>{s.moveTo(-1.84,-.16);s.lineTo(-1.90,.08);s.lineTo(-1.86,.30);s.lineTo(-1.50,.36);s.lineTo(.72,.34);s.quadraticCurveTo(1.45,.28,1.74,.16);s.quadraticCurveTo(1.90,.08,1.88,-.08);s.lineTo(1.80,-.17);s.lineTo(1.76,-.17);
   s.absarc(1.27,-.22,.49,.1,Math.PI-.1,false);s.lineTo(.74,-.27);s.lineTo(-.72,-.27);s.absarc(-1.25,-.22,.49,.1,Math.PI-.1,false);s.lineTo(-1.84,-.16)},1.50,.07,g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>1.3)p.setX(i,p.getX(i)*(1-.16*(z-1.3)/.6));if(z<-1.5)p.setX(i,p.getX(i)*(1-.08*(-z-1.5)/.4))}g.computeVertexNormals()});
 const taper=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-.20*clamp((p.getY(i)-.34)/.46,0,1)));g.computeVertexNormals()};
 const glass=side(s=>{s.moveTo(.78,.32);s.lineTo(.16,.76);s.lineTo(-1.18,.76);s.lineTo(-1.66,.34);s.closePath()},1.38,.03,taper);
 const roof=side(s=>{s.moveTo(.20,.755);s.lineTo(.12,.815);s.lineTo(-1.14,.815);s.lineTo(-1.24,.755);s.closePath()},1.14,.03);
 const pil=(z0,y0,z1,y1,w)=>[-1,1].map(k=>{const L=Math.hypot(z1-z0,y1-y0),x0=.735,x1=.60,m=new T.Matrix4(),a=new T.Vector3(k*(x0+x1)/2,(y0+y1)/2,(z0+z1)/2),d=new T.Vector3(k*(x1-x0),y1-y0,z1-z0).normalize(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d);m.compose(a,q,new T.Vector3(1,1,1));return[new T.BoxGeometry(.05,L,w),teal,m]});
 const B=(w,h,d,c,x,y,z,rx=0,ry=0,rz=0)=>[new T.BoxGeometry(w,h,d),c,at(x,y,z,rx,ry,rz)];
 const Z=(r,l,c,x,y,z,rx=0,rz=0,n=16,r2=r)=>[new T.CylinderGeometry(r,r2,l,n),c,at(x,y,z,rx,0,rz)];
 const P=[[body,teal],[roof,cream],...pil(.80,.34,.18,.78,.07),...pil(-.42,.35,-.42,.79,.07),...pil(-1.64,.36,-1.16,.78,.10)];
 P.push(B(1.16,.02,.92,cream,0,.345,1.16,.115),B(.46,.07,.34,dark,0,.375,1.02,.10));                // ボンネットの帯と吸気口
 for(const k of[-1,1]){P.push(B(.02,.09,1.30,red,k*.823,-.06,0),B(.02,.05,1.30,cream,k*.823,.03,0),B(.17,.11,.10,cream,k*.90,.40,.56),B(.02,.02,1.1,dark,k*.822,.20,.05));
  for(const z of[1.27,-1.25])P.push([new T.TorusGeometry(.50,.05,6,16,Math.PI),dark,at(k*.80,-.22,z,0,Math.PI/2,0,1,1,2.2)],B(.24,.24,.02,red,k*.82,-.38,z-.50,.10));
  P.push(B(.30,.10,.05,red,k*.56,.20,-1.93),B(.10,.12,.10,cream,k*.62,.12,1.82));
  P.push([new T.CylinderGeometry(.24,.24,.02,24),cream,at(k*.826,.12,-.42,0,0,Math.PI/2)])}
 P.push(B(1.42,.16,.22,dark,0,-.13,1.86),B(1.30,.03,.62,metal,0,-.28,1.60,-.28),B(1.44,.16,.20,dark,0,-.10,-1.88),B(1.1,.05,2.5,'#3a3532',0,-.31,-.05),B(.16,.12,2.9,grey,0,-.27,-.1),B(.30,.16,.34,grey,0,-.25,1.2),B(.30,.16,.34,grey,0,-.25,-1.25),Z(.045,.22,metal,.46,-.24,-1.96,Math.PI/2));
 P.push(B(1.30,.03,.30,cream,0,.93,-1.44,-.12),B(.05,.20,.24,dark,.50,.84,-1.40),B(.05,.20,.24,dark,-.50,.84,-1.40),B(.30,.08,.26,dark,0,.85,-.05)); // 羽根と屋根の吸気口
 for(const x of[-.44,-.15,.15,.44])P.push(Z(.112,.09,dark,x,.10,1.95,Math.PI/2),Z(.094,.02,'#fff3c4',x,.10,2.0,Math.PI/2)); // 補助灯
 P.push(B(.008,.62,.008,dark,-.42,1.10,-.9,-.25));
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:46,specular:col('#4b4438')});
 const skin=mat.clone(),m=new T.Mesh(merge(P),skin);m.castShadow=m.receiveShadow=true;
 const g=new T.Mesh(glass,new T.MeshPhongMaterial({color:col('#20303a'),shininess:70,specular:col('#4a5b61')}));g.castShadow=true;grp.add(m,g);
 // 運転席（右ハンドル）。この視点のときだけ、外側の車体を影だけ残して消す
 INN.g=new T.Group();grp.add(INN.g);INN.g.visible=false;INN.show=v=>{INN.g.visible=v;for(const q of[skin,g.material]){q.colorWrite=!v;q.depthWrite=!v}};
 {const blk='#39312c',soft='#5d5047',Q=[];
  const hood=side(s=>{s.moveTo(.76,.05);s.lineTo(.76,.33);s.quadraticCurveTo(1.45,.28,1.74,.16);s.quadraticCurveTo(1.90,.08,1.88,-.08);s.lineTo(1.5,-.05);s.closePath()},1.50,.07,g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>1.3)p.setX(i,p.getX(i)*(1-.16*(z-1.3)/.6))}g.computeVertexNormals()});
  Q.push([hood,teal,at(0,-.07,0)],B(1.16,.02,.92,cream,0,.275,1.16,.115));
  for(const k of[-1,1])Q.push([new T.TorusGeometry(.50,.05,6,16,Math.PI),dark,at(k*.80,-.22,1.27,0,Math.PI/2,0,1,1,2.2)],B(.17,.11,.10,cream,k*.92,.42,.60),B(.13,.085,.01,'#a9c6cf',k*.92,.42,.545),
    B(.05,.40,1.35,soft,k*.73,.14,.02),B(.07,.03,1.35,teal,k*.735,.345,.02),B(.05,.05,.9,teal,k*.70,.34,-1.15),B(.03,.05,.26,cream,k*.70,.22,.10));
  const dash=side(s=>{s.moveTo(.84,.05);s.lineTo(.84,.27);s.lineTo(.56,.325);s.lineTo(.44,.315);s.lineTo(.42,.24);s.lineTo(.50,.05);s.closePath()},1.38,.01);
  Q.push([dash,blk],B(.38,.135,.12,'#1b1614',-.35,.385,.50,-.25),B(.34,.10,.02,soft,.34,.235,.425),...[0,1,2,3,4].map(i=>B(.026,.026,.02,i?cream:red,.23+i*.055,.245,.412)),B(.20,.05,.02,'#1b1614',-.02,.25,.425));
  for(const e of[pil(.86,.25,.18,.83,.075),pil(-.42,.33,-.42,.79,.08),pil(-1.66,.34,-1.16,.79,.12)])for(const q of e)Q.push([q[0],blk,q[2]]);
  Q.push(B(1.22,.02,1.46,blk,0,.835,-.52),B(1.20,.05,.03,blk,0,.822,.20,-.6));                       // 天井とひさし
  Q.push(B(1.46,.03,2.2,blk,0,-.25,-.1),B(1.40,.04,.95,blk,0,.33,-1.18),B(1.40,.62,.04,soft,0,.03,-.74));
  const tube=(a,b,r,c)=>{const A=new T.Vector3(...a),Bv=new T.Vector3(...b),d=new T.Vector3().subVectors(Bv,A),L=d.length();return[new T.CylinderGeometry(r,r,L,8),c,new T.Matrix4().compose(A.add(Bv).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))]};
  Q.push(tube([-.58,.72,-.44],[.58,.72,-.44],.022,cream),tube([-.66,.0,-.44],[-.57,.72,-.44],.022,cream),tube([.66,.0,-.44],[.57,.72,-.44],.022,cream),tube([-.62,.05,-.50],[.56,.72,-.48],.018,cream),tube([.55,.73,.16],[.57,.72,-.44],.018,cream),tube([-.55,.73,.16],[-.57,.72,-.44],.018,cream));
  for(const x of[-.35,.35])Q.push(B(.44,.62,.10,red,x,.13,-.56,-.16),B(.24,.16,.09,red,x,.50,-.62,-.10),B(.44,.12,.48,red,x,-.12,-.30));
  Q.push(B(.19,.05,.02,dark,0,.785,.22),B(.172,.038,.005,'#b9ced2',0,.785,.208));
  const inm=mat.clone();inm.emissive=col('#1c1612');inm.shininess=12;const im=new T.Mesh(merge(Q),inm);im.receiveShadow=true;INN.g.add(im);
  // ハンドル
  const W=[[new T.TorusGeometry(.160,.0155,10,36),blk],[new T.CylinderGeometry(.045,.045,.03,16),'#16a39b',at(0,0,-.01,Math.PI/2)],B(.13,.022,.008,metal,-.095,-.005,0),B(.13,.022,.008,metal,.095,-.005,0),B(.022,.13,.008,metal,0,-.095,0),B(.03,.036,.036,red,0,.160,0)];
  const h=new T.Group();h.position.set(-.35,.352,.30);h.rotation.x=.38;INN.wheel=new T.Mesh(merge(W),mat.clone());h.add(INN.wheel);INN.g.add(h);
  const lv=new T.Mesh(merge([[new T.CylinderGeometry(.012,.014,.34,8),metal,at(0,.17,0)],[new T.SphereGeometry(.03,12,8),red,at(0,.35,0)]]),mat.clone());lv.position.set(-.06,-.05,.22);INN.g.add(lv);INN.lever=lv;
  // 計器
  const c=INN.cv=document.createElement('canvas');c.width=288;c.height=88;INN.tx=new T.CanvasTexture(c);INN.tx.colorSpace=T.SRGBColorSpace;const q=new T.Mesh(new T.PlaneGeometry(.34,.104),new T.MeshBasicMaterial({map:INN.tx}));q.position.set(-.35,.398,.418);q.rotation.set(0,Math.PI,0);q.rotateX(-.25);INN.g.add(q)}
 // ゼッケン
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#fbf0d8';x.beginPath();x.arc(64,64,62,0,7);x.fill();x.fillStyle='#2b1c14';x.font='900 78px "Dela Gothic One",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('27',64,70);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;for(const k of[-1,1]){const q=new T.Mesh(new T.CircleGeometry(.235,24),new T.MeshLambertMaterial({map:tx}));q.position.set(k*.84,.12,-.42);q.rotation.y=k*Math.PI/2;grp.add(q)}
 // 車輪
 const R=S.CARS.rally.rw,W=[[new T.CylinderGeometry(R-.02,R-.02,.25,26),dark,at(0,0,0,0,0,Math.PI/2)],[new T.CylinderGeometry(.245,.245,.262,20),cream,at(0,0,0,0,0,Math.PI/2)],[new T.CylinderGeometry(.19,.19,.268,20),'#8b8378',at(0,0,0,0,0,Math.PI/2)],[new T.CylinderGeometry(.07,.07,.30,10),red,at(0,0,0,0,0,Math.PI/2)]];
 for(let i=0;i<5;i++){const a=i/5*6.283;W.push([new T.BoxGeometry(.284,.20,.065),cream,at(0,Math.cos(a)*.125,Math.sin(a)*.125,a,0,0)])}
 for(let i=0;i<22;i++){const a=i/22*6.283;for(const k of[-1,1]){const b=a+(k>0?.14:0);W.push([new T.BoxGeometry(.115,.035,.062),'#26211f',at(k*.068,Math.cos(b)*(R-.012),Math.sin(b)*(R-.012),b,0,0)])}}
 const wg=merge(W);for(let i=0;i<4;i++){const h=new T.Group(),w=new T.Mesh(wg,mat);w.castShadow=w.receiveShadow=true;h.add(w);h.spin=w;grp.add(h);WH.push(h);
  const arm=new T.Mesh(merge([[new T.CylinderGeometry(.035,.035,1,6),grey]]),mat),coil=new T.Mesh(merge([[new T.CylinderGeometry(.06,.06,1,8),red]]),mat);arm.castShadow=true;grp.add(arm,coil);ARM.push(arm);COIL.push(coil)}
 // ===== SUV（架空の四駆）: 朱の箱型。高い床、太いタイヤ、屋根に荷物 =====
 {const{g:grp,WH,ARM,COIL,DIFF,INN}=RIGS.suv,ZA=[1.36,-1.32],paint='#d24a2b',clad='#2b2522',trim='#16a39b',canvas='#a3895c',amber='#f0b53c';
 const tube=(a,b,r,c,n=8)=>{const A=new T.Vector3(...a),E=new T.Vector3(...b),d=new T.Vector3().subVectors(E,A),L=d.length();return[new T.CylinderGeometry(r,r,L,n),c,new T.Matrix4().compose(A.add(E).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))]};
 const nose=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>1.35)p.setX(i,p.getX(i)*(1-.07*(z-1.35)/.7));if(z<-1.5)p.setX(i,p.getX(i)*(1-.03*(-z-1.5)/.5))}g.computeVertexNormals()};
 const shell=side(s=>{s.moveTo(-1.97,-.10);s.lineTo(-1.99,.06);s.lineTo(-1.95,.45);s.lineTo(.86,.45);s.lineTo(1.78,.40);s.quadraticCurveTo(1.97,.38,1.99,.24);s.lineTo(2.0,-.08);
   s.lineTo(ZA[0]+.57,-.08);for(const[z,y]of[[.52,.12],[.34,.28],[-.34,.28],[-.52,.12],[-.62,-.28]])s.lineTo(ZA[0]+z,y);
   for(const[z,y]of[[.62,-.28],[.52,.12],[.34,.28],[-.34,.28],[-.52,.12],[-.57,-.08]])s.lineTo(ZA[1]+z,y);s.lineTo(-1.97,-.10)},1.68,.05,nose);
 const taper=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-.10*clamp((p.getY(i)-.48)/.55,0,1)));g.computeVertexNormals()};
 const glass=side(s=>{s.moveTo(.90,.46);s.lineTo(.50,1.02);s.lineTo(-1.84,1.02);s.lineTo(-1.95,.46);s.closePath()},1.58,.03,taper);
 const roof=side(s=>{s.moveTo(.58,1.03);s.lineTo(.46,1.10);s.lineTo(-1.84,1.10);s.lineTo(-1.92,1.03);s.closePath()},1.42,.03);
 const pil=(z0,y0,z1,y1,w,c=paint)=>[-1,1].map(k=>{const L=Math.hypot(z1-z0,y1-y0),x0=.822,x1=.742,a=new T.Vector3(k*(x0+x1)/2,(y0+y1)/2,(z0+z1)/2),d=new T.Vector3(k*(x1-x0),y1-y0,z1-z0).normalize();return[new T.BoxGeometry(.05,L,w),c,new T.Matrix4().compose(a,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d),new T.Vector3(1,1,1))]});
 // タイヤを囲む黒い縁
 const flare=z0=>{const o=[],q=[[.56,-.20],[.49,.12],[.325,.265],[-.325,.265],[-.49,.12],[-.585,-.27]];for(const k of[-1,1])for(let i=0;i<5;i++){const a=q[i],b=q[i+1],dz=b[0]-a[0],dy=b[1]-a[1];o.push(B(.21,.07,Math.hypot(dz,dy)+.05,clad,k*.90,(a[1]+b[1])/2,z0+(a[0]+b[0])/2,-Math.atan2(dy,dz)))}return o};
 const P=[[shell,paint],[roof,cream],...pil(.88,.48,.50,1.05,.08),...pil(-.34,.48,-.34,1.05,.10),...pil(-1.28,.48,-1.24,1.05,.10),...pil(-1.91,.48,-1.84,1.05,.16),...flare(ZA[0]),...flare(ZA[1])];
 P.push(B(.96,.03,.74,clad,0,.492,1.36,.055),B(.30,.05,.20,clad,-.24,.515,1.20,.055),B(.30,.05,.20,clad,.24,.515,1.20,.055));          // ボンネットのつや消しと空気口
 P.push(B(1.46,.21,.06,clad,0,.27,2.035),B(.80,.035,.03,metal,0,.32,2.07),B(.80,.035,.03,metal,0,.235,2.07),B(.16,.13,.035,trim,0,.278,2.072));
 for(const k of[-1,1]){for(let i=0;i<3;i++)P.push(B(.055,.155,.03,'#fff3c4',k*(.49+i*.085),.275,2.07));                                     // 縦に3本ならぶ灯り
  P.push(B(.10,.06,.05,amber,k*.80,.13,2.02),B(.07,.10,.14,red,k*.48,-.03,2.22),
   Z(.055,1.42,clad,k*.925,-.335,.02,Math.PI/2),B(.06,.05,.05,clad,k*.89,-.31,.5),B(.06,.05,.05,clad,k*.89,-.31,-.5),
   B(.03,.15,1.44,clad,k*.890,-.20,.02),B(.012,.045,2.50,cream,k*.895,.405,-.45),
   B(.012,.60,.014,dark,k*.893,.14,-.36),B(.012,.60,.014,dark,k*.893,.14,.66),B(.012,.34,.014,dark,k*.893,.30,-1.06),B(.03,.035,.16,clad,k*.90,.33,-.18),B(.03,.035,.16,clad,k*.90,.33,-.90),
   B(.19,.17,.10,clad,k*1.01,.61,.72),B(.14,.03,.05,clad,k*.90,.55,.74),
   B(.10,.34,.05,red,k*.79,.24,-2.03),B(.26,.28,.02,trim,k*.88,-.38,ZA[0]-.66),B(.26,.26,.02,trim,k*.88,-.24,ZA[1]-.60),
   tube([k*.64,1.20,.34],[k*.64,1.20,-1.80],.024,clad),...[.30,-.75,-1.76].map(z=>B(.04,.10,.04,clad,k*.64,1.15,z)))}
 P.push(B(1.72,.20,.24,clad,0,.03,2.07),B(.46,.10,.08,metal,0,.04,2.20),B(1.06,.03,.58,metal,0,-.19,1.86,-.52),B(1.70,.19,.22,clad,0,.02,-2.05),B(.9,.03,.34,metal,0,-.18,-1.98,.5),
   tube([.44,.08,2.19],[.40,.44,2.17],.03,clad),tube([-.44,.08,2.19],[-.40,.44,2.17],.03,clad),tube([.40,.44,2.17],[-.40,.44,2.17],.03,clad),
   B(1.24,.05,2.9,'#3a3532',0,-.35,-.02),B(.10,.11,3.7,grey,.42,-.31,0),B(.10,.11,3.7,grey,-.42,-.31,0),B(.34,.12,.50,grey,0,-.37,.05),Z(.045,.24,metal,.62,-.22,-2.10,Math.PI/2));
 // 右前の吸気筒、屋根の荷台と荷物、背中の予備タイヤ
 P.push(tube([-.91,.38,1.16],[-.91,.52,.94],.038,clad),tube([-.91,.52,.94],[-.815,1.14,.50],.038,clad),B(.10,.13,.13,clad,-.81,1.20,.50));
 for(const z of[.30,-.22,-.74,-1.26,-1.76])P.push(tube([-.64,1.20,z],[.64,1.20,z],.018,clad));
 P.push(B(1.16,.10,.05,clad,0,1.25,.40),...[-.42,-.14,.14,.42].map(x=>Z(.058,.03,'#fff3c4',x,1.255,.432,Math.PI/2)));
 P.push(B(.70,.20,.74,canvas,.20,1.32,-1.30),B(.72,.02,.05,dark,.20,1.43,-1.12),B(.72,.02,.05,dark,.20,1.43,-1.48),Z(.105,1.06,trim,0,1.32,-.56,0,Math.PI/2),Z(.109,.05,cream,.34,1.32,-.56,0,Math.PI/2),Z(.109,.05,cream,-.34,1.32,-.56,0,Math.PI/2),B(.16,.28,.40,amber,-.40,1.36,-1.20),B(.04,.05,.16,dark,-.40,1.52,-1.20));
 P.push(Z(.42,.25,dark,.10,.40,-2.17,Math.PI/2,0,24),Z(.30,.262,cream,.10,.40,-2.17,Math.PI/2,0,24),Z(.24,.27,paint,.10,.40,-2.17,Math.PI/2,0,24),B(.010,.80,.010,dark,.62,1.5,-1.86,-.16));
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:40,specular:col('#4b4438')}),skin=mat.clone(),m=new T.Mesh(merge(P),skin);m.castShadow=m.receiveShadow=true;
 const g=new T.Mesh(glass,new T.MeshPhongMaterial({color:col('#20303a'),shininess:70,specular:col('#4a5b61')}));g.castShadow=true;grp.add(m,g);
 // 運転席（右ハンドル）。座る位置が高い
 INN.g=new T.Group();grp.add(INN.g);INN.g.visible=false;INN.show=v=>{INN.g.visible=v;for(const q of[skin,g.material]){q.colorWrite=!v;q.depthWrite=!v}};
 const blk='#3b332e',soft='#6b5c50',Q=[];
 const hood=side(s=>{s.moveTo(.88,.10);s.lineTo(.88,.43);s.lineTo(1.78,.38);s.quadraticCurveTo(1.97,.36,1.99,.22);s.lineTo(1.7,.10);s.closePath()},1.68,.05,nose);
 Q.push([hood,paint],B(.96,.03,.74,clad,0,.470,1.36,.055),B(.30,.05,.20,clad,-.24,.492,1.20,.055),B(.30,.05,.20,clad,.24,.492,1.20,.055),...flare(ZA[0]),tube([-.91,.52,.94],[-.815,1.14,.50],.038,clad),
  tube([.40,.44,2.17],[-.40,.44,2.17],.03,clad));
 for(const k of[-1,1])Q.push(B(.19,.17,.10,clad,k*1.02,.61,.72),B(.155,.135,.01,'#a9c6cf',k*1.02,.61,.665),B(.14,.03,.05,clad,k*.90,.55,.74),B(.05,.52,1.9,soft,k*.80,.20,-.10),B(.10,.035,1.9,clad,k*.80,.475,-.10),B(.05,.05,.30,cream,k*.765,.30,.12),B(.05,.05,1.0,clad,k*.79,.48,-1.45),
  tube([k*.735,.62,.66],[k*.715,.84,.52],.016,amber));
 const dash=side(s=>{s.moveTo(.92,.10);s.lineTo(.92,.43);s.lineTo(.62,.475);s.lineTo(.48,.46);s.lineTo(.45,.36);s.lineTo(.53,.10);s.closePath()},1.56,.01);
 Q.push([dash,blk],B(1.50,.045,.02,cream,0,.425,.462),B(.40,.135,.12,'#1b1614',-.38,.530,.54,-.25),B(.30,.17,.02,'#1b1614',.02,.335,.445,-.12),...[0,1,2,3].map(i=>Z(.022,.03,i?cream:amber,-.06+i*.06,.30,.425,Math.PI/2)),B(.40,.10,.02,soft,.46,.33,.448));
 for(const e of[pil(.92,.44,.50,1.05,.085,blk),pil(-.34,.47,-.34,1.05,.10,blk),pil(-1.28,.47,-1.24,1.05,.10,blk),pil(-1.91,.47,-1.84,1.05,.16,blk)])Q.push(...e);
 Q.push(B(1.48,.02,2.35,blk,0,1.045,-.68),B(1.44,.06,.03,blk,0,1.03,.49,-.6),B(.40,.13,.012,soft,-.38,.985,.46,-.9),B(.40,.13,.012,soft,.38,.985,.46,-.9),B(1.56,.03,2.6,blk,0,-.25,-.4),B(1.50,.05,.9,blk,0,.20,-1.50));
 for(const x of[-.38,.38])Q.push(B(.48,.64,.12,canvas,x,.25,-.56,-.16),B(.25,.17,.10,canvas,x,.66,-.63,-.10),B(.48,.13,.50,canvas,x,-.01,-.28),B(.49,.05,.125,trim,x,.40,-.58,-.16));
 Q.push(B(1.44,.50,.12,canvas,0,.25,-1.30,-.12),B(.21,.06,.02,dark,0,.965,.44),B(.19,.046,.005,'#b9ced2',0,.965,.428),B(.02,.07,.02,dark,0,1.01,.45));
 const inm=mat.clone();inm.emissive=col('#1c1612');inm.shininess=12;const im=new T.Mesh(merge(Q),inm);im.receiveShadow=true;INN.g.add(im);
 const H=new T.Group();H.position.set(-.38,.492,.33);H.rotation.x=.46;INN.wheel=new T.Mesh(merge([[new T.TorusGeometry(.178,.0165,10,36),blk],[new T.CylinderGeometry(.055,.055,.03,16),trim,at(0,0,-.01,Math.PI/2)],B(.15,.03,.010,metal,-.105,-.005,0),B(.15,.03,.010,metal,.105,-.005,0),B(.03,.15,.010,metal,0,-.105,0),B(.03,.038,.038,amber,0,.178,0)]),mat.clone());H.add(INN.wheel);INN.g.add(H);
 INN.lever=new T.Mesh(merge([[new T.CylinderGeometry(.012,.015,.36,8),metal,at(0,.18,0)],[new T.SphereGeometry(.033,12,8),cream,at(0,.37,0)]]),mat.clone());INN.lever.position.set(-.06,.07,.22);INN.g.add(INN.lever);
 const cv=INN.cv=document.createElement('canvas');cv.width=288;cv.height=88;INN.tx=new T.CanvasTexture(cv);INN.tx.colorSpace=T.SRGBColorSpace;const gq=new T.Mesh(new T.PlaneGeometry(.35,.107),new T.MeshBasicMaterial({map:INN.tx}));gq.position.set(-.38,.543,.458);gq.rotation.set(0,Math.PI,0);gq.rotateX(-.25);INN.g.add(gq);
 // 車輪: ごつい溝の大きなタイヤ
 const R=S.CARS.suv.rw,X=Math.PI/2,W=[[new T.CylinderGeometry(R-.03,R-.03,.27,26),dark,at(0,0,0,0,0,X)],[new T.CylinderGeometry(.268,.268,.282,20),'#8b8378',at(0,0,0,0,0,X)],[new T.CylinderGeometry(.225,.225,.288,20),clad,at(0,0,0,0,0,X)],[new T.CylinderGeometry(.085,.085,.31,10),paint,at(0,0,0,0,0,X)]];
 for(let i=0;i<6;i++){const a=i/6*6.283;W.push([new T.BoxGeometry(.300,.17,.082),cream,at(0,Math.cos(a)*.155,Math.sin(a)*.155,a,0,0)])}
 for(let i=0;i<20;i++){const a=i/20*6.283;for(const k of[-1,1]){const b=a+(k>0?.157:0);W.push([new T.BoxGeometry(.118,.05,.085),'#26211f',at(k*.085,Math.cos(b)*(R-.018),Math.sin(b)*(R-.018),b,0,0)],[new T.BoxGeometry(.03,.09,.06),'#26211f',at(k*.138,Math.cos(b)*(R-.06),Math.sin(b)*(R-.06),b,0,0)])}}
 const wg=merge(W);for(let i=0;i<4;i++){const h=new T.Group(),w=new T.Mesh(wg,mat);w.castShadow=w.receiveShadow=true;h.rotation.order='ZYX';h.add(w);h.spin=w;grp.add(h);WH.push(h);
  const arm=new T.Mesh(merge([[new T.CylinderGeometry(.05,.05,1,8),grey]]),mat),coil=new T.Mesh(merge([[new T.CylinderGeometry(.065,.065,1,8),amber]]),mat);arm.castShadow=true;grp.add(arm,coil);ARM.push(arm);COIL.push(coil)}
 for(let a=0;a<2;a++){const d=new T.Mesh(merge([[new T.SphereGeometry(.125,12,9),grey],[new T.CylinderGeometry(.085,.085,.05,12),metal,at(0,0,(a?-1:1)*.11,X)]]),mat);d.castShadow=true;grp.add(d);DIFF.push(d)}}
 // ===== 競技用SUV（架空）: 青い細い車体にむき出しの骨組み。中央に1人乗り =====
 {const{g:grp,WH,ARM,COIL,DIFF,LINK,INN}=RIGS.crawl,C1=S.CARS.crawl,paint='#2c62b8',clad='#24211f',trim='#16a39b',amber='#f0a52e',X=Math.PI/2;
 const tube=(a,b,r=.031,c=cream,n=8)=>{const A=new T.Vector3(...a),E=new T.Vector3(...b),d=new T.Vector3().subVectors(E,A),L=d.length();return[new T.CylinderGeometry(r,r,L+r,n),c,new T.Matrix4().compose(A.add(E).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))]};
 const slim=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>.45)p.setX(i,p.getX(i)*(1-.24*(z-.45)/1.0));if(z<-.9)p.setX(i,p.getX(i)*(1-.22*(-z-.9)/.7))}g.computeVertexNormals()};
 const hood=side(s=>{s.moveTo(.44,-.16);s.lineTo(.44,.41);s.lineTo(1.28,.355);s.quadraticCurveTo(1.42,.34,1.43,.24);s.lineTo(1.43,.03);s.lineTo(1.34,-.08);s.lineTo(.95,-.16);s.closePath()},1.06,.04,slim);
 const tub=side(s=>{s.moveTo(.50,-.20);s.lineTo(.50,.41);s.lineTo(.20,.41);s.lineTo(.10,.25);s.lineTo(-.60,.25);s.lineTo(-.72,.41);s.lineTo(-1.37,.41);s.lineTo(-1.41,.08);s.lineTo(-1.22,-.20);s.closePath()},1.08,.04,slim);
 const P=[[hood,paint],[tub,paint]];
 P.push(B(.60,.02,.66,clad,0,.425,.90,.065),B(.90,.25,.05,clad,0,.165,1.462),B(.18,.15,.03,trim,0,.17,1.488),B(1.0,.04,2.3,metal,0,-.262,-.18),B(.72,.03,.46,metal,0,-.16,1.34,-.40),B(.70,.03,.42,metal,0,-.15,-1.46,.42));
 for(const k of[-1,1]){for(let i=0;i<3;i++)P.push(B(.05,.19,.03,'#fff3c4',k*(.19+i*.088),.17,1.488));
  P.push(B(.014,.07,1.50,amber,k*.586,.06,-.32),B(.014,.03,1.50,cream,k*.586,-.01,-.32),
   B(.27,.03,.62,clad,k*.66,.455,1.20,.03),B(.03,.10,.62,clad,k*.795,.415,1.20,.03),B(.27,.03,.62,clad,k*.66,.47,-1.28),B(.03,.10,.62,clad,k*.795,.43,-1.28),                                  // 切り詰めた泥よけ
   B(.03,.56,.50,paint,k*.535,.735,-1.07),B(.014,.25,.32,'#1b2a33',k*.550,.79,-1.07),B(.016,.05,.50,amber,k*.550,.52,-1.07),                                                                     // 後ろの横板と窓
   tube([k*.57,.43,.48],[k*.53,1.02,.10]),tube([k*.53,1.02,.10],[k*.53,1.03,-1.32]),tube([k*.53,1.03,-1.32],[k*.57,.42,-1.42]),tube([k*.57,.42,-1.42],[k*.40,-.04,-1.74]),tube([k*.60,-.20,-.80],[k*.535,1.02,-.80]),
   tube([k*.60,.44,.48],[k*.60,.29,-.78]),tube([k*.57,.43,.48],[k*.50,.40,1.30]),tube([k*.50,.40,1.30],[k*.44,.02,1.62]),
   tube([k*.72,-.21,.66],[k*.72,-.21,-1.02],.042,clad),tube([k*.54,-.20,.55],[k*.72,-.21,.55],.03,clad),tube([k*.54,-.20,-.90],[k*.72,-.21,-.90],.03,clad),
   B(.06,.09,.12,red,k*.32,-.01,1.70),B(.08,.24,.04,red,k*.45,.24,-1.455),B(.13,.04,.20,clad,k*.60,.56,.44),B(.12,.11,.03,clad,k*.70,.59,.46))}
 P.push(tube([.53,1.02,.10],[-.53,1.02,.10]),tube([.53,1.03,-1.32],[-.53,1.03,-1.32]),tube([.53,1.03,-1.32],[-.57,.42,-1.42],.022),tube([-.53,1.03,-1.32],[.57,.42,-1.42],.022),tube([.40,-.04,-1.74],[-.40,-.04,-1.74]),tube([.52,.05,1.64],[-.52,.05,1.64],.045,clad),tube([.44,.33,1.56],[-.44,.33,1.56],.022),tube([.44,.33,1.56],[.44,.05,1.64],.022),tube([-.44,.33,1.56],[-.44,.05,1.64],.022),
  B(1.04,.03,1.38,paint,0,1.055,-.60),B(.92,.085,.07,clad,0,1.085,.14),...[-.36,-.215,-.07,.07,.215,.36].map(x=>B(.11,.055,.02,'#fff3c4',x,1.085,.18)),
  B(.40,.11,.13,metal,0,.02,1.62),B(.90,.42,.08,clad,0,.68,-1.16),Z(.165,.03,metal,.22,.69,-1.215,X,0,20),Z(.165,.03,metal,-.22,.69,-1.215,X,0,20),Z(.13,.04,clad,.22,.69,-1.22,X,0,20),Z(.13,.04,clad,-.22,.69,-1.22,X,0,20),B(.28,.02,.03,metal,.22,.69,-1.245),B(.28,.02,.03,metal,-.22,.69,-1.245),
  B(1.02,.11,.17,clad,0,.37,.42),B(1.0,.03,.25,clad,0,.462,.42),B(.40,.13,.10,'#1b1614',0,.576,.375,-.25),B(.46,.10,.46,clad,0,-.02,-.46),B(.44,.68,.10,amber,0,.32,-.72,-.14),B(.24,.18,.09,amber,0,.73,-.79,-.10),B(.05,.05,.50,clad,.26,.02,.0),B(.05,.05,.50,clad,-.26,.02,.0),Z(.04,.34,metal,.36,-.02,-1.66,X),B(.008,.5,.008,clad,.44,1.30,-1.26,-.14));
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:44,specular:col('#4b4438')}),m=new T.Mesh(merge(P),mat);m.castShadow=m.receiveShadow=true;grp.add(m);
 // 運転手。運転席の視点では消す
 const suit='#e9e2d0',dr=new T.Mesh(merge([B(.36,.44,.22,suit,0,.24,-.58,-.12),B(.37,.05,.225,paint,0,.30,-.58,-.12),[new T.SphereGeometry(.145,18,14),cream,at(0,.64,-.55)],B(.20,.075,.06,'#1b2a33',0,.65,-.435),B(.06,.02,.29,paint,0,.785,-.55),tube([.19,.38,-.55],[.25,.22,-.28],.05,suit),tube([.25,.22,-.28],[.12,.38,.08],.042,suit),tube([-.19,.38,-.55],[-.25,.22,-.28],.05,suit),tube([-.25,.22,-.28],[-.12,.38,.08],.042,suit),tube([.11,.02,-.45],[.14,.12,.05],.07,suit),tube([-.11,.02,-.45],[-.14,.12,.05],.07,suit)]),mat);dr.position.y=.05;dr.castShadow=true;grp.add(dr);INN.show=v=>{dr.visible=!v};
 const H=new T.Group();H.position.set(0,.425,.16);H.rotation.x=.48;INN.wheel=new T.Mesh(merge([[new T.TorusGeometry(.150,.016,10,32),clad],[new T.CylinderGeometry(.04,.04,.03,14),amber,at(0,0,-.01,X)],B(.12,.024,.010,metal,-.085,0,0),B(.12,.024,.010,metal,.085,0,0),B(.024,.12,.010,metal,0,-.085,0),B(.03,.036,.036,red,0,.150,0)]),mat);H.add(INN.wheel);grp.add(H);
 INN.lever=new T.Mesh(merge([[new T.CylinderGeometry(.011,.013,.32,8),metal,at(0,.16,0)],[new T.SphereGeometry(.03,12,8),red,at(0,.33,0)]]),mat);INN.lever.position.set(-.27,.06,.10);grp.add(INN.lever);
 const cv=INN.cv=document.createElement('canvas');cv.width=288;cv.height=88;INN.tx=new T.CanvasTexture(cv);INN.tx.colorSpace=T.SRGBColorSpace;const gq=new T.Mesh(new T.PlaneGeometry(.34,.104),new T.MeshBasicMaterial({map:INN.tx}));gq.position.set(0,.588,.302);gq.rotation.set(0,Math.PI,0);gq.rotateX(-.25);grp.add(gq);
 // 番号。上からも横からも読める
 const nc=document.createElement('canvas');nc.width=160;nc.height=112;const q=nc.getContext('2d');q.fillStyle='#fbf0d8';q.fillRect(0,0,160,112);q.fillStyle='#24211f';q.font='900 88px "Dela Gothic One",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('64',80,61);const nt=new T.CanvasTexture(nc);nt.colorSpace=T.SRGBColorSpace;const nm=new T.MeshLambertMaterial({map:nt});
 {const a=new T.Mesh(new T.PlaneGeometry(.80,.56),nm);a.position.set(0,1.073,-.62);a.rotation.set(-X,0,Math.PI);grp.add(a);for(const k of[-1,1]){const b=new T.Mesh(new T.PlaneGeometry(.40,.28),nm);b.position.set(k*.592,.055,-.24);b.rotation.y=k*X;grp.add(b)}}
 // 車輪: 競技用の大きなタイヤ。外れ止めの輪つき
 const R=C1.rw,W=[[new T.CylinderGeometry(R-.045,R-.045,.31,28),dark,at(0,0,0,0,0,X)],[new T.CylinderGeometry(.275,.275,.335,24),amber,at(0,0,0,0,0,X)],[new T.CylinderGeometry(.235,.235,.342,24),clad,at(0,0,0,0,0,X)],[new T.CylinderGeometry(.075,.075,.37,10),cream,at(0,0,0,0,0,X)]];
 for(let i=0;i<8;i++){const a=i/8*6.283;W.push([new T.BoxGeometry(.350,.16,.05),'#b9b3a8',at(0,Math.cos(a)*.15,Math.sin(a)*.15,a,0,0)])}
 for(let i=0;i<12;i++){const a=(i+.5)/12*6.283;W.push([new T.BoxGeometry(.345,.022,.022),clad,at(0,Math.cos(a)*.255,Math.sin(a)*.255,a,0,0)])}
 for(let i=0;i<18;i++){const a=i/18*6.283;for(const k of[-1,1]){const b=a+(k>0?.1745:0);W.push([new T.BoxGeometry(.135,.075,.105),'#26211f',at(k*.095,Math.cos(b)*(R-.030),Math.sin(b)*(R-.030),b,k*.25,0)],[new T.BoxGeometry(.035,.13,.075),'#26211f',at(k*.158,Math.cos(b)*(R-.085),Math.sin(b)*(R-.085),b,0,0)])}}
 const wg=merge(W);for(let i=0;i<4;i++){const h=new T.Group(),w=new T.Mesh(wg,mat);w.castShadow=w.receiveShadow=true;h.rotation.order='ZYX';h.add(w);h.spin=w;grp.add(h);WH.push(h);
  const rod=(r,c)=>{const o=new T.Mesh(merge([[new T.CylinderGeometry(r,r,1,8),c]]),mat);o.castShadow=true;grp.add(o);return o};ARM.push(rod(.062,grey));COIL.push(rod(.058,amber));LINK.push(rod(.027,metal))}
 for(let a=0;a<2;a++){const d=new T.Mesh(merge([[new T.SphereGeometry(.135,12,9),grey],[new T.CylinderGeometry(.09,.09,.05,12),amber,at(0,0,(a?-1:1)*.12,X)]]),mat);d.castShadow=true;grp.add(d);DIFF.push(d)}}
}
let RG,WH,ARM,COIL,INN;
function useCar(k){if(RG){RG.INN.show(false);RG.g.visible=false}RG=RIGS[k];({WH,ARM,COIL,INN}=RG);RG.g.visible=true;for(const h of WH)h.c=undefined}
useCar('rally');
const vA=new T.Vector3(),vB=new T.Vector3(),vC=new T.Vector3(),UPV=new T.Vector3(0,1,0);
function strut(m,ax,ay,az,bx,by,bz){vA.set(ax,ay,az);vB.set(bx,by,bz);vC.subVectors(vB,vA);const l=vC.length();m.position.addVectors(vA,vB).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UPV,vC.divideScalar(l));m.scale.set(1,l,1)}

// ===== 土煙・小石・火花 =====
const NP=520,pp=new Float32Array(NP*3),pc=new Float32Array(NP*4),ps=new Float32Array(NP),PV=[...Array(NP)].map(()=>({l:0,L:1,x:0,y:0,z:0,g:0,s:0,grow:0,a:0}));let pi=0;
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('color',new T.BufferAttribute(pc,4));pg.setAttribute('size',new T.BufferAttribute(ps,1));
const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:400}},vertexShader:'attribute vec4 color;attribute float size;uniform float h;varying vec4 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/-p.z,h*.9);}',
 fragmentShader:'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=c.a*(c.a>.9?step(r,1.):1.-smoothstep(.1,1.,r));if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);\n#include <colorspace_fragment>\n}'});
const pts=new T.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
function puff(x,y,z,vx,vy,vz,life,size,grow,c,a,g){const i=pi=(pi+1)%NP,q=PV[i];q.l=q.L=life;q.x=vx;q.y=vy;q.z=vz;q.g=g;q.s=size;q.grow=grow;q.a=a;pp[i*3]=x;pp[i*3+1]=y;pp[i*3+2]=z;pc[i*4]=c.r;pc[i*4+1]=c.g;pc[i*4+2]=c.b}
function particles(dt){for(let i=0;i<NP;i++){const q=PV[i];if(q.l<=0){pc[i*4+3]=0;ps[i]=0;continue}q.l-=dt;const dr=q.g>1?1:Math.exp(-2.2*dt);q.x*=dr;q.z*=dr;q.y=q.y*dr-q.g*dt;pp[i*3]+=q.x*dt;pp[i*3+1]+=q.y*dt;pp[i*3+2]+=q.z*dt;const t=clamp(q.l/q.L,0,1);ps[i]=q.s+q.grow*(1-t);pc[i*4+3]=q.a>.9?(q.l>0?1:0):q.a*t*Math.min(1,(1-t)*8)}
  for(const k of['position','color','size'])pg.attributes[k].needsUpdate=true}
const DUST=col('#dcb58a'),DUSTG=col('#c9b07a'),DUSTR=col('#cdbfae'),PEB=col('#6b4a33'),SPK=col('#ffc35a'),WATER=col('#b9cdd0'),MUDC=col('#5b3c28');
// ===== わだち =====
const NT=260,tg=new T.BufferGeometry(),tp=new Float32Array(4*NT*4*3),tc=new Float32Array(4*NT*4*4),TR=[0,1,2,3].map(()=>({i:0,on:false,x:0,y:0,z:0,lx:0,ly:0,lz:0}));
{const ix=[];for(let i=0;i<4*NT;i++){const q=i*4;ix.push(q,q+1,q+2,q+1,q+3,q+2)}tg.setIndex(new T.BufferAttribute(new Uint16Array(ix),1));tg.setAttribute('position',new T.BufferAttribute(tp,3));tg.setAttribute('color',new T.BufferAttribute(tc,4))}
const tm=new T.Mesh(tg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));tm.frustumCulled=false;tm.renderOrder=1;scene.add(tm);
function tracks(c){let up=false;for(let w=0;w<4;w++){const q=c.W[w],t=TR[w];if(q.air||q.N<300||q.rock){t.on=false;continue}
   const rx=c.R[0],rz=c.R[2],l=Math.hypot(rx,rz)||1,hx=rx/l*RG.tw,hz=rz/l*RG.tw,y=q.y+.022;
   if(!t.on){Object.assign(t,{on:true,x:q.x,y,z:q.z,hx,hz});continue}
   if(Math.hypot(q.x-t.x,q.z-t.z)<.30)continue;
   const k=(w*NT+t.i)*4,a=clamp(.16+q.slip*.07,0,.5),v=[t.x-t.hx,t.y,t.z-t.hz,t.x+t.hx,t.y,t.z+t.hz,q.x-hx,y,q.z-hz,q.x+hx,y,q.z+hz];tp.set(v,k*3);
   for(let j=0;j<4;j++){tc[(k+j)*4]=.10;tc[(k+j)*4+1]=.055;tc[(k+j)*4+2]=.03;tc[(k+j)*4+3]=a}t.i=(t.i+1)%NT;Object.assign(t,{x:q.x,y,z:q.z,hx,hz});up=true}
  if(up){tg.attributes.position.needsUpdate=true;tg.attributes.color.needsUpdate=true}}

// ===== 音（すべて合成） =====
let AC=null,A={},muted=false;
function audio(){if(AC){AC.resume();return}const X=window.AudioContext||window.webkitAudioContext;if(!X)return;try{AC=new X()}catch(e){return}
  const g=(v,to)=>{const n=AC.createGain();n.gain.value=v;n.connect(to);return n},f=(t,fr,q,to)=>{const n=AC.createBiquadFilter();n.type=t;n.frequency.value=fr;n.Q.value=q;n.connect(to);return n};
  const cp=AC.createDynamicsCompressor();cp.connect(AC.destination);A.out=g(muted?0:.85,cp);
  const len=AC.sampleRate*2,b=AC.createBuffer(1,len,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;A.noise=b;
  const nz=(to,r=1)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=r;s.connect(to);s.start(0,Math.random());return s};
  A.eg=g(0,A.out);A.lp=f('lowpass',1500,.5,A.eg);A.eq=[1,2,3,4].reduce((to,_,i)=>{const n=f('peaking',500,1,to);n.gain.value=0;(A.pk=A.pk||[]).push(n);return n},A.lp);
  // 外で鳴っている感じの短い響き
  const room=AC.createConvolver(),ir=AC.createBuffer(2,AC.sampleRate*.30|0,AC.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);let w=0;for(let i=0;i<q.length;i++){w+=((Math.random()*2-1)-w)*.35;q[i]=w*Math.exp(-i/AC.sampleRate*20)}}room.buffer=ir;room.connect(g(.22,A.out));A.eg.connect(room);
  setEngine();
  A.gv=g(0,A.out);nz(f('bandpass',620,.5,A.gv));A.gh=g(0,A.out);nz(f('bandpass',2300,.7,A.gh),1.3);
  A.sc=g(0,A.out);A.s1=f('bandpass',1050,.8,A.sc);nz(A.s1,.9);A.s3=f('bandpass',300,.8,A.sc);nz(A.s3,.5);
  A.wd=g(0,A.out);nz(f('lowpass',420,.4,A.wd),.7)}
function thump(v,metal){if(!AC||muted)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(metal?150:88,t);o.frequency.exponentialRampToValueAtTime(metal?62:34,t+.16);g.gain.setValueAtTime(clamp(v,0,1)*.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g).connect(A.out);o.start(t);o.stop(t+.26);
  const s=AC.createBufferSource(),q=AC.createBiquadFilter(),h=AC.createGain();s.buffer=A.noise;q.type='bandpass';q.frequency.value=metal?760:380;q.Q.value=.8;h.gain.setValueAtTime(clamp(v,0,1)*(metal?.5:.35),t);h.gain.exponentialRampToValueAtTime(.001,t+(metal?.16:.12));s.connect(q).connect(h).connect(A.out);s.start(t,Math.random());s.stop(t+.2)}
// 回転数ごとの繰り返しを裏で作っておき、全部を同じ位相で鳴らして、今の回転数に近い2つだけを混ぜる
const LOOPS={};function bake(k,done){if(LOOPS[k]&&LOOPS[k].length===RPMS.length)return done&&done();const L=LOOPS[k]=LOOPS[k]||[];if(L.busy)return void setTimeout(()=>bake(k,done),60);L.busy=true;
  (function go(){if(L.length===RPMS.length){L.busy=false;return done&&done()}L.push([0,1].map(v=>engineLoop(ENGINES[k],RPMS[L.length],v)));setTimeout(go,4)})()}
let ekey='';
function setEngine(){const k=cfg.sound==='off'?'clear':cfg.sound;if(!AC||ekey===k)return;ekey=k;bake(k,()=>{if(ekey!==k)return;const E=ENGINES[k],old=A.src,t=AC.currentTime+.06;
  A.pk.forEach((n,i)=>{const q=E.eq[i];n.frequency.value=q?q[0]:500;n.Q.value=q?q[1]:1;n.gain.value=q?q[2]:0});
  A.src=LOOPS[k].map(pair=>pair.map(L=>{const b=AC.createBuffer(2,L.len,ESR);b.copyToChannel(L.out[0],0);b.copyToChannel(L.out[1],1);const n=AC.createBufferSource(),v=AC.createGain();n.buffer=b;n.loop=true;v.gain.value=0;n.playbackRate.value=er/L.rpm;n.connect(v).connect(A.eq);n.start(t);return{n,v,rpm:L.rpm,g:0}}));
  if(old)for(const p of old)for(const q of p){q.v.gain.setTargetAtTime(0,AC.currentTime,.03);q.n.stop(AC.currentTime+.2)}})}
const revs=c=>900+Math.max(0,c.rpm-900)*S.CARS[S.car].rk;   // V12らしく9000回転あたりまで回す
let er=900,el=0,sf=0;
function sound(c,scr,dt,pre){if(!AC)return;const t=AC.currentTime,s=(p,v,k=.04)=>p.setTargetAtTime(v,t,k);
  // はずみ車の重さ。車輪が跳ねても音程はふらつかない
  const tg=pre?pre[0]:revs(c),th=pre?pre[1]:c.thr*(c.shift>0?.25:1);er+=(tg-er)*(1-Math.exp(-dt*(pre?30:c.shift>0?15:tg>er?6:4)));el+=(th-el)*(1-Math.exp(-dt*14));
  if(A.src&&(sf^=1)){const r=Math.max(800,er*(1+.006*Math.sin(t*9)*(er<1500?1:0))),E=ENGINES[ekey],on=clamp(el*1.6,0,1);let m=0;while(m<RPMS.length-2&&r>RPMS[m+1])m++;const w=clamp(Math.log(r/RPMS[m])/Math.log(RPMS[m+1]/RPMS[m]),0,1);
    A.src.forEach((p,i)=>{const h=i===m?1-w:i===m+1?w:0;p.forEach((q,l)=>{q.n.playbackRate.setTargetAtTime(r/q.rpm,t,.02);const v=h*(l?on:1-on);if(Math.abs(v-q.g)>.004||(!v&&q.g)){q.g=v;s(q.v.gain,v,.022)}})});
    const x=er/9000;s(A.lp.frequency,E.lp[0]+E.lp[1]*(.25*x+.75*el)*(.45+.55*x));s(A.eg.gain,title&&!pre?0:E.vol*(.62+.42*el+.50*x),.05)}
  if(pre)return;
  let sl=0,on=0;for(const w of c.W)if(!w.air){on++;sl=Math.max(sl,w.slip)}const r=on?clamp(c.speed/26,0,1):0;s(A.gv.gain,.17*r+.10*clamp(sl/7,0,1)*(on?1:0));s(A.gh.gain,.03*r+.07*clamp(sl/8,0,1)*(on?1:0));
  s(A.sc.gain,clamp(scr,0,1)*(.25+.75*Math.random())*.55,.018);s(A.s1.frequency,800+500*Math.random()+c.speed*25,.03);s(A.wd.gain,.22*clamp((c.speed-10)/40,0,1),.2)}

// ===== 操作 =====
const inp={steer:0,pedal:0,hand:false},keys={};let yawOff=0,pitOff=0,lookT=0,zoom=1,elev=.35,camTip=0;
const ORB={},inside=()=>cam===2||cam===3,ZMAX=()=>cam===4?2.2:2.6;   // 視点ごとの位置 [回り込み, 高さ, 遠さ]
const keepOrb=()=>{if(!inside())ORB[cam]=[yawOff,pitOff,zoom]},homeCam=()=>{yawOff=pitOff=0;zoom=1;keepOrb()},loadOrb=()=>{[yawOff,pitOff,zoom]=!inside()&&ORB[cam]||[0,0,1]};
const kn=document.querySelector('#steer b'),pk=document.querySelector('#lever b'),pu=document.querySelectorAll('#lever u'),PH=196;
let tS=0,tP=0;                                   // 指の位置（-1〜1）
let round=false,turn=0;const LOCK=270;            // くるくる回すハンドル: 右回りが正、左右に3/4回転ずつ
const held={};
const mid=el=>{let x=el.offsetLeft,y=el.offsetTop;if(el.offsetLeft===undefined){const r=getComputedStyle(el);x=VW-parseFloat(r.right)-parseFloat(r.width);y=VH-parseFloat(r.bottom)-parseFloat(r.height);return[x+parseFloat(r.width)/2,y+parseFloat(r.height)/2,parseFloat(r.width)]}return[x+el.offsetWidth/2,y+el.offsetHeight/2,el.offsetWidth]};
const angle=(x,y,m)=>Math.hypot(x-m[0],y-m[1])<m[2]*.09?null:Math.atan2(y-m[1],x-m[0]);
let tap=0;
function zone(el,role){
  const go=(h,x,y)=>{
    if(role==='L'){const d=h.y-y;tP=d>0?clamp((d-3)/108,0,1):-clamp((-d-3)/50,0,1)}
    else if(role==='M'){const o=held.M2;h.cx=x;h.cy=y;lookT=0;h.mv=Math.max(h.mv,Math.hypot(x-h.x,y-h.y));
      if(o){if(!inside())zoom=clamp(h.zo*h.pd/Math.max(30,Math.hypot(x-o.cx,y-o.cy)),.45,ZMAX());x=(x+o.cx)/2;y=(y+o.cy)/2}
      yawOff=h.yo-(x-h.x)*.0115;if(!inside())yawOff=Math.atan2(Math.sin(yawOff),Math.cos(yawOff));pitOff=inside()?clamp(h.po+(y-h.y)*.0062,-.55,1.15):clamp(h.po+(y-h.y)*.0062,.03-elev,1.50-elev)}
    else if(round){const a=angle(x,y,h.m);if(a!==null&&h.a!==null){let d=a-h.a;d-=Math.round(d/6.28319)*6.28319;turn=clamp(turn+d*57.2958,-LOCK,LOCK)}h.a=a}
    else tS=clamp(-(x-h.cx)/76,-1,1)};
  const anchor=h=>{const o=held.M2;h.x=o?(h.cx+o.cx)/2:h.cx;h.y=o?(h.cy+o.cy)/2:h.cy;h.yo=yawOff;h.po=pitOff;h.zo=zoom;if(o)h.pd=Math.max(30,Math.hypot(h.cx-o.cx,h.cy-o.cy))};
  el.addEventListener('pointerdown',e=>{if(held[role]){if(role==='M'&&!held.M2){e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=local(e);held.M2={id:e.pointerId,cx:x,cy:y};held.M.mv=99;anchor(held.M)}return}e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=local(e),h=held[role]={id:e.pointerId,x,y,cx:x,cy:y,yo:yawOff,po:pitOff,zo:zoom,mv:0};
    if(role==='R'){if(round){h.m=mid($('wheel'));h.a=angle(x,y,h.m)}else{const m=mid($('steer'));h.cx=Math.abs(x-m[0])<m[2]/2+14&&Math.abs(y-m[1])<62?m[0]:x;go(h,x,y)}}}); // 帯の上なら触れた位置、外なら動かした量
  el.addEventListener('pointermove',e=>{const h=held[role],o=role==='M'&&held.M2;if(o&&o.id===e.pointerId){[o.cx,o.cy]=local(e);go(h,h.cx,h.cy)}else if(h&&h.id===e.pointerId)go(h,...local(e))});
  const up=e=>{const h=held[role],o=role==='M'&&held.M2;if(o&&(o.id===e.pointerId||h&&h.id===e.pointerId)){if(h.id===e.pointerId){h.id=o.id;h.cx=o.cx;h.cy=o.cy}held.M2=null;anchor(h);return}if(!h||h.id!==e.pointerId)return;held[role]=null;if(role==='L')tP=0;if(role==='R')tS=0;
    if(role==='M'){if(h.mv<8){const n=e.timeStamp;if(n-tap<400){homeCam();saveOrb();tap=0}else tap=n}else if(!inside()){keepOrb();saveOrb();if(camTip<2&&Math.abs(yawOff)>.5){camTip++;tip('2回たたくと、カメラが元の位置に戻る',2600)}}}};
  for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)}
zone($('zL'),'L');zone($('zR'),'R');zone($('zM'),'M');
const letGo=()=>{held.L=held.R=held.M=held.M2=null;held.H=false;tP=0;tS=0;$('hand').classList.remove('on')};
for(const n of['touchend','touchcancel'])document.addEventListener(n,e=>{if(!e.touches.length)letGo()});
addEventListener('blur',letGo);document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo()});
const hb=$('hand');hb.addEventListener('pointerdown',e=>{e.preventDefault();hb.setPointerCapture(e.pointerId);held.H=true;hb.classList.add('on')});for(const k of['pointerup','pointercancel','lostpointercapture'])hb.addEventListener(k,()=>{held.H=false;hb.classList.remove('on')});
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;keys[e.code]=true;if(/Arrow|Space/.test(e.code)&&!title)e.preventDefault();if(title||e.repeat)return;if(e.code==='KeyR')recover();if(e.code==='KeyC')nextCam();if(e.code==='KeyM')mute()});
addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
let kS=0,kP=0;
const deep=x=>x**1.3;                             // 下のほうほど細かく効く
function controls(dt){const L=(keys.ArrowLeft||keys.KeyA?1:0)-(keys.ArrowRight||keys.KeyD?1:0),U=(keys.ArrowUp||keys.KeyW?1:0),D=(keys.ArrowDown||keys.KeyS?1:0),soft=keys.ShiftLeft||keys.ShiftRight;
  kS+=clamp(L-kS,-4.5*dt,4.5*dt);const kt=U?(soft?.42:1):D?-1:0;kP+=clamp(kt-kP,-5*dt,(U?1.9:5)*dt);
  // 手を離して走ると、進んだ距離に応じて中央へ戻る。速いほど速く戻り、止まっていれば角度が残る
  if(round&&!held.R&&turn){const v=Math.abs(c.fs),q=7*(1-Math.exp(-1.3*v/7)),n=Math.abs(turn)*Math.exp(-q*dt)-v*dt*4;turn=Math.sign(turn)*Math.max(0,n)}
  if(round)tS=-turn/LOCK;
  let s=tS||kS,p=tP||kP,h=!!held.H||!!keys.Space;
  const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(g=>g);if(gp){const x=gp.axes[0]||0;if(Math.abs(x)>.08)s=-x;const g=gp.buttons[7]?.value||0,b=gp.buttons[6]?.value||0;if(g>.02)p=g;else if(b>.02)p=-b;if(gp.buttons[0]?.pressed)h=true}
  inp.steer=Math.sign(s)*Math.abs(s)**(round?1.1:1.35);inp.pedal=p>0?deep(p):p;inp.hand=h;
  INN.turn=-s*LOCK;
  if(round){$('rot').setAttribute('transform',`rotate(${INN.turn})`);const a=-s*135*Math.PI/180;$('arc').setAttribute('d',Math.abs(s)<.01?'':`M0-94A94 94 0 0 ${a>0?1:0} ${94*Math.sin(a)} ${-94*Math.cos(a)}`)}
  else kn.style.transform=`translateX(${-s*71}px)`;
  const z=PH*.33,o=p>0?p*(PH-z-18):p*(z-18);pk.style.transform=`translateY(${-o}px)`;pu[0].style.height=Math.max(0,o)+'px';pu[1].style.height=Math.max(0,-o)+'px'}

// ===== 状態 =====
let title=true,cam=0,ready=false;const c=S.newCar();c.char='mid';
const cfg={car:'rally',wheel:'slide',rough:'1',char:'mid',sound:'clear',aid:'on',step:0,best:0,sec:0,tb:{}};
try{const v=JSON.parse(localStorage.getItem('akuro1')||'{}');if(S.CARS[v.car])cfg.car=v.car;if(S.CHAR[v.char])cfg.char=v.char;if(v.sound==='off'||ENGINES[v.sound])cfg.sound=v.sound;cfg.best=clamp(v.best|0,0,S.STEPS-1);cfg.step=clamp(v.step|0,0,cfg.best);if(v.wheel==='round')cfg.wheel='round';if(v.aid==='off')cfg.aid='off';if(v.orb)for(const k of[0,1,4]){const o=v.orb[k];if(Array.isArray(o)&&o.length===3&&o.every(Number.isFinite))ORB[k]=[clamp(o[0],-3.2,3.2),clamp(o[1],-1.5,1.5),clamp(o[2],.45,2.6)]}loadOrb();cfg.sec=clamp(v.sec|0,0,S.AN-1);if(v.tb&&typeof v.tb==='object')for(const k in v.tb)if(Number.isFinite(v.tb[k]))cfg.tb[k]=v.tb[k];if(['0.6','1','1.45'].includes(v.rough))cfg.rough=v.rough}catch(e){}
const saveOrb=()=>{cfg.orb=ORB;save()};
const save=()=>{try{localStorage.setItem('akuro1',JSON.stringify(cfg))}catch(e){}};
const press=(id,v)=>{for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.v===v)};
function apply(){if(S.car!==cfg.car){S.setCar(cfg.car);useCar(cfg.car);INN.show(cam===2&&!title)}c.char=cfg.char;round=cfg.wheel==='round';muted=cfg.sound==='off';document.body.classList.toggle('round',round);tS=0;turn=0;if(A.out)A.out.gain.value=muted?0:.85;
  for(const g of document.querySelectorAll('[data-set]'))for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.v===cfg[g.dataset.set])}
function tip(t,ms=2600){const e=$('tip');e.textContent=t;e.classList.add('on');clearTimeout(tip.t);tip.t=setTimeout(()=>e.classList.remove('on'),ms)}
let trialS=0,camYaw=0,camP=new T.Vector3(),camL=new T.Vector3(),snap=true,shake=0,prevN=0;
function clearMarks(){$('scr').replaceChildren();for(const t of TR)t.on=false}
let now=-1;
const LAND={'小岩':'足ならし','段差':'低い切れ目を探して、縫って登る','ガレ場':'勢いをつける。空転したら負け','ねじれ':'タイヤが浮く。ゆっくり傾ける','大岩':'岩のあいだを縫う','一枚岩':'食いつくが急。まっすぐ、途中で止めない'};
// 旗: 次の踊り場の目印
const FLAG=[0,1].map(()=>{const g=new T.Group(),c=document.createElement('canvas');c.width=128;c.height=80;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const p=new T.Mesh(new T.CylinderGeometry(.045,.05,3.6,8),new T.MeshLambertMaterial({color:col('#fbf0d8')}));p.position.y=1.5;p.castShadow=true;
  const f=new T.Mesh(new T.PlaneGeometry(1.5,.94),new T.MeshLambertMaterial({map:t,side:T.DoubleSide}));f.position.set(-.80,2.75,0);f.rotation.y=Math.PI;f.castShadow=true;g.add(p,f);g.visible=false;scene.add(g);return{g,c,t}});
function flags(){FLAG.forEach((F,i)=>{const n=now+i+1;F.g.visible=now>=0;if(now<0)return;const z=n*S.SL+1.2,x=S.lineX(z)+4.3;F.g.position.set(x,S.ground(x,z),z);const q=F.c.getContext('2d');q.fillStyle=i?'#16a39b':'#ea4a2a';q.fillRect(0,0,128,80);q.fillStyle='#fff';q.font='900 54px "Dela Gothic One",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(n+1,64,43);F.t.needsUpdate=true})}
function setStep(n,say){now=n;document.body.classList.toggle('climb',n>=0);flags();if(n<0)return;const k=S.KIND[S.kindOf(n)];$('sno').textContent=`${n+1}段目 ${k}`;$('sdn').disabled=n<=0;$('sup').disabled=n>=S.STEPS-1;
  cfg.step=n;if(n>cfg.best)cfg.best=n;save();if(say)tip(`${n+1}段目 ${k}: ${LAND[k]}`,4200)}
function toStep(n){n=clamp(n,0,S.STEPS-1);if(tn>=0)setSec(-1);const p=S.landing(n),far=Math.hypot(p.x-c.px,p.z-c.pz)>140;S.place(c,p);camYaw=p.yaw;snap=true;if(inside())yawOff=pitOff=0;clearMarks();press('spots','climb');light(1);setStep(n,true);if(far)arrive()}
const light=v=>{SUN.set(...(v?[-.66,.50,-.46]:[-.62,.50,.60])).normalize()};
function arrive(){ready=false;tip('移動中',1500);setTimeout(()=>prep(c.px,c.pz,()=>{snap=true;if(now>=0)setStep(now,true);if(tn>=0)setSec(tn)}),30)}
function go(spot){if(spot==='climb')return toStep(cfg.step);if(spot==='trial')return toSec(cfg.sec);if(tn>=0)setSec(-1);const p=S.SPOT[spot],far=Math.hypot(p.x-c.px,p.z-c.pz)>420;setStep(-1);light(0);S.place(c,p);if(far)arrive();camYaw=p.yaw;snap=true;if(inside())yawOff=pitOff=0;clearMarks();press('spots',spot);
  if(!title)tip({plaza:'丘、大穴、コブ、洗濯板。好きな所へ',forest:'わだちと穴と丸太。またぐか、よけるか',rock:'浮いたタイヤは朱色、空転は黄色'}[spot],5200)}
function recover(){if(tn>=0)return toSec(tn);if(now>=0)return toStep(now);const yaw=Math.atan2(c.R[6],c.R[8]),sn=Math.sin(yaw),cs=Math.cos(yaw);let best=null;S.gather(c.px,c.pz);
  for(const[f,l]of[[0,0],[-1.6,0],[1.6,0],[0,1.4],[0,-1.4],[-2.6,1],[-2.6,-1]]){const x=c.px+sn*f+cs*l,z=c.pz+cs*f-sn*l;let lo=1e9,hi=-1e9;for(let a=-2;a<=2;a++)for(let b=-3;b<=3;b++){const h=S.surf(x+cs*a*.4+sn*b*.6,z-sn*a*.4+cs*b*.6);lo=Math.min(lo,h);hi=Math.max(hi,h)}const v=hi-lo+Math.hypot(f,l)*.06;if(!best||v<best.v)best={v,x,z}}
  S.place(c,{x:best.x,z:best.z,yaw}); // 近くのいちばん平らな所に立て直す
  clearMarks();snap=true}
const CAMS=['うしろ','足もと','運転席','ボンネット','上から'];
function setCam(n){keepOrb();cam=n;snap=true;loadOrb();INN.show(cam===2&&!title)}
function nextCam(){setCam((cam+1)%5);tip('視点: '+CAMS[cam],1200)}
let wasOn='clear';function mute(){if(!muted)wasOn=cfg.sound;cfg.sound=muted?wasOn:'off';apply();save();if(!muted)setEngine()}
function start(spot){audio();title=false;pv=0;document.body.classList.remove('title');go(spot);setCam(cam)}
document.querySelector('.go').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&ready)start(b.dataset.v)});
$('spots').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)});
for(const g of document.querySelectorAll('[data-set]'))g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=g.dataset.set,ch=cfg[k]!==b.dataset.v;cfg[k]=b.dataset.v;if(!title||k==='sound')audio();apply();save();if(k==='rough'&&ch)regrow();if(k==='car'&&ch)swap();if(k==='sound'&&!muted){setEngine();pv=3.9;A.out.gain.value=.85}});
// 乗り換え: 大きさが違うので、近くの平らな所（岩登りでは踊り場）に置き直す
function swap(){if(title){S.place(c,S.A[66]);ak=66;snap=true}else{recover();tip({rally:'ラリーカー: 軽くて速い。床下に注意',suv:'キャンプSUV: 床が高く、足が長い。重いので早めにブレーキ',crawl:'競技SUV: 後ろのタイヤも切れて小回り。足が一番長い'}[cfg.car],3600)}}
let pv=0;const RV=[[0,900,0],[.12,900,1],[1.0,6200,1],[1.25,5200,0],[1.65,2700,0],[1.75,2900,1],[2.75,8900,1],[2.9,8700,0],[3.7,1300,0],[3.9,900,0]]; // 試し聞きの空ぶかし
let paused=false;const freeze=v=>{paused=v;pv=0;if(A.out)v?A.out.gain.setTargetAtTime(0,AC.currentTime+1.1,.1):(A.out.gain.cancelScheduledValues(0),A.out.gain.value=muted?0:.85);if(v&&A.eg)A.eg.gain.setTargetAtTime(0,AC.currentTime,.08)};
const panel=v=>{paused=v;pv=0;letGo();$('set').hidden=!v;if(A.out){A.out.gain.cancelScheduledValues(0);A.out.gain.value=v||muted?0:.85}};
$('r1').addEventListener('click',()=>{freeze(false);toSec(tn)});$('r2').addEventListener('click',()=>{freeze(false);toSec(tn+1)});
$('cfg').addEventListener('click',()=>panel(true));$('back').addEventListener('click',()=>panel(false));
$('sdn').addEventListener('click',()=>tn>=0?toSec(tn-1):toStep(now-1));$('sup').addEventListener('click',()=>tn>=0?toSec(tn+1):toStep(now+1));
$('cam').addEventListener('click',nextCam);$('fix').addEventListener('click',recover);
document.addEventListener('visibilitychange',()=>{if(!AC)return;document.hidden?AC.suspend():AC.resume()});
addEventListener('pointerdown',()=>{if(AC&&AC.state!=='running')AC.resume()});
apply();press('spots','plaza');
// 車輪の図
const svg=(t,a)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);return e};
const wI=[[7,20],[62,20],[7,74],[62,74]].map(([x,y])=>{const b=svg('rect',{x,y,width:13,height:25,rx:4,stroke:'#fbf1dc','stroke-width':2,fill:'#fbf1dc'});$('whl').append(b);return b});

// ===== 競技「トライアル」: 門・目安・見返し =====
let tn=-1,tr=null,resT=0;
const GATE=[0,1,2,3,4].map(i=>{const cv=document.createElement('canvas');cv.width=cv.height=96;const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;const g=new T.Group();g.visible=false;scene.add(g);
  const bands=[0,1,2,3,4,5].map(k=>[new T.CylinderGeometry(.032,.032,.26,8),k%2?'#fbf0d8':'#ea4a2a',at(0,.13+k*.26,0)]),geo=merge([...bands,[new T.CylinderGeometry(.11,.14,.05,10),'#2b2522',at(0,.0,0)]]);
  const P=[0,1].map(()=>{const p=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));p.castShadow=true;g.add(p);p.ang=0;return p});
  const b=new T.Mesh(new T.PlaneGeometry(.46,.46),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));b.position.set(0,1.80,0);P[0].add(b);return{g,P,b,cv,tx,st:-1}});
const lineM=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:col('#f0b53c'),transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}));
lineM.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(17*2*3),3));{const ix=[];for(let i=0;i<16;i++){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}lineM.geometry.setIndex(ix)}lineM.frustumCulled=false;lineM.visible=false;lineM.renderOrder=2;scene.add(lineM);
function plate(i,st){const G=GATE[i];if(G.st===st)return;G.st=st;const q=G.cv.getContext('2d');q.fillStyle=['#ea4a2a','#16a39b','#16a39b','#5a504a','#f0b53c'][st];q.fillRect(0,0,96,96);q.fillStyle=st===4?'#2b1c14':'#fff';q.font='900 64px "Dela Gothic One",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(i+1,48,52);G.tx.needsUpdate=true}
function gates(){GATE.forEach((G,i)=>{G.g.visible=!!tr;if(!tr)return;const g=tr.g[i];G.P.forEach((p,s)=>{const o=g.P[s];p.position.set(o.x,S.ground(o.x,o.z)-.02,o.z);p.quaternion.set(0,0,0,1);p.ang=0});G.b.rotation.y=Math.atan2(g.tx,g.tz)+Math.PI;G.st=-1;plate(i,i?0:4)});goal()}
function goal(){const on=tr&&tr.i<5;lineM.visible=!!on;if(!on)return;const g=tr.g[tr.i],a=lineM.geometry.attributes.position,[A,B]=g.P;for(let k=0;k<=16;k++){const t=k/16,x=mix(A.x,B.x,t),z=mix(A.z,B.z,t),y=S.ground(x,z)+.05;a.setXYZ(k*2,x-g.tx*.07,y,z-g.tz*.07);a.setXYZ(k*2+1,x+g.tx*.07,y,z+g.tz*.07)}a.needsUpdate=true}
function setSec(n){tn=n;tr=n<0?null:JUDGE.start(n);document.body.classList.toggle('trial',n>=0);resT=0;$('res').hidden=true;gates();if(n<0)return;
  $('sno').textContent=`第${n+1}区間`;$('sdn').disabled=n<=0;$('sup').disabled=n>=S.AN-1;cfg.sec=n;save();score();tip(S.AK[n].map((k,i)=>k===6&&S.gravelA(n)?'砂利の峠':S.OB[k]).join(' → '),4200)}
function toSec(n){n=clamp(n,0,S.AN-1);const p=S.startA(n),far=Math.hypot(p.x-c.px,p.z-c.pz)>160;setStep(-1);S.place(c,p);camYaw=p.yaw;snap=true;if(inside())yawOff=pitOff=0;clearMarks();press('spots','trial');light(1);setSec(n);if(far)arrive()}
function score(){const e=$('pen');e.firstElementChild.textContent=tr.total;e.lastElementChild.textContent=`門 ${Math.min(tr.i+1,5)}/5`}
function chime(fr,gap=.07,type='sine',v=.16,len=.28){if(!AC||muted)return;fr.forEach((f,i)=>{const t=AC.currentTime+i*gap,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(A.out);o.start(t);o.stop(t+len+.03)})}
function judge(dt){
  for(const e of JUDGE.update(tr,c,dt)){
    if(e.k==='gate'){plate(e.i,1);const[l,r]=e.cm;tip(l&&r?`門${e.i+1}　左 ${l}cm　右 ${r}cm`:`門${e.i+1}　通過`,2200);if(l&&r)chime([523*1.122**e.i,784*1.122**e.i])}
    else if(e.k==='done')resT=.9;
    else{tip(`${JUDGE.NAME[e.k]}　減点 ${JUDGE.PT[e.k]}`,1900);chime([196,147],.09,'triangle',.24,.22);if(e.k==='miss')plate(e.i,3);const q=$('pen');q.classList.add('ng');clearTimeout(judge.t);judge.t=setTimeout(()=>q.classList.remove('ng'),500)}
    score();goal();if(tr.i<5&&GATE[tr.i].st===0)plate(tr.i,4)}
  tr.g.forEach((g,i)=>g.P.forEach((p,s)=>{if(!p.hit)return;const m=GATE[i].P[s];if(m.ang>=1.35)return;m.ang=Math.min(1.35,m.ang+dt*5);const v=Math.hypot(p.vx,p.vz)||1;vA.set(p.vx/v*Math.sin(m.ang),Math.cos(m.ang),p.vz/v*Math.sin(m.ang));m.quaternion.setFromUnitVectors(UPV,vA)}));
  if(resT>0&&(resT-=dt)<=0)result()}
// --- 目安: タイヤの通り道（前輪=白、後輪=青緑）と、レバーの「登れて空転しない範囲」 ---
const NG=10,dots=new T.InstancedMesh(new T.CircleGeometry(.078,10).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),NG*4);dots.frustumCulled=false;dots.visible=false;dots.renderOrder=3;scene.add(dots);
{const a=col('#fff6e2'),b=col('#3fe0d2');for(let i=0;i<NG*4;i++)dots.setColorAt(i,i<NG*2?a:b)}
let w0=0,w1=1;const mt=new T.Matrix4();
function aids(dt){const near=(tr||now>=0)&&!title&&cfg.aid==='on',W=$('win');dots.visible=near&&!!tr&&c.up>.5&&!tr.done;
  if(dots.visible){const wb=S.CARS[S.car].wb,rs=c.rsteer||0,k=(Math.tan(c.steer)-Math.tan(rs))/wb,rv=c.gear<0?-1:1,y0=Math.atan2(c.R[6],c.R[8]);let x=c.px+Math.sin(y0)*S.WZ[2],z=c.pz+Math.cos(y0)*S.WZ[2],a=y0;const st=.60;
    for(let i=0;i<NG;i++){for(let j=0;j<4;j++){a+=rv*k*st/4;x+=rv*Math.sin(a+rs)*st/4;z+=rv*Math.cos(a+rs)*st/4}
      for(let q=0;q<4;q++){const f=q<2?wb:0,s=(q&1?-1:1)*S.WX,X=x+Math.sin(a)*f+Math.cos(a)*s,Z=z+Math.cos(a)*f-Math.sin(a)*s,e=1.1-i*.035;mt.makeScale(e,1,e).setPosition(X,S.surf(X,Z)+.045,Z);dots.setMatrixAt(q*NG+i,mt)}}
    dots.instanceMatrix.needsUpdate=true}
  const on=near&&c.speed<8&&c.gear>0&&c.cnt>1;W.hidden=!on;if(!on)return;
  const[a,b]=S.window(c),h=1-Math.exp(-dt*9);w0+=(a-w0)*h;w1+=(b-w1)*h;const L=PH*.67-18,lo=w0**(1/1.3)*L,hi=w1**(1/1.3)*L,tight=hi<lo+5;
  W.style.bottom=PH*.33+Math.min(lo,hi)+'px';W.style.height=Math.max(4,Math.abs(hi-lo))+'px';W.className=tight?'ng':''}
// --- 走りの見返し ---
function result(){const t=tr;letGo();freeze(true);const b=cfg.tb[tn],best=b===undefined?t.total:Math.min(b,t.total);cfg.tb[tn]=best;save();
  $('rt').textContent=`第${tn+1}区間`;$('rp').textContent=t.total?t.total:'クリーン';$('rp').className=t.total?'':'ok';$('ru').textContent=t.total?'減点':'減点なし';
  $('rl').innerHTML=Object.keys(t.cnt).filter(k=>t.cnt[k]).map(k=>`<li><span>${JUDGE.NAME[k]}${t.cnt[k]>1?' ×'+t.cnt[k]:''}</span><b>${t.cnt[k]*JUDGE.PT[k]}</b></li>`).join('');
  $('rb').textContent=b!==undefined&&t.total<b?`自己ベスト更新（前は ${b}）`:`自己ベスト ${best===0?'クリーン':best}`;$('r2').disabled=tn>=S.AN-1;$('res').hidden=false;chart(t);chime(t.total?[392,523]:[523,659,784,1047],.10)}
function chart(t){const cv=$('rc'),W=cv.clientWidth,H=cv.clientHeight,d=Math.min(devicePixelRatio||1,2);cv.width=W*d;cv.height=H*d;const q=cv.getContext('2d');q.scale(d,d);
  const z0=tn*S.AL,X=z=>34+(z-z0-3)/(60-3)*(W-46),sc=(W-46)/57,pw=S.CARS[S.car].gw*2,ah=Math.min(58,H*.26),mh=H-ah-34,f=(s,w=700)=>q.font=`${w} ${s}px "Zen Kaku Gothic New","Hiragino Sans",sans-serif`;
  const xs=t.g.map(g=>g.x),cx=(Math.min(...xs)+Math.max(...xs))/2,sy=Math.min(sc*1.15,(mh-26)/(Math.max(...xs)-Math.min(...xs)+5)),Y=x=>18+(mh-18)/2-(x-cx)*sy;
  q.textBaseline='alphabetic';S.AK[tn].forEach((k,i)=>{const a=X(z0+9+i*12+1.5),b=X(z0+9+i*12+10.5);q.fillStyle='rgba(251,241,220,.07)';q.fillRect(a,0,b-a,H-16);q.fillStyle='rgba(251,241,220,.80)';f(12);q.textAlign='center';q.fillText(S.OB[k],(a+b)/2,13)});
  const L=t.log,path=()=>{q.beginPath();L.forEach((p,i)=>i?q.lineTo(X(p[1]),Y(p[0])):q.moveTo(X(p[1]),Y(p[0])))};q.lineJoin=q.lineCap='round';
  q.strokeStyle='rgba(22,163,155,.38)';q.lineWidth=pw*sy;q.lineCap='butt';path();q.stroke();q.strokeStyle='#fbf1dc';q.lineWidth=1.6;path();q.stroke();
  for(let i=1;i<L.length;i++){const fl=L[i][4];if(!(fl&3))continue;q.strokeStyle=fl&2?'#ff6a48':'#f0b53c';q.lineWidth=5;q.lineCap='round';q.beginPath();q.moveTo(X(L[i-1][1]),Y(L[i-1][0]));q.lineTo(X(L[i][1]),Y(L[i][0]));q.stroke()}
  t.g.forEach((g,i)=>{g.P.forEach((p,s)=>{q.fillStyle=p.hit?'#ff6a48':'#fff';q.beginPath();q.arc(X(p.z),Y(p.x),p.hit?5:3.6,0,7);q.fill();const m=t.cm[i];if(m||p.hit){q.fillStyle=p.hit?'#ffb19c':'rgba(251,241,220,.9)';f(11);q.textAlign='center';q.fillText(p.hit?'接触':m[s],X(p.z),Y(p.x)+(s?15:-7))}})});
  const y1=H-16,y0=y1-ah;q.fillStyle='rgba(251,241,220,.10)';q.fillRect(34,y0,W-46,ah);
  q.beginPath();q.moveTo(X(L[0]?.[1]??z0),y1);for(const p of L)q.lineTo(X(p[1]),y1-clamp(p[3],0,1)**(1/1.3)*ah);q.lineTo(X(L[L.length-1]?.[1]??z0),y1);q.fillStyle='rgba(22,163,155,.75)';q.fill();
  for(const p of L)if(p[4]&1){q.fillStyle='#f0b53c';q.fillRect(X(p[1])-1,y1-clamp(p[3],0,1)**(1/1.3)*ah,2.5,clamp(p[3],0,1)**(1/1.3)*ah)}
  q.fillStyle='rgba(251,241,220,.85)';f(11);q.textAlign='left';q.save();q.translate(12,y0+ah/2);q.rotate(-Math.PI/2);q.textAlign='center';q.fillText('アクセル',0,0);q.restore();q.save();q.translate(12,18+(mh-18)/2);q.rotate(-Math.PI/2);q.textAlign='center';q.fillText('通った線',0,0);q.restore();
  const lg=[['#fbf1dc','車の中心'],['#f0b53c','空転'],['#ff6a48','接触・こすり']];let x=34;for(const[k,s]of lg){q.fillStyle=k;q.fillRect(x,H-9,12,4);q.fillStyle='rgba(251,241,220,.85)';f(11);q.textAlign='left';q.fillText(s,x+16,H-3);x+=q.measureText(s).width+32}
  q.textAlign='right';q.fillText('門の数字は左右の余り（cm）',W-8,H-3)}

// ===== タイトル中の自動運転（岩道をゆっくり） =====
let ak=0;function auto(){const P=S.A;if(ak>P.length-6||c.up<.4){ak=66;S.place(c,P[66]);snap=true}while(Math.hypot(P[ak].x-c.px,P[ak].z-c.pz)<4&&ak<P.length-1)ak++;
  let e=Math.atan2(P[ak].x-c.px,P[ak].z-c.pz)-Math.atan2(c.R[6],c.R[8]);e=Math.atan2(Math.sin(e),Math.cos(e));if(ak>112){ak=66;S.place(c,P[66]);snap=true}
  return{steer:clamp(e*2.2,-1,1),pedal:clamp((1.7-c.fs)*.45,-.6,.75),hand:false}}

// ===== 毎フレーム =====
const DT=1/240;let acc=0,last=0,scr=0,hudT=0,flip=0,under=.27,airT=0,avg=16,cool=0,qWait=260,qPrev=0,qD=1,qLock=false;
const V=(x,y,z)=>new T.Vector3(x,y,z),q4=new T.Quaternion(),look=V(0,0,0),want=V(0,0,0),f3=V(0,0,0),u3=V(0,1,0),hF=V(0,0,1),hU=V(0,1,0);let hy=0,hB=0,tiltS=0,climbS=0;
function marks(){const g=$('scr');let best=null;for(const h of c.hits)if(h.belly&&h.rock&&h.v>.15&&(!best||h.N>best.N))best=h;if(!best)return;
  const x=41-best.lx*22,y=56-best.lz*24,l=clamp(best.v*1.6,2,7);g.append(svg('path',{d:`M${x+(Math.random()-.5)*5} ${y-l/2}v${l}`,opacity:.8}));if(g.childNodes.length>70)g.firstChild.remove()}
function effects(dt){const sp=c.speed;let hard=0,sc=0;
  for(const h of c.hits){const e=h.N/9000/S.km;if(h.belly||h.rock){const k=e*clamp(h.v/1.2,0,1.3);sc=Math.max(sc,k);if(h.rock&&h.v>.8&&Math.random()<k*.5){for(let i=0;i<2;i++)puff(h.x,h.y+.03,h.z,c.vx*.5+(Math.random()-.5)*2.4,.6+Math.random()*1.8,c.vz*.5+(Math.random()-.5)*2.4,.25+Math.random()*.25,.022,0,SPK,1,9)}}
    if(h.vn<-.7)hard=Math.max(hard,h.N/26000/S.km*clamp(-h.vn/2,0,1))}
  scr+=(clamp(sc,0,1)-scr)*Math.min(1,dt*20);
  cool-=dt;if(hard>.12&&cool<0){thump(hard,true);cool=.13;shake=Math.max(shake,hard*.5);if(navigator.vibrate)try{navigator.vibrate(18)}catch(e){}}
  let air=c.W.every(w=>w.air);if(air)airT+=dt;else{if(airT>.28){const k=clamp(airT*.7,0,1);thump(k,false);shake=Math.max(shake,k*.55);for(let i=0;i<10;i++){const w=c.W[i&3];if(!w.air)puff(w.x,w.y+.1,w.z,c.vx*.3+(Math.random()-.5)*3,1+Math.random(),c.vz*.3+(Math.random()-.5)*3,.9,.4,2.2,DUST,.34,-.1)}}airT=0}
  for(let i=0;i<4;i++){const w=c.W[i];if(w.air||w.N<400)continue;const k=w.slip*.10+Math.max(0,sp-7)*.011,rate=(w.rock?.3:1)*k*60*dt;
    for(let m=Math.min(4,Math.floor(rate+Math.random()));m>0;m--){if(w.mud>.45&&Math.random()<.75)break;const d=w.road>.4?(w.rock?DUSTR:DUST):DUSTG,sl=w.w*S.RW-(w.vl||0);puff(w.x-c.R[6]*.2,w.y+.12,w.z-c.R[8]*.2,c.vx*.28-c.R[6]*sl*.16+(Math.random()-.5)*1.4,.5+Math.random()*.8,c.vz*.28-c.R[8]*sl*.16+(Math.random()-.5)*1.4,.8+Math.random()*.9,.35,1.5+sp*.055,d,w.road>.4?.34:.18,-.15)}
    const H=isPud(Math.floor(w.x/S.CH),Math.floor(w.z/S.CH)),wet=H&&Math.hypot(w.x-H.x,w.z-H.z)<H.r*.8&&w.y<H.lv;
    if(wet&&sp>1)for(let m=Math.floor(clamp(sp*.5,0,5)*60*dt+Math.random());m>0;m--){const k=i&1?-1:1,q=.3+Math.random()*.5;puff(w.x,H.lv+.05,w.z,c.vx*.5+c.R[0]*k*sp*q*.45+(Math.random()-.5),1+sp*.16*Math.random()+.8,c.vz*.5+c.R[2]*k*sp*q*.45+(Math.random()-.5),.5+Math.random()*.35,.05+Math.random()*.09,0,Math.random()<.5?WATER:MUDC,1,9)}
    else if(w.mud>.45&&sp+w.slip>2&&Math.random()<40*dt){const sl=clamp((w.w*S.RW-(w.vl||0))*.4,-3,8);puff(w.x,w.y+.05,w.z,c.vx*.55-c.R[6]*sl+(Math.random()-.5)*2,1.2+Math.random()*(1+sp*.14),c.vz*.55-c.R[8]*sl+(Math.random()-.5)*2,.6+Math.random()*.4,.05+Math.random()*.08,0,MUDC,1,9)}
    if(w.slip>1.6&&Math.random()<30*dt){const sl=clamp((w.w*S.RW-(w.vl||0))*.32,-4,7);puff(w.x,w.y+.05,w.z,c.vx*.7-c.R[6]*sl+(Math.random()-.5)*1.5,1+Math.random()*2.2,c.vz*.7-c.R[8]*sl+(Math.random()-.5)*1.5,.5+Math.random()*.3,.035+Math.random()*.035,0,PEB,1,9)}}}
function pose(){car.position.set(c.px,c.py,c.pz);car.quaternion.set(...c.q);
  INN.wheel.rotation.z=(INN.turn||0)*Math.PI/180;INN.lever.rotation.x+=((inp.hand?-.55:-.12)-INN.lever.rotation.x)*.3;
  for(let i=0;i<4;i++){const w=c.W[i],h=WH[i],k=i&1?-1:1,x=k*S.WX,z=S.WZ[i];h.c=h.c===undefined?w.c:h.c+(w.c-h.c)*.6;const y=S.HUBY+h.c;h.position.set(x,y,z);h.rotation.y=i<2?c.steer:c.rsteer||0;h.spin.rotation.x=w.ang%6.2832;
   if(!RG.DIFF.length){strut(ARM[i],k*.25,-.24,z,x-k*.10,y-.06,z);strut(COIL[i],k*.56,.12,z,x-k*.14,y,z)}}
  // SUVは左右のタイヤが1本の太い車軸でつながり、片側が持ち上がると軸ごと傾く
  RG.DIFF.forEach((d,a)=>{const l=WH[a*2],q=WH[a*2+1],z=l.position.z,y=(l.position.y+q.position.y)/2,t=Math.atan2(l.position.y-q.position.y,2*S.WX);d.position.set(0,y,z);d.rotation.z=t;
   for(const[h,k,i]of[[l,1,a*2],[q,-1,a*2+1]]){h.rotation.z=t;strut(ARM[i],0,y,z,k*S.WX,h.position.y,z);const C=RG.coil,s=a?-1:1;strut(COIL[i],k*C[0],C[1],z-.10*s,k*C[2],y+(h.position.y-y)*C[2]/S.WX+C[3],z);if(RG.LINK[i])strut(RG.LINK[i],k*.26,-.23,z-.92*s,k*.60,y+(h.position.y-y)*.65-.05,z)}})}
function view(dt,t){const fx=c.R[6],fz=c.R[8],yaw=Math.atan2(fx,fz),sp=c.speed;f3.set(c.R[6],c.R[7],c.R[8]);u3.set(c.R[3],c.R[4],c.R[5]);
  climbS+=((now>=0?1:0)-climbS)*(snap?1:1-Math.exp(-dt*2));
  let fov=62,k=snap?1:1-Math.exp(-dt*9);
  const spring=(a,b,r)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(snap?1:1-Math.exp(-dt*r));
  lookT+=dt;hy+=(c.py-hy)*(snap?1:1-Math.exp(-dt*7));if(inside()&&!held.M&&lookT>1.6&&sp>1.5){yawOff*=Math.exp(-dt*2.2);pitOff*=Math.exp(-dt*2.2)}
  if(title){const a=yaw+2.15+Math.sin(t*.12)*.45;want.set(c.px+Math.sin(a)*RG.title[0],c.py+.55,c.pz+Math.cos(a)*RG.title[0]);want.y=Math.max(want.y,S.surf(want.x,want.z)+.55);
    if(snap){camP.copy(want);camL.set(c.px,c.py,c.pz)}camP.lerp(want,snap?1:1-Math.exp(-dt*1.6));camera.position.copy(camP);look.set(c.px,c.py,c.pz);camL.lerp(look,snap?1:1-Math.exp(-dt*4));
    f3.subVectors(camL,camP).normalize();const s=V(0,1,0).cross(f3).multiplyScalar(VW/VH>1.3?1.5:0);camera.up.set(0,1,0);camera.lookAt(camL.x+s.x,camL.y+RG.title[1],camL.z+s.z);fov=48}
  else if(cam===2||cam===3){ // 運転席・ボンネット。頭は車の揺れに少し遅れ、少しだけ水平を保つ
    const seat=cam===2,q=snap?1:1-Math.exp(-dt*(seat?15:20));vA.set(f3.x,f3.y*(seat?.72:.85),f3.z).normalize();vB.copy(u3).lerp(UPV,seat?.26:.12).normalize();hF.lerp(vA,q).normalize();hU.lerp(vB,q).normalize();
    hB+=(clamp((c.py-hy)*-.10,-.035,.035)-hB)*q;
    const E=seat?[RG.seat[0],RG.seat[1]+hB,RG.seat[2]]:RG.hood;camera.position.set(c.px,c.py,c.pz).addScaledVector(vC.set(c.R[0],c.R[1],c.R[2]),E[0]).addScaledVector(u3,E[1]).addScaledVector(f3,E[2]);
    vC.crossVectors(hF,hU).normalize();look.copy(hF).applyAxisAngle(vC,-(seat?.075:.07)-clamp(pitOff,-.6,.7)).applyAxisAngle(hU,yawOff);
    camera.up.copy(hU);camera.lookAt(look.add(camera.position));fov=mix(seat?70:68,seat?76:82,smooth(5,40,sp))}
  else{const va=Math.atan2(c.vx,c.vz),rev=c.fs<-.5;let tgt=yaw;if(sp>4&&!rev)tgt=yaw+Math.atan2(Math.sin(va-yaw),Math.cos(va-yaw))*.45;camYaw=spring(camYaw,tgt,cam?9:5.2);
    const top=cam===4,foot=cam===1,tg=tn>=0||top?1:0;trialS+=(tg-trialS)*(snap?1:1-Math.exp(-dt*3));const slow=1-smooth(3,10,sp),a=camYaw+yawOff+(foot?.62:0),D=top?3.0:foot?RG.foot[0]:trialS*.5+mix(mix(RG.D[0],RG.D[1],smooth(5,38,sp)),RG.D[2],slow),H=top?8.6:foot?RG.foot[1]:mix(RG.H[0],RG.H[1],slow)+trialS*1.75;
    tiltS+=(Math.asin(clamp(c.R[7],-1,1))*.44-tiltS)*(snap?1:1-Math.exp(-dt*1.6));const ti=cam?0:tiltS*Math.cos(yawOff)*(1-trialS*.5),cb=climbS*(cam?0:1);
    const d0=D+cb*1.1,h0=H-cb*.25,far=Math.hypot(d0,h0)*zoom;elev=Math.atan2(h0,d0);const el=clamp(elev+pitOff,.02,1.50),dh=far*Math.cos(el);
    want.set(c.px-Math.sin(a)*dh,hy+far*Math.sin(el)-Math.sin(ti)*D*Math.max(0,1-Math.abs(pitOff)),c.pz-Math.cos(a)*dh);const gy=S.surf(want.x,want.z)+(foot?.28:.75);
    if(snap){camP.copy(want)}camP.x=want.x;camP.z=want.z;camP.y+=(want.y-camP.y)*(snap?1:1-Math.exp(-dt*(foot?14:8)));camP.y=Math.max(camP.y,gy);
    const fw=(foot?.5:top?1.6:1.7+trialS*1.5)*Math.max(0,Math.cos(yawOff));look.set(c.px+Math.sin(camYaw)*fw,mix(hy,c.py,.5)+(foot?RG.foot[2]:top?0:RG.ly-slow*.35+cb*.55-trialS*.25)+Math.sin(ti)*1.7*1.5,c.pz+Math.cos(camYaw)*fw);camL.copy(look);
    camera.position.copy(camP);camera.up.set(0,1,0);camera.lookAt(look);fov=foot?58:top?56:mix(60,76,smooth(8,42,sp))}
  if(!calm&&shake>.002){const s=shake*.16;camera.position.x+=(Math.random()-.5)*s;camera.position.y+=(Math.random()-.5)*s*1.5;camera.position.z+=(Math.random()-.5)*s}shake*=Math.exp(-dt*9);
  camera.fov+=(fov-camera.fov)*k;camera.updateProjectionMatrix();snap=false;
  sky.position.set(camera.position.x,camera.position.y*.4,camera.position.z);
  const g=48/1536*4,sx=Math.round(c.px/g)*g,sz=Math.round(c.pz/g)*g;sun.target.position.set(sx,c.py,sz);sun.position.copy(sun.target.position).addScaledVector(SUN,80);
  pm.uniforms.h.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360))}
function hud(dt){hudT-=dt;under+=(c.clear-under)*Math.min(1,dt*14);
  for(let i=0;i<4;i++){const w=c.W[i],e=wI[i],off=w.air;const spin=!off&&w.slip>.9&&c.speed<7;e.setAttribute('fill',off?'#ea4a2a':spin?'#f0b53c':'#fbf1dc');e.setAttribute('fill-opacity',off||spin?1:clamp(.12+w.N/5200/S.km,.12,1).toFixed(2));e.setAttribute('stroke',off?'#ff8f74':'#fbf1dc');e.style.transform=off?`translateX(${i&1?4:-4}px)`:''}
  if(hudT>0)return;hudT=.09;
  if(!title){const n=S.stepAt(c.px,c.pz);if(n>=0&&now>=0&&n>now&&c.pz>n*S.SL+1.5&&c.up>.5)setStep(n,true);else if(n>=0&&now<0)setStep(n,true);else if(n<0&&now>=0&&(c.pz<-40||Math.abs(c.px-S.MX)>70))setStep(-1)}
  const pt=Math.round(Math.asin(clamp(c.R[7],-1,1))*57.3),rl=Math.round(Math.abs(Math.asin(clamp(c.R[1],-1,1)))*57.3);$('tilt').textContent=(pt<0?'下り ':'登り ')+Math.abs(pt)+'°　横 '+rl+'°';$('spd').textContent=Math.round(Math.abs(c.fs)*3.6);marks();const u=$('under'),hit=scr>.10,cm=Math.max(0,Math.round(under*100));u.lastChild.textContent=hit?'こすれ':cm+'cm';u.className=hit?'hit':cm<9?'near':'';
  if(cam===2&&!title){const x=INN.cv.getContext('2d'),r=revs(c)/S.CARS[S.car].rmax;x.fillStyle='#0d0b0a';x.fillRect(0,0,288,88);for(let i=0;i<24;i++){x.fillStyle=i/24<r?(i>20?'#ea4a2a':i>16?'#f0b53c':'#16a39b'):'#2c2724';x.fillRect(8+i*11.4,7,9,20)}
   x.fillStyle='#fbf1dc';x.textBaseline='alphabetic';x.textAlign='center';x.font='900 50px "Dela Gothic One",sans-serif';x.fillText(c.gear<0?'R':c.speed<.3&&c.thr===0?'N':c.gear,46,78);x.textAlign='right';x.font='700 42px sans-serif';x.fillText(Math.round(Math.abs(c.fs)*3.6),206,76);x.font='700 20px sans-serif';x.fillText('km/h',268,75);INN.tx.needsUpdate=true}
  if(c.up<.25&&c.speed<2){flip+=.09;if(flip>1.4&&flip<1.6)tip('「復帰」で起き上がる',3000)}else flip=0}
function tick(ms){requestAnimationFrame(tick);const raw=(ms-last)/1000||0,dt=clamp(raw,.001,.05);last=ms;const t=ms/1000;
  if(!ready)return;
  // 重いときは解像度を下げる。下げても速くならなければ（省電力の30fps制限など）元に戻す
  avg+=(raw*1000-avg)*.03;if(!qLock&&!document.hidden&&--qWait<0){qWait=150;
    if(qPrev){if(avg>qPrev*.86){dpr=qD;resize();qLock=true}qPrev=0}
    else if(avg>23){if(dpr>1.01){qPrev=avg;qD=dpr;dpr=Math.max(1,dpr-.5);resize()}else{sun.castShadow=false;qLock=true}}}
  controls(paused?0:dt);if(pv>0&&A.src){pv-=dt;const t=3.9-pv;let j=0;while(j<RV.length-2&&t>RV[j+1][0])j++;const a=RV[j],b=RV[j+1],f=clamp((t-a[0])/(b[0]-a[0]),0,1);sound(c,0,dt,[a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]);if(pv<=0){A.eg.gain.setTargetAtTime(0,AC.currentTime,.05);if(paused)setTimeout(()=>{if(paused&&pv<=0)A.out.gain.value=0},250)}}
  if(paused){renderer.render(scene,camera);return}acc+=dt;c.hits.length=0;const I=title?auto():inp;let n=0;while(acc>=DT&&n<14){S.step(c,I,DT);acc-=DT;n++}if(acc>DT)acc=0;if(tr&&!title)judge(n*DT);
  effects(dt);particles(dt);tracks(c);pose();view(dt,t);hud(dt);aids(dt);if(pv<=0)sound(c,scr,dt);
  const p=camera.position;terrain(p.x,p.z,3.2);large.update(c.px,c.pz,1.5);small.update(c.px,c.pz,2);logs.update(c.px,c.pz,1);pud.update(c.px,c.pz,1);trees.update(c.px,c.pz,1.6);grass.update(c.px,c.pz,1.4);
  renderer.render(scene,camera)}

// ===== 準備して始める =====
function prep(x,z,done){const bar=$('load').firstElementChild;let most=1;(function go(){const left=terrain(x,z,24)+large.update(x,z,10)+small.update(x,z,6)+logs.update(x,z,4)+pud.update(x,z,4)+trees.update(x,z,10)+grass.update(x,z,6);most=Math.max(most,left);bar.style.width=(4+96*(1-left/most))+'%';if(left>0)return void setTimeout(go,0);ready=true;done()})()}
function regrow(){ // 荒れ具合を変えたら、地形を全部作り直す
  ready=false;S.rough(+cfg.rough);for(const n of nodes.values())if(n.mesh){scene.remove(n.mesh);n.mesh.geometry.dispose()}nodes.clear();for(const q of[small,large,logs,pud,trees,grass]){q.map.clear();q.key=''}
  if(title){ak=66;S.place(c,S.A[66])}else{if(now>=0){S.place(c,S.landing(now));clearMarks()}else recover();tip('地形を作り直しました: '+{'0.6':'荒れ','1':'大荒れ','1.45':'激荒れ'}[cfg.rough],1800)}snap=true;prep(c.px,c.pz,()=>{})}
function boot(d){S.rough(+cfg.rough);ak=66;S.place(c,S.A[66]);
  prep(c.px,c.pz,()=>{$('load').style.visibility='hidden';for(const b of document.querySelectorAll('.go button'))b.disabled=false;
    bake(cfg.sound==='off'?'clear':cfg.sound);
    if(d&&d.x!==undefined&&!d.title){title=false;document.body.classList.remove('title');const n=S.stepAt(d.x,d.z),e=S.secAt(d.x,d.z);if(n>=0)toStep(n);else if(e>=0)toSec(e);else{S.place(c,{x:d.x,z:d.z,yaw:d.yaw});camYaw=d.yaw}setCam(d.cam|0);clearMarks()}});
  requestAnimationFrame(tick)}
window.GAME={c,S,go,start,inp,get cam(){return cam},set cam(v){setCam(v)},info:()=>({...renderer.info.render,nodes:nodes.size,dpr,ready}),held,cfg,apply,regrow,revs,toStep,toSec,judge,get tr(){return tr},get tn(){return tn},get now(){return now},get er(){return er},get orb(){return[yawOff,pitOff,zoom]},homeCam,get yaw(){return yawOff},set yaw(v){yawOff=v;lookT=0},get turn(){return turn},setT:(s,p)=>{tS=s;tP=p;turn=-s*LOCK;held.R=held.R||(s?{id:-9}:null);if(!s&&held.R&&held.R.id===-9)held.R=null}};
boot({});
}
