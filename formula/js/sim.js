// ===== 地図と車の計算（描画とは独立） =====
// 座標: +X=左, +Y=上, +Z=前。長さはm、力はN。
const SIM=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const hash=(x,z,k)=>{let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(k|0,1274126177);h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;return(h>>>0)/4294967296};
const PM=new Uint8Array(1024);
{let s=48271;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff,a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<1024;i++)PM[i]=a[i&255]}
const GX=[],GZ=[];for(let i=0;i<16;i++){GX.push(Math.cos(i*Math.PI/8+.2));GZ.push(Math.sin(i*Math.PI/8+.2))}
function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),f=x-ix,g=z-iz,X=ix&255,Z=iz&255,u=f*f*f*(f*(f*6-15)+10),w=g*g*g*(g*(g*6-15)+10);
  const a=PM[PM[X]+Z]&15,b=PM[PM[X+1]+Z]&15,c=PM[PM[X]+Z+1]&15,d=PM[PM[X+1]+Z+1]&15;
  return mix(mix(GX[a]*f+GZ[a]*g,GX[b]*(f-1)+GZ[b]*g,u),mix(GX[c]*f+GZ[c]*(g-1),GX[d]*(f-1)+GZ[d]*(g-1),u),w)}

const gk=(a,b)=>(a+50000)*200000+b+50000;
// ===== 固いもの（建物など）: 向きのある箱と円 =====
const SOLID=[],sg=new Map(),SC=60;
function solid(x,z,yaw,hw,hd,h,tag){const o={x,z,c:Math.cos(yaw),s:Math.sin(yaw),yaw,hw,hd,h,tag,y:tag==='tower'?0:null};SOLID.push(o);const R=Math.hypot(hw,hd)+4;
  for(let a=Math.floor((x-R)/SC);a<=Math.floor((x+R)/SC);a++)for(let b=Math.floor((z-R)/SC);b<=Math.floor((z+R)/SC);b++){const k=gk(a,b);let l=sg.get(k);if(!l)sg.set(k,l=[]);l.push(o)}return o}
// ===== 地図 =====
// 空港は平ら。塩湖は西(+Xの逆)へどこまでも続く。サーキットのあたりはゆるい丘
const AIR={x0:-760,x1:110,z0:-1950,z1:1950};                  // 空港の敷地
const RWY={x:0,w:60,z0:-1800,z1:1800};                        // 滑走路
const SALTX=-2700;                                           // ここから西が塩湖
const shore=z=>SALTX+190*noise(z/620,7.3)+60*noise(z/170,2.2);
const saltAt=(x,z)=>smooth(30,-30,x-shore(z));
function base(x,z){ // 道のない素の地形
  const air=smooth(420,40,Math.max(AIR.x0-x,x-AIR.x1,AIR.z0-z,z-AIR.z1)),sd=x-shore(z),salt=smooth(520,10,sd);
  const far=smooth(2600,6000,Math.hypot(Math.max(0,x-800),z*.8));
  let h=11*noise(x/610+3.1,z/610)+4.5*noise(x/205,z/205+8.4)+.5*noise(x/47,z/47)+far*(60*noise(x/1500+7,z/1500)+70*far);
  h+=24*Math.exp(-((x-2150)**2+(z+600)**2)/320000)-9*Math.exp(-((x-1480)**2+(z-600)**2)/90000)+10*Math.exp(-((x-2400)**2+(z-420)**2)/60000); // サーキットの丘と谷
  h*=1-salt;h=mix(h,0,air);h-=1.2*salt;if(salt>=1)h+=rise(x,z);return h}
const PAVE=[ // 空港の舗装 [x0,x1,z0,z1,種類]
  [-30,30,-1800,1800,'rwy'],[-236,-204,-1760,1760,'twy'],[-640,-236,-620,1120,'apron'],
  ...[-1745,-900,-250,400,1000,1745].map(z=>[-204,-30,z-15,z+15,'twy'])];
const paved=(x,z)=>{for(const p of PAVE)if(x>=p[0]&&x<=p[1]&&z>=p[2]&&z<=p[3])return p;return null};

const FC=1400,KINDS=['mirror','island','pile','pink','spire','train','balloon','dune','crystal'];
const FIX={'-4,0':'mirror','-4,-1':'balloon','-5,0':'spire','-5,-1':'island','-6,0':'pile','-6,-1':'pink','-7,0':'crystal','-7,-1':'train','-8,0':'dune','-8,-1':'mirror','-3,1':'crystal','-3,-2':'pile','-4,1':'island','-4,-2':'train','-5,1':'pink','-5,-2':'mirror'};
const fmemo=new Map();
function feat(i,j){const k=i+','+j;let f=fmemo.get(k);if(f!==undefined)return f;f=null;
  if(i<=-4||(i===-3&&(j>=1||j<=-2))){const h=n=>hash(i,j,n+700),x=(i+.5)*FC+(h(1)-.5)*240,z=(j+.5)*FC+(h(2)-.5)*240;let t=FIX[k];
    if(!t){const a=Math.floor(h(3)*1e6);t=KINDS[(((i*4+j*7)%9+9)%9+(a%3===0?1:0))%9]}
    f={k,i,j,x,z,t,s:k==='-4,0'?1.42:h(4)*6.283,r:{mirror:470,island:330,pile:260,pink:430,spire:380,train:170,balloon:420,dune:440,crystal:240}[t],h:mix(46,64,h(5)),seed:Math.floor(h(6)*9973)}}
  fmemo.set(k,f);if(f)furnish(f);return f}
const featAt=(x,z)=>x>SALTX-90?null:feat(Math.floor(x/FC),Math.floor(z/FC));
// 湖の岸の形。画面側の計算とぴったり同じ式にする
const shoreR=(f,a)=>f.r*(1+.075*Math.sin(3*a+f.s)+.045*Math.sin(7*a+2*f.s)+.02*Math.sin(13*a+f.s));
const wetAt=(x,z)=>{const f=featAt(x,z);if(!f||(f.t!=='mirror'&&f.t!=='pink'))return null;const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);return d<f.r*1.16&&d<shoreR(f,Math.atan2(dz,dx))?f:null};
function rise(x,z){const f=featAt(x,z);if(!f||(f.t!=='island'&&f.t!=='dune'))return 0;const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz)/f.r;if(d>=1)return 0;
  if(f.t==='dune'){const c=Math.cos(f.s),q=Math.sin(f.s),u=dx*c+dz*q+24*noise(x/130,z/130+f.seed);return smooth(1,.66,d)*(1.9+.9*noise(x/190+f.seed,z/190))*(1+Math.sin(u/62*6.283))}
  const e=d*(1+.30*noise(dx/150+f.seed,dz/150));if(e>=1)return 0;const t=1-e*e;return f.h*t*t*(1+.28*noise(x/95,z/95+f.seed))+t*1.5*noise(x/29,z/29)}
