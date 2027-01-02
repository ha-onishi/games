// ===== 街とワイヤーの計算（描画とは独立） =====
// 座標: +X=左, +Y=上, +Z=前。長さはm、速さはm/s。向きyawは左回りが正。
const SIM=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, mod=(a,n)=>((a%n)+n)%n;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const hash=(x,z,k)=>{let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(k|0,1274126177);
  h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;h=Math.imul(h,2246822519);h^=h>>>13;return (h>>>0)/4294967296};
function noise(x,z,k){const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),w=smooth(0,1,z-j);
  return mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),w)}

// --- 街の区画。72mごとに道路、4本に1本は大通り。どこまでも続く ---
const B=72,hw=i=>mod(i,4)===0?20:13,isRail=i=>mod(i,8)===4;
const WALL=['#f3e6cf','#e9d3b4','#f6efe2','#dfe7e6','#f0c9a8','#cfdcd9','#e8b79a','#fff7ea','#d9cfc0','#c8d6df','#e2a48c','#f2dc9c'];
const GLASS=['#9fc4d2','#b6cfd4','#8fb3c4','#c6d3cc'];
// 壁の種類: 0=横長の窓 1=マンション 2=ガラス張り 3=窓なし 4=鉄骨 5=電車
const memo=new Map();
function block(i,j){
  const key=(i+5e5)*1e6+j+5e5;let o=memo.get(key);if(o)return o;
  const h=k=>hash(i,j,k),S=[],D={tank:[],sign:[],tree:[],strut:[]};o={i,j,S,D,kind:'city'};
  const X0=i*B+hw(i)+1,X1=(i+1)*B-hw(i+1)-1,Z0=j*B+hw(j)+1,Z1=(j+1)*B-hw(j+1)-1,cx=(X0+X1)/2,cz=(Z0+Z1)/2;
  const box=(x0,y0,z0,x1,y1,z1,st,c,o={})=>{const b={x0,y0,z0,x1,y1,z1,st,c,seed:hash(Math.round(x0*7),Math.round(z0*7+y0),9),...o};S.push(b);return b};
  const dt=Math.pow(smooth(.28,.80,noise(i/4.6+3.3,j/4.6+7.1,1)),1.15);        // 都心らしさ
  const tall=q=>mix(27,112,dt)*mix(.72,1.38,hash(i*7+3,j*5+1,60+q));
  // 屋上の小物
  const roof=(x0,z0,x1,z1,y,q)=>{const w=x1-x0,d=z1-z0,r=k=>hash(i*3+q,j*3-q,k+200);if(w<8||d<8)return;
    const sx=x0+w*mix(.22,.6,r(1)),sz=z0+d*mix(.22,.6,r(2));box(sx,y,sz,sx+Math.min(6,w*.3),y+3.4,sz+Math.min(5,d*.3),3,'#e6ddcf');
    for(let n=0;n<3;n++)if(r(10+n)<.75){const ax=x0+1.5+(w-5)*r(20+n),az=z0+1.5+(d-4)*r(30+n);box(ax,y,az,ax+2.6,y+1.5,az+1.5,3,'#c9cfcc',{soft:1})}
    if(r(4)<.45)D.tank.push({x:x0+w*mix(.15,.85,r(5)),y,z:z0+d*mix(.15,.85,r(6)),s:mix(1.5,2.3,r(7)),t:r(8)})};
  // 建物ひとつ。高いものは段々に細くなる
  const house=(x0,z0,x1,z1,H,q)=>{const r=k=>hash(i*11+q,j*13+q*3,k+300),w=x1-x0,d=z1-z0;
    const st=H>78?(r(1)<.62?2:0):(r(1)<.40?0:r(1)<.86?1:2),c=st===2?GLASS[Math.floor(r(2)*GLASS.length)]:WALL[Math.floor(r(2)*WALL.length)];
    const step=H>56&&r(3)<.6&&Math.min(w,d)>17;let top=H,a=[x0,z0,x1,z1];
    if(step){const y1=H*mix(.45,.7,r(4)),m=mix(2.5,4.5,r(5));box(x0,0,z0,x1,y1,z1,st,c,{shop:1});a=[x0+m,z0+m,x1-m,z1-m];
      if(r(6)<.5&&H>90){const y2=mix(y1,H,.65);box(a[0],y1,a[1],a[2],y2,a[3],st,c);a=[a[0]+m,a[1]+m,a[2]-m,a[3]-m];box(a[0],y2,a[1],a[2],H,a[3],st,c)}else box(a[0],y1,a[1],a[2],H,a[3],st,c)}
    else box(x0,0,z0,x1,H,z1,st,c,{shop:1});
    roof(...a,top,q);
    if(H>95&&r(7)<.6)D.strut.push({a:[(a[0]+a[2])/2,top,(a[1]+a[3])/2],b:[(a[0]+a[2])/2,top+mix(14,30,r(8)),(a[1]+a[3])/2],w:.55,c:'#f4f0e6'});
    // 屋上看板と、道路に突き出す縦看板
    if(H<70&&r(9)<.34&&w>14)D.sign.push({x:(a[0]+a[2])/2,y:top+4.4,z:r(10)<.5?a[1]+.6:a[3]-.6,w:Math.min(14,w*.7),h:Math.min(7,w*.35),d:.5,ax:0,k:Math.floor(r(11)*8)});
    for(let n=0;n<4;n++)if(r(12+n)<.55){const side=n,hh=mix(7,12,r(20+n)),y=mix(7,Math.max(8,Math.min(H*.6,26)),r(24+n))+hh/2;if(y+hh/2>H)continue;
      const t=mix(.12,.88,r(28+n)),e=.95;
      const s=side===0?[x0-e,z0+d*t,0]:side===1?[x1+e,z0+d*t,0]:side===2?[x0+w*t,z0-e,1]:[x0+w*t,z1+e,1];
      D.sign.push({x:s[0],y,z:s[1],w:1.7,h:hh,d:.4,ax:s[2],k:8+Math.floor(r(32+n)*12)})}};
  const q=h(1),W=X1-X0,Dp=Z1-Z0,start=i===0&&j===-1,near=Math.abs(i)<=1&&Math.abs(j)<=1;
  if(start){house(X0,Z0,X1,Z1,64,0);o.kind='start'}
  else if(!near&&q<.055){ // 公園
    o.kind='park';box(X0,0,Z0,X1,.5,Z1,6,'#8fbf5a');
    for(let n=0;n<15;n++){const a=h(70+n)*6.283,rr=mix(5,Math.min(W,Dp)*.48,Math.sqrt(h(90+n)));D.tree.push({x:cx+Math.cos(a)*rr,z:cz+Math.sin(a)*rr,y:.5,s:mix(1.4,2.5,h(110+n)),t:h(130+n)})}
    D.strut.push({a:[cx,0,cz],b:[cx,30,cz],w:1.1,c:'#fbf1dc'});box(cx-.7,0,cz-.7,cx+.7,30,cz+.7,3,'#fbf1dc',{ghost:1});
    box(cx-3,30,cz-3,cx+3,33.5,cz+3,3,'#ff5a36')}
  else if(!near&&q<.085){ // 電波塔
    o.kind='tower';const H=mix(190,250,h(2)),hw0=17,wid=y=>{const t=y/H;return hw0*Math.pow(1-t,1.9)*.93+1.1};
    const lv=[0,26,48,70,92,114,134,152,168,182].filter(y=>y<H-20).concat(H-16);
    for(let n=0;n<lv.length-1;n++){const y0=lv[n],y1=lv[n+1],a=wid(y0),b=wid(y1),c=n%2?'#fff4e2':'#f0492b';
      for(const[sx,sz]of[[1,1],[1,-1],[-1,-1],[-1,1]]){D.strut.push({a:[cx+sx*a,y0,cz+sz*a],b:[cx+sx*b,y1,cz+sz*b],w:mix(1.9,.7,n/lv.length),c});
        const nx=-sz,nz=sx;D.strut.push({a:[cx+sx*b,y1,cz+sz*b],b:[cx+nx*b,y1,cz+nz*b],w:.6,c});
        if(n){D.strut.push({a:[cx+sx*a,y0,cz+sz*a],b:[cx+nx*b,y1,cz+nz*b],w:.45,c},{a:[cx+nx*a,y0,cz+nz*a],b:[cx+sx*b,y1,cz+sz*b],w:.45,c})}
        if(!n)box(cx+sx*(a+b)/2-2.4,0,cz+sz*(a+b)/2-2.4,cx+sx*(a+b)/2+2.4,y1,cz+sz*(a+b)/2+2.4,3,c,{ghost:1})}
      if(n){const m=(a+b)/2;box(cx-m,y0,cz-m,cx+m,y1,cz+m,3,c,{ghost:1})}}
    const e=wid(114)+3.4;box(cx-e,112,cz-e,cx+e,118,cz+e,2,'#fff4e2');D.strut.push({a:[cx,H-16,cz],b:[cx,H+22,cz],w:.9,c:'#fff4e2'});box(cx-.8,H-16,cz-.8,cx+.8,H+20,cz+.8,3,'#fff4e2',{ghost:1})}
  else if(!near&&q<.145){ // 工事中の鉄骨ビルとクレーン
    o.kind='frame';const F=Math.round(mix(7,13,h(3))),fh=5.2,c=h(4)<.5?'#d9542f':'#3f8f8a',a=14,top=F*fh;
    for(const x of[-a,0,a])for(const z of[-a,0,a])if(x||z)box(cx+x-.5,0,cz+z-.5,cx+x+.5,top,cz+z+.5,4,c);
    for(let f=1;f<=F;f++){const y=f*fh;for(const t of[-a,0,a]){box(cx-a,y-.7,cz+t-.35,cx+a,y,cz+t+.35,4,c);box(cx+t-.35,y-.7,cz-a,cx+t+.35,y,cz+a,4,c)}if(f<F*.6&&h(40+f)<.6)box(cx-a,y,cz-a,cx+(h(50+f)<.5?0:a),y+.3,cz+a,3,'#cfc8ba')}
    const ch=top+mix(18,30,h(5)),al=h(6)<.5;box(cx-1,0,cz-1,cx+1,ch,cz+1,3,'#f5b82e',{ghost:1});
    const mast=D.strut,Y='#f5b82e';for(const[sx,sz]of[[1,1],[1,-1],[-1,-1],[-1,1]]){mast.push({a:[cx+sx,0,cz+sz],b:[cx+sx,ch,cz+sz],w:.34,c:Y});for(let y=top%6;y<ch-6;y+=6)mast.push({a:[cx+sx,y,cz+sz],b:[cx-sz,y+6,cz+sx],w:.2,c:Y})}
    const j0=-12,j1=24,P=(t,y,s)=>al?[cx+t,y,cz+s]:[cx+s,y,cz+t];box(...P(j0,ch,-.9),...P(j1,ch+2,.9),3,Y,{ghost:1});
    for(const s of[-.8,.8])mast.push({a:P(j0,ch,s),b:P(j1,ch,s),w:.3,c:Y});mast.push({a:P(j0,ch+2,0),b:P(j1,ch+2,0),w:.3,c:Y});
    for(let t=j0;t<j1;t+=3)for(const s of[-.8,.8])mast.push({a:P(t,ch,s),b:P(t+1.5,ch+2,0),w:.16,c:Y},{a:P(t+1.5,ch+2,0),b:P(t+3,ch,s),w:.16,c:Y});
    mast.push({a:[cx,ch+2,cz],b:[cx,ch+9,cz],w:.6,c:Y},{a:[cx,ch+9,cz],b:P(j1-3,ch+2,0),w:.12,c:'#3b3f45'},{a:[cx,ch+9,cz],b:P(j0+1,ch+2,0),w:.12,c:'#3b3f45'},{a:P(j1-5,ch,0),b:P(j1-5,ch-16,0),w:.1,c:'#3b3f45'});
    box(...P(j0,ch-2.6,-1.2),...P(j0+4,ch,1.2),3,'#8b8f92')}
  else if(!near&&q<.205){ // 門の形のビル。真ん中をくぐれる
    o.kind='gate';const H=mix(52,86,h(3))*mix(1,1.3,dt),c=WALL[Math.floor(h(4)*WALL.length)],al=h(5)<.5,g=al?W*.28:Dp*.28,y=H*mix(.55,.68,h(6)),st=h(7)<.5?0:2;
    if(al){box(X0,0,Z0,X0+g,H,Z1,st,c,{shop:1});box(X1-g,0,Z0,X1,H,Z1,st,c,{shop:1});box(X0+g,y,Z0+4,X1-g,H,Z1-4,st,c)}
    else{box(X0,0,Z0,X1,H,Z0+g,st,c,{shop:1});box(X0,0,Z1-g,X1,H,Z1,st,c,{shop:1});box(X0+4,y,Z0+g,X1-4,H,Z1-g,st,c)}
    roof(X0,Z0,X1,Z1,H,5)}
  else if(!near&&q<.235+dt*.05)house(X0+3,Z0+3,X1-3,Z1-3,mix(140,215,h(3)),0); // 超高層
  else{const a=h(8),g=3.2; // ふつうの街区: 1〜4棟
    const mx=mix(X0,X1,mix(.40,.60,h(9))),mz=mix(Z0,Z1,mix(.40,.60,h(10)));
    if(a<.12+.28*dt)house(X0,Z0,X1,Z1,tall(0)*1.08,0);
    else if(a<.45){house(X0,Z0,mx-g/2,Z1,tall(0),0);house(mx+g/2,Z0,X1,Z1,tall(1),1)}
    else if(a<.70){house(X0,Z0,X1,mz-g/2,tall(0),0);house(X0,mz+g/2,X1,Z1,tall(1),1)}
    else{house(X0,Z0,mx-g/2,mz-g/2,tall(0)*.95,0);house(mx+g/2,Z0,X1,mz-g/2,tall(1)*.8,1);house(X0,mz+g/2,mx-g/2,Z1,tall(2)*.8,2);house(mx+g/2,mz+g/2,X1,Z1,tall(3)*.95,3)}}
  // 街路樹
  for(let n=0;n<4;n++){const t=(n+.5)/4;if(h(150+n)<.7)D.tree.push({x:i*B+hw(i)-1.6,z:mix(Z0,Z1,t),y:0,s:mix(.8,1.15,h(160+n)),t:h(170+n)});if(h(180+n)<.7)D.tree.push({x:mix(X0,X1,t),z:j*B+hw(j)-1.6,y:0,s:mix(.8,1.15,h(190+n)),t:h(195+n)});
    if(h(210+n)<.7)D.tree.push({x:(i+1)*B-hw(i+1)+1.6,z:mix(Z0,Z1,t),y:0,s:mix(.8,1.15,h(220+n)),t:h(230+n)})}
  // 高架の線路（柱と床）。区画の左端の道路ぶんをこの区画が持つ
  if(isRail(i)){const x=i*B;box(x-4.6,8.9,j*B,x+4.6,10.2,(j+1)*B,3,'#d8d4c8');for(const s of[-4.6,4.25])box(x+s,10.2,j*B,x+s+.35,11.2,(j+1)*B,3,'#eee8da');
    for(let n=0;n<3;n++){const z=(j+(n+.5)/3)*B;box(x-1.3,0,z-1.1,x+1.3,8.9,z+1.1,3,'#c9c4b6')}}
  let t=12;for(const b of S)t=Math.max(t,b.y1);o.top=t;
  if(memo.size>1600){let n=500;for(const k of memo.keys()){if(!n--)break;memo.delete(k)}}
  memo.set(key,o);return o}
