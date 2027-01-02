// ===== 地形と車の計算（描画とは独立） =====
// 座標: +X=左, +Y=上, +Z=前。長さはm、力はN。
const SIM=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};

// --- ノイズ（傾きも同時に返す） ---
const PM=new Uint8Array(1024);
{let s=90127;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff,a=[...Array(512).keys()];
 for(let i=511;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 for(let i=0;i<1024;i++)PM[i]=a[i&511]&255}
const GX=new Float64Array(16),GZ=new Float64Array(16);
for(let i=0;i<16;i++){GX[i]=Math.cos(i*Math.PI/8+.2);GZ[i]=Math.sin(i*Math.PI/8+.2)}
let dX=0,dZ=0;                       // 直前のnoise()の傾き
function noise(x,z){
  const ix=Math.floor(x),iz=Math.floor(z),f=x-ix,g=z-iz,X=ix&255,Z=iz&255;
  const u=f*f*f*(f*(f*6-15)+10),w=g*g*g*(g*(g*6-15)+10),du=30*f*f*(f*(f-2)+1),dw=30*g*g*(g*(g-2)+1);
  const X1=(X+1)&255,Z1=(Z+1)&255;
  const a=PM[PM[X]+Z]&15,b=PM[PM[X1]+Z]&15,c=PM[PM[X]+Z1]&15,d=PM[PM[X1]+Z1]&15;
  const va=GX[a]*f+GZ[a]*g,vb=GX[b]*(f-1)+GZ[b]*g,vc=GX[c]*f+GZ[c]*(g-1),vd=GX[d]*(f-1)+GZ[d]*(g-1);
  const k=va-vb-vc+vd;
  dX=GX[a]+u*(GX[b]-GX[a])+w*(GX[c]-GX[a])+u*w*(GX[a]-GX[b]-GX[c]+GX[d])+du*(w*k+vb-va);
  dZ=GZ[a]+u*(GZ[b]-GZ[a])+w*(GZ[c]-GZ[a])+u*w*(GZ[a]-GZ[b]-GZ[c]+GZ[d])+dw*(u*k+vc-va);
  return va+u*(vb-va)+w*(vc-va)+u*w*k;
}
const hash=(x,z,k)=>{let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(k|0,1274126177);
  h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;return (h>>>0)/4294967296};

// --- 道: なだらかな場の「ゼロの線」を道にする。だからどこまで行っても道がある ---
const R1=1/230,R2=1/84;
const OX=30.24,OZ=75.12;                     // 地形の切り出し位置
let C0=0;
function roadRaw(x,z){let v=noise(x*R1+OX,z*R1+OZ),gx=dX*R1,gz=dZ*R1;
  v+=.30*noise(x*R2+OX+11.7,z*R2+OZ+5.2);rX=gx+.30*dX*R2;rZ=gz+.30*dZ*R2;return v-C0}
let rX=0,rZ=0;
C0=roadRaw(0,0);
const G0=.0024*.0024;
const hills=(x,z)=>24*noise(x/310+1.4,z/310+6.2)+8.5*noise(x/104+4.4,z/104)+2.1*noise(x/37,z/37+9.3);
const H0=hills(0,0);

// --- 岩場の濃さ（0〜1） ---
const rockC={x:0,z:0,on:false};
function rockiness(x,z){
  const r=Math.hypot(x,z);if(r<70&&!rockC.on)return 0;
  let m=smooth(.20,.36,noise(x/270+21.5,z/270+2.7))*smooth(430,560,r);
  if(rockC.on){const d=Math.hypot(x-rockC.x,z-rockC.z);m=Math.max(m,1-smooth(44,62,d))}
  return m*smooth(60,80,r);
}
// 荒れ具合。1が標準、大きいほど凸凹が深い
let K=1;
// 荒れ地の丘（ジャンプ台）、コブ、洗濯板、大穴
const KICK=[[16,26,1.7,7],[-22,24,1.3,6],[25,-20,2.3,9.5],[-9,44,1.4,6.5],[6,-38,1.5,7]];
const MOG={x:-27,z:-10,w:3.6,l:19},WHO={x:33,z:8,w:4,l:17},PIT={x:-2,z:22,r:8.5};
// 道の穴。升目の中に収まるので、調べるのは1升だけでよい
const CH=3.7,hmemo=new Map();
function hole(ix,iz){const k=(ix+1e6)*2e6+iz+1e6;let o=hmemo.get(k);if(o!==undefined)return o;o=null;
  if(!(iz*CH>-90&&Math.abs(ix*CH+4000)<270)&&hash(ix,iz,301)<.20+.20*K){const r=mix(.55,1.5,hash(ix,iz,302)**1.3);
    o={x:(ix+.5)*CH+(hash(ix,iz,303)-.5)*(CH-2*r),z:(iz+.5)*CH+(hash(ix,iz,304)-.5)*(CH-2*r),r,d:mix(.14,.44,hash(ix,iz,305))*(.6+.4*r)*K,wet:hash(ix,iz,306)<.55}}
  if(hmemo.size>30000)hmemo.clear();hmemo.set(k,o);return o}
const G={h:0,d:0,road:0,rock:0,plaza:0,mud:0,loose:0,slab:0};  // ground()の結果

// --- 岩山: 「踊り場 → 坂」を1段として、上へ行くほど急で荒くなる ---
const MX=4000,SL=30,LAND=7.5,STEPS=60,MB=hills(MX,0);
const KIND=['小岩','段差','ガレ場','ねじれ','大岩','一枚岩'];
const kindOf=n=>n===0?0:1+(n-1)%5;
const lvOf=n=>(n<12?.78+.082*n:1.764+.022*(n-12))*(.55+.45*K);                                    // その段の荒さ
const degOf=n=>kindOf(n)===2?Math.min(28,21.5+.5*n):Math.min(kindOf(n)===3?30:33,19+1.35*n)+[-2,-1,0,0,0,6][kindOf(n)];        // その段の傾き（度）
const RISE=[0];for(let n=0;n<STEPS;n++)RISE.push(RISE[n]+Math.tan(degOf(n)*Math.PI/180)*(SL-LAND)*.86);
function climbBase(z){if(z<=0)return 0;const n=Math.min(STEPS,Math.floor(z/SL));if(n>=STEPS)return RISE[STEPS];
  const t=clamp((z-n*SL-LAND)/(SL-LAND),0,1),e=.14;                       // 坂の両端はなめらかにつなぐ
  const r=t<e?t*t/(2*e):t>1-e?1-e-(1-t)*(1-t)/(2*e):t-e/2;return RISE[n]+(RISE[n+1]-RISE[n])*r/(1-e)}
// 段差と大岩の「通れるすき間」。1列ごとに左右へずれる
const GAP=5.5,gmemo=[];
function gates(n){if(gmemo[n])return gmemo[n];const a=[];let g=(hash(n,0,501)-.5)*3.6;
  for(let i=0;i<4;i++){a.push(g);const m=mix(1.3,1.85,hash(n,i,502)),d=hash(n,i,503)<.5?-1:1;g=Math.abs(g+d*m)>2.7?g-d*m:g+d*m}return gmemo[n]=a}
const lineX=z=>MX+(z>0?13*noise(z/74+3.1,.5)*smooth(0,40,z):0);           // 沢筋の中心
function mountain(x,z){
  const cx=lineX(z),dx=x-cx,ad=Math.abs(dx),n=clamp(Math.floor(z/SL),0,STEPS-1),k=kindOf(n),q=k===3?Math.min(lvOf(n),1.42+.006*n):lvOf(n),u=z-n*SL-LAND;
  let h=MB+climbBase(z),loose=0,slab=0;
  if(z>0&&z<STEPS*SL){
    const e=smooth(0,2.5,u)*smooth(SL-LAND,SL-LAND-2,u),W=1-smooth(5.5,8,ad);     // 坂の部分だけ荒らす
    if(e*W>0){
      const b=k===5?.25:k===2?.55:1;
      let a=b*(.20+.33*q)*noise(x/4.4+n*5,z/4.4)+b*(.07+.20*q)*noise(x/1.9,z/1.9+n*3);
      if(k===1){const v=(u-1.2+.35*noise(x/2.7,n*2.7))/GAP,i=Math.floor(v),f=v-i;                          // 段差: 低い切れ目だけが通れる
        if(i>=0&&i<4)a+=(smooth(0,.075,f)-f)*mix(.11+.085*q,.50+.44*q,smooth(1.40,2.10,Math.abs(dx-gates(n)[i])))}
      else if(k===2){loose=1;a+=(.16+.24*q)*noise(x/5.5+n*3,z/5.0+n)+(.15+.13*q)*(Math.sin(u*.95+2*noise(x/6,n))-.3)} // ガレ場: 崩れた小山。勢いがいるが、空転すると滑り落ちる
      
      else if(k===3)a+=.34*(.66+q*.34)*Math.sin(u*Math.PI/2.55)*Math.tanh(dx*1.5+1.6*noise(z/7,n*4.1));      // 左右互い違いのコブ
      else if(k===5){slab=1;const v=(u+2.4*noise(x/5+n*3,n*1.9))/6.6,f=v-Math.floor(v);a+=(smooth(0,.07,f)-f)*(.18+.16*q)}
      h+=a*e*W;loose*=e*W;slab*=e*W}
    h+=.05*noise(x/1.4,z/1.4)*(1-slab)}
  // 両岸の岩壁と、その外の山肌
  h+=smooth(5.6,11,ad)*(4.6+3.5*noise(x/13+5,z/13)+1.1*noise(x/4,z/4))+smooth(11,60,ad)*(13*noise(x/46,z/46+4)+4*noise(x/17+3,z/17));
  G.h=h;G.d=ad;G.road=0;G.plaza=0;G.mud=0;G.loose=loose;G.slab=slab;G.rock=mix(1,.28+.5*noise(x/40+2,z/40),smooth(14,40,ad));return h}
// --- 競技場: 門5つと障害4つで1区間。区間が谷に沿って並ぶ ---
const AX=-4000,AL=66,AN=99,AB=hills(AX,0),OL=9;            // 中心の横位置、1区間の長さ、区間の数、高さ、障害の長さ
const OB=['岩場','丸太','斜面','ねじれ','段差','溝','峠','二本橋'];
const gz=j=>Math.floor(j/5)*AL+9+(j%5)*12;                 // 門jの前後位置
const lvA=n=>(n<14?.64+.064*n:1.536+.018*(n-14))*(.55+.45*K); // 区間の荒さ
const margin=n=>.45+.95*Math.exp(-n/9);                    // 門の、車幅に対する余り（左右の合計）
const AK=[],AGX=[],AGM=[];
const herm=(j,t)=>{const a=AGX[j],b=AGX[j+1],L=gz(j+1)-gz(j),p=AGM[j]*L,q=AGM[j+1]*L,u=t*t,w=u*t;aM=((6*u-6*t)*(a-b)+(3*u-4*t+1)*p+(3*u-2*t)*q)/L;aC=((12*t-6)*(a-b)+(6*t-4)*p+(6*t-2)*q)/(L*L);return(2*w-3*u+1)*a+(w-2*u+t)*p+(3*u-2*w)*b+(w-u)*q};
let aM=0,aC=0;
{for(let n=0;n<AN;n++){const U=Math.min(8,4+n),p=[...Array(U).keys()];for(let i=U-1;i>0;i--){const j=Math.floor(hash(n,i,701)*(i+1));[p[i],p[j]]=[p[j],p[i]]}
   const k=p.slice(0,4);if(n>0&&n<5&&!k.includes(U-1))k[2]=U-1;AK.push(k)}
 AGX.push(0);AGM.push(0);
 for(let j=0;j<AN*5-1;j++){const n=Math.floor((j+1)/5),i=j%5,w=Math.min(1,n/14),L=gz(j+1)-gz(j);
   if(i<4&&AK[Math.floor(j/5)][i]===7){AGX.push(AGX[j]+AGM[j]*L);AGM.push(AGM[j]);continue}                    // 二本橋の前後はまっすぐ
   let D=mix(1.6,3.2,w)+hash(j,1,702)*mix(1.2,2.8,w),sg=hash(j,2,703)<.5?-1:1,m=(hash(j,3,704)-.5)*2*mix(.16,.42,w);if(Math.abs(AGX[j]+sg*D)>7)sg=-sg;D*=sg;const km=mix(.095,.155,w);
   for(let t=0;t<40;t++){AGX[j+1]=AGX[j]+D;AGM[j+1]=m;let c=0;for(let u=0;u<=10;u++){herm(j,u/10);c=Math.max(c,Math.abs(aC)/Math.pow(1+aM*aM,1.5))}if(c<km)break;D=mix(D,AGM[j]*L*.6,.12);m=mix(m,D/L,.12)}}}
function lineA(z){ // 走る線。門と門をなめらかにつなぐ
  if(z<=9){aM=AGM[0];return AGX[0]+AGM[0]*Math.max(z-9,-9)}if(z>=gz(AN*5-1)){aM=0;return AGX[AN*5-1]}
  const n=Math.floor((z-9)/AL),u=z-9-n*AL,i=Math.min(4,Math.floor(u/12)),j=n*5+i;return herm(j,(u-i*12)/(i<4?12:18))}
let oN=0,oI=0,oV=0;                                         // 直前のobAt()の区間・何番目・障害の中の位置
function obAt(z){if(z<9||z>=AN*AL)return -1;oN=Math.floor(z/AL);const u=z-oN*AL-9;if(u<0||u>=48)return -1;oI=Math.floor(u/12);oV=u-oI*12-1.5;return oV>0&&oV<OL?AK[oN][oI]:-1}
const ramp=(t,e)=>{t=clamp(t,0,1);return(t<e?t*t/(2*e):t>1-e?1-e-(1-t)*(1-t)/(2*e):t-e/2)/(1-e)};
const gravelA=n=>n>=4&&hash(n,9,705)<.45;                   // 峠が砂利の区間
function arena(x,z){
  const cx=AX+lineA(z),d=(x-cx)/Math.hypot(1,aM),ad=Math.abs(d),k=ad<7?obAt(z):-1;
  let h=AB+.10*noise(x/2.3,z/2.3)+.16*noise(x/5.1+7,z/5.1)+.30*noise(x/17,z/17+3),rk=0,loose=0;
  if(k>=0){const n=oN,v=oV,q=lvA(n),sd=hash(n,oI,706)<.5?-1:1,e=smooth(0,1.1,v)*smooth(OL,OL-1.1,v);
    if(k===0){h+=e*.13*(.5+.5*q)*noise(x/1.6,z/1.6);rk=.8*e}
    else if(k===1)rk=0;
    else if(k===2)h+=clamp(d,-4.6,4.6)*sd*Math.tan((9+8.5*q)*Math.PI/180)*smooth(0,3.2,v)*smooth(OL,OL-3.2,v);
    else if(k===3)h+=e*(.19+.16*q)*Math.sin(v*Math.PI/2.6)*Math.tanh(d*1.4);
    else if(k===4){const H=.12+.128*q,f=.35*noise(d/1.7,n*3.1),g=.35*noise(d/1.7,n*3.1+9);h+=H*(smooth(0,.12,v-1.9-f)+smooth(0,.12,v-4.5-g))-2*H*ramp((v-5.9)/2.8,.25);rk=.8*e}
    else if(k===5){const u=(v-4.5-d*.55*sd)/(.52+.08*q);h-=(.26+.24*q)*Math.exp(-u*u)*e}
    else if(k===6){const H=.90+.38*q;h+=H*(ramp((v-.1)/3.7,.2)-ramp((v-5.2)/3.7,.2));if(gravelA(n))loose=e;else rk=.6*e}
    else{const w=mix(.48,.27,clamp((q-.5)/1.2,0,1)),a=Math.abs(ad-.82);h-=(.50+.32*q)*smooth(w,w+.34,a)*smooth(.2,1.1,v)*smooth(OL-.2,OL-1.1,v)*(1-smooth(3.3,4.4,ad));rk=.75*e}}
  const sc=smooth(8,13,ad);
  h+=smooth(4.9,8.6,ad)*(1.5+1.1*noise(x/11,z/11+2))+smooth(8,60,ad)*(9+11*noise(x/43,z/43+4)+3*noise(x/15+3,z/15));
  G.h=h;G.d=ad;G.road=1-smooth(4.0,5.4,ad);G.rock=Math.max(rk*(1-smooth(4.4,6,ad)),sc*clamp(.25+1.2*noise(x/38+2,z/38),0,.9));G.plaza=0;G.mud=0;G.loose=loose;G.slab=0;return h}
const inA=(x,z)=>z>-10&&Math.abs(x-AX)<60;
function ground(x,z){
  if(z>-80&&x>AX-260&&x<AX+260){
    const m=smooth(-70,-8,z)*smooth(200,70,Math.abs(x-AX));
    if(m>=1)return arena(x,z);
    if(m>0){const a=plain(x,z),r=G.road,o=G.rock,d=G.d,u=G.mud,b=arena(x,z);G.road=mix(r,G.road,m);G.mud=u*(1-m);if(m<.5)G.d=d;G.rock=mix(o,G.rock,m);return G.h=mix(a,b,m)}}
  if(z>-80&&x>MX-560&&x<MX+560){
    const m=smooth(-70,-6,z)*smooth(540,330,Math.abs(x-MX));
    if(m>=1)return mountain(x,z);
    if(m>0){const a=plain(x,z),r=G.road,o=G.rock,d=G.d,u=G.mud,b=mountain(x,z);G.road=r*(1-m);G.mud=u*(1-m);if(m<.5){G.d=d;G.rock=mix(o,G.rock,m)}return G.h=mix(a,b,m)}}
  return plain(x,z)}
function plain(x,z){
  G.loose=G.slab=0;
  const n=roadRaw(x,z),gx=rX,gz=rZ,g2=Math.max(gx*gx+gz*gz,G0),d=n/Math.sqrt(g2),ad=Math.abs(d);
  const rk=rockiness(x,z),r=Math.hypot(x,z);
  const w=1-smooth(4.6,13,ad),dry=1-rk;
  let h=hills(x,z),mud=0;
  if(w<1){
    const o=(1-w)*K;
    h+=o*(1.25*noise(x/12,z/12+3)+.50*noise(x/4.3,z/4.3)+.11*noise(x/1.9+3,z/1.9));
    if(rk>0)h+=rk*smooth(7,20,ad)*(5.5+5*noise(x/24+7,z/24)+1.5*noise(x/7,z/7));
  }
  if(w>0){
    const s=n/g2;let hr=hills(x-gx*s,z-gz*s);
    // 大きなうねり → 中くらいの凸凹 → 細かな荒れ
    hr+=K*(dry*(1.05*noise(x/19+6,z/19+1)+.52*noise(x/7.3+2,z/7.3))+.20*noise(x/2.9+2,z/2.9)+.05*noise(x/1.25,z/1.25));
    if(dry>.05){
      mud=smooth(.06,.26,noise(x/25+31,z/25+7))*dry;
      const rut=ad-.84;hr-=K*dry*(.07+.10*mud+.20*smooth(-.05,.32,noise(x/33+4,z/33)))*Math.exp(-rut*rut*10);     // わだち
      const gu=noise(x/15+50,z/15+3);                                                                               // 雨で掘れた溝
      if(gu>-.14&&gu<.14)hr-=K*dry*.55*smooth(-.02,.18,noise(x/46+8,z/46+2))*Math.exp(-gu*gu*420);
      const o=hole(Math.floor(x/CH),Math.floor(z/CH));if(o){const q=((x-o.x)**2+(z-o.z)**2)/(o.r*o.r);if(q<1)hr-=dry*o.d*(1-q)*(1-q*q)}
    }
    if(rk>0){                                                                                                       // 岩場: ねじれた起伏と段差
      hr+=rk*K*(1.15*noise(x/4.9+5,z/4.9+5)+.46*noise(x/2.2,z/2.2+8));
      const u=noise(x/36+2,z/36+9)*9,f=u-Math.floor(u);hr+=rk*K*.40*(smooth(0,.17,f)-f);
    }
    h=mix(h,hr,w);
  }
  h+=.28*Math.exp(-(ad-6.3)*(ad-6.3)*1.1)*dry;       // 道ばたの土手
  let pl=0;
  if(r<64){
    pl=1-smooth(44,62,r);
    const calm=.45+.55*smooth(4,10,Math.hypot(x,z+6));                                   // 出発点のまわりだけは平ら
    let f=H0+K*calm*(.85*noise(x/14,z/14+4)+.42*noise(x/5,z/5)+.07*noise(x/1.9,z/1.9));
    for(const k of KICK){const q=((x-k[0])**2+(z-k[1])**2)/(k[3]*k[3]);if(q<1)f+=k[2]*(.6+.4*K)*(1-q)*(1-q)*(1+.5*q)}
    let mx=x-MOG.x,mz=z-MOG.z;
    if(Math.abs(mx)<MOG.w&&Math.abs(mz)<MOG.l)f+=smooth(MOG.w,MOG.w-1.1,Math.abs(mx))*smooth(MOG.l,MOG.l-2,Math.abs(mz))*.36*K*(1+Math.sin(mz*Math.PI/2.6)*Math.tanh(mx*2.4));
    mx=x-WHO.x;mz=z-WHO.z;
    if(Math.abs(mx)<WHO.w&&Math.abs(mz)<WHO.l)f+=smooth(WHO.w,WHO.w-1.2,Math.abs(mx))*smooth(WHO.l,WHO.l-3,Math.abs(mz))*.34*K*(1+Math.sin(mz*Math.PI/2.7));
    const q=Math.hypot(x-PIT.x,z-PIT.z)/PIT.r;if(q<1.5)f+=K*(q<1?-1.5*(1-q*q)**1.2:0)+K*.55*Math.exp(-(q-1.08)*(q-1.08)*26);
    h=mix(h,f,pl);mud*=1-pl;
  }
  G.h=h;G.d=ad;G.road=Math.max(1-smooth(3.7,5.4,ad),pl);G.rock=rk;G.plaza=pl;G.mud=mud*G.road;
  return h;
}

// --- 岩: 半球に近い形を決まった式で作り、見た目と当たり判定で同じ式を使う ---
const CS=1.3,CB=6.5;                       // 小岩・大岩の升目
function shape(u,v,t){const q=u*u+v*v;if(q>=1)return 0;
  return (1-q*q*q)*(.84+.26*u*t[0]+.26*v*t[1]-.10*q)+.05*t[2]*(1-q)*Math.sin(5*u+t[3])*Math.sin(5*v)}
const TILT=[[.9,-.3,1,.4],[-.5,.8,-1,1.7],[.2,.95,1,2.6],[-.9,-.5,.6,.9]];
const memo=new Map();
function rock(big,ix,iz){
  const key=(big?1e13:0)+(ix+1e6)*2e6+(iz+1e6);
  let o=memo.get(key);if(o!==undefined)return o;o=null;
  const C=big?CB:CS,h=k=>hash(ix,iz,k+(big?50:0)),x=(ix+.5+(h(1)-.5)*.75)*C,z=(iz+.5+(h(2)-.5)*.75)*C;
  ground(x,z);const rk=G.rock,ad=G.d,pl=G.plaza,y=G.h;
  const trail=ad<4.4,up=z>0&&z<STEPS*SL&&x>MX-330&&x<MX+330,n=up?Math.floor(z/SL):0,kd=up?kindOf(n):0,q=up?lvOf(n):0,on=up&&ad<5.6?smooth(-.5,1.5,z-n*SL-LAND)*smooth(SL-LAND+.5,SL-LAND-1.5,z-n*SL-LAND):0;
  if(ad<6.6&&inA(x,z)){                                              // 競技場の岩場: またげる岩と、よける岩
    if(!big&&obAt(z)===0&&oV>.7&&oV<OL-.7&&ad<4.7&&h(3)<.36){const q=lvA(oN),s=mix(.18,.30+.20*q,h(4)**1.3);o={x,z,y:y-.05,a:s,b:s*mix(.7,1.1,h(5)),H:Math.min(s*mix(.42,.80,h(6)),.17+.17*q),big:0}}}
  else if(big){
    const p=rk>.25?.62*rk:(ad>12?.045:0);
    if(on>.5){}
    else if(!(up&&ad<5.6)&&h(3)<p&&ad>6.4&&pl<.05){const s=mix(.7,2.3,h(4)**1.6)*(rk>.25?1:.7);
      if(ad>6.0+s)o={x,z,y:y-.25*s,a:s,b:s*mix(.7,1.05,h(5)),H:s*mix(.8,1.35,h(6)),big:1}}
  }else if(up&&ad<5.6){                                             // 岩登りの坂
    const den=[.34,.14,.72,.22,.20,.05][kd];
    if(on>.5&&h(3)<den){const lo=kd===2,s=lo?mix(.16,.44,h(4)**1.4):mix(.22,.50+.42*q,h(4)**1.5);
      o={x,z,y:y-.05,a:s,b:s*mix(.7,1.1,h(5)),H:lo?s*mix(.30,.55,h(6)):s*mix(.42,.80,h(6))*(.7+.3*q),big:0,loose:lo};
      // 踏み跡の上には、またげる高さの岩しか置かない
      if((kd===1||kd===4)&&Math.abs(x-lineX(z)-trailX(n,z))<1.15+s)o.H=Math.min(o.H,.07+.045*q)}
  }else if(rk>.12){
    const g=h(3);
    if(g<(trail?.62:.45)*rk){const step=trail&&g<.11*rk;           // ところどころに、線を選ばせる大きめの岩
      const s=step?mix(.60,1.05,h(4)):mix(.20,.66,h(4)**1.3);
      o={x,z,y:y-.05,a:s,b:s*mix(.7,1.1,h(5)),H:(.65+.35*K)*(step?mix(.44,.74,h(6)):mix(.11,.44,h(6)**1.1)*mix(.75,1.15,s/.66)*mix(.5,1,rk)),big:0}}
  }else if(h(3)<(pl>.5?.03:trail?.055*K:.018)){const s=mix(.14,.42,h(4)**1.4);o={x,z,y:y-.04,a:s,b:s*mix(.7,1.1,h(5)),H:s*mix(.5,.85,h(6)),big:0}}
  if(o){const a=h(7)*6.283;o.c=Math.cos(a);o.s=Math.sin(a);o.t=Math.floor(h(8)*4);o.r=Math.max(o.a,o.b);o.tone=h(9);o.rot=a;const e=Math.max(.5,o.a*.6);o.gx=clamp((ground(x+e,z)-ground(x-e,z))/(2*e),-.9,.9);o.gz=clamp((ground(x,z+e)-ground(x,z-e))/(2*e),-.9,.9)}
  if(memo.size>60000)memo.clear();
  memo.set(key,o);return o;
}
const bmemo=[];
function wall(n){if(bmemo[n])return bmemo[n];const L=[],q=lvOf(n),g=gates(n);
  for(let i=0;i<4;i++)for(const s of[-1,1]){let e=1.52,j=0;const z0=n*SL+LAND+2.2+i*GAP;
    for(;;j++){const k=i*20+j*2+(s>0?1:0),h=m=>hash(n,k,m+600),r=mix(.80,1.25,h(1)),dx=g[i]+s*(e+r);if(Math.abs(dx)>5.9||j>6)break;e+=r*1.75;
      const z=z0+(h(2)-.5)*1.1,x=lineX(z)+dx,y=ground(x,z),a=h(3)*6.283,o={x,z,y:y-.14*r,a:r,b:r*mix(.85,1.05,h(4)),H:r*mix(1.0,1.25,h(5))*(.84+.13*q),big:1,t:Math.floor(h(6)*4),tone:h(7),c:Math.cos(a),s:Math.sin(a)};
      o.r=r*1.05;o.gx=clamp((ground(x+.7,z)-ground(x-.7,z))/1.4,-.9,.9);o.gz=clamp((ground(x,z+.7)-ground(x,z-.7))/1.4,-.9,.9);L.push(o)}}
  return bmemo[n]=L}
function rocksIn(x0,z0,x1,z1,big,cb){if(big&&z1>0&&x1>MX-40&&x0<MX+40)for(let n=Math.max(0,Math.floor(z0/SL));n<=Math.min(STEPS-1,Math.floor(z1/SL));n++)if(kindOf(n)===4)for(const o of wall(n))if(o.x>=x0&&o.x<=x1&&o.z>=z0&&o.z<=z1)cb(o);
  const C=big?CB:CS;
  for(let i=Math.floor(x0/C);i<=Math.floor(x1/C);i++)for(let j=Math.floor(z0/C);j<=Math.floor(z1/C);j++){const o=rock(big,i,j);if(o)cb(o)}}
// --- 丸太 ---
const CL=12,lmemo=new Map();
function log(ix,iz){const key=(ix+1e6)*2e6+iz+1e6;let o=lmemo.get(key);if(o!==undefined)return o;o=null;
  const h=k=>hash(ix,iz,k+400),x=(ix+.2+.6*h(1))*CL,z=(iz+.2+.6*h(2))*CL;ground(x,z);
  if(!(G.d<7&&inA(x,z))&&h(3)<(G.road>.5?.30:.16)*(.5+.5*K)&&G.plaza<.05&&G.rock<.3){const a=h(4)*Math.PI,L=mix(1.6,3.4,h(5)),r=mix(.12,.25,h(6)),dx=Math.cos(a)*L,dz=Math.sin(a)*L,y0=ground(x-dx,z-dz),y1=ground(x+dx,z+dz),ym=ground(x,z);
    const lift=Math.max(0,ym-(y0+y1)/2)*.8;o={x,z,ux:dx/L,uz:dz/L,L,r,y0:y0+lift+r*.35,y1:y1+lift+r*.35,tone:h(7),R:L+r}}
  if(lmemo.size>8000)lmemo.clear();lmemo.set(key,o);return o}
const almemo=[];
function logsA(n){if(almemo[n])return almemo[n];const L=[],i=AK[n].indexOf(1);
  if(i>=0){const q=lvA(n),z0=n*AL+9+i*12+1.5,c=q>.9?4:3;for(let k=0;k<c;k++){const z=z0+1.5+k*(c>3?1.95:2.6),x=AX+lineA(z),a=Math.atan2(-aM,1)+(hash(n,k,710)-.5)*mix(.25,1.0,clamp(q-.5,0,1)),r=.085+.055*q+.03*hash(n,k,711),l=3.3,ux=Math.cos(a),uz=Math.sin(a),y=ground(x,z)+r*.45;
    L.push({x,z,ux,uz,L:l,r,y0:y,y1:y,tone:hash(n,k,712),R:l+r})}}
  return almemo[n]=L}
const logsIn=(x0,z0,x1,z1,cb)=>{if(z1>0&&x1>AX-60&&x0<AX+60)for(let n=Math.max(0,Math.floor(z0/AL));n<=Math.min(AN-1,Math.floor(z1/AL));n++)for(const o of logsA(n))if(o.x>=x0&&o.x<=x1&&o.z>=z0&&o.z<=z1)cb(o);
  for(let i=Math.floor(x0/CL);i<=Math.floor(x1/CL);i++)for(let j=Math.floor(z0/CL);j<=Math.floor(z1/CL);j++){const o=log(i,j);if(o)cb(o)}};
// --- 木 ---
const CT=6.2,tmemo=new Map();
function tree(ix,iz){
  const key=(ix+1e6)*2e6+iz+1e6;let o=tmemo.get(key);if(o!==undefined)return o;o=null;
  const h=k=>hash(ix,iz,k+90),x=(ix+.5+(h(1)-.5)*.9)*CT,z=(iz+.5+(h(2)-.5)*.9)*CT;
  const dens=smooth(-.16,.30,noise(x/92+14,z/92+3));
  if(h(3)<.10+.72*dens){ground(x,z);
    if(G.d>8.2&&G.plaza<.02&&h(4)>G.rock*.85){const big=h(5);
      o={x,z,y:G.h,s:mix(.65,1.35,big)*(.8+.35*dens),k:noise(x/60+40,z/60)>.02?1:0,r:.22,tone:h(6),rot:h(7)*6.283};if(h(8)<.12)o.k=1-o.k}}
  if(tmemo.size>40000)tmemo.clear();tmemo.set(key,o);return o;
}
const treesIn=(x0,z0,x1,z1,cb)=>{for(let i=Math.floor(x0/CT);i<=Math.floor(x1/CT);i++)for(let j=Math.floor(z0/CT);j<=Math.floor(z1/CT);j++){const o=tree(i,j);if(o)cb(o)}};

// --- 出発点から道をたどって、岩場と林道の場所を決める ---
function trace(dir,len){const pts=[];let x=0,z=0;
  for(let s=0;s<len;s+=2){let n=roadRaw(x,z),g=Math.hypot(rX,rZ)||1e-9;const k=n/(g*g);x-=rX*k;z-=rZ*k;
    roadRaw(x,z);g=Math.hypot(rX,rZ)||1e-9;const tx=-rZ/g*dir,tz=rX/g*dir;pts.push({x,z,yaw:Math.atan2(tx,tz)});x+=tx*2;z+=tz*2}
  return pts}
const A=trace(1,420),B=trace(-1,900);
{const c=A[88];rockC.x=c.x;rockC.z=c.z;rockC.on=true;memo.clear()}
function rough(k){K=k;bmemo.length=almemo.length=0;for(const m of[memo,tmemo,hmemo,lmemo])m.clear();nX=1e9}
const SPOT={plaza:{x:0,z:-6,yaw:.2},forest:B[42],rock:A[61]};
// 段差・大岩で、すき間をつないだ線（踏み跡の色づけに使う）
function trailX(n,z){const k=kindOf(n);if(k!==1&&k!==4)return 0;const g=gates(n),v=(z-n*SL-LAND-(k===1?1.2:2.2))/GAP,i=Math.floor(v),f=v-i;return mix(i<0?g[0]:g[Math.min(3,i)],g[clamp(i+1,0,3)],smooth(.25,.80,f))}
const landing=n=>{const z=n*SL+4.2,x=lineX(z);return{x,z,yaw:Math.atan2(lineX(z+6)-lineX(z-1),7)}};
const startA=n=>{const z=n*AL+2.4,x=AX+lineA(z);return{x,z,yaw:Math.atan2(aM,1)}};
const secAt=(x,z)=>z>0&&Math.abs(x-AX)<40?clamp(Math.floor(z/AL),0,AN-1):-1;
const stepAt=(x,z)=>z>0&&Math.abs(x-MX)<60?clamp(Math.floor(z/SL),0,STEPS-1):-1;

// --- 車 ---
const GR=9.81;
// 車ごとの数字。i=回りにくさ(縦揺れ,向き,横揺れ) ax=止まったときの車軸の高さ damp=縮み,戻り bar=左右をつなぐ棒 tq=力 hw,hl=幅と長さの半分 ph=置く高さ
const CARS={
  rally:{m:1180,i:[2150,2050,620],rw:.39,travel:.36,rest:.17,stop:210000,ax:-.285,wx:.80,wz:[1.27,1.27,-1.25,-1.25],damp:[2350,3500],bar:[8500,6500],
    gear:[0,15.5,10.8,8.1,6.4,5.2,4.4],rev:14,tq:350,eb:70,drag:.55,iw:3.1,lock:38,spin:1,mud:.24,loose:.70,hw:.86,gw:.93,hl:1.98,wb:2.52,bk:1,ph:.70,ra:1,rk:1.24,rmax:9200,
    body(P){for(const z of[1.0,.45,-.1,-.65,-1.15])for(const x of[-.5,0,.5])P.push([x,-.345,z,1]);
      for(const x of[-.55,0,.55])P.push([x,-.25,1.72,1],[x,-.22,-1.72,1]);
      for(const x of[-.78,0,.78])P.push([x,-.02,1.95,0],[x,.0,-1.92,0]);
      for(const s of[-1,1]){for(const z of[-.7,.0,.7])P.push([s*.86,-.16,z,0]);P.push([s*.84,.22,1.3,0],[s*.84,.26,-1.5,0],[s*.52,.80,.2,0],[s*.52,.80,-1.0,0])}}},
  // 重くて背が高い。タイヤが大きく、足が長く伸び、低いギアでじわっと登る
  suv:{m:1750,i:[3400,3300,1080],rw:.45,travel:.44,rest:.20,stop:310000,ax:-.34,wx:.84,wz:[1.36,1.36,-1.32,-1.32],damp:[2900,4500],bar:[7500,4200],
    gear:[0,28,17.5,12.2,9.2,7.4,6.2],rev:26,tq:320,eb:45,drag:1.15,iw:5.2,lock:120,spin:.72,mud:.13,loose:.75,hw:.95,gw:1.0,hl:2.16,wb:2.68,bk:1.71,ph:.83,ra:2.1,rk:.86,rmax:7000,
    body(P){for(const z of[1.05,.5,-.05,-.6,-1.15])for(const x of[-.45,0,.45])P.push([x,-.385,z,1]);
      for(const x of[-.55,0,.55])P.push([x,-.17,1.96,1],[x,-.14,-1.96,1]);
      for(const x of[-.82,0,.82])P.push([x,.06,2.15,0],[x,.04,-2.12,0]);
      for(const s of[-1,1]){for(const z of[-.62,.0,.64])P.push([s*.93,-.32,z,0]);P.push([s*.90,.40,1.5,0],[s*.90,.44,-1.7,0],[s*.72,1.10,.35,0],[s*.72,1.10,-.7,0],[s*.72,1.10,-1.75,0])}}}};
// 競技用: むき出しの骨組みに巨大なタイヤ。車体は細くて高く、足がいちばん長い。rs=遅いとき、後ろのタイヤを前と逆に切る割合
CARS.crawl={m:1450,i:[2700,2650,900],rw:.50,travel:.54,rest:.24,stop:280000,ax:-.28,wx:.92,wz:[1.28,1.28,-1.48,-1.48],hc:-.10,damp:[3000,4600],bar:[6500,2600],
  gear:[0,25,20.5,17.5,15.4,13.9,12.8],rev:24,tq:330,eb:42,drag:2.2,iw:7.5,lock:200,spin:.6,mud:.10,loose:.80,mu:1.10,rs:.60,sh:[.27,.23],hw:.98,gw:1.10,hl:1.90,wb:2.76,bk:1.575,ph:.82,ra:1.7,rk:1.05,rmax:8300,
  body(P){for(const z of[.78,.28,-.20,-.70,-1.20])for(const x of[-.36,0,.36])P.push([x,-.28,z,1]);
    for(const x of[-.38,0,.38])P.push([x,-.05,1.46,1],[x,-.03,-1.78,1]);
    for(const x of[-.48,0,.48])P.push([x,.12,1.70,0],[x,.12,-1.96,0]);
    for(const s of[-1,1]){for(const z of[-.95,-.15,.60])P.push([s*.68,-.20,z,0]);P.push([s*.48,.32,1.29,0],[s*.54,1.06,.09,0],[s*.54,1.06,-.65,0],[s*.54,1.06,-1.32,0])}}};
for(const k of['rally','suv']){CARS[k].mu=1;CARS[k].rs=CARS[k].hc=0;CARS[k].sh=[.22,.28]}
let car='rally',CR=CARS.rally,M,IX,IY,IZ,RW,TRAVEL,REST,KS,KSTOP,HUBY,WX,WZ,GEAR,km;   // HUBY=伸び切ったときの車軸の高さ km=ラリーカーと比べた重さ
const BODY=[];                              // 車体の接触点 [x,y,z,種類] 種類1=床下
function setCar(k){car=k;const o=CR=CARS[k];M=o.m;[IX,IY,IZ]=o.i;RW=o.rw;TRAVEL=o.travel;REST=o.rest;KS=M*GR/4/REST;KSTOP=o.stop;HUBY=o.ax-REST;WX=o.wx;WZ=o.wz;GEAR=o.gear;km=M/1180;BODY.length=0;o.body(BODY)}
setCar('rally');
const NA=13,AC=[],AS=[];for(let i=0;i<NA;i++){const a=(-1+2*i/(NA-1))*1.22;AC.push(Math.cos(a));AS.push(Math.sin(a))}
const DD=new Float64Array(NA),RELAX=2;
const CHAR={ // 車の性格
  easy:{grip:1.06,assist:.85,yaw:2600,tc:.75,drop:-.05,pow:.92},
  mid: {grip:.96,assist:.55,yaw:1100,tc:.35,drop:.03,pow:1},
  wild:{grip:.84,assist:.22,yaw:0,tc:0,drop:.13,pow:1.18}};
const SPIN=[.52,.44];                       // 岩登りで空転したとき、食いつきが落ちる割合（ガレ場・岩）
const near=[],nearT=[],nearL=[];let nX=1e9,nZ=1e9;
let onRock=false;
function surf(x,z){ // 岩を含む高さ
  let h=ground(x,z);onRock=false;
  for(let i=0;i<near.length;i++){const o=near[i],dx=x-o.x,dz=z-o.z;if(dx*dx+dz*dz>=o.r*o.r)continue;
    const u=(dx*o.c+dz*o.s)/o.a,v=(dz*o.c-dx*o.s)/o.b;if(u*u+v*v>=1)continue;
    const y=o.y+o.H*shape(u,v,TILT[o.t])+o.gx*dx+o.gz*dz;if(y>h){h=y;onRock=!o.loose;if(o.loose)G.loose=1}}
  for(let i=0;i<nearL.length;i++){const o=nearL[i],dx=x-o.x,dz=z-o.z,t=dx*o.ux+dz*o.uz;if(t>o.L||t<-o.L)continue;const e=dz*o.ux-dx*o.uz,q=o.r*o.r-e*e;if(q<=0)continue;
    const y=mix(o.y0,o.y1,(t/o.L+1)/2)+Math.sqrt(q);if(y>h){h=y;onRock=true}}
  return h}
function gather(x,z){if(Math.hypot(x-nX,z-nZ)<1.2)return;nX=x;nZ=z;near.length=0;nearT.length=0;nearL.length=0;
  logsIn(x-9,z-9,x+9,z+9,o=>{if(Math.hypot(o.x-x,o.z-z)<4.2+o.R)nearL.push(o)});
  rocksIn(x-4.6,z-4.6,x+4.6,z+4.6,false,o=>near.push(o));rocksIn(x-9,z-9,x+9,z+9,true,o=>{if(Math.hypot(o.x-x,o.z-z)<4.6+o.r)near.push(o)});
  treesIn(x-9,z-9,x+9,z+9,o=>nearT.push(o))}
const N3={x:0,y:1,z:0};
function normal(x,z){const e=.09,a=surf(x-e,z)-surf(x+e,z),b=surf(x,z-e)-surf(x,z+e),l=1/Math.hypot(a,2*e,b);N3.x=a*l;N3.y=2*e*l;N3.z=b*l}

function newCar(){return{px:0,py:0,pz:0,q:[0,0,0,1],vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,steer:0,thr:0,brk:0,gear:1,rev:0,shift:0,rpm:900,hold:false,char:'mid',
  W:[0,1,2,3].map(()=>({c:REST,w:0,ang:0,zx:0,zy:0,N:0,slip:0,mu:0,x:0,y:0,z:0,rock:false,road:0,mud:0,Fx:0})),
  hits:[],clear:1,up:1,speed:0,fs:0,slide:0,acc:0,bump:0,R:new Float64Array(9)}}
function place(c,s){const r=c.R;gatherForce(s.x,s.z);
  const h=s.yaw/2;c.q=[0,Math.sin(h),0,Math.cos(h)];
  let top=-1e9;for(let a=-1;a<=1;a++)for(let b=-2;b<=2;b++){const lx=a*.8,lz=b*.9;top=Math.max(top,surf(s.x+Math.cos(s.yaw)*lx+Math.sin(s.yaw)*lz,s.z-Math.sin(s.yaw)*lx+Math.cos(s.yaw)*lz))}
  c.px=s.x;c.pz=s.z;c.py=top+CR.ph;c.vx=c.vy=c.vz=c.wx=c.wy=c.wz=0;c.gear=1;c.rev=0;c.dir=0;c.back=false;c.ease=1;c.thr=c.brk=c.steer=0;
  for(const w of c.W){w.w=0;w.zx=w.zy=0;w.c=0;w.e=0}basis(c)}
function gatherForce(x,z){nX=1e9;gather(x,z)}
function basis(c){const[x,y,z,w]=c.q,r=c.R;
  r[0]=1-2*(y*y+z*z);r[1]=2*(x*y+z*w);r[2]=2*(x*z-y*w);      // 左
  r[3]=2*(x*y-z*w);r[4]=1-2*(x*x+z*z);r[5]=2*(y*z+x*w);      // 上
  r[6]=2*(x*z+y*w);r[7]=2*(y*z-x*w);r[8]=1-2*(x*x+y*y)}      // 前
const torque=r=>r<900?.55:r<2600?mix(.62,.9,(r-900)/1700):r<4200?mix(.9,1,(r-2600)/1600):r<6200?mix(1,.92,(r-4200)/2000):r<7300?mix(.92,.72,(r-6200)/1100):r<7600?mix(.72,0,(r-7300)/300):0;

// inp: steer(-1右〜1左) pedal(-1ブレーキ〜1アクセル) hand
function step(c,inp,dt){
  const ch=CHAR[c.char],r=c.R;basis(c);gather(c.px,c.pz);
  const Lx=r[0],Ly=r[1],Lz=r[2],Ux=r[3],Uy=r[4],Uz=r[5],Fx=r[6],Fy=r[7],Fz=r[8];
  const fs=c.vx*Fx+c.vy*Fy+c.vz*Fz,ls=c.vx*Lx+c.vy*Ly+c.vz*Lz,sp=Math.hypot(c.vx,c.vy,c.vz);
  c.fs=fs;c.speed=sp;c.up=Uy;
  // ペダル → アクセル・ブレーキ・後退
  let gas=0,brk=0;const p=inp.pedal,dir=p>.01?1:p<-.01?-1:0;
  if(dir!==c.dir){ // レバーを動かし始めた瞬間の状態で、ブレーキか後退かを決める
    if(dir<0){c.back=Math.abs(fs)<.7;if(c.back&&c.gear>0){c.gear=-1;c.ease=0}else if(!c.back&&c.gear<0&&fs>.7)c.gear=1}
    c.dir=dir}
  const trial=c.pz>-10&&Math.abs(c.px-AX)<30;if(dir>0){if(c.hold&&(c.thr>.30||sp>1.2||trial&&pull(c,c.thr)>needF(c)*1.03+120*km))c.hold=false;
    if(c.gear<0){if(fs<-.5)brk=p;else{c.gear=1;c.ease=0;gas=p}}else gas=p}
  else if(dir<0){if(c.back){c.hold=false;gas=-p*.6}else{brk=-p;c.hold=sp<.5}}
  else if(sp<.75)c.hold=true;else if(sp>1.6)c.hold=false;
  c.ease=Math.min(1,(c.ease===undefined?1:c.ease)+dt*1.3);gas*=.25+.75*c.ease;     // 前後を切り替えた直後は、じわっと
  c.thr+=(gas-c.thr)*Math.min(1,dt*(gas>c.thr?14:22));c.brk+=(brk-c.brk)*Math.min(1,dt*18);
  if(gas===0&&c.thr<.005)c.thr=0;
  // ハンドル: 速いほど切れ角は小さく、滑ったら自動で少し逆に当てる
  const as=Math.abs(fs),dm=mix(.64,.24,smooth(3,32,as));
  const beta=fs>2.5?Math.atan2(ls,fs):0;
  const want=clamp(inp.steer*dm+ch.assist*clamp(beta,-.7,.7)*smooth(2.5,9,fs),-.68,.68);
  c.steer+=clamp(want-c.steer,-5.5*dt,5.5*dt);
  const cs=Math.cos(c.steer),sn=Math.sin(c.steer),kr=CR.rs*(1-smooth(3.5,9,as));c.rsteer=-c.steer*kr;const cb=Math.cos(c.rsteer),sb=Math.sin(c.rsteer);
  // 変速
  if(c.gear>0){const k=as/RW*9.55,up=2900+3500*c.thr,dn=1500+1900*c.thr;
    c.since=(c.since||0)+dt;if(c.shift>0)c.shift-=dt;else if(c.since<.7);
    else if(c.gear<6&&k*GEAR[c.gear]>up){c.gear++;c.shift=.16;c.since=0}
    else if(c.gear>1&&k*GEAR[c.gear]<dn&&k*GEAR[c.gear-1]<up-300){c.gear--;c.shift=.12;c.since=0}}
  const ratio=c.gear>0?GEAR[c.gear]:-CR.rev;
  const W=c.W,av=(W[0].w+W[1].w+W[2].w+W[3].w)/4,wr=Math.abs(av*ratio)*9.55;c.wr=wr;
  const launch=950+c.thr*2900;c.rpm+=(clamp(Math.max(wr,launch*(wr<launch?1:0)),900,7700)-c.rpm)*Math.min(1,dt*16);
  let Te=c.thr*CR.tq*ch.pow*torque(Math.max(wr,launch))-(1-c.thr)*CR.eb*clamp((wr-1000)/3500,0,1)*(av*ratio>0?1:0);
  if(c.shift>0)Te*=.15;
  let Tt=Te*ratio;
  const hand=inp.hand?1:0;
  // 力の合計
  const crawl=trial||c.pz>0&&Math.abs(c.px-MX)<40;            // 岩登り: 空転すると食いつきが落ちる
  const dg=CR.drag*sp;let FX=-dg*c.vx,FY=-M*GR-dg*c.vy,FZ=-dg*c.vz,TX=0,TY=0,TZ=0,cnt=0;
  // 各車輪の接地を調べる
  for(let i=0;i<4;i++){const w=W[i],lx=(i&1?-1:1)*WX,lz=WZ[i];
    let fx=Fx,fy=Fy,fz=Fz;if(i<2){fx=Fx*cs+Lx*sn;fy=Fy*cs+Ly*sn;fz=Fz*cs+Lz*sn}else if(kr>0){fx=Fx*cb+Lx*sb;fy=Fy*cb+Ly*sb;fz=Fz*cb+Lz*sb}
    w.fx=fx;w.fy=fy;w.fz=fz;
    const hx=c.px+Lx*lx+Ux*HUBY+Fx*lz,hy=c.py+Ly*lx+Uy*HUBY+Fy*lz,hz=c.pz+Lz*lx+Uz*HUBY+Fz*lz;
    let best=-1e9,bk=0,br=false,broad=0,bm=0,bl=0,bs=0;
    for(let k=0;k<NA;k++){const a=AC[k],b=AS[k],X=hx+RW*(fx*b-Ux*a),Y=hy+RW*(fy*b-Uy*a),Z=hz+RW*(fz*b-Uz*a);
      const ny=Uy*a-fy*b,d=(surf(X,Z)-Y)*Math.max(ny,.05)/a;
      DD[k]=d;if(d>best){best=d;bk=k;br=onRock;broad=G.road;bm=G.mud;bl=G.loose;bs=G.slab}}
    w.hx=hx;w.hy=hy;w.hz=hz;w.raw=best;{let j=0;if(bk>0&&bk<NA-1){const q=DD[bk-1]-2*best+DD[bk+1];if(q<-1e-7)j=clamp(.5*(DD[bk-1]-DD[bk+1])/q,-.5,.5)}w.k=(-1+2*(bk+j)/(NA-1))*1.22}w.rock=br;w.road=broad;w.mud=bm;w.loose=bl;w.slab=bs}
  for(let i=0;i<4;i++){const w=W[i],o=W[i^1],fr=i<2;
    if(w.raw<=0||Uy<.05){w.e=0;w.c+=(0-w.c)*Math.min(1,dt*14);w.N=0;w.slip=0;w.zx*=.9;w.zy*=.9;w.Fx=0;w.air=true;continue}
    w.air=false;cnt++;
    const a=Math.cos(w.k),b=Math.sin(w.k),fx=w.fx,fy=w.fy,fz=w.fz;
    let nx=Ux*a-fx*b,ny=Uy*a-fy*b,nz=Uz*a-fz*b;           // 接点から車軸へ
    const c0=clamp(w.e||0,0,TRAVEL+.02),qx=w.hx+Ux*c0-nx*RW,qy=w.hy+Uy*c0-ny*RW,qz=w.hz+Uz*c0-nz*RW;
    // 横方向の傾きは地面から取る
    let sx=uY(Uy,fz,Uz,fy),sy=uY(Uz,fx,Ux,fz),sz=uY(Ux,fy,Uy,fx); // U×f = 左
    normal(qx,qz);const t=clamp((N3.x*sx+N3.y*sy+N3.z*sz)/Math.max(.35,N3.x*nx+N3.y*ny+N3.z*nz),-1.1,1.1);
    nx+=sx*t;ny+=sy*t;nz+=sz*t;{const l=1/Math.hypot(nx,ny,nz);nx*=l;ny*=l;nz*=l}
    const rx=qx-c.px,ry=qy-c.py,rz=qz-c.pz;
    const vx=c.vx+c.wy*rz-c.wz*ry,vy=c.vy+c.wz*rx-c.wx*rz,vz=c.vz+c.wx*ry-c.wy*rx;
    const nu=Math.max(nx*Ux+ny*Uy+nz*Uz,.4),cv=-(vx*nx+vy*ny+vz*nz)/nu;
    // 縮み量は、車体が実際に押し縮めたぶんだけ増やす。段差の角で形の上の縮みが飛び上がっても、
    // そのままバネの力にすると「ただでもらった力」で車が飛び出すので、差はゆっくり詰める
    const pre=(w.e||0)+cv*dt,raw=w.raw<=pre?w.raw:Math.max(0,pre)+Math.min(w.raw-Math.max(0,pre),RELAX*dt);w.e=raw;
    const comp=clamp(raw,0,TRAVEL+.02);w.c=comp;
    let S=KS*comp+(cv>0?CR.damp[0]:CR.damp[1])*clamp(cv,-5,5);
    if(raw>TRAVEL-.05){const e=raw-TRAVEL+.05;S+=(KSTOP*.5*e+(e>.05?KSTOP*(e-.05):0))*(cv>0?1:.32)+3500*km*Math.max(cv,0)} // 底づき。戻りは弱くして跳ね返りを抑える
    S+=(fr?CR.bar[0]:CR.bar[1])*(clamp(raw,0,TRAVEL)-(o.raw>0?clamp(o.e||0,0,TRAVEL):0));
    const N=clamp(S/nu,0,24000*km);w.N=N;
    // 接地面の前と左
    let fd=fx*nx+fy*ny+fz*nz,ax=fx-nx*fd,ay=fy-ny*fd,az=fz-nz*fd;{const l=1/Math.max(1e-6,Math.hypot(ax,ay,az));ax*=l;ay*=l;az*=l}
    const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax;
    const vl=vx*ax+vy*ay+vz*az,vs=vx*bx+vy*by+vz*bz,sl=vl-w.w*RW;
    let mu=w.rock?1.04:mix(.70,.80,w.road);if(G.rock>.3)mu=Math.max(mu,.92);else if(!w.rock)mu-=CR.mud*w.mud;
    if(w.loose>.3)mu=CR.loose;else if(w.slab>.3)mu=1.10;
    const sm=Math.hypot(sl,vs);mu*=CR.mu;w.mu0=mu*ch.grip*(1-.10*clamp(N/12000/km,0,1));mu*=ch.grip*(1-ch.drop*(1-Math.exp(-sm/3.5)))*(1-(w.loose>.3?SPIN[0]:crawl?SPIN[1]:0)*(trial?1:CR.spin)*(1-Math.exp(-Math.max(0,sm-.45)/.8)))*(1-.10*clamp(N/12000/km,0,1));
    const K=N*19+800,roll=Math.abs(w.w*RW)/.30;
    w.zx=(w.zx+dt*sl)/(1+dt*roll);w.zy=(w.zy+dt*vs)/(1+dt*roll);
    const dl=Math.min(1,N/2500/km)*km;
    let Ta=-(K*w.zx+1100*dl*sl),Tb=-(K*w.zy+3600*dl*vs);const m=Math.hypot(Ta,Tb),lim=mu*N;
    if(m>lim){const s=lim/m;Ta*=s;Tb*=s;w.zx=-Ta/K;w.zy=-Tb/K}
    w.Fx=Ta;w.slip=sm;w.mu=mu;w.x=qx;w.y=qy;w.z=qz;w.nx=nx;w.ny=ny;w.nz=nz;w.vl=vl;w.vs=vs;
    const rr=(mix(300,120,w.road)+420*w.mud)/4*km*Math.tanh(vl);          // 転がり抵抗
    const X=nx*N+ax*(Ta-rr)+bx*Tb,Y=ny*N+ay*(Ta-rr)+by*Tb,Z=nz*N+az*(Ta-rr)+bz*Tb;
    FX+=X;FY+=Y;FZ+=Z;TX+=ry*Z-rz*Y;TY+=rz*X-rx*Z;TZ+=rx*Y-ry*X}
  c.cnt=cnt;
  // 駆動とブレーキ → 車輪の回転
  let worst=0;for(const w of W)if(!w.air)worst=Math.max(worst,Math.abs(w.w*RW-(w.vl||0)));
  if(c.thr>0&&ch.tc&&!crawl)Tt*=1-ch.tc*smooth(3,10,worst);
  const lock=crawl?CR.lock:mix(95,45,smooth(4,14,as))*km,IW=CR.iw;
  const af=(W[0].w+W[1].w)/2;
  for(let i=0;i<4;i++){const w=W[i],fr=i<2;let T=Tt*(hand?(fr?.15:0):CR.sh[fr?0:1]);
    if(!(hand))T+=lock*(av-w.w);else if(fr)T+=lock*(af-w.w);
    const over=Math.abs(w.w*RW-fs);if(w.air&&over>4&&T*(w.w*RW-fs)>0)T*=clamp(1-(over-4)/3,0,1);
    w.w+=(T-w.Fx*RW)/IW*dt;if(w.air&&over>6)w.w-=(w.w-fs/RW)*Math.min(1,dt*5);
    let B=(c.brk*(fr?2500:1700)+(hand&&!fr?4200:0)+(c.hold?2600*clamp(1-c.thr/.34,0,1):0))*CR.bk+(w.air?4:2);
    const dw=B/IW*dt;w.w=Math.abs(w.w)<=dw?0:w.w-Math.sign(w.w)*dw;
    w.w=clamp(w.w,-215,215);w.ang+=w.w*dt}
  // 床下と車体の接触
  c.clear=1;let hitN=0;
  for(const b of BODY){const ox=Lx*b[0]+Ux*b[1]+Fx*b[2],oy=Ly*b[0]+Uy*b[1]+Fy*b[2],oz=Lz*b[0]+Uz*b[1]+Fz*b[2];
    const X=c.px+ox,Y=c.py+oy,Z=c.pz+oz,g=surf(X,Z)-Y;
    if(b[3]&&-g<c.clear)c.clear=-g;
    if(g<=0)continue;const rk=onRock;normal(X,Z);
    const nx=N3.x,ny=N3.y,nz=N3.z,vx=c.vx+c.wy*oz-c.wz*oy,vy=c.vy+c.wz*ox-c.wx*oz,vz=c.vz+c.wx*oy-c.wy*ox;
    const vn=vx*nx+vy*ny+vz*nz,N=clamp(150000*Math.min(g,.35)*ny-7500*vn,0,52000)*km;if(N<=0)continue;
    let tx=vx-nx*vn,ty=vy-ny*vn,tz=vz-nz*vn;const tv=Math.hypot(tx,ty,tz),f=-Math.min(.42*N,tv*3800*km)/(tv||1);
    const X2=nx*N+tx*f,Y2=ny*N+ty*f,Z2=nz*N+tz*f;
    FX+=X2;FY+=Y2;FZ+=Z2;TX+=oy*Z2-oz*Y2;TY+=oz*X2-ox*Z2;TZ+=ox*Y2-oy*X2;
    hitN+=N;if(c.hits.length<40)c.hits.push({lx:b[0],lz:b[2],belly:b[3],N,v:tv,vn,x:X,y:Y+g,z:Z,rock:rk})}
  // 木
  for(const t of nearT){const dx=t.x-c.px,dz=t.z-c.pz,lx=dx*Lx+dz*Lz,lz=dx*Fx+dz*Fz,ex=CR.hw+t.r-Math.abs(lx),ez=CR.hl+t.r-Math.abs(lz);
    if(ex<=0||ez<=0||c.py-t.y>6)continue;let nx,nz,d;
    if(ex<ez){const s=-Math.sign(lx);nx=Lx*s;nz=Lz*s;d=ex}else{const s=-Math.sign(lz);nx=Fx*s;nz=Fz*s;d=ez}
    const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;const ox=dx,oz=dz,vx=c.vx+c.wy*oz,vz=c.vz-c.wy*ox,vn=vx*nx+vz*nz;
    const N=clamp((vn>.1?.12:1)*110000*d-5200*vn,0,95000)*km;FX+=nx*N;FZ+=nz*N;TY+=oz*nx*N-ox*nz*N;hitN+=N;
    if(c.hits.length<40)c.hits.push({lx,lz,belly:0,N,v:0,vn,x:t.x,y:c.py,z:t.z,rock:false,tree:t})}
  // 扱いやすさの補助
  const wu=c.wx*Ux+c.wy*Uy+c.wz*Uz;
  if(cnt>=2&&ch.yaw){const tgt=clamp(fs*Math.tan(inp.steer*dm)*(1+kr)/CR.wb,-8/Math.max(as,3),8/Math.max(as,3));const k=-ch.yaw*IY/2050*(wu-tgt)*smooth(4,12,as);TX+=Ux*k;TY+=Uy*k;TZ+=Uz*k}
  const roll=Math.asin(clamp(Ly,-1,1)),over=Math.abs(roll)-.30;                       // 横転しかけたら少し踏んばる
  if(over>0&&Uy>.25&&ch.yaw){const k=-Math.sign(roll)*over*(ch.yaw>2000?23000:12500)*CR.ra;TX+=Fx*k;TY+=Fy*k;TZ+=Fz*k}
  if(cnt===0){const k=520*IX/2150;TX+=Uz*k*3.0-c.wx*k;TY-=c.wy*k*.4;TZ+=-Ux*k*3.0-c.wz*k}   // 空中では水平へ少し戻る
  // 積分
  const ax=FX/M,ay=FY/M,az=FZ/M;c.acc=Math.hypot(ax,ay+GR,az);c.bump=Math.max(c.bump,hitN);
  c.vx+=ax*dt;c.vy+=ay*dt;c.vz+=az*dt;
  let tl=TX*Lx+TY*Ly+TZ*Lz,tu=TX*Ux+TY*Uy+TZ*Uz,tf=TX*Fx+TY*Fy+TZ*Fz,wl=c.wx*Lx+c.wy*Ly+c.wz*Lz,wuu=wu,wf=c.wx*Fx+c.wy*Fy+c.wz*Fz;
  wl+=(tl-(IZ-IY)*wuu*wf)/IX*dt;wuu+=(tu-(IX-IZ)*wf*wl)/IY*dt;wf+=(tf-(IY-IX)*wl*wuu)/IZ*dt;
  const wm=7/Math.max(7,Math.hypot(wl,wuu,wf));wl*=wm;wuu*=wm;wf*=wm;
  c.wx=Lx*wl+Ux*wuu+Fx*wf;c.wy=Ly*wl+Uy*wuu+Fy*wf;c.wz=Lz*wl+Uz*wuu+Fz*wf;
  c.px+=c.vx*dt;c.py+=c.vy*dt;c.pz+=c.vz*dt;
  const q=c.q,h=dt/2,X=q[0]+h*(c.wx*q[3]+c.wy*q[2]-c.wz*q[1]),Y=q[1]+h*(c.wy*q[3]+c.wz*q[0]-c.wx*q[2]),Z=q[2]+h*(c.wz*q[3]+c.wx*q[1]-c.wy*q[0]),Q=q[3]-h*(c.wx*q[0]+c.wy*q[1]+c.wz*q[2]),l=1/Math.hypot(X,Y,Z,Q);
  c.q=[X*l,Y*l,Z*l,Q*l];c.slide=beta;
  if(!(c.py>-1e4&&c.py<1e4)){place(c,SPOT.plaza)}
}
// アクセルの深さtで、4輪が地面を押す力。その逆も
const pull=(c,t)=>t*CR.tq*CHAR[c.char].pow*torque(Math.max(c.wr||0,950+t*2900))*(c.gear>0?GEAR[c.gear]:CR.rev)/RW;
function depth(c,F){if(F<=0)return 0;if(pull(c,1)<=F)return 1;let a=0,b=1;for(let i=0;i<12;i++){const m=(a+b)/2;pull(c,m)<F?a=m:b=m}return(a+b)/2}
// いま進むのに要る深さと、空転し始める深さ
function needF(c){const r=c.R;let f=M*GR*r[7]+230*km;for(const w of c.W)if(!w.air)f-=w.N*(w.nx*r[6]+w.ny*r[7]+w.nz*r[8]);return f}
function window_(c){let cap=0;for(const w of c.W)if(!w.air)cap+=w.mu0*w.N;
  return[depth(c,needF(c)),depth(c,cap*.74)]}
const uY=(a,b,c,d)=>a*b-c*d;
return{window:window_,pull,depth,AX,AL,AN,AK,OB,OL,gz,lineA,get aM(){return aM},lvA,margin,startA,secAt,gravelA,obAt,get obV(){return oV},inA,trailX,gates,GAP,SPIN,landing,stepAt,lineX,KIND,kindOf,degOf,lvOf,SL,LAND,STEPS,MX,RISE,rough,hole,CH,logsIn,clamp,mix,smooth,noise,hash,ground,G,surf,gather,shape,TILT,rocksIn,treesIn,roadRaw,rockiness,SPOT,MOG,KICK,A,B,newCar,place,step,basis,CHAR,CARS,setCar,get car(){return car},get km(){return km},get RW(){return RW},get HUBY(){return HUBY},get WX(){return WX},get WZ(){return WZ},get REST(){return REST},get TRAVEL(){return TRAVEL},get GEAR(){return GEAR}}
})();