// 建つもの・置くものを決め、固いものは当たり判定にも登録する
function furnish(f){const R=n=>hash(f.seed,n,811);f.o=[];const at=(u,v)=>({x:f.x+u,z:f.z+v});
  if(f.t==='mirror'){f.gate={x:f.x,z:f.z,yaw:f.s};for(const u of[-34,34])solid(f.x+Math.cos(f.s)*u,f.z-Math.sin(f.s)*u,f.s,1.4,1.4,14,'gate')}
  else if(f.t==='island'){for(let n=0;n<110&&f.o.length<64;n++){const a=R(n*3)*6.283,d=Math.sqrt(R(n*3+1))*f.r*.80,x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d;const y=rise(x,z);if(y<2.5)continue;const h=mix(2.6,7.5,R(n*3+2)**1.4);f.o.push({x,z,y:y-1.2,h,a})}}
  else if(f.t==='pile'){for(let a=-6;a<=6;a++)for(let b=-5;b<=5;b++){if(Math.hypot(a/6.6,b/5.6)>1)continue;const n=(a+9)*40+b+9,x=f.x+a*34+(R(n)-.5)*6,z=f.z+b*34+(R(n+700)-.5)*6;f.o.push({x,z,h:mix(2.1,3.9,R(n+1400)),hit:0})}}
  else if(f.t==='spire'){for(let n=0;n<15;n++){const a=n/15*6.283+R(n)*.5,d=mix(70,f.r,R(n+40)),x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d,w=mix(10,25,R(n+80)),h=mix(36,128,R(n+120)**1.2);f.o.push({x,z,w,h,a:R(n+160)*6.283});solid(x,z,0,w*.80,w*.80,h,'spire')}
    f.arch=[0,1].map(n=>{const a=f.s+n*2.4,x=f.x+Math.cos(a)*n*190,z=f.z+Math.sin(a)*n*190,yaw=R(n+200)*3.14;for(const u of[-21,21])solid(x+Math.cos(yaw)*u,z-Math.sin(yaw)*u,yaw,5.5,5,30,'arch');return{x,z,yaw}})}
  else if(f.t==='train'){for(let row=0;row<3;row++){let u=-130+R(row)*40;for(let n=0;n<8;n++){const l=R(row*20+n+5)<.3?15:11;u+=l/2;if(R(row*20+n+60)<.8){const x=f.x+Math.cos(f.s)*(row-1)*30+Math.sin(f.s)*u,z=f.z-Math.sin(f.s)*(row-1)*30+Math.cos(f.s)*u,tilt=(R(row*20+n+90)-.5)*.10;f.o.push({x,z,yaw:f.s+(R(row*20+n+120)-.5)*.05,l,loco:l===15,tilt,tone:R(row*20+n+150)});solid(x,z,f.s,1.5,l/2-.3,4,'train')}u+=l/2+1.2+R(row*20+n+180)*7}}}
  else if(f.t==='balloon'){for(let n=0;n<17;n++){const a=R(n)*6.283,d=Math.sqrt(R(n+30))*f.r*1.15,g=n<4;f.o.push({x:f.x+Math.cos(a)*d,z:f.z+Math.sin(a)*d,y:g?0:mix(14,210,R(n+60)),c:n%6,p:R(n+90)*6.283,s:mix(1.35,2.1,R(n+120))});if(g)solid(f.o[n].x,f.o[n].z,0,1.8,1.8,4,'basket')}}
  else if(f.t==='crystal'){for(let n=0;n<46;n++){const a=R(n)*6.283,d=Math.sqrt(R(n+60))*f.r,h=mix(4,34,R(n+120)**2),w=h*mix(.16,.28,R(n+180)),x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d;f.o.push({x,z,h,w,a:R(n+240)*6.283,t:(R(n+300)-.5)*.7,u:(R(n+360)-.5)*.7});solid(x,z,0,w*.9+.3,w*.9+.3,h,'crystal')}}
  else if(f.t==='pink'){for(let n=0;n<70;n++){const a=f.s+R(Math.floor(n/14))*6.283,d=mix(90,330,R(Math.floor(n/14)+20)),x=f.x+Math.cos(a)*d+(R(n+50)-.5)*46,z=f.z+Math.sin(a)*d+(R(n+150)-.5)*46;f.o.push({x,z,a:R(n+250)*6.283,fly:0,p:R(n+350)*6.283})}}}

// 道: 点をなめらかにつなぎ、等間隔に打ち直す
const ROADS=[];
function road(name,w,pts,closed,opt={}){const P=[],n=pts.length,at=i=>closed?pts[(i+n)%n]:pts[clamp(i,0,n-1)];
  for(let i=0;i<(closed?n:n-1);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),q=(p,r)=>Math.pow(Math.hypot(p[0]-r[0],p[1]-r[1]),.5)||1e-3,t0=0,t1=t0+q(a,b),t2=t1+q(b,c),t3=t2+q(c,d);
    for(let k=0;k<60;k++){const t=t1+(t2-t1)*k/60,o=[0,0];for(let e=0;e<2;e++){const L=(u,v,s,f)=>f===s?v:((f-t)*u+(t-s)*v)/(f-s),A=L(a[e],b[e],t0,t1),B=L(b[e],c[e],t1,t2),C=L(c[e],d[e],t2,t3),D=L(A,B,t0,t2),E=L(B,C,t1,t3);o[e]=L(D,E,t1,t2)}P.push(o)}}
  if(!closed)P.push(pts[n-1]);else P.push(P[0]);
  const R=[];let acc=0,len=0;for(let i=1;i<P.length;i++)len+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const N=Math.round(len/4),ds=len/N;let j=1,prev=P[0],rem=0;
  for(let i=0;i<(closed?N:N+1);i++){let s=i*ds;while(j<P.length-1&&acc+Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1])<s){acc+=Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1]);j++}
    const l=Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1])||1,f=clamp((s-acc)/l,0,1);R.push({x:mix(P[j-1][0],P[j][0],f),z:mix(P[j-1][1],P[j][1],f),s})}
  const m=R.length,g=i=>closed?R[(i+m)%m]:R[clamp(i,0,m-1)];
  R.forEach((p,i)=>{const a=g(i-1),b=g(i+1),l=Math.hypot(b.x-a.x,b.z-a.z)||1;p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;p.yaw=Math.atan2(p.tx,p.tz)});
  R.forEach((p,i)=>{const a=g(i-3),b=g(i+3);let d=b.yaw-a.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));p.k=d/(6*ds)});             // 曲がり具合（+で左）
  const raw=R.map(p=>base(p.x,p.z)),sm=opt.smooth||22;R.forEach((p,i)=>{let h=0,c=0;for(let q=-sm;q<=sm;q++){const e=closed?(i+q+m*9)%m:clamp(i+q,0,m-1),v=1-Math.abs(q)/(sm+1);h+=raw[e]*v;c+=v}p.h=h/c});
  R.forEach((p,i)=>{let k=0;for(let q=-4;q<=4;q++)k+=g(i+q).k/9;p.bank=clamp(k*(opt.bank||0),-.085,.085)});
  const r={name,w,closed,P:R,ds,len,i:ROADS.length,kerb:!!opt.kerb};ROADS.push(r);return r}
