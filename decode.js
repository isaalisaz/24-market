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
const need=c=>c.length==8?4:2; // الرقم القصير أسهل يطلع بالغلط، فنطلب تأكيد أكتر
const gray=im=>{const d=im.data,n=im.width*im.height,g=new Uint8Array(n);for(let i=0,o=0;i<n;i++,o+=4)g[i]=(d[o]*77+d[o+1]*150+d[o+2]*29)>>8;return g};
// خطوط قراءة بزاوية معينة على كل الصورة، حتى ينقرأ الباركود المايل والمقلوب والعمودي
function rays(g,w,h,deg,gap,vote){
  const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),R=(w*Math.abs(s)+h*Math.abs(c))/2,cx=(w-1)/2,cy=(h-1)/2,buf=new Uint8Array(2*Math.ceil(Math.hypot(w,h))+4),shp=new Uint8Array(buf.length);
  for(let k=0;k*gap/2<R;k++){const q=(k%2?1:-1)*Math.ceil(k/2)*gap,x0=cx-q*s,y0=cy+q*c;
    let t0=-1e9,t1=1e9;
    for(const [p,v,m] of [[x0,c,w-1.01],[y0,s,h-1.01]]){if(Math.abs(v)<1e-9){if(p<0||p>m)t1=-1e9;continue}const A=-p/v,B=(m-p)/v;t0=Math.max(t0,Math.min(A,B));t1=Math.min(t1,Math.max(A,B))}
    const n=Math.floor((t1-t0)*2);if(n<150)continue;
    for(let i=0;i<n;i++){const x=Math.max(0,x0+(t0+i/2)*c),y=Math.max(0,y0+(t0+i/2)*s),xi=x|0,yi=y|0,fx=x-xi,fy=y-yi,o=yi*w+xi;
      buf[i]=(g[o]*(1-fx)+g[o+1]*fx)*(1-fy)+(g[o+w]*(1-fx)+g[o+w+1]*fx)*fy}
    const b=buf.subarray(0,n);let r=line(b);if(!r){const e=[4,7,10][k%3];for(let i=0;i<n;i++){const z=b[i]*5-2*(b[i<e?0:i-e]+b[i+e<n?i+e:n-1]);shp[i]=z<0?0:z>255?255:z}r=line(shp.subarray(0,n))}if(r&&(vote[r]=(vote[r]||0)+1)>=need(r))return r}
  return null}
const ANG=[0,90,10,-10,80,100,20,-20,70,110,30,-30,60,120,40,-40,50,130];
function ean(im,from=0,n=ANG.length,gap=Math.max(6,Math.min(im.width,im.height)/40)){
  const g=gray(im),vote={};for(let i=0;i<n;i++){const c=rays(g,im.width,im.height,ANG[(from+i)%ANG.length],gap,vote);if(c)return c}return null}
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
// كل صورة من الكاميرا: الزوايا المستقيمة دايماً، ومعها جزء من الزوايا المايلة بالدور
async function frame(v){
  // بس الجزء الظاهر على الشاشة (4:3 من نص الصورة)، حتى ما ينقرأ منتج جنبه بالغلط
  const r=v.videoWidth/v.videoHeight*.75,cw=Math.min(1,1/r),ch=Math.min(1,r),im=grab(v,v.videoWidth,v.videoHeight,[(1-cw)/2,(1-ch)/2,cw,ch],1300);tick++;const c=await native(cv);if(c)return norm(c);
  const e=ean(im,0,4)||ean(im,4+tick%2*7,7);if(e)return norm(e);
  if(tick%4==0){const z=await zxing(im,tick%8==0);if(z)return norm(z)}return null}
async function photo(file){
  const b=await createImageBitmap(file,{imageOrientation:'from-image'});
  const c=await native(b);if(c)return norm(c);
  const crops=[[0,0,1,1],[.15,.15,.7,.7],[0,.25,1,.5],[.25,.3,.5,.4]];
  for(const m of [1600,1000,2400])for(const k of crops){const e=ean(grab(b,b.width,b.height,k,m));if(e)return norm(e)}
  for(const k of crops.slice(0,3)){const z=await zxing(grab(b,b.width,b.height,k,1200),true);if(z)return norm(z)}
  return null}
return{frame,photo,ean,warm:loadZ}})();