// 近くの立体を集める（線路は区画の外へ4.6mはみ出すので余白をとる）
const near=[];
function gather(x0,z0,x1,z1){near.length=0;const a=Math.floor((x0-5)/B),b=Math.floor((x1+5)/B),c=Math.floor(z0/B),d=Math.floor(z1/B);
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)near.push(block(i,j));return near}

// --- 電車。高架の上を両方向に走る ---
const TP=504,TV=19,TL=101,TY0=10.45,TY1=14.3;
const trainZ=(i,dir,k,t)=>k*TP+dir*TV*t+hash(i,dir,77)*TP;
function trains(x,z,t,R,cb){for(let i=Math.floor((x-R)/B);i<=Math.ceil((x+R)/B);i++)if(isRail(i))for(const dir of[1,-1]){const c=trainZ(i,dir,0,t),k0=Math.ceil((z-R-TL/2-c)/TP),k1=Math.floor((z+R+TL/2-c)/TP);
  for(let k=k0;k<=k1;k++)cb(i,dir,k,i*B-dir*2.15,c+k*TP)}}
const trainBox=(x,z,dir,b={})=>Object.assign(b,{x0:x-1.5,x1:x+1.5,y0:TY0,y1:TY1,z0:z-TL/2,z1:z+TL/2,vz:dir*TV,st:5});