const TRACK=road('circuit',24,[[900,-620],[900,-200],[900,250],[900,560],[938,690],[1040,742],[1135,690],[1200,575],[1305,505],[1420,545],[1505,650],[1620,708],[1745,655],[1900,540],[2120,452],[2330,430],[2432,402],[2462,350],[2425,300],[2250,272],[2050,232],[1905,120],[1862,-25],[1945,-180],[2130,-290],[2292,-420],[2345,-600],[2235,-765],[2020,-838],[1800,-800],[1640,-760],[1530,-800],[1410,-770],[1230,-800],[1060,-880],[950,-845],[905,-745]],true,{kerb:true,bank:3.2,smooth:16});
const RING=road('ring',16,[[-2100,-1200],[-2160,0],[-2060,1200],[-1400,2130],[-300,2480],[800,2380],[1700,1850],[2700,1400],[3230,500],[3230,-600],[2700,-1520],[1600,-1800],[700,-2130],[-300,-2480],[-1400,-2130]],true,{bank:6,smooth:34});
const LINKS=[road('link1',11,[[28,-300],[300,-300],[620,-292],[895,-300]],false),
  road('link2',10,[[1000,738],[1060,900],[1180,1250],[1420,1620],[1620,1895]],false),
  road('link3',10,[[-636,980],[-900,985],[-1400,930],[-2110,900]],false),
  road('link4',14,[[-2155,60],[-2400,40],[-2760,0]],false)];
// 枝道の端は、つながる先の高さに合わせる
for(const r of LINKS){for(const end of[0,1]){const P=r.P,p=P[end?P.length-1:0];let b=null;for(const q of[TRACK,RING])for(const o of q.P){const d=Math.hypot(o.x-p.x,o.z-p.z);if(d<24&&(!b||d<b.d))b={d,h:o.h}}const h=b?b.h:base(p.x,p.z),d0=h-p.h;for(let i=0;i<Math.min(28,P.length);i++){const o=P[end?P.length-1-i:i];o.h+=d0*(1-smooth(0,27,i))}}}
// 近くの道を素早く探すための升目
const CELL=28,grid=new Map();
for(const r of ROADS)r.P.forEach((p,i)=>{if(!r.closed&&i===r.P.length-1)return;const R=Math.ceil((r.w/2+30)/CELL),a=Math.floor(p.x/CELL),b=Math.floor(p.z/CELL);for(let u=-R;u<=R;u++)for(let v=-R;v<=R;v++){const k=gk(a+u,b+v);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(r.i,i)}});
const Q={d:0,e:0,s:0,h:0,k:0,road:null,i:0,w:0,hh:0};  // nearest()の結果
const nb=ROADS.map(()=>({d:0,e:1e9,s:0,h:0,k:0,i:0}));
function nearest(x,z){const l=grid.get(gk(Math.floor(x/CELL),Math.floor(z/CELL)));Q.road=null;Q.e=1e9;Q.w=0;if(!l)return false;
  const seen=[];for(let j=0;j<l.length;j+=2){const r=ROADS[l[j]],i=l[j+1],a=r.P[i],b=r.P[(i+1)%r.P.length],dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/L,0,1),px=x-a.x-dx*t,pz=z-a.z-dz*t,d2=px*px+pz*pz,o=nb[l[j]];
    if(o.t!==nearest.n){o.t=nearest.n;o.d2=1e9;seen.push(l[j])}
    if(d2<o.d2){o.d2=d2;const D=Math.sqrt(L);o.d=(px*dz-pz*dx)/D;o.ad=Math.sqrt(d2);o.s=a.s+t*D;o.i=i;o.f=t;o.bank=mix(a.bank,b.bank,t);o.h=mix(a.h,b.h,t);o.k=mix(a.k,b.k,t)}}
  nearest.n++;let W=0,H=0,U=0;for(const q of seen){const o=nb[q],r=ROADS[q],e=o.ad-r.w/2;if(e>30)continue;const w=1/((Math.max(e,0)+.35)**2);W+=w;U+=w*(r.kerb?15:1.5);H+=w*(o.h-o.bank*clamp(o.d,-r.w/2-3,r.w/2+3));
    if(e<Q.e){Q.e=e;Q.d=o.d;Q.s=o.s;Q.k=o.k;Q.road=r;Q.i=o.i}}
  if(!W)return false;Q.h=H/W;Q.u=U/W;return true}
