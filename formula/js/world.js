// ===== 景色: 空、地面、道、建物、旅客機 =====
const T=THREE,S=SIM,{clamp,mix,smooth}=S,col=h=>new T.Color(h);
const scene=new T.Scene();
const SKY={day:{h:'#d6e6ee',m:'#8fc4ea',t:'#2c78cc',sun:'#fff3dc',si:2.5,a:'#cfe4f6',g:'#8b9a78',ai:1.45,dir:[-.52,.66,.54]},
  eve:{h:'#f6c894',m:'#c99aa6',t:'#3a5a9a',sun:'#ffc27d',si:2.4,a:'#b9b4d6',g:'#8d7466',ai:1.25,dir:[-.80,.26,.54]}};
const SUN=new T.Vector3(),sunL=new T.DirectionalLight(0xffffff,2.5),hemi=new T.HemisphereLight(0xffffff,0xffffff,1.4);
sunL.castShadow=true;sunL.shadow.mapSize.set(1536,1536);{const c=sunL.shadow.camera;c.left=c.bottom=-26;c.right=c.top=26;c.near=10;c.far=190;sunL.shadow.bias=-.0005;sunL.shadow.normalBias=.04}
scene.add(sunL,sunL.target,hemi);scene.fog=new T.Fog(0xffffff,700,7200);scene.background=new T.Color();
const sky=new T.Group();scene.add(sky);
const skyU={s:{value:SUN},h:{value:new T.Color()},t:{value:new T.Color()},m:{value:new T.Color()},c:{value:new T.Color()}};
const SKYF=`uniform vec3 s,h,t,m,c;
  float H(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
  float F(vec2 p){return N(p)*.5+N(p*2.1+7.)*.27+N(p*4.3+3.)*.15+N(p*8.7)*.08;}
  vec3 skyc(vec3 n){float y=max(n.y,0.);vec3 k=mix(h,m,smoothstep(.0,.22,y));k=mix(k,t,smoothstep(.14,.80,y));
  float g=max(dot(n,s),0.);k+=c*(.22*pow(g,7.)+.55*pow(g,220.));
  if(n.y>.015){vec2 p=n.xz/(n.y+.11)*1.15;float q=F(p+3.),r=F(p*1.02+3.+s.xz*.10);float a=smoothstep(.50,.66,q)*smoothstep(.015,.13,n.y);vec3 w=mix(vec3(1.),mix(h*.80,vec3(.80,.86,.93),.5),smoothstep(.50,.78,r)*.75);k=mix(k,w*mix(vec3(1.),c*1.1,.35),a*.90);}return k;}`;
{const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;${SKYF}
  void main(){gl_FragColor=vec4(skyc(normalize(d)),1.);\n#include <colorspace_fragment>\n}`});
 const d=new T.Mesh(new T.SphereGeometry(9000,32,20),m);d.renderOrder=-10;d.frustumCulled=false;sky.add(d)}
const RINGS=[[8600,.085,'#a9c3d6','#d3b2b0',5,3],[7600,.055,'#8fb0bd','#b58f93',9,8]].map(([r,a,c,e,f,o],k)=>{const n=240,p=[],ix=[];for(let i=0;i<=n;i++){const t=i/n*6.28318,x=Math.cos(t),z=Math.sin(t);let h=.45+.9*S.noise(x*f+o,z*f+o)+.45*S.noise(x*f*2.7+o,z*f*2.7)+.16*S.noise(x*f*8,z*f*8+o);h=Math.max(.05,h);p.push(x*r,-500,z*r,x*r,r*a*h,z*r);if(i<n){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({fog:false,side:T.DoubleSide,depthWrite:false}));m.userData=[c,e];m.renderOrder=-9+k;m.frustumCulled=false;sky.add(m);return m});
const PEAKS=[[-1.62,.168,.30],[-2.04,.112,.22],[-1.20,.088,.20]].map(([az,ht,wd],q)=>{const R=8100,n=64,p=[],c=[],ix=[];for(let i=0;i<=n;i++){const u=i/n*2-1,a=az+u*wd,prof=Math.pow(Math.max(0,1-Math.abs(u)),1.5)*(1-.06*Math.exp(-(u*u)/.0016))+.012*S.noise(i*.9+q*7,3)*(1-Math.abs(u)),top=R*ht*Math.max(0,prof);
  for(let j=0;j<=8;j++){const y=top*j/8,x=Math.sin(a)*R,z=Math.cos(a)*R,sn=smooth(.34,.50,y/(R*ht)+.16*S.noise(i*.55+q*5,j*.7)),sh=.90+.12*S.noise(i*.8,j*.5+q)+(u>0?.05:-.06),k=new T.Color('#8799ad').lerp(new T.Color('#fbfdff'),sn).lerp(new T.Color('#b9cfdf'),.28*(1-j/8));p.push(x,j?y:-400,z);c.push(k.r*sh,k.g*sh,k.b*sh);if(i<n&&j<8){const o=i*9+j;ix.push(o,o+1,o+9,o+1,o+10,o+9)}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,depthWrite:false}));m.renderOrder=-8.5+q*.01;m.frustumCulled=false;sky.add(m);return m});
function setSky(k){PEAKS.forEach(m=>m.material.color.set(k==='eve'?'#ffc2a4':'#ffffff'));const s=SKY[k]||SKY.day;SUN.set(...s.dir).normalize();skyU.h.value.set(s.h);skyU.m.value.set(s.m);skyU.t.value.set(s.t);skyU.c.value.set(s.sun);sunL.color.set(s.sun);sunL.intensity=s.si;hemi.color.set(s.a);hemi.groundColor.set(s.g);hemi.intensity=s.ai;scene.fog.color.set(s.h);scene.background.set(s.h);RINGS.forEach(m=>m.material.color.set(m.userData[k==='eve'?1:0]))}

// ===== 形をまとめる小道具 =====
function merge(parts){let n=0;const L=parts.map(([g,c,m])=>{let q=g.index?g.toNonIndexed():g.clone();if(m)q.applyMatrix4(m);n+=q.attributes.position.count;return[q,typeof c==='function'?c:col(c)]});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3);let o=0;for(const[q,c]of L){P.set(q.attributes.position.array,o*3);N.set(q.attributes.normal.array,o*3);if(typeof c==='function'){const a=q.attributes.position.array;for(let i=0;i<q.attributes.position.count;i+=3){const u=i*3,k=c((a[u]+a[u+3]+a[u+6])/3,(a[u+1]+a[u+4]+a[u+7])/3,(a[u+2]+a[u+5]+a[u+8])/3);for(let j=0;j<3;j++)K.set([k.r,k.g,k.b],(o+i+j)*3)}}else for(let i=0;i<q.attributes.position.count;i++){K[(o+i)*3]=c.r;K[(o+i)*3+1]=c.g;K[(o+i)*3+2]=c.b}o+=q.attributes.position.count}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(K,3));return g}
const at=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const flat=g=>{g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g};
const B=(w,h,d,c,x,y,z,rx=0,ry=0,rz=0)=>[new T.BoxGeometry(w,h,d),c,at(x,y,z,rx,ry,rz)];
const tube=(a,b,r,c,n=8)=>{const A=new T.Vector3(...a),Q=new T.Vector3(...b),d=new T.Vector3().subVectors(Q,A),L=d.length();return[new T.CylinderGeometry(r,r,L,n,1,true),c,new T.Matrix4().compose(A.add(Q).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))]};
// 断面をつないで胴体を作る。断面 [前後z, 高さy, 半幅, 上の半高, 下の半高, 丸み]
function loft(sec,n=20,x0=0,cap=true){const p=[],ix=[];sec.forEach(([z,y,a,t,b,e=2.4,x=0])=>{for(let i=0;i<n;i++){const u=i/n*6.28318,c=Math.cos(u),s=Math.sin(u),f=2/e;p.push(x0+x+a*Math.sign(c)*Math.abs(c)**f,y+(s>0?t:b)*Math.sign(s)*Math.abs(s)**f,z)}});
  const up=sec[0][0]<sec[sec.length-1][0];for(let j=0;j<sec.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;up?ix.push(a,b,c,b,d,c):ix.push(a,c,b,b,c,d)}
  if(cap)for(const j of[0,sec.length-1]){const c=p.length/3,q=sec[j];p.push(x0+(q[6]||0),q[1],q[0]);for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;(j===0)===up?ix.push(c,b,a):ix.push(c,a,b)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g}
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};