// --- 光線と箱 ---
const hit={d:0,nx:0,ny:0,nz:0,b:null,tr:null};
function slab(b,ox,oy,oz,ix,iy,iz,best){
  let a=(b.x0-ox)*ix,c=(b.x1-ox)*ix,ax=0,t0=Math.min(a,c),t1=Math.max(a,c);
  a=(b.y0-oy)*iy;c=(b.y1-oy)*iy;let m=Math.min(a,c);if(m>t0){t0=m;ax=1}t1=Math.min(t1,Math.max(a,c));
  a=(b.z0-oz)*iz;c=(b.z1-oz)*iz;m=Math.min(a,c);if(m>t0){t0=m;ax=2}t1=Math.min(t1,Math.max(a,c));
  if(t0>t1||t0<=0||t0>=best)return best;hit.b=b;hit.nx=ax===0?-Math.sign(ix):0;hit.ny=ax===1?-Math.sign(iy):0;hit.nz=ax===2?-Math.sign(iz):0;return t0}
const inv=v=>Math.abs(v)<1e-9?1e9:1/v;
function ray(ox,oy,oz,dx,dy,dz,max,t=null){const ix=inv(dx),iy=inv(dy),iz=inv(dz),ex=ox+dx*max,ez=oz+dz*max;let best=max;hit.b=null;hit.tr=null;
  const L=gather(Math.min(ox,ex),Math.min(oz,ez),Math.max(ox,ex),Math.max(oz,ez)),ylo=Math.min(oy,oy+dy*max);
  for(const o of L){if(o.top<ylo)continue;for(const b of o.S)if(!b.soft)best=slab(b,ox,oy,oz,ix,iy,iz,best)}
  if(t!==null)trains(ox,oz,t,max,(i,dir,k,x,z)=>{const b=trainBox(x,z,dir),n=slab(b,ox,oy,oz,ix,iy,iz,best);if(n<best){best=n;hit.tr={i,dir,k,x,z}}});
  hit.d=best;return hit.b?best:-1}