nearest.n=1;
// 縁石があるか: サーキットの曲がりの内側と、出口の外側
const kerbOn=(r,i,side)=>{if(!r.kerb)return false;const n=r.P.length,k=j=>r.P[(i+j+n)%n].k*side;return k(0)>.0055||k(-6)>.009||k(7)>.009||(-k(-9)>.0085)};
// 舗装の逃げ場: 曲がりの外側。曲がり終わりのふくらみまで長めに
const RUN=19,runOn=(r,i,side)=>{if(!r.kerb)return false;const n=r.P.length;for(let j=-26;j<=8;j+=2)if(-r.P[(i+j+n)%n].k*side>.0062)return true;return false};
const nearRun=(i,sd)=>{const n=TRACK.P.length;for(let j=-2;j<=2;j++)if(runOn(TRACK,(i+j+n)%n,sd))return true;return false};
// 走行線: 曲がりの内側へ寄る線
{const P=TRACK.P,n=P.length,hw=TRACK.w/2;let l=P.map(p=>clamp(p.k*420,-1,1)*(hw-2.5));for(let q=0;q<26;q++)l=l.map((v,i)=>(l[(i+n-1)%n]+v*2+l[(i+1)%n])/4);TRACK.line=l.map(v=>clamp(v*1.45,-hw+2.2,hw-2.2))}
const G={h:0,t:0,mu:1,road:null};   // t: 0草 1舗装 2縁石 3砂利 4塩 5コンクリート
const KW=1.25;
function ground(x,z){let h=base(x,z),t=0,mu=.74;const sa=saltAt(x,z);if(sa>.5){t=4;mu=.78;const f=featAt(x,z);if(f){if(f.t==='mirror'||f.t==='pink'){if(wetAt(x,z)){t=6;mu=.74}}else if(f.t==='island'&&h>-.9){t=7;mu=.80}}}
  G.road=null;
  if(x>AIR.x0-60&&x<AIR.x1+60&&z>AIR.z0&&z<AIR.z1){const p=paved(x,z);if(p){t=p[4]==='apron'?5:1;mu=1;G.road=p}}
  if(nearest(x,z)){const e=Q.e,r=Q.road;h=mix(Q.h,h,smooth(Q.u,28,e));
    if(e<=0){t=1;mu=1;G.road=r}
    else if(t===0||t===4){const side=Q.d>0?1:-1;
      if(e<KW&&kerbOn(r,Q.i,side)){t=2;mu=.93;const f=(Q.s/1.1)%1;h+=.016+.030*smooth(0,.5,e)+.022*(f<.5?f*2:2-f*2)*smooth(.1,.5,e)}
      else if(e<RUN&&runOn(r,Q.i,side)){t=1;mu=.97}
      else if(e<2.2&&r.name!=='circuit'){mu=.80}}}
  // 細かな荒れ。舗装はほぼ平らで、草はでこぼこ
  if(t===1||t===5)h+=.006*noise(x/3.1,z/3.1)+.010*noise(x/11,z/11);
  else if(t===0)h+=.028*noise(x/3.3,z/3.3)+.07*noise(x/13,z/13);
  else if(t===6)h+=.006*noise(x/2.3,z/2.3);else if(t===7)h+=.03*noise(x/2.6,z/2.6);
  else if(t===4)h+=.010*noise(x/2.3,z/2.3)+.03*noise(x/27,z/27);
  G.h=h;G.t=t;G.mu=mu;return h}

// 木: 道と空港と塩湖から離れた所に
const CT=17,tmemo=new Map();
function tree(ix,iz){const key=gk(ix,iz);let o=tmemo.get(key);if(o!==undefined)return o;o=null;const h=k=>hash(ix,iz,k+90),x=(ix+.5+(h(1)-.5)*.9)*CT,z=(iz+.5+(h(2)-.5)*.9)*CT,d=smooth(.02,.34,noise(x/330+14,z/330+3));
  if(h(3)<d*.9&&x-shore(z)>260&&Math.max(AIR.x0-x,x-AIR.x1,AIR.z0-z,z-AIR.z1)>130&&!(nearest(x,z)&&Q.e<(Q.road===TRACK?24:12))){
    let ok=true;const l=sg.get(gk(Math.floor(x/SC),Math.floor(z/SC)));if(l)for(const q of l)if(Math.hypot(q.x-x,q.z-z)<Math.hypot(q.hw,q.hd)+5)ok=false;
    if(ok)o={x,z,y:ground(x,z),s:mix(.8,1.5,h(4)),k:h(5)<.45?0:1,tone:h(6),rot:h(7)*6.283}}
  if(tmemo.size>60000)tmemo.clear();tmemo.set(key,o);return o}
const treesIn=(x0,z0,x1,z1,cb)=>{for(let i=Math.floor(x0/CT);i<=Math.floor(x1/CT);i++)for(let j=Math.floor(z0/CT);j<=Math.floor(z1/CT);j++){const o=tree(i,j);if(o)cb(o)}};

// ===== 車: 後輪駆動、床と翼で地面に吸いつく =====
const M=795,GR=9.81,IX=1150,IY=1260,IZ=230,RW=.36,TRAVEL=.15,REST=.0145,KS=M*GR/4/REST,KSTOP=520000;
const HUBY=.055-REST,WX=[.80,.80,.765,.765],WZ=[1.86,1.86,-1.64,-1.64],WB=3.5;   // 重心から見た位置
const CL=3.35,CD=.80,CLF=.44;                    // ダウンフォース、空気抵抗、前の割合
const NA=7,AR=.62,DD=new Float64Array(NA),RELAX=3;
const BODY=[];for(const z of[2.15,1.1,0,-1.1,-2.0])for(const x of[-.42,.42])BODY.push([x,-.240,z,1]);
for(const x of[-.85,0,.85])BODY.push([x,-.20,2.72,0],[x*.55,.10,-2.35,0]);for(const s of[-1,1])BODY.push([s*.72,.0,.2,0],[s*.72,.0,-.7,0],[s*.16,.66,-.35,0],[s*.5,.62,-2.2,0]);
const GEAR=[0,13.6,10.2,8.1,6.7,5.72,5.0,4.42,3.98],REV=9.4,RED=12600;
const CHAR={easy:{grip:1.08,assist:.75,yaw:4200,tc:1,abs:1,drop:0,help:1},mid:{grip:1.02,assist:.6,yaw:2600,tc:.9,abs:1,drop:.03},wild:{grip:.94,assist:.42,yaw:300,tc:.72,abs:.8,drop:.10}};
const N3={x:0,y:1,z:0};
function normal(x,z){const e=.14,a=ground(x-e,z)-ground(x+e,z),b=ground(x,z-e)-ground(x,z+e),l=1/Math.hypot(a,2*e,b);N3.x=a*l;N3.y=2*e*l;N3.z=b*l}
function newCar(){return{px:0,py:0,pz:0,q:[0,0,0,1],vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,steer:0,thr:0,brk:0,gear:1,shift:0,rpm:3800,hold:false,char:'mid',drs:false,wing:0,
  W:[0,1,2,3].map(()=>({c:REST,e:0,w:0,ang:0,zx:0,zy:0,N:0,slip:0,mu:0,x:0,y:0,z:0,t:1,Fx:0,air:true,vl:0})),hits:[],up:1,speed:0,fs:0,slide:0,acc:0,R:new Float64Array(9),gl:0,ga:0}}
