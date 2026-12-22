// قارئ الباركود: يجرّب قارئ المتصفح، ثم قارئ EAN/UPC داخلي، ثم مكتبة ZXing.
window.Barcode=(()=>{
const L=['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'].map(s=>[...s].map(Number));
const G=L.map(a=>[...a].reverse());
const PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const near=(r,o,sets)=>{let s=r[o]+r[o+1]+r[o+2]+r[o+3],b=null,be=.62;
  for(const [k,T] of sets)for(let d=0;d<10;d++){let e=0;for(let j=0;j<4;j++)e+=Math.abs(r[o+j]*7/s-T[d][j]);if(e<be){be=e;b=[k,d]}}
  return b};
const sum=c=>{let s=0;for(let i=c.length-2,w=3;i>=0;i--,w=4-w)s+=c[i]*w;return (10-s%10)%10===+c[c.length-1]};
const ok=(r,o,n,m)=>{for(let j=0;j<n;j++)if(r[o+j]<m*.35||r[o+j]>m*1.9)return false;return true};
function runs(r){ // r يبدأ بشريط أسود عند الفهارس الزوجية
  for(let i=0;i+43<=r.length;i+=2){
    for(const [half,n,mod] of [[6,59,95],[4,43,67]]){
      if(i+n>r.length)continue;
      let t=0;for(let j=0;j<n;j++)t+=r[i+j];
      const m=t/mod;
      if(!ok(r,i,3,m)||!ok(r,i+3+half*4,5,m)||!ok(r,i+n-3,3,m))continue;
      if(i>0&&r[i-1]<m*3)continue;
      let par='',c='',bad=false;
      for(let d=0;d<half&&!bad;d++){const x=near(r,i+3+d*4,half==6?[['L',L],['G',G]]:[['L',L]]);x?(par+=x[0],c+=x[1]):bad=true}
      for(let d=0;d<half&&!bad;d++){const x=near(r,i+8+half*4+d*4,[['L',L]]);x?c+=x[1]:bad=true}
      if(bad)continue;
      if(half==6){const f=PAR.indexOf(par);if(f<0)continue;c=f+c}
      if(sum(c))return c;
    }}
  return null}
function line(g){ // عتبة محلية ثم أطوال الأشرطة
  const n=g.length,w=Math.max(12,n>>4),P=new Float64Array(n+1);
  for(let i=0;i<n;i++)P[i+1]=P[i]+g[i];
  let mn=255,mx=0;for(const v of g){if(v<mn)mn=v;if(v>mx)mx=v}
  if(mx-mn<40)return null;
  const out=[];let cur=false,len=0;
  for(let i=0;i<n;i++){const a=Math.max(0,i-w),b=Math.min(n,i+w+1),b1=g[i]<(P[b]-P[a])/(b-a)-(mx-mn)*.04;
    if(b1===cur)len++;else{out.push(len);cur=b1;len=1}}
  out.push(len);if(!cur){}else out.push(0);
  const f=out.slice(1);const a=runs(f);if(a)return a;
  // معكوس: نبدأ أيضاً بشريط أسود
  const rv=[...f].reverse();return runs(rv.slice(1))}
function ean(im){
  const {width:w,height:h,data:d}=im,vote={};
  const scan=(n,at)=>{const g=new Uint8Array(n);for(let i=0;i<n;i++){const o=at(i);g[i]=(d[o]*77+d[o+1]*150+d[o+2]*29)>>8}
    const c=line(g);if(c&&(vote[c]=(vote[c]||0)+1)>=2)return c};
  const N=36;
  for(let k=0;k<N;k++){const q=.5+(k%2?1:-1)*Math.ceil(k/2)/(N+1);
    for(const s of [0,.12,-.12]){const y0=q*h;const c=scan(w,i=>{let y=Math.round(y0+(i-w/2)*s);y=y<0?0:y>=h?h-1:y;return(y*w+i)*4});if(c)return c}
    const x=Math.round(q*(w-1)),c=scan(h,i=>(i*w+x)*4);if(c)return c}
  return null}
let nat;const native=async src=>{
  if(nat===undefined){nat=null;try{if('BarcodeDetector'in self){const f=await BarcodeDetector.getSupportedFormats();const want=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','codabar','qr_code'].filter(x=>f.includes(x));if(want.length)nat=new BarcodeDetector({formats:want})}}catch{}}
  if(!nat)return null;try{const r=await nat.detect(src);return r[0]?.rawValue||null}catch{return null}};
let zx;const loadZ=()=>zx??=new Promise(r=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';s.onload=()=>r(window.ZXing||null);s.onerror=()=>r(null);document.head.append(s)});
async function zxing(im,hard){const Z=await loadZ();if(!Z)return null;
  try{const n=im.width*im.height,l=new Uint8ClampedArray(n),d=im.data;for(let i=0;i<n;i++)l[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;
    const rd=new Z.MultiFormatReader(),src=new Z.RGBLuminanceSource(l,im.width,im.height);
    return rd.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src)),hard?new Map([[Z.DecodeHintType.TRY_HARDER,true]]):new Map()).getText()}catch{return null}}
const norm=c=>{c=String(c).trim();return /^0\d{12}$/.test(c)?c.slice(1):c};
const cv=document.createElement('canvas');
function grab(src,sw,sh,crop,max){const [x,y,w,h]=crop,k=Math.min(1,max/Math.max(w*sw,h*sh));
  cv.width=Math.max(1,Math.round(w*sw*k));cv.height=Math.max(1,Math.round(h*sh*k));
  const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(src,x*sw,y*sh,w*sw,h*sh,0,0,cv.width,cv.height);
  return c.getImageData(0,0,cv.width,cv.height)}
let tick=0;
async function frame(v){const c=await native(v);if(c)return norm(c);
  const im=grab(v,v.videoWidth,v.videoHeight,[.04,.2,.92,.6],1100);
  const e=ean(im);if(e)return norm(e);
  if(++tick%3==0){const z=await zxing(im,false);if(z)return norm(z)}return null}
async function photo(file){
  const b=await createImageBitmap(file,{imageOrientation:'from-image'});
  const c=await native(b);if(c)return norm(c);
  const crops=[[0,0,1,1],[.15,.15,.7,.7],[0,.25,1,.5],[.25,.3,.5,.4]];
  for(const m of [1600,1000,2400])for(const k of crops){const e=ean(grab(b,b.width,b.height,k,m));if(e)return norm(e)}
  for(const k of crops.slice(0,3)){const z=await zxing(grab(b,b.width,b.height,k,1200),true);if(z)return norm(z)}
  return null}
// رمز QR لمحفظة: يقرأ محتواه من صورة، ويرسمه من جديد بنفس المحتوى
async function qr(file){const Z=await loadZ(),b=await createImageBitmap(file,{imageOrientation:'from-image'});if(!Z)return null;
  const H=new Map([[Z.DecodeHintType.TRY_HARDER,true],[Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.QR_CODE]]]);
  for(const m of [1200,800,2000])for(const k of [[0,0,1,1],[0,.1,1,.5],[0,.3,1,.5],[0,.5,1,.5],[.15,.15,.7,.7]])for(const B of [Z.HybridBinarizer,Z.GlobalHistogramBinarizer])
    try{const im=grab(b,b.width,b.height,k,m),n=im.width*im.height,l=new Uint8ClampedArray(n),d=im.data;for(let i=0;i<n;i++)l[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;
      return new Z.MultiFormatReader().decode(new Z.BinaryBitmap(new B(new Z.RGBLuminanceSource(l,im.width,im.height))),H).getText()}catch{}
  return null}
async function drawQr(t){const Z=await loadZ();if(!Z)return'';const m=Z.QRCodeEncoder.encode(t,Z.QRCodeDecoderErrorCorrectionLevel.M,new Map([[Z.EncodeHintType.CHARACTER_SET,'UTF-8']])).getMatrix(),n=m.getWidth();let p='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m.get(x,y)===1)p+=`M${x+4} ${y+4}h1v1h-1z`;
  return`<svg viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges" role="img" aria-label="رمز الدفع"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#000"/></svg>`}
return{frame,photo,ean,qr,drawQr,warm:loadZ}})();