function floorY(x,y,z){let g=0;for(const o of gather(x,z,x,z))for(const b of o.S)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.y1<=y+.5&&b.y1>g)g=b.y1;return g}

// --- 調整のしやすい値 ---
const SET={vmax:47,k:13,G:19.5};
const SPEED={slow:33,mid:47,fast:70},STRETCH={firm:30,mid:13,soft:6.5};

// --- ワイヤーの狙い先: 進む向きの斜め上を探す ---
const YAW=[7,15,24,34,46,60,78].map(a=>a*Math.PI/180),PIT=[-34,-20,-8,4,14,24,34,45,57].map(a=>a*Math.PI/180);
function target(r,i,steer=0,t=r.time){const s=i?-1:1,to=Math.max(0,steer*s),yp=27+26*to;let best=-1e9,res=null;
  const ox=r.p[0],oy=r.p[1]+1,oz=r.p[2],gy=r.fy;
  for(const ya of YAW)for(const pi of PIT){const y=r.aim+s*ya,c=Math.cos(pi),dx=Math.sin(y)*c,dy=Math.sin(pi),dz=Math.cos(y)*c,d=ray(ox,oy,oz,dx,dy,dz,104,t);
    if(d<9)continue;const ay=oy+dy*d,yd=ya*57.3,pd=pi*57.3;
    let q=-Math.pow((d-43)/30,2)-.9*Math.pow((pd-37)/32,2)-.6*Math.pow((yd-yp)/32,2);
    if(hit.ny>.5)q-=.9;if(ay-gy<15)q-=1.6;if(ay<oy+9)q-=1.3+.05*(oy+9-ay);
    if(q>best){best=q;res={p:[ox+dx*d,ay,oz+dz*d],n:[hit.nx,hit.ny,hit.nz],d,tr:hit.tr?{...hit.tr,oz:oz+dz*d-hit.tr.z}:null}}}
  return res}