function basis(c){const[x,y,z,w]=c.q,r=c.R;r[0]=1-2*(y*y+z*z);r[1]=2*(x*y+z*w);r[2]=2*(x*z-y*w);r[3]=2*(x*y-z*w);r[4]=1-2*(x*x+z*z);r[5]=2*(y*z+x*w);r[6]=2*(x*z+y*w);r[7]=2*(y*z-x*w);r[8]=1-2*(x*x+y*y)}
function place(c,s){const h=s.yaw/2;c.q=[0,Math.sin(h),0,Math.cos(h)];let top=-1e9;for(let a=-1;a<=1;a++)for(let b=-2;b<=2;b++)top=Math.max(top,ground(s.x+Math.cos(s.yaw)*a*.8+Math.sin(s.yaw)*b,s.z-Math.sin(s.yaw)*a*.8+Math.cos(s.yaw)*b));
  c.px=s.x;c.pz=s.z;c.py=top+RW-HUBY-REST+.03;c.vx=c.vy=c.vz=c.wx=c.wy=c.wz=0;c.gear=1;c.dir=0;c.back=false;c.ease=1;c.thr=c.brk=c.steer=0;c.hold=true;c.drs=false;for(const w of c.W){w.w=0;w.zx=w.zy=0;w.c=w.e=0}basis(c)}
const torque=r=>r<3500?mix(.45,.62,r/3500):r<8500?mix(.62,1,(r-3500)/5000):r<11200?mix(1,.97,(r-8500)/2700):r<RED?mix(.97,.86,(r-11200)/(RED-11200)):r<RED+500?mix(.86,0,(r-RED)/500):0;
const ADV={v:new Float64Array(91),i:0,dir:1,on:false};
function advise(c){ADV.on=false;if(!nearest(c.px,c.pz)||Q.road!==TRACK||Q.e>20)return ADV;const P=TRACK.P,m=P.length,g=CHAR[c.char].grip,i0=Q.i,dir=Math.cos(Math.atan2(c.R[6],c.R[8])-P[i0].yaw)<0?-1:1,mu=1.45*g;
  let v=110;for(let j=90;j>=0;j--){const a=Math.abs(P[(i0+dir*j+m*2)%m].k)*.95,l=Math.sqrt(mu*GR/Math.max(a-mu*CL/M*.92,.00078));v=Math.min(l,Math.sqrt(v*v+2*19*g*TRACK.ds));ADV.v[j]=v}ADV.i=i0;ADV.dir=dir;ADV.on=true;return ADV}