// ===== 地面の細かな模様 =====
const grain=(()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,n,n);
  for(let i=0;i<5200;i++){const v=S.hash(i,1,7),x=S.hash(i,2,7)*n,y=S.hash(i,3,7)*n,r=.6+S.hash(i,4,7)**3*3.4,l=v>.5?150+v*70:55+v*120;g.fillStyle=`rgba(${l},${l},${l},.42)`;for(const ox of[0,-n,n])for(const oy of[0,-n,n]){if(x+ox<-6||x+ox>n+6||y+oy<-6||y+oy>n+6)continue;g.beginPath();g.ellipse(x+ox,y+oy,r,r*.8,v*6,0,7);g.fill()}}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t})();
const crack=(()=>{const n=512,k=7,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),P=[];for(let i=0;i<k;i++)for(let j=0;j<k;j++)P.push([(i+.5+(S.hash(i,j,1)-.5)*.75)/k,(j+.5+(S.hash(i,j,2)-.5)*.75)/k,S.hash(i,j,3)]);
  const d=g.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=9,b=9,w=0;for(const p of P){let u=Math.abs(x/n-p[0]),v=Math.abs(y/n-p[1]);if(u>.5)u=1-u;if(v>.5)v=1-v;const q=Math.hypot(u,v);if(q<a){b=a;a=q;w=p[2]}else if(q<b)b=q}
    const e=(b-a)*n,l=e<2.2?255:e<7?236-e*3:206+w*14+S.hash(x,y,5)*9,o=(y*n+x)*4;d.data[o]=d.data[o+1]=d.data[o+2]=clamp(l,0,255);d.data[o+3]=255}g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t})();