const wire=()=>({st:0,a:[0,0,0],n:[0,0,0],tr:null,L:0,t:0,d:0,T:0,cd:0,free:0,x:0});
const SPAWN={p:[23.4,65.15,-23.2],yaw:-.45};
function newBot(){return{p:[...SPAWN.p],v:[0,0,0],yaw:SPAWN.yaw,aim:SPAWN.yaw,W:[wire(),wire()],ground:true,gv:0,wall:null,wallT:0,wallA:9,burst:2,cd:0,ev:[],air:0,time:0,fy:64,speed:0,g:[0,0,0],lastS:1,steer:0}}
function place(r,p,yaw){const n=newBot();n.time=r.time;Object.assign(r,n);r.p=[...p];r.yaw=r.aim=yaw}
const HR=1.15;                                   // ロボの当たり半径
function step(r,I,dt){
  const p=r.p,v=r.v,W=r.W;r.time+=dt;r.steer=I.steer;
  let sh=Math.hypot(v[0],v[2]),sp=Math.hypot(sh,v[1]);r.yaw=sh>3?Math.atan2(v[0],v[2]):r.yaw+wrap(I.aim-r.yaw)*Math.min(1,dt*7);r.aim=I.aim;
  r.fy=floorY(p[0],p[1]-HR,p[2]);
  const fx=Math.sin(r.yaw),fz=Math.cos(r.yaw),lx=fz,lz=-fx;                       // 前と左
  let ax=0,ay=-SET.G,az=0,pull=0;
  const both=W[0].st===2&&W[1].st===2;
  for(let i=0;i<2;i++){const w=W[i],s=i?-1:1;w.cd-=dt;
    if(!I.hold[i]){
      if(w.st===2){ // 手を離すと、伸びたワイヤーの勢いが乗ってビヨーンと飛ぶ
        const pow=clamp(sp/SET.vmax,0,1),k=(2.2+3.8*clamp(w.x/4,0,1))*(sp<SET.vmax*1.1?1:.3);if(sp>6){v[0]+=v[0]/sp*k;v[1]+=Math.max(0,v[1]/sp)*k+2.6*pow;v[2]+=v[2]/sp*k}
        r.ev.push({k:'rel',i,pow,x:w.x})}
      if(w.st)w.st=0;w.cd=Math.min(w.cd,0);w.T=0;continue}
    if(w.st===0&&w.cd<=0){const t=target(r,i,I.steer);if(t){w.st=1;w.t=0;w.a=t.p;w.n=t.n;w.tr=t.tr;w.free=Math.abs(wrap(I.aim-r.yaw))>.6||sh<8?1:0;r.ev.push({k:'fire',i})}else{w.cd=.12;if(!w.miss){r.ev.push({k:'miss',i});w.miss=1}}}
    if(w.tr)w.a[2]=trainZ(w.tr.i,w.tr.dir,w.tr.k,r.time)+w.tr.oz;
    if(!w.st)continue;w.miss=0;
    const dx=w.a[0]-p[0],dy=w.a[1]-p[1],dz=w.a[2]-p[2],d=Math.hypot(dx,dy,dz)||1;w.d=d;w.t+=dt;
    if(w.st===1){if(w.t*250>=d){w.st=2;w.L=d*.985;w.t=0;r.burst=2;r.ev.push({k:'hook',i,a:w.a,n:w.n});r.lastS=i}continue}
    // 巻き取り: ふだんは少しずつ、両方つないだら一気に。指を上下すると加減できる
    let reel=(both?15:3.5)+(I.reel>0?20*I.reel:16*I.reel);if(r.ground)reel+=16;
    w.L=clamp(w.L-reel*dt,4,110);if(w.L<d-16)w.L=d-16;
    const lim=w.a[1]-r.fy-6.5;if(lim>7&&w.L>lim&&I.reel>-.5&&!r.ground)w.L=Math.max(lim,w.L-30*dt); // 地面すれすれで振り抜ける長さに
    const x=d-w.L;w.x=Math.max(0,x);w.T=0;if(x>0){
      const ux=dx/d,uy=dy/d,uz=dz/d,vr=-(v[0]*ux+v[1]*uy+(v[2]-(w.tr?w.tr.dir*TV:0))*uz);   // 伸びる速さ
      let T=SET.k*(x+x*x/11)+2.9*vr*Math.sqrt(SET.k/13);T=clamp(T,0,165);w.T=T;pull=1;
      let tx=ux*T,ty=uy*T,tz=uz*T;if(ty<0)ty*=.28;                       // 低い所につないでも、下へは強く引かれない
      // 横へ引かれる分は弱める。曲がりたい側へ指を倒すと全部効く
      if(!w.free&&!both){const side=tx*lx+tz*lz,keep=mix(.30,1,clamp(I.steer*s,0,1))*mix(1,.5,clamp(-I.steer*s,0,1)),cut=side*(1-keep);tx-=lx*cut;tz-=lz*cut}
      // 引っぱられて失う勢いの一部を前向きに変える。つないだ瞬間に失速しない
      if(sp>3&&sp<SET.vmax){const loss=-(tx*v[0]+ty*v[1]+tz*v[2])/sp;if(loss>0){const g=Math.min(loss*.62,60);tx+=fx*g;tz+=fz*g}}
      ax+=tx;ay+=ty;az+=tz}}
  if(pull&&sp>4){const a=11*Math.pow(SET.vmax/47,1.8)*clamp(1-sp/SET.vmax,-.4,1);ax+=v[0]/sp*a;ay+=Math.max(0,v[1]/sp)*a*.6;az+=v[2]/sp*a}
  // 壁走り: 壁に触れている間は落ちにくい
  r.wallA+=dt;if(r.wall&&r.wallA<.14&&r.wallT<1.7&&sp>5){r.wallT+=dt;ay+=SET.G*.66;const n=r.wall;ax-=n[0]*9;az-=n[2]*9;if(r.up){ax-=n[0]*4;az-=n[2]*4}}
  // 噴射とジャンプ
  r.cd-=dt;if(I.jump&&r.cd<=0){const go=(f,u)=>{const y=sh>7?r.yaw:I.aim;v[0]+=Math.sin(y)*f;v[2]+=Math.cos(y)*f;v[1]=Math.max(v[1],-3)*.6+u};
    if(r.ground){go(9,16);r.ground=false;r.cd=.3;r.ev.push({k:'jump'})}
    else if(r.wall&&r.wallA<.2){const n=r.wall;v[0]+=n[0]*12;v[2]+=n[2]*12;v[1]=Math.max(v[1],0)*.7+14;r.wallT=0;r.wallA=9;r.cd=.35;r.ev.push({k:'jump'})}
    else if(r.burst>0){r.burst--;go(sp<SET.vmax?10:4,13);r.cd=.35;r.ev.push({k:'burst'})}}
  // 空気抵抗と、指での旋回
  const dr=.0021*sp+1.6*Math.max(0,sp-SET.vmax*1.12)/(sp+1);ax-=v[0]*dr;ay-=v[1]*dr;az-=v[2]*dr;if(v[1]>27)ay-=(v[1]-27)*2.2;else if(v[1]<-31)ay-=(v[1]+31)*2.5;
  if(I.steer&&sh>2&&!r.ground){const a=I.steer*(pull?1.45:1.05)*dt,c=Math.cos(a),s=Math.sin(a),x=v[0];v[0]=x*c+v[2]*s;v[2]=v[2]*c-x*s}
  if(r.ground&&!pull){const k=Math.exp(-(r.gv?3.2:1.1)*dt),rz=v[2]-r.gv,q=Math.hypot(v[0],rz),f=q>.01?Math.max(0,q*k-3.5*dt)/q:0;v[0]*=f;v[2]=r.gv+rz*f;
    if(I.steer&&sh>1){const a=I.steer*1.6*dt,c=Math.cos(a),s=Math.sin(a),x=v[0];v[0]=x*c+v[2]*s;v[2]=v[2]*c-x*s}}
  r.g=[ax,ay,az];
  v[0]+=ax*dt;v[1]+=ay*dt;v[2]+=az*dt;p[0]+=v[0]*dt;p[1]+=v[1]*dt;p[2]+=v[2]*dt;
  collide(r,dt);r.speed=Math.hypot(v[0],v[1],v[2]);r.air=r.ground?0:r.air+dt}