// inp: steer(-1右〜1左) pedal(-1ブレーキ〜1アクセル)
function step(c,inp,dt){const ch=CHAR[c.char],r=c.R;basis(c);
  const Lx=r[0],Ly=r[1],Lz=r[2],Ux=r[3],Uy=r[4],Uz=r[5],Fx=r[6],Fy=r[7],Fz=r[8];
  const fs=c.vx*Fx+c.vy*Fy+c.vz*Fz,ls=c.vx*Lx+c.vy*Ly+c.vz*Lz,sp=Math.hypot(c.vx,c.vy,c.vz),as=Math.abs(fs);c.fs=fs;c.speed=sp;c.up=Uy;
  // レバー。止まっているときに下げ始めたら後退、走っていればブレーキ
  let gas=0,brk=0;const p=inp.pedal,dir=p>.01?1:p<-.01?-1:0;
  if(dir!==c.dir){if(dir<0){c.back=as<.8;if(c.back&&c.gear>0){c.gear=-1;c.ease=0}else if(!c.back&&c.gear<0&&fs>.7)c.gear=1}c.dir=dir}
  if(dir>0){if(c.hold&&c.thr>.05)c.hold=false;if(c.gear<0){if(fs<-.5)brk=p;else{c.gear=1;c.ease=0;gas=p}}else gas=p}
  else if(dir<0){if(c.back){c.hold=false;gas=-p*.5}else{brk=-p;c.hold=sp<.5}}
  else if(sp<.6)c.hold=true;else if(sp>1.6)c.hold=false;
  if(ch.help&&fs>12){ // 素直: コースでは、速すぎるとき自動で少しブレーキ
    c.hn=(c.hn||0)-1;if(c.hn<=0){c.hn=10;const A=advise(c);c.over=A.on?fs-A.v[3]*1.10:0}
    if(c.over>0){brk=Math.max(brk,clamp(c.over*.10,0,.9));gas*=1-clamp(c.over*.3,0,1)}}
  c.ease=Math.min(1,c.ease+dt*1.3);gas*=.25+.75*c.ease;
  c.thr+=(gas-c.thr)*Math.min(1,dt*(gas>c.thr?16:26));c.brk+=(brk-c.brk)*Math.min(1,dt*22);if(gas===0&&c.thr<.005)c.thr=0;
  if(c.drs&&(c.brk>.1||fs<20))c.drs=false;c.wing+=((c.drs?1:0)-c.wing)*Math.min(1,dt*9);
  // ハンドル: いっぱいに切ると、その速さで曲がれる限界のすぐ上になる
  const q=sp*sp,lim=(1.86*(GR+CL*q/M)*c.muAvg||1.86*GR)*ch.grip,dm=Math.min(.42,WB*lim/Math.max(q,20)*.97+.052);
  const beta=fs>4?Math.atan2(ls,fs):0,want=clamp(inp.steer*dm+ch.assist*clamp(beta,-.6,.6)*smooth(4,13,fs),-.46,.46);
  c.steer+=clamp(want-c.steer,-4.2*dt,4.2*dt);const cs=Math.cos(c.steer),sn=Math.sin(c.steer);
  // 変速
  if(c.gear>0){const k=as/RW*9.549*REV/8;c.since=(c.since||0)+dt;if(c.shift>0)c.shift-=dt;
    else if(c.since>.28){const up=mix(8800,12200,smooth(.15,.75,c.thr)),dn=mix(5200,8300,Math.max(c.thr,c.brk));
      if(c.gear<8&&k*GEAR[c.gear]/REV*8>up){c.gear++;c.shift=.045;c.since=0}else if(c.gear>1&&k*GEAR[c.gear]/REV*8<dn&&k*GEAR[c.gear-1]/REV*8<up-500){c.gear--;c.shift=.05;c.since=0}}}
  const ratio=c.gear>0?GEAR[c.gear]:-13,W=c.W,av=(W[2].w+W[3].w)/2,wr=Math.abs(av*ratio)*9.549,launch=3800+c.thr*2700;
  c.rpm+=(clamp(Math.max(wr,wr<launch?launch:0),3600,RED+400)-c.rpm)*Math.min(1,dt*26);
  let Tt=(c.thr*640*torque(Math.max(wr,launch))-(1-c.thr)*95*clamp((wr-3600)/7000,0,1)*(av*ratio>0?1:0))*(c.shift>0?.1:1)*ratio;
  // 空気の力
  const down=CL*(1-.24*c.wing)*q*(Uy>.3?1:0)*smooth(.9,.25,c.gap||0),drag=CD*(1-.20*c.wing)*sp;
  let FX=-drag*c.vx,FY=-M*GR-drag*c.vy,FZ=-drag*c.vz,TX=0,TY=0,TZ=0,cnt=0,ms=0;
  {const f=down*(CLF+.02*c.wing),b=down-f;FX-=Ux*down;FY-=Uy*down;FZ-=Uz*down;const m=-(f*WZ[0]+b*WZ[2]),my=m;   // 前後の配分で生まれる、うつむく力
   TX-=Lx*my;TY-=Ly*my;TZ-=Lz*my}
  for(let i=0;i<4;i++){const w=W[i],lx=(i&1?-1:1)*WX[i],lz=WZ[i];let fx=Fx,fy=Fy,fz=Fz;if(i<2){fx=Fx*cs+Lx*sn;fy=Fy*cs+Ly*sn;fz=Fz*cs+Lz*sn}w.fx=fx;w.fy=fy;w.fz=fz;
    const hx=c.px+Lx*lx+Ux*HUBY+Fx*lz,hy=c.py+Ly*lx+Uy*HUBY+Fy*lz,hz=c.pz+Lz*lx+Uz*HUBY+Fz*lz;let best=-1e9,bk=0,bt=0,bm=1;
    for(let k=0;k<NA;k++){const t=(-1+2*k/(NA-1))*AR,a=Math.cos(t),b=Math.sin(t),X=hx+RW*(fx*b-Ux*a),Y=hy+RW*(fy*b-Uy*a),Z=hz+RW*(fz*b-Uz*a),d=(ground(X,Z)-Y)*Math.max(Uy*a-fy*b,.05)/a;DD[k]=d;if(d>best){best=d;bk=k;bt=G.t;bm=G.mu}}
    let j=0;if(bk>0&&bk<NA-1){const e=DD[bk-1]-2*best+DD[bk+1];if(e<-1e-7)j=clamp(.5*(DD[bk-1]-DD[bk+1])/e,-.5,.5)}w.k=(-1+2*(bk+j)/(NA-1))*AR;w.hx=hx;w.hy=hy;w.hz=hz;w.raw=best;w.t=bt;w.m=bm}
  for(let i=0;i<4;i++){const w=W[i],o=W[i^1],fr=i<2;
    if(w.raw<=0||Uy<.05){w.e=0;w.c+=(0-w.c)*Math.min(1,dt*18);w.N=0;w.slip=0;w.zx*=.9;w.zy*=.9;w.Fx=0;w.air=true;continue}
    w.air=false;cnt++;ms+=w.m;const a=Math.cos(w.k),b=Math.sin(w.k),fx=w.fx,fy=w.fy,fz=w.fz;let nx=Ux*a-fx*b,ny=Uy*a-fy*b,nz=Uz*a-fz*b;
    const c0=clamp(w.e,0,TRAVEL),qx=w.hx+Ux*c0-nx*RW,qy=w.hy+Uy*c0-ny*RW,qz=w.hz+Uz*c0-nz*RW,sx=Uy*fz-Uz*fy,sy=Uz*fx-Ux*fz,sz=Ux*fy-Uy*fx;
    normal(qx,qz);const t=clamp((N3.x*sx+N3.y*sy+N3.z*sz)/Math.max(.35,N3.x*nx+N3.y*ny+N3.z*nz),-.9,.9);nx+=sx*t;ny+=sy*t;nz+=sz*t;{const l=1/Math.hypot(nx,ny,nz);nx*=l;ny*=l;nz*=l}
    const rx=qx-c.px,ry=qy-c.py,rz=qz-c.pz,vx=c.vx+c.wy*rz-c.wz*ry,vy=c.vy+c.wz*rx-c.wx*rz,vz=c.vz+c.wx*ry-c.wy*rx,nu=Math.max(nx*Ux+ny*Uy+nz*Uz,.4),cv=-(vx*nx+vy*ny+vz*nz)/nu;
    const pre=w.e+cv*dt,raw=w.raw<=pre?w.raw:Math.max(0,pre)+Math.min(w.raw-Math.max(0,pre),RELAX*dt);w.e=raw;w.c=clamp(raw,0,TRAVEL);
    let S=KS*w.c+(cv>0?4200:5600)*clamp(cv,-4,4);if(raw>TRAVEL-.035){const e=raw-TRAVEL+.035;S+=KSTOP*e*(cv>0?1:.4)}
    S+=(fr?52000:30000)*(w.c-(o.raw>0?clamp(o.e,0,TRAVEL):0));
    const N=clamp(S/nu,0,26000);w.N=N;
    let fd=fx*nx+fy*ny+fz*nz,ax=fx-nx*fd,ay=fy-ny*fd,az=fz-nz*fd;{const l=1/Math.max(1e-6,Math.hypot(ax,ay,az));ax*=l;ay*=l;az*=l}
    const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax,vl=vx*ax+vy*ay+vz*az,vs=vx*bx+vy*by+vz*bz,sl=vl-w.w*RW,sm=Math.hypot(sl,vs),soft=w.t===0||w.t===3||w.t===4||w.t===6||w.t===7;
    let mu=2.02*w.m*ch.grip*(1-.050*clamp(N/5000,0,2))*(1-(soft?ch.drop*.4:ch.drop)*(1-Math.exp(-sm/5)));if(!fr)mu*=1.05;
    const K=N*(soft?24:52)+900,roll=Math.abs(w.w*RW)/.28;w.zx=(w.zx+dt*sl)/(1+dt*roll);w.zy=(w.zy+dt*vs)/(1+dt*roll);const dl=Math.min(1,N/2000);
    let Ta=-(K*w.zx+900*dl*sl),Tb=-(K*w.zy+2400*dl*vs);const m=Math.hypot(Ta,Tb),lm=mu*N;if(m>lm){const s=lm/m;Ta*=s;Tb*=s;w.zx=-Ta/K;w.zy=-Tb/K}
    w.Fx=Ta;w.slip=sm;w.mu=mu;w.x=qx;w.y=qy;w.z=qz;w.vl=vl;w.vs=vs;
    const rr=(w.t===3?1500:w.t===0?420:w.t===4?150:w.t===6?330:w.t===7?120:45)*Math.tanh(vl/2),X=nx*N+ax*(Ta-rr)+bx*Tb,Y=ny*N+ay*(Ta-rr)+by*Tb,Z=nz*N+az*(Ta-rr)+bz*Tb;
    FX+=X;FY+=Y;FZ+=Z;TX+=ry*Z-rz*Y;TY+=rz*X-rx*Z;TZ+=rx*Y-ry*X}
  c.cnt=cnt;c.muAvg=cnt?ms/cnt:1;
  // 駆動。空転しかけたら性格に応じて絞る
  const dr=Math.sign(ratio),over=Math.max(0,((W[2].w+W[3].w)/2*RW-fs)*dr),ok=.8+as*.07;if(c.thr>0&&ch.tc&&c.gear>0)Tt*=1-ch.tc*clamp((over-ok)/(ok*1.1),0,1);
  for(let i=0;i<4;i++){const w=W[i],fr=i<2,IW=fr?1.0:1.5;let T=fr?0:Tt*.5+55*(av-w.w);if(w.air&&!fr&&Math.abs(w.w*RW-fs)>8)T=Math.min(Math.abs(T),0);
    w.w+=(T-w.Fx*RW)/IW*dt;
    let B=c.brk*(fr?6400:4300)+(c.hold?2200:0)+1.5;if(ch.abs&&c.brk>0&&as>3&&!w.air){const k=(w.vl-w.w*RW)*Math.sign(w.vl)/(.9+as*.075);B*=1-ch.abs*.97*clamp((k-.75)*3,0,1)}
    const dw=B/IW*dt;w.w=Math.abs(w.w)<=dw?0:w.w-Math.sign(w.w)*dw;w.w=clamp(w.w,-330,330);w.ang+=w.w*dt}
  // 床と車体
  c.gap=9;for(const b of BODY){const ox=Lx*b[0]+Ux*b[1]+Fx*b[2],oy=Ly*b[0]+Uy*b[1]+Fy*b[2],oz=Lz*b[0]+Uz*b[1]+Fz*b[2],X=c.px+ox,Y=c.py+oy,Z=c.pz+oz,g=ground(X,Z)-Y;if(b[3]&&-g<c.gap)c.gap=-g;if(g<=0)continue;const gt=G.t;
    normal(X,Z);const nx=N3.x,ny=N3.y,nz=N3.z,vx=c.vx+c.wy*oz-c.wz*oy,vy=c.vy+c.wz*ox-c.wx*oz,vz=c.vz+c.wx*oy-c.wy*ox,vn=vx*nx+vy*ny+vz*nz,N=clamp((vn>.2?.3:1)*190000*Math.min(g,.25)*ny-6500*vn,0,36000);if(N<=0)continue;
    const tx=vx-nx*vn,ty=vy-ny*vn,tz=vz-nz*vn,tv=Math.hypot(tx,ty,tz),f=-Math.min((b[3]?.22:.45)*N,tv*2600)/(tv||1),A=nx*N+tx*f,B=ny*N+ty*f,C=nz*N+tz*f;FX+=A;FY+=B;FZ+=C;TX+=oy*C-oz*B;TY+=oz*A-ox*C;TZ+=ox*B-oy*A;
    if(c.hits.length<40)c.hits.push({x:X,y:Y+g,z:Z,N,v:tv,vn,floor:b[3],t:gt})}
  // 建物・木
  const push=(ox,oz,nx,nz,d,tag)=>{const vx=c.vx+c.wy*oz,vz=c.vz-c.wy*ox,vn=vx*nx+vz*nz,N=clamp((vn>.1?.10:1)*260000*Math.min(d,.5)-9000*vn,0,90000);if(N<=0)return;let tx=vx-nx*vn,tz=vz-nz*vn;const tv=Math.hypot(tx,tz),f=-Math.min(.25*N,tv*1500)/(tv||1),A=nx*N+tx*f,C=nz*N+tz*f;FX+=A;FZ+=C;TY+=(oz*A-ox*C)*.6;if(c.hits.length<40)c.hits.push({x:c.px+ox,y:c.py,z:c.pz+oz,N,v:tv,vn,wall:true,t:9})};
  const sl=sg.get(gk(Math.floor(c.px/SC),Math.floor(c.pz/SC)));
  if(sl)for(const s of sl){if(s.y===null)s.y=base(s.x,s.z);if(c.py>s.y+s.h)continue;for(let a=-1;a<=1;a+=2)for(let b=-3;b<=3;b++){const ox=Lx*a*.93+Fx*b*.9,oz=Lz*a*.93+Fz*b*.9,dx=c.px+ox-s.x,dz=c.pz+oz-s.z,u=dx*s.c-dz*s.s,v=dx*s.s+dz*s.c,eu=s.hw-Math.abs(u),ev=s.hd-Math.abs(v);if(eu<=0||ev<=0)continue;
      if(eu<ev){const g=Math.sign(u);push(ox,oz,s.c*g,-s.s*g,eu)}else{const g=Math.sign(v);push(ox,oz,s.s*g,s.c*g,ev)}}}
  treesIn(c.px-5,c.pz-5,c.px+5,c.pz+5,t=>{const dx=t.x-c.px,dz=t.z-c.pz,lx=dx*Lx+dz*Lz,lz=dx*Fx+dz*Fz,ex=.95+.3-Math.abs(lx),ez=2.75+.3-Math.abs(lz);if(ex<=0||ez<=0)return;if(ex<ez){const g=-Math.sign(lx);push(dx,dz,Lx*g,Lz*g,ex)}else{const g=-Math.sign(lz);push(dx,dz,Fx*g,Fz*g,ez)}});
  // 扱いやすさの補助
  const wu=c.wx*Ux+c.wy*Uy+c.wz*Uz;
  if(cnt>=2&&ch.yaw){const tg=clamp(fs*Math.tan(inp.steer*dm)/WB,-lim/Math.max(as,5),lim/Math.max(as,5)),k=-ch.yaw*(wu-tg)*smooth(6,20,as)*(1+sp*.018);TX+=Ux*k;TY+=Uy*k;TZ+=Uz*k}
  if(cnt===0){const k=420;TX+=Uz*k*3-c.wx*k;TY-=c.wy*k*.5;TZ+=-Ux*k*3-c.wz*k}
  const ax=FX/M,ay=FY/M,az=FZ/M;c.ga=(ax*Fx+ay*Fy+az*Fz)/GR;c.gl=(ax*Lx+ay*Ly+az*Lz)/GR;
  c.vx+=ax*dt;c.vy+=ay*dt;c.vz+=az*dt;
  let tl=TX*Lx+TY*Ly+TZ*Lz,tu=TX*Ux+TY*Uy+TZ*Uz,tf=TX*Fx+TY*Fy+TZ*Fz,wl=c.wx*Lx+c.wy*Ly+c.wz*Lz,w2=wu,wf=c.wx*Fx+c.wy*Fy+c.wz*Fz;
  wl+=(tl-(IZ-IY)*w2*wf)/IX*dt;w2+=(tu-(IX-IZ)*wf*wl)/IY*dt;wf+=(tf-(IY-IX)*wl*w2)/IZ*dt;const wm=7/Math.max(7,Math.hypot(wl,w2,wf));wl*=wm;w2*=wm;wf*=wm;
  c.wx=Lx*wl+Ux*w2+Fx*wf;c.wy=Ly*wl+Uy*w2+Fy*wf;c.wz=Lz*wl+Uz*w2+Fz*wf;c.px+=c.vx*dt;c.py+=c.vy*dt;c.pz+=c.vz*dt;
  const e=c.q,h=dt/2,X=e[0]+h*(c.wx*e[3]+c.wy*e[2]-c.wz*e[1]),Y=e[1]+h*(c.wy*e[3]+c.wz*e[0]-c.wx*e[2]),Z=e[2]+h*(c.wz*e[3]+c.wx*e[1]-c.wy*e[0]),A=e[3]-h*(c.wx*e[0]+c.wy*e[1]+c.wz*e[2]),l=1/Math.hypot(X,Y,Z,A);c.q=[X*l,Y*l,Z*l,A*l];c.slide=beta;
  if(!(Math.abs(c.py)<5000))place(c,SPOT.track)}
