// ===== 審判: 門を順に抜ける競技の判定（描画とは独立） =====
const JUDGE=(()=>{const S=SIM,PT={miss:10,pole:5,back:2,spin:2,belly:1};
const NAME={miss:'門を外した',pole:'ポールに接触',back:'切り返し',spin:'空転',belly:'床下をこすった'};
function gate(n,i){const z=S.gz(n*5+i),x=S.AX+S.lineA(z),m=S.aM,l=1/Math.hypot(1,m),h=S.CARS[S.car].gw+S.margin(n)/2;
  return{x,z,tx:m*l,tz:l,half:h,P:[1,-1].map(k=>({x:x+k*l*h,z:z-k*m*l*h,hit:false})),u:-9,cl:[9,9],st:0}}   // st 0=これから 1=通過中 2=済み 3=外した
function start(n){return{n,i:0,g:[0,1,2,3,4].map(i=>gate(n,i)),cnt:{miss:0,pole:0,back:0,spin:0,belly:0},total:0,log:[],done:false,dist:0,rv:0,rc:false,fw:0,sp:0,bl:0,lx:1e9,lz:0,flag:0,cm:[]}}
function update(t,c,dt){const ev=[];if(t.done)return ev;const C=S.CARS[S.car],r=c.R,a=1/(Math.hypot(r[6],r[8])||1),fx=r[6]*a,fz=r[8]*a;
  const add=(k,o)=>{t.cnt[k]++;t.total+=PT[k];ev.push({k,...o})};
  t.g.forEach((g,i)=>{if(Math.abs(g.z-c.pz)>7)return;
    g.P.forEach((p,s)=>{const dx=p.x-c.px,dz=p.z-c.pz,lf=dx*fz-dz*fx,ln=dx*fx+dz*fz-C.hc;if(Math.abs(ln)<C.hl){const e=(s?-lf:lf)-C.gw;if(e>-C.gw)g.cl[s]=Math.min(g.cl[s],e);
      if(!p.hit&&Math.abs(lf)<C.gw&&c.up>.2){p.hit=true;p.vx=c.vx;p.vz=c.vz;t.flag|=4;add('pole',{i,s})}}});
    const qx=c.px-g.x,qz=c.pz-g.z,u=qx*g.tx+qz*g.tz,v=qx*g.tz-qz*g.tx;
    if(i===t.i&&g.u<0&&u>=0&&g.u>-3){t.i++;if(Math.abs(v)<g.half)g.st=1;else{g.st=3;add('miss',{i})}}
    if(g.st===1&&u>C.hl-C.hc+.1){g.st=2;const cm=g.cl.map((e,s)=>g.P[s].hit?0:Math.round(Math.min(e,9)*100));t.cm[i]=cm;ev.push({k:'gate',i,cm})}
    g.u=u});
  // 後退は、前に進み直すまでで1回
  if(c.gear<0&&c.fs<-.1){t.rv-=c.fs*dt;t.fw=0;if(t.rv>.3&&!t.rc){t.rc=true;add('back',{})}}else if(c.fs>.1){t.fw+=c.fs*dt;if(t.fw>.3){t.rc=false;t.rv=0}}
  // 空転: 車の重さの半分より多くを支えるタイヤが、踏みすぎで滑り続けたとき
  let N=0,sl=0;for(const w of c.W)if(!w.air){N+=w.N;if(Math.abs(w.w*S.RW-(w.vl||0))>1.2)sl+=w.N}
  const sp=c.thr>.05&&N>0&&sl/N>.5;t.sp=sp?t.sp+dt:Math.max(Math.min(t.sp,0),t.sp-dt*2)+(t.sp<0?dt:0);if(sp)t.flag|=1;if(t.sp>.30){t.sp=-.9;add('spin',{})}
  t.bl-=dt;let b=0;for(const h of c.hits)if(h.belly&&h.v>.12)b=Math.max(b,h.N);if(b>C.m*9.81*.30){t.flag|=2;if(t.bl<=0)add('belly',{});t.bl=1.1}
  const mv=Math.hypot(c.px-t.lx,c.pz-t.lz);if(mv>.14){if(mv<2)t.dist+=mv;t.log.push([c.px,c.pz,c.py,c.thr,t.flag,t.dist]);t.lx=c.px;t.lz=c.pz;t.flag=0}
  if(t.i>=5&&t.g[4].st!==1){t.done=true;ev.push({k:'done'})}
  return ev}
return{PT,NAME,start,update,gate}})();