const tb={};
function collide(r){const p=r.p,v=r.v,was=r.ground;r.ground=false;const gv0=r.gv;
  const land=(y,vz)=>{p[1]=y+HR;if(v[1]<0||was){if(!was&&v[1]<-3)r.ev.push({k:'land',v:-v[1]});if(v[1]<0)v[1]=0;r.ground=true;r.gv=vz;r.wallT=0;r.burst=2;r.wall=null}};
  const one=b=>{const cx=clamp(p[0],b.x0,b.x1),cy=clamp(p[1],b.y0,b.y1),cz=clamp(p[2],b.z0,b.z1);let nx=p[0]-cx,ny=p[1]-cy,nz=p[2]-cz,d=Math.hypot(nx,ny,nz);if(d>=HR)return;
    if(d<1e-6){ // めり込んだら、いちばん近い面から出す
      const e=[p[0]-b.x0,b.x1-p[0],p[1]-b.y0,b.y1-p[1],p[2]-b.z0,b.z1-p[2]],m=e.indexOf(Math.min(...e));nx=m===0?-1:m===1?1:0;ny=m===2?-1:m===3?1:0;nz=m===4?-1:m===5?1:0;d=-e[m]}else{nx/=d;ny/=d;nz/=d}
    if(ny>.75){land(b.y1,b.vz||0);return}
    p[0]+=nx*(HR-d);p[1]+=ny*(HR-d);p[2]+=nz*(HR-d);
    const vz=v[2]-(b.vz||0),vn=v[0]*nx+v[1]*ny+vz*nz;if(vn<0){const sp=Math.hypot(v[0],v[1],v[2]);v[0]-=vn*nx;v[1]-=vn*ny;v[2]-=vn*nz;
      if(Math.abs(ny)<.5){const f=-vn/(sp+.01);if(r.wallA>.3&&-vn>4)r.ev.push({k:'wall',v:-vn,n:[nx,0,nz]});
        if(f>.35&&-vn>5){v[1]=Math.max(v[1],v[1]*.4+Math.min(-vn*.8,24));r.up=true}else if(r.wallA>.3)r.up=false}} // 正面からぶつかったら、勢いのまま壁を駆け上がる
    if(Math.abs(ny)<.5){const l=Math.hypot(nx,nz)||1;r.wall=[nx/l,0,nz/l];r.wallA=0}};
  for(const o of gather(p[0]-HR,p[2]-HR,p[0]+HR,p[2]+HR))for(const b of o.S)one(b);
  if(p[1]<18)trains(p[0],p[2],r.time,6,(i,dir,k,x,z)=>one(trainBox(x,z,dir,tb)));
  if(p[1]<HR)land(0,0);
  if(!r.ground&&was&&v[1]<=0&&!r.W.some(w=>w.T>0)){r.gv=gv0}}