const PLANES=[ // 駐機している旅客機 [x,z,向き,塗装,古い機体か]
  ...[-470,-330,-190,-50,90,230].map((z,i)=>[-585,z,-Math.PI/2,i%3,0]),[-330,620,2.5,1,0],[-470,760,2.9,2,0],[-330,-520,.3,0,0],
  [-3420,820,.5,0,1],[-3500,960,-.4,1,1],[-3620,830,1.1,2,1],[-3560,1120,2.2,0,1],[-3730,1020,-1.0,1,1],[-3380,1080,1.7,2,1],[-3820,870,.2,0,1]];
const HANG=[[-668,700],[-668,790],[-668,880]];                 // 格納庫（東向き、中を走れる）
const TERM={x:-690,z:-120,w:34,l:470},TOWER={x:-700,z:300},PIT={x:946,z:-40,w:13,l:330},STAND=[[868,-60,300],[868,300,150]];
const TURB=[];for(let i=0;i<11;i++){const z=-1700+i*340;TURB.push([shore(z)+(i%2?330:210),z])}
solid(TERM.x,TERM.z,0,TERM.w/2,TERM.l/2,18,'term');solid(TOWER.x,TOWER.z,0,7,7,50,'tower');solid(PIT.x,PIT.z,0,PIT.w/2,PIT.l/2,11,'pit');
for(const[x,z,l]of STAND)solid(x,z,0,8,l/2,14,'stand');
for(const[x,z]of HANG){solid(x-31,z,0,1,37,18,'hang');solid(x,z-37,0,31,1,18,'hang');solid(x,z+37,0,31,1,18,'hang')}
for(const[x,z]of TURB)solid(x,z,0,2.2,2.2,90,'turb');
const PS=1.0;for(const[x,z,a,,old]of PLANES){const g=(u,v,w,d)=>{const X=x+Math.cos(a)*u+Math.sin(a)*v,Z=z-Math.sin(a)*u+Math.cos(a)*v;solid(X,Z,a,w,d,6,'gear')};g(0,16.5,.5,.8);g(3.6,-1.5,.8,1.4);g(-3.6,-1.5,.8,1.4);if(!old){g(7.2,4.6,1.3,2.4);g(-7.2,4.6,1.3,2.4)}}
// タイヤの壁: 逃げ場のさらに外側
const TYRE=[];for(let i=0;i<TRACK.P.length;i++)for(const sd of[-1,1]){const p=TRACK.P[i];if(!(Math.abs(p.k)>.0098&&-p.k*sd>0))continue;const e=TRACK.w/2+36,x=p.x+p.tz*sd*e,z=p.z-p.tx*sd*e;if(nearest(x,z)&&Q.e<26)continue;TYRE.push([x,z,p.yaw,i]);solid(x,z,p.yaw,.8,2.6,1.2,'tyre')}
const SPOT={track:{x:900,z:-120,yaw:0},air:{x:0,z:-1650,yaw:0},salt:{x:-4350,z:455,yaw:-1.28},ring:{x:RING.P[0].x-3.2,z:RING.P[0].z,yaw:RING.P[0].yaw}};
return{nearRun,FC,feat,featAt,shoreR,wetAt,rise,PLANES,HANG,TERM,TOWER,PIT,STAND,TURB,TYRE,SALTX,clamp,mix,smooth,hash,noise,base,ground,G,nearest,Q,ROADS,TRACK,RING,LINKS,PAVE,AIR,RWY,shore,saltAt,kerbOn,runOn,RUN,KW,advise,ADV,CL,M,solid,SOLID,tree,treesIn,CT,newCar,place,step,basis,RW,HUBY,WX,WZ,REST,TRAVEL,CHAR,GEAR,RED,SPOT}
})();