// 奥行きを少し手前にずらして、遠くの道が地面に埋もれないようにする
const lift=(s,k)=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  mvPosition=instanceMatrix*mvPosition;
  #endif
  mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;
  {float D=length(mvPosition.xyz),b=min(D*D*.0004,D*.014)*${k.toFixed(2)}/D;vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-b),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`)};
const groundMat=new T.MeshLambertMaterial({vertexColors:true});
groundMat.onBeforeCompile=s=>{s.uniforms.grain={value:grain};s.uniforms.crack={value:crack};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float salt;varying float vS;varying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;vS=salt;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vW;varying float vS;uniform sampler2D grain,crack;')
   .replace('#include <color_fragment>','#include <color_fragment>\nfloat gr=texture2D(grain,vW*.21).r*.5+texture2D(grain,vW*.037+.3).r*.3+texture2D(grain,vW*.0061).r*.2;vec3 gs=diffuseColor.rgb*(.42+1.16*gr);float ck=texture2D(crack,vW*.052).r*.62+texture2D(crack,vW*.0113+.37).r*.38;vec3 ss=diffuseColor.rgb*(.22+.90*ck);diffuseColor.rgb=mix(gs,ss,vS);')};
const C={g1:col('#7da24a'),g2:col('#5e8a3c'),g3:col('#9db257'),wood:col('#3f6b3a'),salt:col('#f4f2ec'),salt2:col('#e3ddd2'),shore:col('#c2a983'),aqua:col('#bfe0e2'),dune:col('#a9c4d3'),rose:col('#f0cfc4'),cream:col('#f2e3c0'),rock:col('#a4623f'),rock2:col('#c08a55'),air:col('#8fb05a'),hi:col('#7c8b6a')};
const NC=32,NV=NC+1,hg=new Float32Array((NC+3)**2);
const gIdx=(()=>{const a=[];for(let j=0;j<NC;j++)for(let i=0;i<NC;i++){const p=j*NV+i;a.push(p,p+NV,p+1,p+1,p+NV,p+NV+1)}let b=NV*NV;const side=(f,q)=>{for(let i=0;i<NC;i++){const p=f(i),u=f(i+1),r=b+i,s=b+i+1;q?a.push(p,r,u,u,r,s):a.push(p,u,r,u,s,r)}b+=NV};side(i=>i,false);side(i=>NC*NV+i,true);side(i=>i*NV,true);side(i=>i*NV+NC,false);return new T.BufferAttribute(new Uint16Array(a),1)})();
function land(x,z){ // 見た目の地面。舗装の下は少し下げておく
  let h=S.base(x,z);if(S.nearest(x,z)){const e=S.Q.e;const g=mix(S.Q.h,h,smooth(S.Q.u,28,e));h=g-.42*smooth(1.1,-.6,e);if(e>-.6&&e<S.RUN+1.5&&S.Q.road===S.TRACK&&S.nearRun(S.Q.i,S.Q.d>0?1:-1))h=g-.42*smooth(S.RUN+.8,S.RUN-1,e)}
  if(x>-700&&x<120&&z>-1900&&z<1900)for(const p of S.PAVE)if(x>p[0]-.2&&x<p[1]+.2&&z>p[2]-.2&&z<p[3]+.2){h-=.42;break}return h}
const tc=new T.Color(),c0=new T.Color(),c1=new T.Color();
function buildGeo(x0,z0,size){const s=size/NC,W=NC+3,n=NV*NV+4*NV,P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3),A=new Float32Array(n);
  for(let j=0;j<W;j++)for(let i=0;i<W;i++)hg[j*W+i]=land(x0+(i-1)*s,z0+(j-1)*s);let lo=1e9,hi=-1e9;
  for(let j=0;j<NV;j++)for(let i=0;i<NV;i++){const k=(j+1)*W+i+1,p=j*NV+i,h=hg[k],a=(hg[k-1]-hg[k+1])/(2*s),b=(hg[k-W]-hg[k+W])/(2*s),l=1/Math.hypot(a,1,b),x=x0+i*s,z=z0+j*s;P[p*3]=i*s;P[p*3+1]=h;P[p*3+2]=j*s;N[p*3]=a*l;N[p*3+1]=l;N[p*3+2]=b*l;lo=Math.min(lo,h);hi=Math.max(hi,h);
    const v=S.noise(x/90+9,z/90),u=S.noise(x/21,z/21+2),sd=x-S.shore(z),sa=S.saltAt(x,z);c0.copy(C.g1).lerp(v>0?C.g3:C.g2,clamp(Math.abs(v)*2,0,1)).lerp(C.wood,.62*smooth(.06,.34,S.noise(x/330+14,z/330+3))*smooth(60,300,sd)).lerp(C.hi,smooth(30,110,h)*.6);
    const ar=Math.max(S.AIR.x0-x,x-S.AIR.x1,S.AIR.z0-z,z-S.AIR.z1);if(ar<60)c0.lerp(tc.copy(C.air).multiplyScalar(((Math.floor((x+2000)/16)&1)?1.05:.96)),smooth(60,0,ar)*.8);
    c0.multiplyScalar(1+.16*u);c0.lerp(C.shore,smooth(190,20,sd));let sf=sa;if(sa>0){const q=S.noise(x/610+4,z/610),o=S.noise(x/470+30,z/470+8);tc.copy(C.salt).lerp(C.salt2,clamp(.4+u+v*.6,0,1)).lerp(C.aqua,.75*smooth(.10,.34,q)).lerp(C.rose,.70*smooth(.12,.36,o)).lerp(C.cream,.65*smooth(-.12,-.36,q));const f=sa>=1?S.featAt(x,z):null;if(f&&f.t==='island'){const k=smooth(-1.05,.3,h);tc.lerp(c1.copy(C.rock).lerp(C.rock2,clamp(.5+u*1.6+v,0,1)),k);sf=1-k}else if(f&&f.t==='dune')tc.copy(C.dune).lerp(C.salt,smooth(-1,2.4,h));c0.lerp(tc,sa)}K[p*3]=c0.r;K[p*3+1]=c0.g;K[p*3+2]=c0.b;A[p]=sf}
  let b=NV*NV;const dp=.3+size*.05,ed=f=>{for(let i=0;i<NV;i++,b++){const p=f(i);for(let c=0;c<3;c++){P[b*3+c]=P[p*3+c];N[b*3+c]=N[p*3+c];K[b*3+c]=K[p*3+c]}P[b*3+1]-=dp;A[b]=A[p]}};ed(i=>i);ed(i=>NC*NV+i);ed(i=>i*NV);ed(i=>i*NV+NC);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(K,3));g.setAttribute('salt',new T.BufferAttribute(A,1));g.setIndex(gIdx);g.boundingSphere=new T.Sphere(new T.Vector3(size/2,(lo+hi)/2,size/2),Math.hypot(size*.71,(hi-lo)/2+dp));return g}
const ROOT=2048,nodes=new Map();let frame=0,queue=[];const show=[];
const node=(x,z,size)=>{const k=x+','+z+','+size;let n=nodes.get(k);if(!n){n={x,z,size,mesh:null,used:0,k};nodes.set(k,n)}return n};
const ndist=(n,x,z)=>Math.hypot(Math.max(n.x-x,0,x-n.x-n.size),Math.max(n.z-z,0,z-n.z-n.size));
function ensure(n,d){n.used=frame;if(n.mesh)return true;queue.push([d-n.size,n]);return false}
function walk(n,x,z){const d=ndist(n,x,z);if(!ensure(n,d))return;if(n.size>64&&d<n.size*1.25){const h=n.size/2,k=[node(n.x,n.z,h),node(n.x+h,n.z,h),node(n.x,n.z+h,h),node(n.x+h,n.z+h,h)];let all=true;for(const c of k)if(!ensure(c,ndist(c,x,z)))all=false;if(all){for(const c of k)walk(c,x,z);return}}show.push(n)}
function terrain(x,z,budget){frame++;queue=[];show.length=0;const R=7000;for(let i=Math.floor((x-R)/ROOT);i<=Math.floor((x+R)/ROOT);i++)for(let j=Math.floor((z-R)/ROOT);j<=Math.floor((z+R)/ROOT);j++)walk(node(i*ROOT,j*ROOT,ROOT),x,z);
  for(const n of nodes.values())if(n.mesh)n.mesh.visible=false;for(const n of show)n.mesh.visible=true;
  if(queue.length){queue.sort((a,b)=>a[0]-b[0]);const t=performance.now();for(const[,n]of queue){n.mesh=new T.Mesh(buildGeo(n.x,n.z,n.size),groundMat);n.mesh.position.set(n.x,0,n.z);n.mesh.receiveShadow=true;n.mesh.visible=false;n.mesh.matrixAutoUpdate=false;n.mesh.updateMatrix();scene.add(n.mesh);if(performance.now()-t>budget)break}}
  if(frame%90===0)for(const[k,n]of nodes)if(frame-n.used>300){if(n.mesh){scene.remove(n.mesh);n.mesh.geometry.dispose()}nodes.delete(k)}return queue.length}

// ===== 舗装: 1つの材質で、種類ごとに線や目地を描く =====
// aR=(横位置, 前後位置, 半幅, 種類) 0サーキット 1外周路 2枝道 3縁石 4砂利 5駐機場 6滑走路 7誘導路 8黒線
const paveMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
paveMat.onBeforeCompile=s=>{s.uniforms.grain={value:grain};lift(s,1.2);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aR;attribute float aL;varying vec4 vR;varying float vL;varying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aR;vL=aL;vW=(modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
  varying vec4 vR;varying float vL;varying vec2 vW;uniform sampler2D grain;
  float ln(float x,float c,float w){float f=fwidth(x)*.75+.004;return 1.-smoothstep(w-f,w+f,abs(x-c));}
  float ds(float y,float p,float on){float f=fwidth(y)/p,q=fract(y/p),a=smoothstep(0.,f+.001,q)*(1.-smoothstep(on,on+f+.001,q));return mix(a,on,clamp(f*1.6,0.,1.));}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
  float d=vR.x,y=vR.y,hw=vR.z,ad=abs(d);int k=int(floor(vR.w+.5));
  float g1=texture2D(grain,vW*.33).r,g2=texture2D(grain,vW*.041).r,g3=texture2D(grain,vW*.0067+.2).r;vec3 c=vec3(.10);float w=0.;vec3 wc=vec3(.86);
  if(k==0){c=vec3(.070,.072,.076);float r=(d-vL)/2.1;c*=1.-.46*exp(-r*r);w=ln(ad,hw-.20,.085);}
  else if(k==1){c=vec3(.125,.127,.130);w=max(ln(ad,hw-.55,.08),ln(d,0.,.075)*ds(y,12.,.42));}
  else if(k==2){c=vec3(.145,.145,.145);w=ln(ad,hw-.35,.07);}
  else if(k==3){float q=ds(y,3.6,.5);c=mix(vec3(.80),vec3(.60,.030,.022),q);}
  else if(k==4){float a=y+d*.9;float q=ds(a,15.,.5);c=vec3(.120,.124,.130);float far=smoothstep(8.5,9.1,d);c=mix(c,mix(vec3(.035,.17,.42),vec3(.62,.66,.70),q),far*.85);c=mix(c,vec3(.55,.045,.035),(1.-smoothstep(.0,.35,abs(d-8.8)))*.0);}
  else if(k==5){c=vec3(.40,.405,.395);float j=max(ln(mod(vW.x+3.75,7.5),3.75,.035),ln(mod(vW.y+3.75,7.5),3.75,.035))*(1.-smoothstep(.02,.3,fwidth(vW.x)));c*=1.-.35*j;c*=.86+.28*texture2D(grain,floor(vW/7.5)*.137).r;}
  else if(k==6){c=vec3(.105,.107,.112);float a=abs(y);float r=(1.-smoothstep(3.,11.,ad))*(1.-smoothstep(150.,520.,abs(a-1330.)));c*=1.-.55*r*(.6+.8*g2);
    w=ln(d,0.,.45)*ds(y+15.,60.,.5)*step(a,1690.);w=max(w,ln(ad,hw-1.4,.45));float th=step(1752.,a)*step(a,1784.)*step(1.4,ad)*step(ad,27.);w=max(w,th*ds(ad-1.4,3.2,.56));
    w=max(w,step(1385.,a)*step(a,1435.)*ln(ad,11.,4.));for(int i=0;i<3;i++){float q=1620.-float(i)*80.;w=max(w,step(q,a)*step(a,q+22.)*ln(ad,11.5,float(3-i)*.9)*1.);}}
  else if(k==7){c=vec3(.155,.156,.155);w=max(ln(d,0.,.10),ln(ad,hw-1.,.07));wc=vec3(.80,.50,.03);}
  else {c=vec3(.03,.032,.04);}
  if(k!=3)c*=(.62+.50*g1+.28*g2)*(.80+.40*g3);
  w*=.72+.34*g2;c=mix(c,wc,clamp(w,0.,1.));
  if(k<3){float e=smoothstep(hw-.02,hw+.5,ad);c=mix(c,k==0?vec3(.17,.27,.075):vec3(.26,.24,.13),e);}
  diffuseColor.rgb=c;`)};