// --- 自動操縦（タイトル画面と試験飛行用） ---
function pilot(r,P){const I=P.I||(P.I={hold:[false,false],steer:0,reel:0,jump:false,aim:0});P.t=(P.t||0)+1/120;
  const line=P.line??0,yaw=r.yaw;let e=wrap((P.dir||0)+clamp((line-r.p[0])*-.0,-.3,.3)-yaw);const off=(r.p[0]-line);          // 大通りの中央を保つ
  e=wrap((P.dir||0)-clamp(off*.028,-.5,.5)-yaw);I.steer=clamp(e*1.8,-1,1);I.aim=yaw+clamp(e,-.25,.25);I.jump=false;
  const i=P.side||0,w=r.W[i];
  if(I.hold[i]){if(w.st===2){const f=(w.a[0]-r.p[0])*Math.sin(yaw)+(w.a[2]-r.p[2])*Math.cos(yaw);if((f<-w.d*.38&&r.v[1]>r.speed*.36)||w.t>3.4||(f<0&&r.v[1]<0&&w.t>2)){I.hold[i]=false;P.side=1-i;P.wait=P.t}}else if(w.t>1)I.hold[i]=false}
  else if(r.v[1]<(P.late??1)&&P.t-(P.wait||0)>.2){I.hold[P.side||0]=true;P.wait=P.t}
  if(r.ground&&P.t-(P.j||0)>.6){I.jump=true;P.j=P.t}
  return I}
return{B,hw,isRail,block,gather,ray,hit,floorY,trains,trainBox,TL,TY0,TY1,TV,target,step,newBot,place,pilot,SET,SPEED,STRETCH,SPAWN,HR,hash,clamp,mix,mod,smooth,wrap}
})();
