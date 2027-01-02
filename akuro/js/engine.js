// ===== エンジン音の素: 1気筒ずつの排気を並べ、排気管で響かせた短い繰り返しを、回転数ごとに作る =====
const ENGINES={
  clear:{hdr:.16,tau:.0011,rise:.00022,spread:.045,jit:.045,body:.20,nz:.30,L1:.42,r1:.34,L2:1.05,r2:.50,damp:.42,drv:1.5,eq:[[330,.9,2],[950,1.0,5],[2100,1.1,5],[4200,.9,2]],lp:[1500,8500],vol:1},
  deep:{hdr:.45,tau:.0021,rise:.00045,spread:.12,jit:.08,body:.42,nz:.22,L1:.60,r1:.30,L2:1.75,r2:.58,damp:.66,drv:1.7,eq:[[140,.9,5],[420,1.0,5],[1000,1.1,2]],lp:[900,3800],vol:1.05},
  raw:{hdr:1.1,tau:.0014,rise:.00018,spread:.24,jit:.15,body:.30,nz:.60,L1:.36,r1:.42,L2:.85,r2:.46,damp:.34,drv:3.0,eq:[[240,.9,3],[720,1.1,5],[1700,1.0,6],[3600,1.0,3]],lp:[1700,7600],vol:.9}};
const RPMS=[780,1080,1480,2050,2850,3900,5300,7000,9200],ESR=44100;
function engineLoop(E,rpm,load,rnd=Math.random){ // load 1=踏んでいる 0=離している
  const nC=Math.max(8,Math.round(1.1*rpm/120)),len=Math.round(nC*120/rpm*ESR),per=len/nC,bank=[new Float32Array(len),new Float32Array(len)];
  const deg=per/720,tau=Math.min(E.tau*ESR,48*deg),rise=Math.max(2,Math.min(E.rise*ESR*(load?1:1.9),12*deg)),pl=Math.ceil(tau*7+rise*3),pulse=new Float32Array(pl);
  for(let i=0;i<pl;i++)pulse[i]=(1-Math.exp(-i/rise))*Math.exp(-i/tau);
  const bl=Math.ceil(170*deg),bump=new Float32Array(bl);for(let i=0;i<bl;i++)bump[i]=Math.sin(Math.PI*i/bl)**2*E.body*Math.min(1,tau/(42*deg)+.15); // ピストンが押し出すゆるい山
  const cyl=[...Array(12)].map((_,k)=>({g:1+E.spread*(2*fr(k*7.13+.37)-1),d:(fr(k*3.71+.11)-.5)*.0009*ESR*E.hdr}));
  const A=load?1:.30,J=load?E.jit:E.jit*2.6+.08;
  for(let c=0;c<nC;c++)for(let k=0;k<12;k++){const q=cyl[k],b=bank[k&1],t0=(c+k/12)*per+q.d+(rnd()-.5)*deg*(load?1.6:5),a=A*q.g*(1+J*(rnd()+rnd()-1)*1.4),n0=Math.floor(t0);let w=0;
    for(let i=0;i<pl;i++){const e=pulse[i],r=rnd()*2-1;w+=(r-w)*.55;let j=(n0+i)%len;if(j<0)j+=len;b[j]+=a*(e+E.nz*(load?1:.7)*e*w)}
    for(let i=0;i<bl;i++){let j=(n0+i)%len;if(j<0)j+=len;b[j]+=a*bump[i]}}
  // 排気管: 出口で反転して戻る波。輪になった音なので、3周まわして落ち着かせる
  const pipe=(x,L,r,s)=>{const D=Math.round(2*L/s*ESR),y=new Float32Array(len);let lp=0;for(let p=0;p<3;p++)for(let i=0;i<len;i++){const v=y[(i-D+len*4)%len];lp+=(v-lp)*(1-E.damp);y[i]=x[i]-r*lp}return y};
  for(let b=0;b<2;b++)bank[b]=pipe(pipe(bank[b],E.L1*(b?1.04:1),E.r1,470),E.L2*(b?1.05:1),E.r2,400);
  const out=[new Float32Array(len),new Float32Array(len)];
  for(let s=0;s<2;s++){const a=bank[s],b=bank[1-s],o=out[s];let m=0;for(let i=0;i<len;i++){o[i]=.68*a[i]+.44*b[i];m+=o[i]}m/=len;let lo=0;for(let p=0;p<2;p++)for(let i=0;i<len;i++){const v=o[i]-(p?0:m);if(!p)o[i]=v;else{lo+=(v-lo)*.006;o[i]=v-lo}}
    let e=0;for(let i=0;i<len;i++)e+=o[i]*o[i];const g=E.drv*.32/Math.sqrt(e/len+1e-9);e=0;for(let i=0;i<len;i++){o[i]=Math.tanh(o[i]*g+.05);e+=o[i]*o[i]}const k=.20*(load?1:.62)/Math.sqrt(e/len);for(let i=0;i<len;i++)o[i]*=k}
  return{out,len,rpm:120*ESR*nC/len}}
function fr(x){const v=Math.sin(x*12.9898)*43758.5453;return v-Math.floor(v)}