function strip(rows,cols){ // rows: 各断面の頂点 [x,y,z, 横, 前後, 半幅, 種類, 走行線]
  const n=rows.length*cols,P=new Float32Array(n*3),A=new Float32Array(n*4),L=new Float32Array(n),ix=[];rows.forEach((r,j)=>r.forEach((v,i)=>{const k=j*cols+i;P.set(v.slice(0,3),k*3);A.set(v.slice(3,7),k*4);L[k]=v[7]||0;if(j<rows.length-1&&i<cols-1)ix.push(k,k+cols,k+1,k+1,k+cols,k+cols+1)}));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aR',new T.BufferAttribute(A,4));g.setAttribute('aL',new T.BufferAttribute(L,1));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,paveMat);m.receiveShadow=true;m.matrixAutoUpdate=false;scene.add(m);return m}
const onMain=(x,z)=>{for(const r of[S.TRACK,S.RING]){const w=(r.w/2-.4)**2;for(const p of r.P){const a=p.x-x,b=p.z-z;if(a*a+b*b<w+4)return true}}return false};
const roadH=(x,z)=>{S.nearest(x,z);return S.Q.h};
function buildRoads(){S.ROADS.forEach(r=>{const P=r.P,n=P.length,N=r.closed?n:n-1,kind=r.name==='circuit'?0:r.name==='ring'?1:2,hw=r.w/2;
  // 走行線: 曲がりの内側へ寄る
  const line=r.line||P.map(p=>clamp(p.k*420,-1,1)*(hw-2.4));
  const off=[-hw-1.9,-hw,0,hw,hw+1.9];for(let a=0;a<N;a+=90){const rows=[];for(let i=a;i<=Math.min(N,a+90);i++){const p=P[i%n],s=i*r.ds;rows.push(off.map((d,j)=>{const x=p.x+p.tz*d,z=p.z-p.tx*d;return[x,roadH(x,z)-(j===0||j===4?.34:0)-(kind===2&&(i<14||i>n-15)&&onMain(x,z)?.30:0),z,d,s,hw,kind,line[i%n]]}))}strip(rows,5)}
  if(!r.kerb)return;
  for(const sd of[-1,1]){let run=[],trap=[];const flush=()=>{if(run.length>1)strip(run,4);run=[]},ft=()=>{if(trap.length>1)strip(trap,5);trap=[]};
   for(let i=0;i<=n;i++){const p=P[i%n],s=i*r.ds,v=d=>{const x=p.x+p.tz*sd*d,z=p.z-p.tx*sd*d;return[x,z]};
    if(S.kerbOn(r,i%n,sd)){const row=[[-.05,0],[.45,.05],[1.0,.045],[S.KW+.1,-.12]].map(([e,u])=>{const[x,z]=v(hw+e);return[x,roadH(x,z)+u,z,e,s,1,3]});run.push(sd>0?row:row.reverse())}else flush();
    if(S.runOn(r,i%n,sd)){const row=[.03,5,9,14,S.RUN].map((e,j)=>{const[x,z]=v(hw+e);if(j)S.ground(x,z);return[x,j?S.G.h:roadH(x,z),z,e,s,1,4]});trap.push(sd>0?row:row.reverse())}else ft()}flush();ft()}});
  // 空港の舗装
  for(const[x0,x1,z0,z1,t]of S.PAVE){const along=x1-x0>z1-z0,k={rwy:6,twy:7,apron:5}[t],cx=(x0+x1)/2,cz=(z0+z1)/2,y=t==='twy'&&along?.004:t==='twy'?.008:t==='rwy'?.012:0,rows=[],m=along?Math.ceil((x1-x0)/120):Math.ceil((z1-z0)/120);
   for(let i=0;i<=m;i++){const q=i/m;rows.push(along?[z1,z0].map(z=>{const x=mix(x0,x1,q);return[x,y,z,z-cz,x,(z1-z0)/2,k]}):[x0,x1].map(x=>{const z=mix(z0,z1,q);return[x,y,z,x-cx,z,(x1-x0)/2,k]}))}strip(rows,2)}
  // 塩湖の黒い直線と、大きな円
  for(const z0 of[-16,16]){const rows=[];for(let i=0;i<=60;i++){const x=-2950-i*110;rows.push([z0+.35,z0-.35].map(z=>[x,S.base(x,z)+.03,z,0,0,1,8]))}strip(rows,2)}
  for(const R of[70,140]){const rows=[];for(let i=0;i<=120;i++){const a=-i/120*6.28319;rows.push([R-.3,R+.3].map(q=>{const x=-3750+Math.cos(a)*q,z=-780+Math.sin(a)*q;return[x,S.base(x,z)+.03,z,0,0,1,8]}))}strip(rows,2)}
  // 出発線と枠
  const q=(x,z,w,l,c)=>{const g=new T.PlaneGeometry(w,l);g.rotateX(-Math.PI/2);return[g,c,at(x,S.ground(x,z)+.02,z)]},L=[];for(let i=0;i<24;i++)for(let j=0;j<3;j++)L.push(q(900-11.15+i*.97,0+j*.97,.97,.97,(i+j)&1?'#16181c':'#f2f2f0'));
  for(let i=0;i<20;i++){const x=900+(i&1?4.6:-4.6),z=-8-i*8;L.push(q(x,z,2.4,.16,'#f2f2f0'),q(x-1.2,z-1,.14,2.2,'#f2f2f0'),q(x+1.2,z-1,.14,2.2,'#f2f2f0'))}
  const mm=new T.MeshLambertMaterial({vertexColors:true});mm.onBeforeCompile=s=>lift(s,1.9);const me=new T.Mesh(merge(L),mm);me.receiveShadow=true;scene.add(me);
  // 滑走路の数字
  for(const[t,z,r]of[['36',-1700,0],['18',1700,Math.PI]]){const g=new T.PlaneGeometry(16,20);g.rotateX(-Math.PI/2);g.rotateY(Math.PI+r);const m=new T.MeshLambertMaterial({transparent:true,map:canvas(256,320,(x,w,h)=>{x.fillStyle='#e9e9e6';x.font='900 250px "Arial Narrow",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,w/2,h/2+10,w-14)})});m.onBeforeCompile=s=>lift(s,1.9);const e=new T.Mesh(g,m);e.position.set(0,.02,z);scene.add(e)}}

// ===== 建物 =====
const solidMat=new T.MeshLambertMaterial({vertexColors:true}),glossy=new T.MeshPhongMaterial({vertexColors:true,shininess:70,specular:col('#5a6672')}),dbl=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const put=(parts,x,y,z,ry=0,mat=solidMat)=>{const m=new T.Mesh(merge(parts),mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;m.updateMatrix();m.matrixAutoUpdate=false;scene.add(m);return m};
const arch=(w,h,l,c,n=14)=>{const g=new T.CylinderGeometry(1,1,l,n,1,true,-Math.PI/2,Math.PI);g.rotateX(-Math.PI/2);g.scale(w/2,h,1);return[g,c]};
// 旅客機。[胴体の半径2m、全長約42m]
function jet(c1,c2,old){const w=old?'#d8d2c4':'#fbfcfd',P=[],f=loft([[21.2,3.9,.12,.12,.12,2],[20.3,3.95,.95,.85,.95,2],[18.6,4.1,1.6,1.5,1.5,2],[16,4.25,1.95,1.95,1.9,2],[12,4.3,2,2,2,2],[-8,4.3,2,2,2,2],[-13,4.6,1.75,1.75,1.5,2],[-18,5.2,1.0,1.05,.9,2],[-21,5.6,.35,.4,.3,2]],22);P.push([f,w]);
  P.push([loft([[17.2,4.28,1.985,2.0,1.99,2],[17.19,4.28,1.985,2.0,1.99,2]],22),c1]);
  for(const s of[-1,1]){P.push(B(.04,.42,24,'#26323f',s*1.985,4.85,2.5),B(.05,.30,26,c1,s*1.99,3.95,1.5));
   const wg=(r,t,y0,y1,z0,z1,c,th,x0=1.6,x1=18)=>{const g=new T.BufferGeometry(),v=(x,y,z)=>[s*x,y,z],a=v(x0,y0,z0),b=v(x0,y0,z0-r),e=v(x1,y1,z1),d=v(x1,y1,z1-t),u=q=>[q[0],q[1]+th,q[2]],T3=(...k)=>s>0?k:[k[0],k[2],k[1]],p=[...T3(u(a),u(e),u(b)),...T3(u(b),u(e),u(d)),...T3(a,b,e),...T3(b,d,e),...T3(a,e,u(a)),...T3(e,u(e),u(a)),...T3(b,u(b),d),...T3(d,u(b),u(d)),...T3(e,d,u(e)),...T3(d,u(d),u(e))].flat();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return[g,c]};
   P.push(wg(7.2,2.0,3.0,4.3,4.5,-5.8,old?'#c9c4b8':'#dfe4e8',.34),wg(3.4,1.5,5.7,6.1,-16.2,-19.6,old?'#c9c4b8':'#dfe4e8',.18,.5,6.6));P.push(B(.14,1.7,1.9,c1,s*18,5.1,-6.9,.25));
   if(!old){const e=[[7.2,2.15,0]];for(const[x,y]of e){P.push([loft([[7.0,y,1.05,1.05,1.05,2],[6.2,y,1.22,1.22,1.22,2],[3.6,y,1.12,1.12,1.12,2],[2.2,y,.72,.72,.72,2]],16,s*x,false),c2],[new T.CircleGeometry(1.0,16),'#20262d',at(s*x,y,6.7)],[new T.CircleGeometry(.66,12),'#3a4148',at(s*x,y,2.4,0,Math.PI)],B(.3,1.3,3.6,'#dfe4e8',s*x,3.35,3.4))}}
   for(const q of[-.75,.75])P.push([new T.CylinderGeometry(.56,.56,.42,12),'#1d2126',at(s*3.6,.56,-1.5+q,0,0,Math.PI/2)],[new T.CylinderGeometry(.56,.56,.42,12),'#1d2126',at(s*3.05,.56,-1.5+q,0,0,Math.PI/2)]);P.push(tube([s*3.3,.6,-1.5],[s*3.3,3.2,-1.5],.16,'#9aa3ab'),[new T.CylinderGeometry(.42,.42,.3,12),'#1d2126',at(s*.28,.42,16.5,0,0,Math.PI/2)])}
  P.push(tube([0,.5,16.5],[0,2.8,16.5],.13,'#9aa3ab'),B(2.9,.55,1.1,'#1f2a36',0,4.98,19.0,-.5));
  {const sh=new T.Shape();sh.moveTo(-13.6,5.9);sh.lineTo(-18.8,12.4);sh.lineTo(-21.3,12.4);sh.lineTo(-20.4,5.9);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth:.34,bevelEnabled:false});g.translate(0,0,-.17);g.rotateY(-Math.PI/2);P.push([g,c1]);const s2=new T.Shape();s2.moveTo(-16.4,9.4);s2.lineTo(-17.9,11.2);s2.lineTo(-20.9,11.2);s2.lineTo(-20.7,9.4);s2.closePath();const h=new T.ExtrudeGeometry(s2,{depth:.38,bevelEnabled:false});h.translate(0,0,-.19);h.rotateY(-Math.PI/2);P.push([h,c2])}
  return merge(P)}
const JETS=[],MOVE={};
function buildSites(){
  // ターミナル: 波打つ屋根とガラスの壁
  {const{x,z,w,l}=S.TERM,P=[B(w,9,l,'#e8ecef',0,4.5,0),B(w+1.2,.8,l+1.2,'#9fb0bd',0,9.4,0)],n=Math.round(l/27);for(let i=0;i<n;i++){const q=-l/2+13.5+i*(l-27)/(n-1),a=arch(27,6.2,w+7,'#f6f8f9',14);a[2]=at(3,9.6,q,0,Math.PI/2);P.push(a);P.push([new T.CircleGeometry(13,16,0,Math.PI),'#35607f',at(w/2+6.0,9.7,q,0,Math.PI/2,0,1,.46,1)])}
   for(let i=0;i<l/6;i++){const q=-l/2+3+i*6;P.push(B(.15,7.6,5.5,(i%4)?'#3f6f92':'#4d80a4',w/2+.1,4.8,q),B(.5,8.8,.25,'#fdfdfd',w/2+.3,4.6,q+2.9))}put(P,x,0,z,0,dbl)}
  for(const[px,pz,a,,old]of S.PLANES)if(!old&&px===-585)put([B(3.2,3.2,26,'#cfd6dc',0,5.2,0),B(4.6,4.2,4.6,'#b9c2c9',0,5.2,12),tube([0,0,11],[0,3.4,11],.5,'#8d979f'),B(3.3,1.3,25,'#4d80a4',0,5.7,0)],-655+6,0,pz+14,Math.PI/2-.35);
  {const P=[[new T.CylinderGeometry(4.2,5.6,34,16),'#eef1f3',at(0,17,0)],[new T.CylinderGeometry(7.6,5.2,3,16),'#dfe4e8',at(0,35.5,0)],[new T.CylinderGeometry(8.6,7.4,4.6,16,1,true),'#2f5876',at(0,39.3,0)],[new T.CylinderGeometry(9,9,1,16),'#f6f8f9',at(0,42.1,0)],[new T.CylinderGeometry(3,3,2.4,12),'#dfe4e8',at(0,43.8,0)],tube([0,44,0],[0,52,0],.18,'#e8352b'),B(20,8,20,'#dfe4e8',0,4,0)];for(let i=0;i<16;i++){const a=i/16*6.283;P.push(tube([Math.cos(a)*7.5,37,Math.sin(a)*7.5],[Math.cos(a)*8.7,41.6,Math.sin(a)*8.7],.14,'#f6f8f9',4))}put(P,S.TOWER.x,0,S.TOWER.z)}
  for(const[x,z]of S.HANG){const P=[],r=arch(76,11,62,'#c9d3da',20);r[2]=at(0,9,0,0,Math.PI/2);P.push(r);for(const s of[-1,1])P.push(B(62,9,.8,'#b6c2ca',0,4.5,s*37.6));P.push(B(.8,9,75,'#a9b5bd',-30.8,4.5,0),[new T.CircleGeometry(38,20,0,Math.PI),'#aab6be',at(-30.9,9,0,0,Math.PI/2,0,1,.29,1)]);for(let i=0;i<7;i++){const q=arch(74.5,10.6,.5,'#8b979f',20);q[2]=at(-27+i*9,9,0,0,Math.PI/2);P.push(q)}P.push(B(1,1.6,76,'#e8352b',31,9.6,0));for(const s of[-1,1])P.push(B(.5,10.6,11,'#dbe2e7',31.5,5.3,s*32));put(P,x,0,z,0,dbl)}
  // 空港の小物
  {const P=[];for(let i=0;i<6;i++){const z=-420+i*190,x=-262;P.push(tube([x,0,z],[x,24,z],.22,'#aeb8bf',6),B(.5,.6,5,'#eef2f4',x-.4,24,z))}
   for(const[x,z,a]of[[-540,-420,.3],[-540,-240,-.2],[-520,40,.1],[-545,330,1.2],[-420,520,.7]]){const m=at(x,0,z,0,a),q=(w,h,d,c,X,Y,Z)=>{const g=B(w,h,d,c,X,Y,Z);g[2].premultiply(m);P.push(g)};q(2.4,2.3,7,'#f4c20d',0,1.9,-1);q(2.4,2.2,2,'#f6f8f9',0,1.5,3.8);q(2.45,.8,1,'#26323f',0,2,4.4);for(const k of[-1,1])for(const u of[3.6,-.4,-3])q(.4,.9,.9,'#1d2126',k*1.1,.45,u)}put(P,0,0,0)}
  {const g=new T.ConeGeometry(1,6,12,1,true),w=new T.Mesh(g,new T.MeshLambertMaterial({color:col('#ff7a1a'),side:T.DoubleSide}));g.rotateX(Math.PI/2);g.translate(0,0,3);w.position.set(75,8,-1500);scene.add(w);put([tube([75,0,-1500],[75,8.2,-1500],.1,'#f6f8f9')],0,0,0);MOVE.sock=w}
  // 旅客機
  const L=[['#1b5fb5','#e9edf0'],['#d0342c','#e9edf0'],['#1c8f6a','#e9edf0']],geo=[0,1].map(o=>L.map(c=>jet(...c,o)));S.PLANES.forEach(([x,z,a,k,old],i)=>{const m=new T.Mesh(geo[old][k],old?solidMat:glossy);m.position.set(x,S.base(x,z)-(old?.3:0),z);m.rotation.set(0,a,0);if(old)m.rotation.z=(i%3-1)*.02;m.castShadow=m.receiveShadow=true;m.updateMatrix();m.matrixAutoUpdate=false;scene.add(m);JETS.push(m)});
  MOVE.jet=new T.Mesh(jet('#f0a51e','#1f2a36',0),glossy);MOVE.jet.castShadow=true;scene.add(MOVE.jet);
  // サーキット: ピット、観客席、門、看板、タイヤの壁
  {const{x,z,w,l}=S.PIT,y=S.base(x,z),P=[B(w,5,l,'#eef1f3',0,2.5,0),B(w+3,.5,l+2,'#1f2a36',-1,5.3,0),B(w-3,4,l-8,'#dfe5e9',.5,7.5,0),B(.2,2.6,l-12,'#35607f',-w/2+1.4,7.6,0),B(w,.5,l-4,'#f6f8f9',0,9.8,0)],n=Math.floor(l/11);for(let i=0;i<n;i++){const q=-l/2+8+i*11,c=['#e8352b','#1b8be0','#ffd12b','#1c8f6a','#f2f4f5'][i%5];P.push(B(.2,3.6,8,'#1a2028',-w/2-.02,1.9,q),B(.5,.7,8.4,c,-w/2-.4,4.2,q))}put(P,x,y,z)}
  const crowd=canvas(256,128,(g,w,h)=>{g.fillStyle='#56616b';g.fillRect(0,0,w,h);const c=['#f4f5f6','#e8352b','#ffd12b','#1b8be0','#20262d','#e6b089','#3aa57a'];for(let j=0;j<16;j++)for(let i=0;i<64;i++)if(S.hash(i,j,3)<.84){g.fillStyle=c[Math.floor(S.hash(i,j,4)*7)];g.fillRect(i*4+.5,j*8+2,3,5);g.fillStyle='#e6b089';g.fillRect(i*4+1,j*8,2,2)}});crowd.wrapS=T.RepeatWrapping;
  for(const[x,z,l]of S.STAND){const y=S.base(x,z),P=[B(15,1.2,l,'#c7cfd5',0,.6,0),B(16,.4,l+2,'#f6f8f9',-1,13.6,0,0,0,.10)];for(let i=0;i<=l/12;i++){const q=-l/2+i*12;P.push(tube([-7,0,q],[-7,14,q],.22,'#8d979f',6),tube([-7,12.9,q],[6,14.2,q],.14,'#8d979f',4))}put(P,x,y,z);const c=crowd.clone();c.needsUpdate=true;c.repeat.set(l/26,1);const g=new T.PlaneGeometry(l,15.6),m=new T.Mesh(g,new T.MeshLambertMaterial({map:c,side:T.DoubleSide}));m.rotation.order='YXZ';m.rotation.set(-.98,Math.PI/2,0);m.position.set(x+.2,y+5.4,z);scene.add(m)}
  {const y=S.ground(900,0),P=[];for(const s of[-1,1])P.push(B(.7,7.4,.9,'#1f2a36',s*14.2,3.7,0));P.push(B(29.2,1.5,.9,'#1f2a36',0,7.5,0),B(29.3,.25,1,'#ffd12b',0,6.7,0));for(let i=0;i<5;i++)P.push(B(.85,.95,.3,'#0b0f15',-2.4+i*1.2,7.5,-.5),[new T.CircleGeometry(.27,14),'#36e06a',at(-2.4+i*1.2,7.5,-.67,0,Math.PI)]);put(P,900,y,6)}
  {const P=[],c=['#e8352b','#1b8be0','#ffd12b','#1c8f6a','#ffffff','#1f2a36'],R=S.TRACK,n=R.P.length;for(let i=0;i<n;i+=3){const p=R.P[i],sd=S.hash(i,1,1)<.5?-1:1;if(Math.abs(p.k)>.0035||S.hash(Math.floor(i/24),2,2)<.45)continue;if(S.nearRun(i,sd))continue;const e=R.w/2+7.5,x=p.x+p.tz*sd*e,z=p.z-p.tx*sd*e;S.nearest(x,z);if(S.Q.e<6||(x>850&&x<965&&z>-320&&z<470))continue;const k=Math.floor(i/24)%6,g=B(.18,1.15,11.6,c[k],0,.85,0),h=B(.2,.26,11.6,c[(k+3)%6],0,.5,0),m=at(x,S.ground(x,z),z,0,p.yaw);g[2].premultiply(m);h[2].premultiply(m);P.push(g,h)}put(P,0,0,0)}
  {const t=new T.InstancedMesh(merge([[new T.CylinderGeometry(.42,.42,1.15,10),'#ffffff',at(0,.57,0)]]),solidMat,S.TYRE.length*4),m=new T.Matrix4(),c=new T.Color();let j=0;S.TYRE.forEach(([x,z,a,i])=>{const y=S.ground(x,z);for(let k=0;k<4;k++){const u=-1.5+k,X=x+Math.sin(a)*u,Z=z+Math.cos(a)*u;m.makeTranslation(X,y,Z);t.setMatrixAt(j,m);t.setColorAt(j++,c.set(Math.floor(i/3)%2?'#e8352b':'#f2f4f5'))}});t.castShadow=t.receiveShadow=true;t.frustumCulled=false;scene.add(t)}
  // 道しるべ
  const sign=(x,z,yaw,rows)=>{const y=S.ground(x,z),g=new T.Group(),t=canvas(512,256,(c,w,h)=>{c.fillStyle='#0d6b3f';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=7;c.strokeRect(9,9,w-18,h-18);c.fillStyle='#fff';c.textBaseline='middle';c.font='900 72px "Hiragino Sans","Noto Sans JP",sans-serif';rows.forEach((r,i)=>{const Y=h*(i+.5)/rows.length+(rows.length>1?(i?-10:10):0);c.textAlign='center';c.fillText(r,w/2,Y,w-50)})}),b=new T.Mesh(new T.PlaneGeometry(7.6,3.8),new T.MeshLambertMaterial({map:t}));b.position.set(0,5.6,-.12);b.rotation.y=Math.PI;const k=new T.Mesh(merge([B(7.7,3.9,.12,'#5d6a73',0,5.6,0),tube([-2.6,0,.1],[-2.6,4,.1],.13,'#9aa3ab'),tube([2.6,0,.1],[2.6,4,.1],.13,'#9aa3ab')]),solidMat);k.castShadow=true;g.add(b,k);g.position.set(x,y,z);g.rotation.y=yaw;scene.add(g)};
  const beside=(r,f,sd,rev,rows)=>{const p=r.P[Math.floor(f*(r.P.length-1))],e=r.w/2+6.5;sign(p.x+p.tz*sd*e,p.z-p.tx*sd*e,p.yaw+(rev?Math.PI:0),rows)};
  beside(S.LINKS[0],.10,-1,0,['サーキット','この先']);beside(S.LINKS[0],.9,1,1,['空港']);beside(S.LINKS[1],.93,1,1,['サーキット']);beside(S.LINKS[1],.1,-1,0,['外周路']);beside(S.LINKS[2],.06,-1,0,['外周路','塩湖']);beside(S.LINKS[2],.95,1,1,['空港']);beside(S.LINKS[3],.12,-1,0,['塩湖']);
  for(const[t,f]of[['空港 左',.155],['塩湖 右',.045],['サーキット 右',.455]])beside(S.RING,f,-1,0,[t]);
  // 風車
  {const P=[[new T.CylinderGeometry(1.1,2,78,12),'#f6f8f9',at(0,39,0)],B(3,3,8,'#eef1f3',0,79,0)],b=[];for(let i=0;i<3;i++)b.push([(()=>{const g=new T.ConeGeometry(1.5,38,5);g.scale(1,1,.22);g.translate(0,20,0);return g})(),'#fdfefe',at(0,0,0,0,0,i*2.0944)]);const bg=merge([...b,[new T.SphereGeometry(1.7,12,8),'#dfe4e8']]);MOVE.blades=S.TURB.map(([x,z],i)=>{put(P,x,S.base(x,z),z,-Math.PI/2);const m=new T.Mesh(bg,solidMat);m.position.set(x-5,S.base(x,z)+79,z);m.rotation.order='YXZ';m.rotation.y=-Math.PI/2;scene.add(m);return m})}
  // 外周路の反射板
  {const P=S.RING.P,n=P.length,t=new T.InstancedMesh(merge([B(.12,1,.12,'#f6f8f9',0,.5,0),B(.14,.16,.14,'#e8352b',0,.86,0)]),solidMat,Math.ceil(n/10)*2),m=new T.Matrix4();let j=0;for(let i=0;i<n;i+=10)for(const s of[-1,1]){const p=P[i],e=S.RING.w/2+1.7,x=p.x+p.tz*s*e,z=p.z-p.tx*s*e;S.nearest(x,z);if(S.Q.e<1)continue;m.makeTranslation(x,S.Q.h-.1,z);t.setMatrixAt(j++,m)}t.count=j;t.frustumCulled=false;scene.add(t)}
  // 塩湖の距離板
  for(let i=1;i<=10;i++){const x=-2950-i*600,t=canvas(128,128,(c,w,h)=>{c.fillStyle='#ff6a13';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='900 92px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(i,w/2,h/2+6)}),m=new T.Mesh(new T.PlaneGeometry(2.6,2.6),new T.MeshLambertMaterial({map:t,side:T.DoubleSide}));m.position.set(x,S.base(x,26)+1.9,26);m.rotation.y=Math.PI/2;m.castShadow=true;scene.add(m)}}
// 離陸していく旅客機。並んで走れる
let jt=14;function movers(dt,now){MOVE.sock.rotation.set(.18+Math.sin(now*1.7)*.06,.7+Math.sin(now*.6)*.15,0);for(let i=0;i<MOVE.blades.length;i++)MOVE.blades[i].rotation.z=now*.9+i;
  jt+=dt;if(jt>74)jt=0;const j=MOVE.jet,a=2.1;let z=-1690,y=0,p=0,v=0;if(jt>6){const t=jt-6;v=Math.min(84,a*t);const t1=40;z+=t<t1?.5*a*t*t:.5*a*t1*t1+84*(t-t1);const u=Math.max(0,z-820);y=u>0?u*u/(2*2600):0;if(u>520)y=520*520/5200+(u-520)*.2;p=Math.min(.21,u/2500+Math.max(0,(z-700)/1500)*.5)}j.position.set(11,y,z);j.rotation.x=-p;j.visible=z<7000;MOVE.v=v;MOVE.p=j.position}

// ===== 木 =====
class Scatter{constructor(tile,rad,kinds,gen){Object.assign(this,{tile,rad,gen,map:new Map(),key:'',dirty:false});this.m=kinds.map(([g,mat,max,cast])=>{const i=new T.InstancedMesh(g,mat,max);i.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3);i.count=0;i.frustumCulled=false;i.castShadow=cast;i.receiveShadow=true;i.max=max;scene.add(i);return i})}
  update(x,z,budget){const t=this.tile,cx=Math.floor(x/t),cz=Math.floor(z/t),r=Math.ceil(this.rad/t),k=cx+','+cz;if(k!==this.key){this.key=k;this.want=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(Math.hypot(i,j)*t<=this.rad+t*.5)this.want.push([cx+i,cz+j,Math.hypot(i,j)]);this.want.sort((a,b)=>a[2]-b[2]);this.dirty=true;if(this.map.size>this.want.length*3){const keep=new Set(this.want.map(w=>w[0]+','+w[1]));for(const q of this.map.keys())if(!keep.has(q))this.map.delete(q)}}
    if(!this.dirty)return 0;const s=performance.now();let miss=0;for(const w of this.want){const q=w[0]+','+w[1];if(this.map.has(q))continue;if(performance.now()-s>budget){miss++;continue}const L=this.m.map(()=>[[],[]]);this.gen(w[0]*t,w[1]*t,t,(kind,mat,c)=>{L[kind][0].push(...mat);L[kind][1].push(...c)});this.map.set(q,L.map(l=>[new Float32Array(l[0]),new Float32Array(l[1])]))}
    if(miss)return miss;this.dirty=false;this.m.forEach((im,i)=>{let n=0;for(const w of this.want){const d=this.map.get(w[0]+','+w[1])[i],c=d[1].length/3;if(n+c>im.max)break;im.instanceMatrix.array.set(d[0],n*16);im.instanceColor.array.set(d[1],n*3);n+=c}im.count=n;im.instanceMatrix.needsUpdate=im.instanceColor.needsUpdate=true});return 0}}
const blob=(r,y,c,k,sx=1,sy=.85)=>{const g=new T.IcosahedronGeometry(r,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const q=.86+.28*S.hash(Math.round(p.getX(i)*9),Math.round(p.getY(i)*9+p.getZ(i)*31),k);p.setXYZ(i,p.getX(i)*q*sx,p.getY(i)*q*sy,p.getZ(i)*q*sx)}return[flat(g),c,at(k%2*.7-.3,y,(k%3-1)*.6)]};
const cone=(r,h,y,c,k)=>[flat(new T.ConeGeometry(r,h,7,1,true)),c,at(0,y,0,0,k*1.3,0)];
const oak=merge([[flat(new T.CylinderGeometry(.18,.32,3,5)),'#6a513c',at(0,1.3,0)],blob(2.5,4.3,'#5b8f3e',1),blob(1.8,5.7,'#6fa348',2),blob(1.6,3.6,'#4d7f38',3,1.15)]),pine=merge([[flat(new T.CylinderGeometry(.16,.3,3,5)),'#5b4330',at(0,1.2,0)],cone(2.1,3.4,3.2,'#2f6140',1),cone(1.65,3.1,5.0,'#377049',2),cone(1.1,2.8,6.8,'#428053',3)]);
const trees=new Scatter(130,1000,[[oak,solidMat,2600,true],[pine,solidMat,2600,true]],(x,z,t,put)=>S.treesIn(x-9,z-9,x+t+9,z+t+9,o=>{if(!(o.x>=x&&o.x<x+t&&o.z>=z&&o.z<z+t))return;const c=Math.cos(o.rot)*o.s,s=Math.sin(o.rot)*o.s,h=o.s*(.9+.35*o.tone),v=.80+.36*o.tone;put(o.k,[c,0,-s,0,0,h,0,0,s,0,c,0,o.x,o.y-.2,o.z,1],[v,v,v*.95])}));
