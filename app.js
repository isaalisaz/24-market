{
const SHOP=Object.assign({id:'24-market',full:'تونتي فور اورز ماركت',by:''},window.SHOP);
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ic=n=>`<svg class="i"><use href="#${n}"/></svg>`;
const num=s=>{s=String(s??'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776).replace(/٫/g,'.').replace(/[٬\s]/g,'');
  if(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,'');s=s.replace(',','.');return /^-?(\d+\.?\d*|\.\d+)$/.test(s)?+s:NaN};
const digits=s=>String(s??'').trim().replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776);
const r6=x=>Math.round(x*1e6)/1e6,uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ls={g(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},s(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const day=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const noon=s=>{const[a,b,c]=s.split('-');return new Date(a,b-1,c,12).getTime()};
const back=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-n);return day(d)};
const CUR=[['€','يورو',2],['د.ع','دينار عراقي',0],['ل.س','ليرة سورية',2],['ل.ت','ليرة تركية',2],['$','دولار',2],['£','جنيه',2],['kr','كرون',2]];

let db=null,dl=null,mode='load';           // load | live | off
let S={cur:'€',dec:2,low:5},setDoc=false,P=new Map(),C=new Map(),F=new Map(),live=new Map(),old=new Map(),ready={p:0,d:0};
let dev=ls.g('24dev');if(!dev){dev=uid();ls.s('24dev',dev)}
let tab='home',cart=ls.g('24cart')||[],buy=ls.g('24buy')||{sup:'',i:[]},flt='all',sec='all',payF='all',per='day',form=null,pay='cash',more={stock:60,inv:30};
const LIVE0=back(31);
const isCard=m=>m!=='cash'&&m!=='debt';
// طرق البيع: السعر والكمية دايماً بنفس الوحدة
const U={pc:{n:'قطعة'},kg:{n:'كيلو',s:'غرام',quick:[[.25,'ربع'],[.5,'نص'],[.75,'3 أرباع'],[1,'كيلو'],[2,'2 كيلو']]},g:{n:'غرام',quick:[[50,'50'],[100,'100'],[250,'250'],[500,'500']]},l:{n:'لتر',s:'مل',quick:[[.25,'ربع'],[.5,'نص'],[1,'لتر'],[2,'2 لتر']]},ml:{n:'مل',quick:[[50,'50'],[100,'100'],[250,'250'],[500,'500']]}};
const un=u=>U[u]||U.pc,loose=p=>!!p&&!!p.u&&p.u!=='pc'&&!!U[p.u];
const per1=n=>n==='لتر'?'للتر':'لل'+n;
const nm=p=>p.n+(p.w&&!loose(p)?' '+p.w:'');
const r2=x=>Math.round((x+Number.EPSILON*Math.sign(x))*100)/100;

const money=(x,c=true)=>{const v=Math.abs(x)<1e-9?0:x;return new Intl.NumberFormat('en-US',{minimumFractionDigits:S.dec&&!Number.isInteger(+v.toFixed(S.dec))?S.dec:0,maximumFractionDigits:S.dec}).format(v)+(c?' '+S.cur:'')};
const qty=x=>new Intl.NumberFormat('en-US',{maximumFractionDigits:3}).format(x);
const uq=(q,u)=>{const z=U[u]||U.pc,a=Math.abs(q);if(u==='pc'||!U[u])return qty(q);if(z.s&&a>0&&a<1)return qty(Math.round(q*1000))+' '+z.s;return qty(q)+' '+z.n};
const M=x=>`<span class="num">${esc(money(x))}</span>`;
const dt=t=>new Intl.DateTimeFormat('ar-u-nu-latn',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(t);

// ---------- الحفظ ----------
const Q={},own={};
const queue=(k,f)=>Q[k]=(Q[k]||Promise.resolve()).catch(()=>{}).then(f);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const again=async f=>{try{return await f()}catch(e){if(e?.code!=='unavailable'&&e?.code!=='resource_exhausted')throw e;await wait(500+Math.random()*700);return f()}};
const need=()=>{if(mode==='live')return true;toast(mode==='load'?'لحظة، البيانات بعدها تتحمّل':'الحفظ غير متاح. افتح الرابط من Chrome بنافذة عادية');return false};
const failed=e=>{console.error(e);toast(e?.code==='quota_exceeded'?'مساحة التخزين امتلأت، ما انحفظ':'ما انحفظ. جرّب مرة ثانية')};
const have=new Set();
async function log(kind,rec,d=day()){ // كل جهاز يكتب بمستنده اليومي، فما يصير تضارب
  let id=d+'-'+dev;while(JSON.stringify(live.get(id)||old.get(id)||'').length>150000)id+='x';
  const key=uid();await queue(id,()=>again(async()=>{const ref=db.doc('days/'+id);
    if(!have.has(id)){const s=await ref.get();if(!s.exists){await ref.set({d,s:{},p:{},x:{},[kind]:{[key]:rec}});have.add(id);return}have.add(id)}
    await ref.update({[kind]:{[key]:rec}})}));
  return id+'/'+key}
const cancel=(kind,ref)=>{const[id,key]=ref.split('/');return queue(id,()=>again(()=>db.doc('days/'+id).update({[kind]:{[key]:{v:1}}}))).then(()=>{const o=old.get(id);if(o)old.set(id,{...o,[kind]:{...o[kind],[key]:{...o[kind][key],v:1}}})})};
const stock=p=>r6(Object.values(p.q||{}).reduce((a,b)=>a+(+b||0),0));
const move=(pid,delta,patch={})=>queue('p'+pid,()=>again(async()=>{const p=P.get(pid);if(!p)return;
  const cur=own[pid]??p.q?.[dev]??0,v=r6(cur+delta);await db.doc('products/'+pid).update({...patch,q:{[dev]:v}});own[pid]=v}));
async function moves(list){const r=await Promise.allSettled(list.map(([i,d,x])=>move(i,d,x)));if(r.some(x=>x.status==='rejected'))toast('انحفظت الفاتورة، بس كمية صنف ما تحدّثت. راجع المخزون')}

// ديون الزبائن: كل جهاز يحفظ مجموعه لحاله، والرصيد مجموعهم
const debt=c=>r6(Object.values(c.b||{}).reduce((a,b)=>a+(+b||0),0)),ownC={};
const owe=(id,delta)=>queue('c'+id,()=>again(async()=>{const c=C.get(id);if(!c)return;const v=r6((ownC[id]??c.b?.[dev]??0)+delta);await db.doc('customers/'+id).update({b:{[dev]:v}});ownC[id]=v}));
const patch=(kind,ref,o)=>{const[id,key]=ref.split('/');return queue(id,()=>again(()=>db.doc('days/'+id).update({[kind]:{[key]:o}})))};
const custs=()=>[...C.values()].sort((a,b)=>debt(b)-debt(a)||a.n.localeCompare(b.n,'ar'));

// ---------- الحساب ----------
const recs=(kind,a,b)=>{const o=[];for(const m of [live,old])for(const[id,x]of m){if(m===old&&live.has(id))continue;if(x.d>=a&&x.d<=b)for(const k in x[kind]||{}){const r=x[kind][k];if(r&&!r.v)o.push({...r,ref:id+'/'+k,D:x.d})}}return o.sort((x,y)=>y.t-x.t)};
const sTot=s=>r2(s.i.reduce((a,l)=>a+l.q*l.p,0)-(s.d||0)),sCost=s=>r6(s.i.reduce((a,l)=>a+l.q*l.k,0));
function agg(a,b){const s=recs('s',a,b),x=recs('x',a,b);const rev=s.reduce((n,z)=>n+sTot(z),0),cost=s.reduce((n,z)=>n+sCost(z),0),exp=x.filter(z=>!z.w).reduce((n,z)=>n+z.a,0),waste=x.filter(z=>z.w).reduce((n,z)=>n+z.a,0);
  return{s,x,n:s.filter(z=>!z.r).length,rev,cost,exp,waste,gross:rev-cost,net:rev-cost-exp-waste}}
const prods=()=>[...P.values()].sort((a,b)=>a.n.localeCompare(b.n,'ar'));
const match=(p,q)=>{q=digits(q).toLowerCase();return !q||nm(p).toLowerCase().includes(q)||String(p.b||'').includes(q)||(p.c||'').toLowerCase().includes(q)};
const byCode=c=>{c=digits(c);return[...P.values()].find(p=>p.b&&(p.b===c||p.b.replace(/^0+/,'')===c.replace(/^0+/,'')&&c.length>7))};
const nextNo=()=>{const u=new Set([...P.values()].map(p=>p.b));let n=101;while(u.has(String(n)))n++;return String(n)};
const secs=()=>{const l=S.cats||CATALOG.map(c=>c[0]);return[...l,...[...new Set([...P.values()].map(p=>p.c).filter(Boolean))].filter(c=>!l.includes(c))]};
const NOSEC='بدون قسم',secOf=p=>p.c||NOSEC,inSec=p=>sec==='all'||secOf(p)===sec;
function secBar(id,all){const c={};for(const p of P.values())c[secOf(p)]=(c[secOf(p)]||0)+1;const l=[...secs().filter(n=>all||c[n]),...(c[NOSEC]?[NOSEC]:[])];if(sec!=='all'&&!l.includes(sec))sec='all';
  const e=$(id),h=`<button class="${sec==='all'?'on':''}" data-a="sec" data-v="all">كل الأقسام</button>`+l.map(n=>`<button class="${sec===n?'on':''}" data-a="sec" data-v="${esc(n)}">${esc(n)}${c[n]?` (${c[n]})`:''}</button>`).join('');if(e._h!==h){const x=e.scrollLeft;e.innerHTML=h;e._h=h;e.scrollLeft=x}}
let sold={};const popular=()=>{sold={};for(const s of recs('s',back(30),day()))if(!s.r)for(const l of s.i)sold[l.i]=(sold[l.i]||0)+1};

// ---------- صور المنتجات ----------
const OKP=/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/,urls=new Map();
const pic=id=>{const d=F.get(id);if(!OKP.test(d||''))return'';const u=urls.get(id);if(u?.d===d)return u.u;if(u)URL.revokeObjectURL(u.u);
  const[h,b]=d.split(','),x=atob(b),a=new Uint8Array(x.length);for(let i=0;i<x.length;i++)a[i]=x.charCodeAt(i);const v=URL.createObjectURL(new Blob([a],{type:h.slice(5,-7)}));urls.set(id,{d,u:v});return v};
function shrink(src,w,h){const c=document.createElement('canvas'),m=Math.min(w,h);c.width=c.height=Math.min(280,m);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(src,(w-m)/2,(h-m)/2,m,m,0,0,c.width,c.height);return c.toDataURL('image/webp',.68)}
const setPic=d=>{if(form?.type!=='prod')return;form.ph=d;const u=d===undefined?pic(form.id):d||'';$('f-ph').innerHTML=u?`<img src="${u}" alt="صورة المنتج">`:ic('cam');$('f-phx').hidden=!u};
let ps=null;async function shoot(){try{ps=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:1280}}})}catch{toast('الكاميرا غير متاحة. اختار صورة من المعرض');return}
  $('ph').showModal();$('ph-v').srcObject=ps;$('ph-v').play().catch(()=>{})}
const shootEnd=()=>{ps?.getTracks().forEach(t=>t.stop());ps=null;$('ph-v').srcObject=null};$('ph').addEventListener('close',shootEnd);

// ---------- الرسم ----------
const qb=p=>{const s=stock(p);return`<span class="q ${loose(p)?'u':'num'} ${s<=0?'no':s<=p.l?'lo':''}">${uq(s,p.u)}</span>`};
const invoice=s=>`<li><button class="it" data-a="inv" data-v="${esc(s.ref)}"><span class="grow"><b>${esc(s.i.map(l=>l.n).slice(0,2).join('، '))}${s.i.length>2?` و${s.i.length-2} غيرها`:''}</b><span class="dim sm">${s.r?'<span class="bad">إرجاع</span>، ':s.rt?'رجع منها، ':''}${dt(s.t)}، ${esc(how(s))}</span></span><b>${M(sTot(s))}</b></button></li>`;
const cashOf=z=>z.m==='cash'?sTot(z):z.m==='debt'?z.pd||0:0;
function till(f){const s=f('s'),c=f('c'),sum=(l,g)=>r6(l.reduce((n,z)=>n+g(z),0));return{cash:sum(s,cashOf),card:sum(s,z=>isCard(z.m)?sTot(z):0),debt:sum(s,z=>z.m==='debt'?sTot(z)-(z.pd||0):0),paid:sum(c.filter(z=>z.a>0&&(z.m||'cash')==='cash'),z=>z.a),paidc:sum(c.filter(z=>z.a>0&&(z.m||'cash')!=='cash'),z=>z.a),exp:sum(f('x').filter(z=>!z.w),z=>z.a)}}
const how=s=>s.m==='debt'?'دين على '+(C.get(s.c)?.n||s.cn||'زبون'):isCard(s.m)?'بطاقة':'نقد';
const pt=(a,r)=>[160+r*Math.sin(a),160-r*Math.cos(a)].map(v=>v.toFixed(1)).join(' ');
function drawDial(s){const h=Array(24).fill(0);for(const z of s)h[new Date(z.t).getHours()]+=sTot(z);const mx=Math.max(...h,1e-9),now=new Date().getHours();let o='';
  for(let i=0;i<24;i++){const a=(i+.5)*Math.PI/12,t=i<12?i/12:(24-i)/12,c=`color-mix(in oklab,var(--d1,#ff4fa3),var(--d2,#3fd0ee) ${Math.round(t*100)}%)`;
    o+=`<path d="M${pt(a,98)}L${pt(a,138)}" stroke="#ffffff1f" stroke-width="13" stroke-linecap="round"/>`;
    if(h[i]>0)o+=`<path d="M${pt(a,98)}L${pt(a,100+38*h[i]/mx)}" style="stroke:${c}" stroke-width="13" stroke-linecap="round"/>`;
    if(i===now)o+=`<circle cx="${pt(a,84).split(' ')[0]}" cy="${pt(a,84).split(' ')[1]}" r="4" fill="#fff"/>`}
  for(const[i,x,y]of[[0,160,11],[6,312,165],[12,160,318],[18,8,165]])o+=`<text x="${x}" y="${y}" fill="#cfd1f5" font-size="13" text-anchor="middle">${i}</text>`;
  $('dial').innerHTML=o}
const draw={
home(){const a=agg(day(),day());drawDial(a.s);$('h-rev').textContent=money(a.rev);$('h-net').textContent=money(a.net,false);$('h-cnt').textContent=a.n;$('h-debt').textContent=money(custs().reduce((n,c)=>n+Math.max(0,debt(c)),0));$('h-exp').textContent=money(a.exp+a.waste,false);
  $('h-date').textContent=new Intl.DateTimeFormat('ar-u-nu-latn',{weekday:'long',day:'numeric',month:'long'}).format(Date.now());
  $('h-setup').innerHTML=mode==='load'?'<p class="dim" style="padding-top:22px">جاري تحميل البيانات…</p>':mode==='slow'?'<p class="bad" style="padding-top:22px">ما قدرنا نوصل للبيانات لحد الآن. تأكد من الإنترنت، ونكمل لوحدنا أول ما يرجع.</p>':mode==='off'?'<div class="empty" style="margin-top:22px"><h2>الحفظ غير متاح هنا</h2><p class="dim">المتصفح مانع التخزين. افتح الرابط من Chrome بنافذة عادية، مو متخفية.</p></div>':
   !setDoc?`<div class="empty" style="margin-top:22px"><h2>بأي عملة تبيع؟</h2><div class="chips" style="flex-wrap:wrap;justify-content:center">${CUR.map((c,i)=>`<button data-a="cur" data-v="${i}">${c[1]} ${c[0]}</button>`).join('')}</div></div>`:'';
  if(window.Cloud&&mode==='live'){const k=Cloud.kind(),bad=k==='drive'||k==='other'?Cloud.failed():true;
   if(!setDoc)$('h-setup').querySelector('.empty')?.insertAdjacentHTML('beforeend','<button class="b s" data-a="clopen">عندي نسخة سابقة، استرجعها</button>');
   else if(bad)$('h-setup').innerHTML=`<div class="empty" style="margin-top:22px"><h2>${!k?'احمِ بياناتك من الضياع':k==='local'?'النسخة على الموبايل، مو على Google Drive':'النسخة التلقائية توقفت'}</h2><p class="dim">${k&&k!=='local'?'تأكد من الإنترنت، أو اربط Google Drive من جديد.':'اربط التطبيق بـ Google Drive على إيميلك، وتنحفظ نسخة لوحدها بعد كل شغل.'}</p><button class="b" data-a="cloud">ربط بالإيميل</button></div>`}
  const lb=ls.g('24bak')||0;if(!window.Cloud&&mode==='live'&&setDoc&&P.size&&Date.now()-lb>7*864e5)$('h-setup').innerHTML=`<div class="empty" style="margin-top:22px"><h2>${lb?'مر أسبوع بدون نسخة احتياطية':'احفظ نسخة احتياطية'}</h2><p class="dim">البيانات على هذا الجهاز فقط.</p><button class="b" data-a="bksave">تنزيل نسخة</button></div>`;
  licNow();$('h-lic').innerHTML=LS&&LS.state!=='active'?`<button class="licb ${LS.state==='trial'?'':'x'}" data-a="lic"><span>${licText()}</span><b>تفعيل</b></button>`:'';
  const low=prods().filter(p=>stock(p)<=p.l).sort((x,y)=>stock(x)-stock(y));
  $('h-low').innerHTML=low.length?`<ul class="list">${low.slice(0,6).map(p=>`<li><button class="it" data-a="tobuy" data-v="${p.id}"><span class="grow"><b>${esc(nm(p))}</b><span class="dim sm">${stock(p)<=0?'خلص':'قرّب يخلص'}، اضغط لإضافته للمشتريات</span></span>${qb(p)}</button></li>`).join('')}</ul>${low.length>6?`<button class="b s w" data-a="golow">عرض الكل (${low.length})</button>`:''}`:`<p class="dim">${P.size?'كل البضاعة كافية.':'بعد ما ضفت منتجات. ابدأ بزر إضافة منتج.'}</p>`;
  const l=recs('s',LIVE0,day()).slice(0,6);$('h-last').innerHTML=l.length?`<ul class="list">${l.map(invoice).join('')}</ul>`:'<p class="dim">أول عملية بيع راح تظهر هنا.</p>'},
sell(){secBar('s-sec',!P.size);const q=$('s-q').value,l=prods().filter(p=>match(p,q)&&(q||inSec(p))).sort((a,b)=>(sold[b.id]||0)-(sold[a.id]||0)),n=Object.fromEntries(cart.map(c=>[c.i,c.q]));
  $('s-list').innerHTML=l.slice(0,60).map(p=>`<button class="tile" data-a="add" data-v="${p.id}">${pic(p.id)?`<img src="${pic(p.id)}" alt="">`:''}<b>${esc(nm(p))}</b><span><span class="p">${M(p.p)}</span>${loose(p)?`<span class="sm dim"> / ${un(p.u).n}</span>`:''}<br><span class="sm ${stock(p)<=0?'bad':'dim'}">${stock(p)<=0?'خلص':'باقي '+uq(stock(p),p.u)}</span></span>${n[p.id]?`<span class="n ${loose(p)?'w':'num'}">${uq(n[p.id],p.u)}</span>`:''}</button>`).join('')||`<div class="empty" style="grid-column:1/-1"><h2>${P.size?'ما لقينا هذا المنتج':'ضيف أول منتج حتى تبيع'}</h2><button class="b" data-a="newp">${ic('plus')}إضافة منتج</button></div>`;
  const c=cart.reduce((a,l)=>a+(loose(l)?1:l.q),0);$('s-bar').hidden=!cart.length;$('t-sell').classList.toggle('has',!!cart.length);$('s-bar').innerHTML=`<span>السلة (${qty(c)})</span><span class="num">${esc(money(cTot()))}</span>`},
stock(){const all=prods(),q=$('k-q').value;let cap=0,sale=0;for(const p of all){const s=Math.max(0,stock(p));cap+=s*p.k;sale+=s*p.p}
  $('k-cap').textContent=money(cap,false);$('k-sale').textContent=money(sale,false);$('k-gain').textContent=money(sale-cap,false);
  const T={all:()=>true,in:p=>stock(p)>0,low:p=>stock(p)>0&&stock(p)<=p.l,out:p=>stock(p)<=0};
  $('k-f').innerHTML=[['all','الكل'],['in','موجود'],['low','قرّب يخلص'],['out','خلصان']].map(([k,n])=>`<button class="${flt===k?'on':''}" data-a="flt" data-v="${k}">${n} (${all.filter(T[k]).length})</button>`).join('');
  secBar('k-sec',true);const ord=Object.fromEntries(secs().map((n,i)=>[n,i])),l=all.filter(p=>T[flt](p)&&match(p,q)&&(q||inSec(p))),grp=sec==='all'&&!q;if(grp)l.sort((a,b)=>(ord[a.c]??999)-(ord[b.c]??999));let last=null;
  $('k-list').innerHTML=l.slice(0,more.stock).map(p=>`${grp&&secOf(p)!==last?`<li class="gh">${esc(last=secOf(p))}</li>`:''}<li><button class="it" data-a="edit" data-v="${p.id}">${pic(p.id)?`<img class="th" src="${pic(p.id)}" alt="">`:`<span class="th">${ic('box')}</span>`}<span class="grow"><b>${esc(nm(p))}</b><span class="dim sm"><span class="num">${esc(p.b)}</span>، رأس المال ${M(p.k)}${loose(p)?' '+per1(un(p.u).n):''}</span></span><span style="text-align:end"><b>${M(p.p)}</b><span class="sm ${p.p<p.k?'bad':'good'}">ربح ${M(p.p-p.k)}</span></span>${qb(p)}</button></li>`).join('')+(l.length>more.stock?`<li><button class="b s w" data-a="more" data-v="stock">عرض المزيد</button></li>`:'')||`<li class="empty" style="margin-top:14px"><h2>${sec!=='all'?'ما في منتجات بقسم '+esc(sec):all.length?'ما في منتجات هنا':'المخزون فاضي'}</h2>${all.length&&sec==='all'?'':`<button class="b" data-a="newp">${ic('plus')}إضافة منتج</button>`}</li>`},
buy(){lines();const h=recs('p',LIVE0,day());$('b-hist').innerHTML=h.slice(0,40).map(s=>`<li><button class="it" data-a="pinv" data-v="${esc(s.ref)}"><span class="grow"><b>${esc(s.sup||s.i.map(l=>l.n).slice(0,2).join('، '))}</b><span class="dim sm">${dt(s.t)}، ${s.i.length} صنف</span></span><b>${M(s.i.reduce((a,l)=>a+l.q*l.k,0))}</b></button></li>`).join('')||'<li class="dim">ما في مشتريات بعد.</li>'},
rep(){const[a,b]=range();$('r-per').innerHTML=[['day','اليوم'],['yes','أمس'],['week','7 أيام'],['month','هذا الشهر'],['last','الشهر الماضي'],['year','هذه السنة'],['cus','تاريخ محدد']].map(([k,n])=>`<button class="${per===k?'on':''}" data-a="per" data-v="${k}">${n}</button>`).join('');
  $('r-cus').hidden=per!=='cus';const g=agg(a,b);$('r-lab').textContent=g.net<0?'صافي الخسارة':'صافي الربح';$('r-net').textContent=money(g.net);
  $('r-sub').textContent=busy?'جاري تحميل الفترة…':g.rev?`${g.n} فاتورة، والصافي ${Math.round(g.net/g.rev*100)}% من المبيعات`:'ما في مبيعات بهاي الفترة';
  const mx=Math.max(g.rev,g.cost,g.exp,g.waste,Math.abs(g.net),1e-9);
  $('r-pnl').innerHTML=[['المبيعات',g.rev,''],['رأس مال البضاعة المباعة',-g.cost,'m'],['الربح قبل المصاريف',g.gross,'g'],['المصاريف',-g.exp,'m'],['بضاعة تالفة',-g.waste,'m'],[g.net<0?'صافي الخسارة':'صافي الربح',g.net,'z']].map(([n,v,c])=>`<div class="r ${c}"><span>${n}</span>${M(v)}<span class="t"><i style="width:${Math.abs(v)/mx*100}%"></i></span></div>`).join('');
  const pb=recs('p',a,b).reduce((n,s)=>n+s.i.reduce((x,l)=>x+l.q*l.k,0),0);$('r-buy').innerHTML=`مشتريات الفترة ${M(pb)}. هي بضاعة بالمخزون، وتنحسب من الربح لما تنباع.`;
  const w=till(k=>recs(k,a,b));$('r-pay').innerHTML=[['مبيعات نقد',w.cash],['مبيعات بطاقة',w.card],['مبيعات بالدين',w.debt],['ديون انسددت',r6(w.paid+w.paidc)]].map(([n,v])=>`<div class="ln" style="gap:2px"><span class="dim sm">${n}</span><b style="font-size:19px">${M(v)}</b></div>`).join('');
  days(g,a,b);const t={};for(const s of g.s){const sub=s.i.reduce((n,l)=>n+l.q*l.p,0)||1;for(const l of s.i){const z=t[l.i]??={n:l.n,u:l.u,q:0,g:0};z.q+=l.q;z.g+=l.q*l.p*(1-(s.d||0)/sub)-l.q*l.k}}
  $('r-top').innerHTML=Object.values(t).sort((x,y)=>y.g-x.g).slice(0,8).map(z=>`<li class="it"><span class="grow"><b>${esc(z.n)}</b><span class="dim sm">انباع ${uq(z.q,z.u)}</span></span><b class="${z.g<0?'bad':''}">${M(z.g)}</b></li>`).join('')||'<li class="dim">ما في بيانات.</li>';
  $('r-exp').innerHTML=g.x.slice(0,60).map(x=>`<li class="it"><span class="grow"><b>${esc(x.n)}</b><span class="dim sm">${x.w?'تالف، ':''}<span class="num">${esc(x.D)}</span></span></span><b>${M(x.a)}</b><button class="xb" data-a="delx" data-v="${esc(x.ref)}" aria-label="حذف">${ic('x')}</button></li>`).join('')||'<li class="dim">سجّل الإيجار والكهرباء والرواتب هنا حتى يطلع الربح الحقيقي.</li>';
  const iv=g.s.filter(z=>payF==='all'||(payF==='card'?isCard(z.m):z.m===payF));$('r-pf').innerHTML=[['all','الكل'],['cash','نقد'],['card','بطاقة'],['debt','دين']].map(([k,n])=>`<button class="${payF===k?'on':''}" data-a="payf" data-v="${k}">${n}</button>`).join('');
  $('r-inv').innerHTML=iv.slice(0,more.inv).map(invoice).join('')+(iv.length>more.inv?'<li><button class="b s w" data-a="more" data-v="inv">عرض المزيد</button></li>':'')||'<li class="dim">ما في فواتير.</li>'},
debt(){const q=digits($('d-q').value).toLowerCase(),all=custs(),l=all.filter(c=>!q||c.n.toLowerCase().includes(q)||String(c.ph||'').includes(q)),T=all.reduce((n,c)=>n+Math.max(0,debt(c)),0);
  $('d-tot').textContent=money(T);$('d-sub').textContent=`على ${all.filter(c=>debt(c)>0).length} زبون`;
  $('d-list').innerHTML=l.slice(0,200).map(c=>{const b=debt(c),o=c.lim>0&&b>c.lim;return`<li><button class="it" data-a="cust" data-v="${c.id}"><span class="grow"><b>${esc(c.n)}</b><span class="sm ${o?'bad':'dim'}">${o?`تجاوز السقف ${esc(money(c.lim))}`:b<0?'له عندك رصيد':b?'عليه دين':'حسابه صافي'}</span></span><b class="${b>0?'bad':''}">${M(Math.abs(b))}</b></button></li>`}).join('')||`<li class="empty" style="margin-top:14px"><h2>${all.length?'ما لقينا هذا الزبون':'دفتر الديون فاضي'}</h2><p class="dim">ضيف زبون، أو اختار "دين" وقت البيع.</p></li>`}};
function days(g,a,b){const by={};for(const s of g.s){const z=by[s.D]??={r:0,n:0};z.r+=sTot(s);z.n+=sTot(s)-sCost(s)}for(const x of g.x)(by[x.D]??={r:0,n:0}).n-=x.a;
  let L=[];for(let t=noon(a);day(t)<=b&&L.length<800;){L.push(day(t));const d=new Date(t);d.setDate(d.getDate()+1);t=d.getTime()}
  let D=L.map(d=>({l:+d.slice(8),...(by[d]||{r:0,n:0})}));
  if(L.length>62){const m={};for(const d of L){const z=m[d.slice(0,7)]??={l:d.slice(2,7),r:0,n:0};z.r+=by[d]?.r||0;z.n+=by[d]?.n||0}D=Object.values(m)}
  $('r-dw').hidden=D.length<2;if(D.length<2)return;$('r-dw').querySelector('h2').textContent=L.length>62?'شهر بشهر':'يوم بيوم';
  const v=$('r-days'),W=v.clientWidth||340,H=190,mx=Math.max(...D.map(d=>d.r),...D.map(d=>d.n),1e-9),mn=Math.min(0,...D.map(d=>d.n)),y=q=>20+(H-46)*(mx-q)/(mx-mn),st=(W-8)/D.length,bw=Math.min(26,st*.7),ev=Math.ceil(D.length/(W/(L.length>62?52:30)));
  v.setAttribute('viewBox',`0 0 ${W} ${H}`);v.innerHTML=D.map((d,i)=>{const x=4+st*i+(st-bw)/2,n0=Math.min(y(0),y(d.n));return`<rect x="${x}" y="${y(d.r)}" width="${bw}" height="${Math.max(0,y(0)-y(d.r))}" rx="3" style="fill:light-dark(#b9bae0,#5558a5)"/><rect x="${x+bw*.2}" y="${n0}" width="${bw*.6}" height="${Math.abs(y(0)-y(d.n))}" rx="2" fill="#c4166f"/>${i%ev?'':`<text x="${x+bw/2}" y="${H-6}" text-anchor="middle" direction="ltr">${d.l}</text>`}`}).join('')+`<path d="M0 ${y(0)}H${W}" stroke="var(--line)"/><text x="2" y="13" direction="ltr">${esc(money(mx))}</text>`}
function range(){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),t=day();return{day:[t,t],yes:[back(1),back(1)],week:[back(6),t],month:[day(new Date(y,m,1,12)),t],last:[day(new Date(y,m-1,1,12)),day(new Date(y,m,0,12))],year:[day(new Date(y,0,1,12)),t],cus:[$('r-from').value||t,$('r-to').value||t]}[per]}
let busy=false,got=new Set();
async function loadOld(a,b){if(!a)[a,b]=range();if(!db||a>=LIVE0)return;const k=a+b;if(got.has(k))return;got.add(k);busy=true;if(tab==='rep')draw.rep();
  try{for(let t=noon(a);day(t)<=b&&day(t)<LIVE0;){const e=new Date(t);e.setDate(e.getDate()+60);const s=await again(()=>db.collection('days').where('d','>=',day(t)).where('d','<',day(e)).limit(1000).get());s.docs.forEach(d=>old.set(d.id,d.data()));t=e.getTime()}}catch(e){got.delete(k);console.error(e);toast('ما قدرنا نحمّل الفترة كاملة. جرّب مرة ثانية')}
  busy=false;if(tab==='rep')draw.rep()}
const NAV=[['home','home','الرئيسية'],['sell','cart','البيع'],['stock','box','المخزون'],['buy','truck','المشتريات'],['rep','chart','الأرباح']];
let raf;const redraw=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(tab==='buy'&&$('b-lines').contains(document.activeElement))return;draw[tab]()})};
function go(t){tab=t;for(const e of document.querySelectorAll('.tab'))e.classList.toggle('on',e.id==='t-'+t);$('nav').innerHTML=NAV.map(([k,i,n])=>`<button class="${k===t?'on':''}" data-a="go" data-v="${k}" ${k===t?'aria-current="page"':''}>${ic(i)}${n}</button>`).join('');if(t==='sell')popular();draw[t]();if(t==='rep')loadOld();scrollTo(0,0)}

// ---------- نوافذ ----------
let tt;function toast(m,undo){const e=$('toast');e.textContent=m;if(undo){const b=document.createElement('button');b.textContent='تراجع';b.onclick=()=>{hide();undo()};e.append(b)}try{e.hidePopover()}catch{}try{e.showPopover()}catch{}clearTimeout(tt);tt=setTimeout(hide,undo?7000:3200)}
const hide=()=>{try{$('toast').hidePopover()}catch{}};
function sheet(t,h){$('sh').innerHTML=`<div class="sh"><div class="row"><h2>${t}</h2><button class="xb" data-a="close" aria-label="إغلاق">${ic('x')}</button></div>${h}</div>`;if(!$('sh').open)$('sh').showModal()}
const close=()=>{form=null;$('sh').close()};$('sh').addEventListener('cancel',()=>form=null);
let yes=null;function ask(t,m,b,f){yes=f;$('cf').innerHTML=`<div class="sh"><h2>${esc(t)}</h2><p class="dim">${esc(m)}</p><div class="g2"><button class="b s" data-a="no">لا</button><button class="b" data-a="yes">${esc(b)}</button></div></div>`;$('cf').showModal()}
const fld=(id,l,v,x='')=>`<label>${l}<input id="${id}" value="${esc(v)}" autocomplete="off" ${x}></label>`,dec='inputmode="decimal" dir="ltr" style="text-align:right"';

function prodForm(id,init={},then){if(!need())return;const p=id?P.get(id):null,v={n:'',b:'',c:sec!=='all'&&sec!==NOSEC?sec:'',k:'',p:'',q:'',w:'',u:'pc',l:S.low,...(p?{...p,q:stock(p)}:{}),...init};if(!U[v.u])v.u='pc';form={type:'prod',id,then,q0:p?stock(p):0,u:v.u};
  sheet(p?'تعديل المنتج':'منتج جديد',`<form id="pf" class="sh" style="padding:0"><div class="row"><button type="button" class="php" id="f-ph" data-a="shoot" aria-label="تصوير المنتج"></button><div class="grow" style="display:grid;gap:8px"><button type="button" class="b i" data-a="shoot">تصوير المنتج</button><div class="row"><button type="button" class="b s grow" data-a="gal">من المعرض</button><button type="button" class="xb" data-a="phx" id="f-phx" aria-label="حذف الصورة" hidden>${ic('x')}</button></div></div></div>
  <label>القسم<select id="f-c"><option value="">${NOSEC}</option>${secs().map(c=>`<option ${c===v.c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><div id="f-sg" class="sg" hidden></div>
  ${fld('f-n','اسم المنتج',v.n)}
  <div><span class="sm dim">كيف ينباع؟</span><div class="chips" id="f-u">${Object.entries(U).map(([k,z])=>`<button type="button" class="${k===v.u?'on':''}" data-a="unit" data-v="${k}">${z.n}</button>`).join('')}</div></div>
  <div id="f-wb">${fld('f-w','وزن أو حجم القطعة (اختياري)',v.w,'placeholder="مثلاً 500 غرام"')}</div>
  <label>الباركود أو الرقم<span class="row"><input id="f-b" value="${esc(v.b)}" autocomplete="off" dir="ltr" style="text-align:right"><button type="button" class="b i" data-a="scanf" aria-label="سكان الباركود">${ic('scan')}</button></span></label>
  ${v.b?'':'<button type="button" class="b s" data-a="auto">ما عنده باركود؟ أعطه رقم</button>'}
  <div class="g2"><label><span id="f-kl"></span><input id="f-k" value="${esc(v.k)}" autocomplete="off" ${dec}></label><label><span id="f-pl"></span><input id="f-p" value="${esc(v.p)}" autocomplete="off" ${dec}></label></div><p class="sm" id="f-m"></p>
  <div class="g2"><label><span id="f-ql"></span><input id="f-q" value="${esc(v.q)}" autocomplete="off" ${dec}></label><label><span id="f-ll"></span><input id="f-l" value="${esc(v.l)}" autocomplete="off" ${dec}></label></div>
  <button class="b w">${p?'حفظ':'إضافة المنتج'}</button>${p?`<div class="g2"><button type="button" class="b s" data-a="waste">تسجيل تالف</button><button type="button" class="b d" data-a="delp">حذف المنتج</button></div>`:''}</form>`);setPic(undefined);unitUI();suggest();margin()}
function unitUI(){const u=form.u,n=un(u).n;for(const e of $('f-u').children)e.classList.toggle('on',e.dataset.v===u);$('f-wb').hidden=u!=='pc';$('f-kl').textContent='رأس المال '+per1(n);$('f-pl').textContent='سعر البيع '+per1(n);$('f-ql').textContent='الموجود عندك'+(u==='pc'?'':' بال'+n);$('f-ll').textContent='نبّهني إذا وصل'+(u==='pc'?'':' ('+n+')')}
function setUnit(u){const small=x=>x==='g'||x==='ml',a=$('f-l');if(small(u)!==small(form.u)&&num(a.value)===(small(form.u)?500:S.low))a.value=small(u)?500:S.low;form.u=u;unitUI();margin()}
function suggest(){const e=$('f-sg');if(!e)return;const c=CATALOG.find(x=>x[0]===$('f-c').value),h=new Set([...P.values()].map(p=>p.n)),l=!form.id&&c?c[1].split(',').map(x=>x.split(':')).filter(x=>!h.has(x[0])):[];e.hidden=!l.length||!!$('f-n').value.trim()&&!l.some(x=>x[0]===$('f-n').value.trim());
  e.innerHTML='<span class="sm dim">اختار من الأسماء الشائعة، أو اكتب الاسم:</span><div>'+l.map(([n,u='pc'])=>`<button type="button" class="${$('f-n').value===n?'on':''}" data-a="sugg" data-v="${esc(n)}" data-u="${u}">${esc(n)}</button>`).join('')+'</div>'}
const margin=()=>{const k=num($('f-k')?.value),p=num($('f-p')?.value),e=$('f-m');if(!e)return;e.className='sm '+(p<k?'bad':'good');e.textContent=k>=0&&p>0?(p<k?`تنتبه: تخسر ${money(k-p)} بكل ${un(form?.u).n}`:`تربح ${money(p-k)} بكل ${un(form?.u).n}، يعني ${Math.round((p-k)/p*100)}% من سعر البيع`):''};
const val=(id,min=0)=>{const v=num($(id).value);if(!(v>=min)){$(id).focus();return NaN}return v};
async function saveProd(){const f=form,n=$('f-n').value.trim();if(!n){$('f-n').focus();return toast('اكتب اسم المنتج')}
  const k=val('f-k'),p=val('f-p');if(isNaN(k)||isNaN(p))return toast('اكتب رأس المال وسعر البيع بالأرقام');
  const q=$('f-q').value.trim()===''?0:num($('f-q').value),l=$('f-l').value.trim()===''?0:num($('f-l').value);if(isNaN(q)||isNaN(l))return toast('الكمية لازم تكون رقم');
  const b=digits($('f-b').value)||nextNo(),dup=byCode(b);if(dup&&dup.id!==f.id)return toast(`هذا الرقم مستخدم للمنتج: ${dup.n}`);
  const d={n,b,c:$('f-c').value,k,p,l,u:f.u,w:f.u==='pc'?$('f-w').value.trim():''},btn=$('pf').querySelector('.b.w');btn.disabled=true;
  try{let id=f.id;if(id){await move(id,q!==f.q0?q-f.q0:0,d)}else{id=uid();const o={...d,q:{[dev]:q},t:Date.now()};await again(()=>db.doc('products/'+id).set(o));own[id]=q;if(!P.has(id))P.set(id,{...o,id})}
    if(f.ph!==undefined)await queue('f'+id,()=>again(()=>f.ph?db.doc('photos/'+id).set({d:f.ph}):db.doc('photos/'+id).delete()));
    if(form===f)close();toast(f.id?'انحفظ التعديل':`انضاف ${n}، رقمه ${b}`);redraw();f.then?.(P.get(id))}catch(e){btn.disabled=false;failed(e)}}

// ---------- البيع ----------
const cTot=()=>r2(cart.reduce((a,l)=>a+l.q*l.p,0));
const keep=()=>{ls.s('24cart',cart);ls.s('24buy',buy)};
function add(p){if(loose(p)){if($('scn').open)$('scn').close();navigator.vibrate?.(40);return weigh(p)}
  const l=cart.find(c=>c.i===p.id);l?l.q=r6(l.q+1):cart.push({i:p.id,n:nm(p),q:1,p:p.p});keep();if(tab==='sell')draw.sell();const q=l?l.q:1;if(q>stock(p))toast(`${nm(p)}: بالمخزون ${qty(stock(p))} بس`);else if($('scn').open)toast(`${nm(p)} × ${qty(q)}`);navigator.vibrate?.(40)}
// وزن: بالكيلو أو الغرام أو بالمبلغ. edit = رقم السطر بالسلة عند التعديل
function weigh(p,edit=null,kept=null){const z=un(p.u),l=edit===null?null:cart[edit],pr=l?l.p:p.p;form={type:'weigh',p,pr,edit,kept,q:l?l.q:0,sm:false};
  sheet(esc(p.n),`<p class="dim">${M(pr)} ${per1(z.n)}، باقي ${uq(stock(p),p.u)}</p><div class="qk">${z.quick.map(([q,n])=>`<button data-a="wq" data-v="${q}">${n}</button>`).join('')}</div>
  <div class="g2"><label><span id="w-l"></span><input id="w-w" ${dec} autocomplete="off" placeholder="0"></label><label>أو بالمبلغ (${esc(S.cur)})<input id="w-a" ${dec} autocomplete="off" placeholder="0"></label></div>
  ${z.s?`<div class="chips"><button class="on" data-a="wsm" data-v="">اكتب بال${z.n}</button><button data-a="wsm" data-v="1">اكتب بال${z.s}</button></div>`:''}
  <div class="tot"><span id="w-t"></span><span class="num" id="w-s"></span></div><button class="b w" data-a="weighok" style="min-height:58px;font-size:18px">${l?'حفظ':'أضف للسلة'}</button>${l?'<button class="b s w" data-a="weighno">رجوع للسلة</button>':''}`);weighUI('w-w');weighUI('w-a')}
const r9=x=>Math.round(x*1e9)/1e9;
function weighUI(skip){const f=form,z=un(f.p.u);$('w-l').textContent='الوزن بال'.replace('الوزن',f.p.u==='l'||f.p.u==='ml'?'الكمية':'الوزن')+(f.sm?z.s:z.n);if(skip!=='w-w')$('w-w').value=f.q?r6(Math.round(f.q*(f.sm?1000:1)*1000)/1000):'';if(skip!=='w-a')$('w-a').value=f.q?r2(f.q*f.pr):'';
  $('w-t').textContent=f.q?uq(f.q,f.p.u):'اختار الوزن';$('w-s').textContent=money(f.q*f.pr)}
function weighIn(id){const f=form,v=num($(id).value);f.q=!(v>0)?0:id==='w-w'?r9(v/(f.sm?1000:1)):f.pr>0?r9(v/f.pr):0;weighUI(id)}
function weighOk(){const f=form,p=P.get(f.p.id);if(!p)return close();if(!(f.q>0))return toast('اكتب الوزن أو المبلغ');
  if(f.edit!==null)cart[f.edit].q=f.q;else{const l=cart.find(c=>c.i===p.id);l?l.q=r9(l.q+f.q):cart.push({i:p.id,n:p.n,q:f.q,p:p.p,u:p.u})}keep();
  const t=cart.find(c=>c.i===p.id)?.q||0;if(f.edit!==null){cartSheet();fillCart(f.kept)}else close();draw.sell();if(tab!=='sell')redraw();if(r6(t)>stock(p))toast(`${p.n}: بالمخزون ${uq(stock(p),p.u)} بس`)}
const grabCart=()=>({d:$('c-d')?.value,g:$('c-g')?.value,c:$('c-c')?.value}),fillCart=k=>{if(!$('c-d')||!k)return;if($('c-c')&&k.c)$('c-c').value=k.c;$('c-d').value=k.d||'';$('c-g').value=k.g||'';sums()};
function cartSheet(){form={type:'cart'};if(!cart.length)return close();
  sheet('السلة',`<ul class="list">${cart.map((l,i)=>`<li style="padding:10px 0"><div class="row"><b class="grow" style="font-weight:600">${esc(l.n)}</b>${M(l.q*l.p)}<button class="xb" data-a="crm" data-v="${i}" aria-label="إزالة">${ic('x')}</button></div><div class="row" style="justify-content:space-between">${loose(l)?`<button class="b s" data-a="cw" data-v="${i}" style="min-height:44px">${uq(l.q,l.u)}، تعديل</button>`:`<div class="step"><button data-a="cq" data-v="${i}" data-d="1" aria-label="زيادة">${ic('plus')}</button><input id="cq${i}" data-c="q" data-v="${i}" value="${l.q}" inputmode="decimal" dir="ltr" aria-label="الكمية"><button data-a="cq" data-v="${i}" data-d="-1" aria-label="نقصان">${ic('minus')}</button></div>`}<label class="row">${loose(l)?'سعر ال'+un(l.u).n:'السعر'}<input id="cp${i}" data-c="p" data-v="${i}" value="${l.p}" inputmode="decimal" dir="ltr" style="width:96px;height:44px;text-align:center"></label></div></li>`).join('')}</ul>
  <div class="g2">${fld('c-d','خصم',form.d||'',dec)}${fld('c-g','الزبون دفع',form.g||'',dec)}</div>
  <div class="chips"><button class="${pay==='cash'?'on':''}" data-a="pay" data-v="cash">نقد</button><button class="${pay==='card'?'on':''}" data-a="pay" data-v="card">بطاقة</button><button class="${pay==='debt'?'on':''}" data-a="pay" data-v="debt">دين</button></div>
  ${pay==='debt'?`<label>اسم الزبون<input id="c-c" list="cl" autocomplete="off" placeholder="اختار من القائمة أو اكتب اسم جديد"></label><datalist id="cl">${custs().map(c=>`<option value="${esc(c.n)}">`).join('')}</datalist><p class="sm dim" id="c-ci"></p>`:''}
  <div class="tot"><span>المجموع<br><span class="sm" id="c-ch"></span></span><span class="num" id="c-tot"></span></div>
  <button class="b w" data-a="sale" style="min-height:58px;font-size:18px">إتمام البيع</button><button class="b s w" data-a="cclear">تفريغ السلة</button>`);sums()}
function sums(){if(!$('c-tot'))return;const d=num($('c-d').value)||0,g=num($('c-g').value),t=r6(cTot()-d);$('c-tot').textContent=money(t);$('c-ch').textContent=g>0?(g>=t?'الباقي للزبون '+money(g-t):(pay==='debt'?'يبقى دين ':'ناقص ')+money(t-g)):pay==='debt'?'كلها دين':'';if($('c-ci')){const c=byName($('c-c').value);$('c-ci').textContent=c?`عليه حالياً ${money(debt(c))}${c.lim>0?`، وسقفه ${money(c.lim)}`:''}`:$('c-c').value.trim()?'زبون جديد، ينضاف لدفتر الديون':''}}
const byName=n=>{n=String(n).trim().toLowerCase();return n?[...C.values()].find(c=>c.n.toLowerCase()===n):null};
const redoCart=()=>{const k=grabCart();cartSheet();fillCart(k);draw.sell()};
async function sale(btn){if(!need())return;const d=$('c-d').value.trim()?num($('c-d').value):0;if(!(d>=0&&d<=cTot()))return toast('الخصم غير صحيح');
  if(cart.some(l=>!P.has(l.i)))return toast('بالسلة منتج محذوف. شيله وكمّل');
  const i=cart.map(l=>({i:l.i,n:l.n,q:l.q,p:l.p,k:P.get(l.i).k,...(loose(l)?{u:l.u}:{})})),rec={t:0,i,d,m:pay},tot=sTot(rec);
  if(pay!=='debt')return finish(btn,rec);
  const nm=$('c-c').value.trim();if(!nm){$('c-c').focus();return toast('اكتب اسم الزبون')}
  const g=$('c-g').value.trim()?num($('c-g').value):0;if(!(g>=0))return toast('المبلغ المدفوع غير صحيح');rec.pd=Math.min(g,tot);
  const c=byName(nm),go=async()=>{btn.disabled=true;try{rec.c=c?c.id:await newCust({n:nm,ph:'',lim:0});rec.cn=nm}catch(e){btn.disabled=false;return failed(e)}finish(btn,rec)};
  const after=r6((c?debt(c):0)+tot-rec.pd);if(c?.lim>0&&after>c.lim)ask('تجاوز سقف الدين',`${c.n} يصير عليه ${money(after)}، وسقفه ${money(c.lim)}.`,'بيع بالدين',go);else go()}
async function finish(btn,rec){btn.disabled=true;rec.t=Date.now();const tot=sTot(rec);
  try{const ref=await log('s',rec);cart=[];pay='cash';keep();close();draw.sell();toast(`تم البيع: ${money(tot)}`,()=>undoSale(ref,rec));moves(rec.i.map(l=>[l.i,-l.q]));if(rec.c)owe(rec.c,tot-rec.pd).catch(failed)}catch(e){btn.disabled=false;failed(e)}}
async function undoSale(ref,s){try{await cancel('s',ref);await moves(s.i.map(l=>[l.i,l.q]));if(s.c)await owe(s.c,-(sTot(s)-(s.pd||0)));toast(s.pd>0?`انلغت الفاتورة. رجّع للزبون ${money(s.pd)}`:'انلغت الفاتورة ورجعت البضاعة للمخزون');redraw()}catch(e){failed(e)}}
const find=(k,ref)=>{const[id,key]=ref.split('/'),r=(live.get(id)||old.get(id))?.[k]?.[key];return r&&!r.v?r:null};
function showInv(k,ref){const s=find(k,ref);if(!s)return;form=null;const buyI=k==='p',t=buyI?s.i.reduce((a,l)=>a+l.q*l.k,0):sTot(s);
  const left=buyI||s.r?[]:s.i.filter((l,x)=>r6(l.q-(s.rt?.[x]||0))>0);
  sheet(buyI?'فاتورة شراء':s.r?'إرجاع من زبون':'فاتورة بيع',`<p class="dim">${dt(s.t)}${buyI?(s.sup?'، '+esc(s.sup):''):'، '+esc(how(s))}</p><ul class="list">${s.i.map((l,x)=>`<li class="it"><span class="grow"><b>${esc(l.n)}</b><span class="dim sm">${uq(l.q,l.u)} × ${M(buyI?l.k:l.p)}${s.rt?.[x]?`، <span class="bad">رجع ${uq(s.rt[x],l.u)}</span>`:''}</span></span>${M(l.q*(buyI?l.k:l.p))}</li>`).join('')}${s.d&&!buyI?`<li class="it"><span class="grow">خصم</span>${M(-s.d)}</li>`:''}</ul><div class="tot"><span>المجموع${buyI?'':`<br><span class="sm">الربح ${M(t-sCost(s))}</span>`}</span><span class="num">${esc(money(t))}</span></div>${!buyI&&s.m==='debt'&&!s.r?`<p class="dim">دفع ${M(s.pd||0)}، والباقي دين ${M(t-(s.pd||0))}</p>`:''}${left.length?`<button class="b w" data-a="ret" data-v="${esc(ref)}">إرجاع منتج</button>`:''}${buyI?'':`<button class="b s w" data-a="bill" data-v="${esc(ref)}">إرسال الفاتورة</button>`}${buyI||!s.r&&!s.rt?`<button class="b d w" data-a="${buyI?'void-p':'void-s'}" data-v="${esc(ref)}">${buyI?'إلغاء الشراء':'إلغاء الفاتورة كاملة'}</button>`:''}`)}

// ---------- إرجاع منتج ----------
const rate=s=>{const sub=s.i.reduce((n,l)=>n+l.q*l.p,0);return sub?1-(s.d||0)/sub:1};
function retForm(ref){const s=find('s',ref);if(!s||!need())return;const one=s.i.length===1;form={type:'ret',ref,dmg:false};
  sheet('إرجاع منتج',`<p class="dim">اكتب كم رجّع الزبون من كل صنف.</p><ul class="list">${s.i.map((l,x)=>{const m=r6(l.q-(s.rt?.[x]||0));return m>0?`<li class="it"><span class="grow"><b>${esc(l.n)}</b><span class="dim sm">ممكن يرجع ${uq(m,l.u)}، سعر ال${un(l.u).n} ${M(l.p*rate(s))}</span></span><input data-r="${x}" id="rq${x}" value="${loose(l)?one?qty(m).replace(/,/g,''):0:one?Math.min(1,m):0}" inputmode="decimal" dir="ltr" style="width:76px;text-align:center" aria-label="كمية ${esc(l.n)}">${loose(l)?`<span class="sm dim">${un(l.u).n}</span>`:''}</li>`:''}).join('')}</ul>
  <div class="chips"><button class="on" data-a="dmg" data-v="">ترجع للمخزون</button><button data-a="dmg" data-v="1">تالفة، ما تنباع</button></div>${isCard(s.m)?`<div class="chips"><button class="on" data-a="rm" data-v="${s.m}">رجّعت المبلغ بطاقة</button><button data-a="rm" data-v="cash">رجّعته نقد</button></div>`:''}<div class="tot"><span>${s.m==='debt'?'ينقص من دينه':'رجّع للزبون'}</span><span class="num" id="r-ref"></span></div><button class="b w" data-a="retok">تأكيد الإرجاع</button>`);retSum()}
const retLines=s=>[...document.querySelectorAll('[data-r]')].map(e=>{const x=+e.dataset.r,q=e.value.trim()?num(e.value):0,m=r9(s.i[x].q-(s.rt?.[x]||0));return{x,q:Math.abs(q-m)<.0006?m:q}});
const retSum=()=>{if(form?.type!=='ret'||!$('r-ref'))return;const s=find('s',form.ref);$('r-ref').textContent=money(s?retLines(s).reduce((n,z)=>n+(z.q||0)*s.i[z.x].p*rate(s),0):0)};
async function retOk(btn){const f=form,s=find('s',f.ref);if(!s)return;const rm=f.rm||s.m,L=retLines(s);if(L.some(z=>!(z.q>=0)||z.q>r9(s.i[z.x].q-(s.rt?.[z.x]||0))))return toast('الكمية أكثر من اللي بالفاتورة، أو مو رقم');
  const R=L.filter(z=>z.q>0);if(!R.length)return toast('اكتب كمية الإرجاع');btn.disabled=true;
  const i=R.map(z=>{const l=s.i[z.x];return{i:l.i,n:l.n,q:-z.q,p:l.p,k:l.k,...(l.u?{u:l.u}:{})}}),d=r6(i.reduce((n,l)=>n+l.q*l.p,0)*(1-rate(s))),rec={t:Date.now(),i,d,m:rm,r:f.ref,...(s.c?{c:s.c,cn:s.cn||''}:{})},back=-sTot(rec);
  const mark=g=>patch('s',f.ref,{rt:Object.fromEntries(R.map(z=>[z.x,r9((s.rt?.[z.x]||0)+g*z.q)]))});
  try{await mark(1);try{await log('s',rec)}catch(e){await mark(0).catch(()=>{});throw e}
    if(f.dmg)for(const z of R){const l=s.i[z.x];await log('x',{t:Date.now(),n:`${l.n} × ${uq(z.q,l.u)} (إرجاع)`,a:r6(z.q*l.k),w:1,i:l.i,q:z.q})}else await moves(R.map(z=>[s.i[z.x].i,z.q]));
    if(s.c)await owe(s.c,-back);const o=s.D;if(old.size&&o)got.clear();close();toast(s.c?`نقص الدين ${money(back)}`:`رجّع للزبون ${money(back)}`);redraw()}catch(e){btn.disabled=false;failed(e)}}

// ---------- دفتر الديون ----------
async function newCust(o){const id=uid(),c={...o,b:{},t:Date.now()};await again(()=>db.doc('customers/'+id).set(c));if(!C.has(id))C.set(id,{...c,id});return id}
function custForm(id){if(!need())return;const c=id?C.get(id):{n:'',ph:'',lim:''};form={type:'cust',id};
  sheet(id?'تعديل الزبون':'زبون جديد',`${fld('u-n','الاسم',c.n)}${fld('u-ph','رقم واتساب مع رمز الدولة (اختياري)',c.ph,'inputmode="tel" dir="ltr" style="text-align:right" placeholder="+31612345678"')}${fld('u-l','سقف الدين (اختياري)',c.lim||'',dec)}${id?'':fld('u-o','عليه دين قديم؟ اكتب المبلغ','',dec)}<button class="b w" data-a="custok">حفظ</button>${id?'<button class="b d w" data-a="custdel">حذف الزبون</button>':''}`)}
async function custSave(btn){const f=form,n=$('u-n').value.trim(),l=$('u-l').value.trim()?num($('u-l').value):0,o=$('u-o')?.value.trim()?num($('u-o').value):0;if(!n)return toast('اكتب اسم الزبون');if(!(l>=0)||!(o>=0))return toast('المبالغ لازم تكون أرقام');
  const x=byName(n);if(x&&x.id!==f.id)return toast('في زبون بنفس الاسم');btn.disabled=true;const d={n,ph:digits($('u-ph').value).replace(/[^\d+]/g,''),lim:l};
  try{let id=f.id;if(id)await queue('c'+id,()=>again(()=>db.doc('customers/'+id).update(d)));else{id=await newCust(d);if(o)await credit(id,-o,'دين قديم')}close();toast('انحفظ الزبون');redraw()}catch(e){btn.disabled=false;failed(e)}}
const credit=async(id,a,n,m='cash')=>{await log('c',{t:Date.now(),c:id,a,n,m});await owe(id,-a)};
const ops=id=>[...recs('s','0','9').filter(s=>s.c===id).map(s=>({t:s.t,n:s.r?'إرجاع بضاعة':s.i.map(l=>l.n).slice(0,3).join('، '),a:r6(sTot(s)-(s.pd||0)),ref:s.ref})),...recs('c','0','9').filter(z=>z.c===id).map(z=>({t:z.t,n:z.n||'تسديد',a:-z.a,pay:z.ref}))].sort((x,y)=>y.t-x.t);
async function custShow(id){let c=C.get(id);if(!c)return;await loadOld(day(c.t||Date.now()),day());c=C.get(id);if(!c)return;form={type:'custv',id};const b=debt(c);
  sheet(esc(c.n),`<div class="tot"><span>${b<0?'له عندك':'عليه'}${c.lim>0?`<br><span class="sm">السقف ${esc(money(c.lim))}</span>`:''}</span><span class="num">${esc(money(Math.abs(b)))}</span></div>
  <label>المبلغ<input id="p-a" ${dec} placeholder="0"></label><div class="chips"><button class="on" data-a="pm" data-v="cash">نقد</button><button data-a="pm" data-v="card">بطاقة</button></div>
  <div class="g2"><button class="b" data-a="payin">دفع من دينه</button><button class="b s" data-a="payout">زيد عليه دين</button></div><div class="g2"><button class="b s" data-a="state">إرسال كشف</button><button class="b s" data-a="custe">تعديل</button></div>
  <h2>الحركات</h2><ul class="list">${ops(id).slice(0,60).map(o=>`<li class="it"><span class="grow"><b>${esc(o.n)}</b><span class="dim sm">${dt(o.t)}</span></span><b class="${o.a>0?'bad':'good'}">${M(o.a)}</b>${o.pay?`<button class="xb" data-a="payx" data-v="${esc(o.pay)}" aria-label="حذف">${ic('x')}</button>`:''}</li>`).join('')||'<li class="dim">ما في حركات بعد.</li>'}</ul>`)}
async function payGo(btn,sg){const id=form.id,a=num($('p-a').value),m=form.m||'cash';if(!(a>0)){$('p-a').focus();return toast('اكتب المبلغ')}btn.disabled=true;try{await credit(id,sg*a,sg>0?'تسديد':'دين مضاف',m);toast(sg>0?`انسجل تسديد ${money(a)}`:`انضاف دين ${money(a)}`);redraw();custShow(id)}catch(e){btn.disabled=false;failed(e)}}

// ---------- إرسال واتساب ----------
async function share(text,ph=''){ph=String(ph).replace(/^00/,'+');ph=ph.startsWith('+')?ph.slice(1):'';
  if(window.AndroidApp?.share)return AndroidApp.share(text,ph);try{await navigator.share({text})}catch(e){if(e?.name==='AbortError')return;try{await navigator.clipboard.writeText(text);toast('انتسخ النص. الصقه بواتساب')}catch{toast('الإرسال غير متاح هنا')}}}
const bill=s=>['*'+SHOP.full+'*',s.r?'وصل إرجاع':'فاتورة',dt(s.t),'',...s.i.map(l=>`${l.n}\n${uq(Math.abs(l.q),l.u)} × ${money(l.p)} = ${money(Math.abs(l.q*l.p))}`),...(s.d?['',`خصم: ${money(Math.abs(s.d))}`]:[]),'',`*المجموع: ${money(Math.abs(sTot(s)))}*`,...(s.m!=='debt'?[`الدفع: ${how(s)}`]:[]),...(s.m==='debt'&&!s.r?[`المدفوع: ${money(s.pd||0)}`,`الباقي دين: ${money(sTot(s)-(s.pd||0))}`]:[]),'','شكراً لزيارتكم'].join('\n');
const statement=c=>['*'+SHOP.full+'*',`كشف حساب: ${c.n}`,'',...ops(c.id).slice(0,20).reverse().map(o=>`${dt(o.t)}: ${o.n} (${o.a>0?'+':'-'}${money(Math.abs(o.a))})`),'',debt(c)<0?`*لك عندنا: ${money(-debt(c))}*`:`*المبلغ المتبقي: ${money(debt(c))}*`].join('\n');

// ---------- جرد الصندوق ----------
const lastZ=()=>recs('z','0','9')[0],since=()=>{const z=lastZ();if(z)return z.t;const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
function tillForm(){if(!need())return;const z=lastZ(),t0=since(),w=till(k=>recs(k,'0','9').filter(r=>r.t>t0));form={type:'till',w};
  sheet('جرد الصندوق',`<p class="dim">من ${dt(t0)} لحد الآن.</p><ul class="list">${[['مبيعات نقد ومدفوع من الدين',w.cash],['ديون انسددت نقد',w.paid],['مصاريف',-w.exp]].map(([n,v])=>`<li class="it" style="min-height:48px"><span class="grow">${n}</span><b>${M(v)}</b></li>`).join('')}</ul>
  <div class="g2">${fld('z-o','كان بالصندوق أول',z?z.n:'',dec)}${fld('z-s','دفعت لموردين نقد','',dec)}</div><div class="tot"><span>لازم يكون بالصندوق</span><span class="num" id="z-e"></span></div>${fld('z-n','عدّيت، ولقيت','',dec)}<p id="z-d" style="font-weight:600"></p><button class="b w" data-a="tillok">حفظ الجرد</button>
  ${z?`<h2>جرد سابق</h2><ul class="list">${recs('z','0','9').slice(0,6).map(r=>`<li class="it" style="min-height:48px"><span class="grow">${dt(r.t)}</span><b class="${r.n<r.e?'bad':'good'}">${r.n===r.e?'مضبوط':(r.n<r.e?'ناقص ':'زايد ')+esc(money(Math.abs(r.n-r.e)))}</b></li>`).join('')}</ul>`:''}`);tillSum()}
const opt=i=>$(i).value.trim()?num($(i).value):0,tillExp=()=>r6(form.w.cash+form.w.paid-form.w.exp+(opt('z-o')||0)-(opt('z-s')||0));
function tillSum(){if(form?.type!=='till'||!$('z-e'))return;const e=tillExp(),n=num($('z-n').value);$('z-e').textContent=money(e);const d=r6(n-e);$('z-d').className=d<0?'bad':'good';$('z-d').textContent=isNaN(n)?'':d===0?'مضبوط':d<0?'ناقص '+money(-d):'زايد '+money(d)}

// ---------- المشتريات ----------
function addBuy(p){if(!buy.i.some(l=>l.i===p.id))buy.i.unshift({i:p.id,n:nm(p),...(loose(p)?{u:p.u}:{}),q:1,k:p.k,p:p.p});keep();$('b-q').value='';$('b-res').innerHTML='';if(tab!=='buy')go('buy');else lines();toast(`انضاف ${p.n} لقائمة الشراء`)}
function lines(){$('b-lines').innerHTML=buy.i.length?buy.i.map((l,i)=>`<div class="ln"><div class="row"><b class="grow" style="font-weight:600">${esc(l.n)}</b><button class="xb" data-a="brm" data-v="${i}" aria-label="إزالة">${ic('x')}</button></div><div class="g3">${[['q',loose(l)?'كم '+un(l.u).n:'الكمية'],['k',loose(l)?'شراء ال'+un(l.u).n:'سعر الشراء'],['p',loose(l)?'بيع ال'+un(l.u).n:'سعر البيع']].map(([k,n])=>`<label>${n}<input id="b${k}${i}" data-b="${k}" data-v="${i}" value="${l[k]}" ${dec}></label>`).join('')}</div></div>`).join('')+`${fld('b-sup','المورّد (اختياري)',buy.sup)}<div class="tot"><span>مجموع الشراء</span><span class="num" id="b-tot"></span></div><button class="b w" data-a="savebuy">حفظ وإضافة للمخزون</button>`:'<p class="dim">اعمل سكان أو ابحث عن المنتج فوق، وحدد الكمية وسعر الشراء. الكمية تنضاف للمخزون لوحدها.</p>';bTot()}
const bTot=()=>{if($('b-tot'))$('b-tot').textContent=money(buy.i.reduce((a,l)=>a+(num(l.q)*num(l.k)||0),0))};
async function saveBuy(btn){if(!need())return;const i=buy.i.map(l=>({i:l.i,n:l.n,...(l.u?{u:l.u}:{}),q:num(l.q),k:num(l.k),p:num(l.p)}));if(i.some(l=>!(l.q>0)||!(l.k>=0)||!(l.p>=0)))return toast('راجع الكمية والأسعار، لازم تكون أرقام');
  if(i.some(l=>!P.has(l.i)))return toast('بالقائمة منتج محذوف. شيله وكمّل');btn.disabled=true;
  try{await log('p',{t:Date.now(),sup:buy.sup.trim(),i:i.map(({p,...l})=>l)});buy={sup:'',i:[]};keep();lines();toast('انحفظت المشتريات وزاد المخزون');
    await moves(i.map(l=>{const p=P.get(l.i),s=Math.max(0,stock(p)),k=Math.round((s*p.k+l.q*l.k)/(s+l.q)*1e4)/1e4;return[l.i,l.q,{k,p:l.p}]}))}catch(e){btn.disabled=false;failed(e)}}
function buyRes(){const q=$('b-q').value.trim();$('b-res').innerHTML=q?prods().filter(p=>match(p,q)).slice(0,6).map(p=>`<li><button class="it" data-a="addbuy" data-v="${p.id}"><span class="grow"><b>${esc(nm(p))}</b></span>${qb(p)}</button></li>`).join('')+`<li><button class="it" data-a="newbuy">${ic('plus')}<b>منتج جديد: ${esc(q)}</b></button></li>`:''}

// ---------- السكان ----------
let sc=null,stream=null,noCam=false,loop=0;
async function scan(cb,cont,title){sc={cb,cont,last:'',at:0};$('c-t').textContent=title||'سكان الباركود';$('c-n').value='';$('c-live').hidden=true;$('c-ph').hidden=false;$('c-msg').textContent='قرّب الكاميرا حتى يملأ الباركود أغلب الصورة.';$('scn').showModal();Barcode.warm();
  if(noCam||!navigator.mediaDevices?.getUserMedia){noCam=true;$('c-f').click();return}
  const me=++loop;try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});if(me!==loop||!$('scn').open){st.getTracks().forEach(t=>t.stop());return}
    stream=st;const v=$('c-v');v.srcObject=st;$('c-live').hidden=false;await v.play().catch(()=>{});$('c-msg').textContent=cont?'وجّه الكاميرا على الباركود. تقدر تمرر عدة منتجات ورا بعض.':'وجّه الكاميرا على الباركود.';
    try{await st.getVideoTracks()[0].applyConstraints({advanced:[{focusMode:'continuous'}]})}catch{}
    while(me===loop&&$('scn').open){if(v.videoWidth){const c=await Barcode.frame(v);if(c&&me===loop)hit(c)}await wait(90)}}
  catch(e){if(me!==loop)return;noCam=true;$('c-msg').textContent='الكاميرا المباشرة غير متاحة هنا. اضغط الزر وصوّر الباركود، ونقرأه من الصورة.'}}
function stop(){loop++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('c-v').srcObject=null}
let ac;const beep=()=>{try{ac??=new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=1400;g.gain.value=.12;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.09)}catch{}};
function hit(c){const n=Date.now();if(c===sc.last&&n-sc.at<1800){sc.at=n;return}sc.last=c;sc.at=n;beep();const cb=sc.cb;if(!sc.cont)$('scn').close();cb(c)}
$('scn').addEventListener('close',stop);
$('c-f').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('c-msg').textContent='جاري قراءة الباركود…';let c=null;try{c=await Barcode.photo(f)}catch(x){console.error(x)}
  if(!$('scn').open)return;if(c){$('c-msg').textContent='انقرأ: '+c;sc.last='';hit(c)}else $('c-msg').textContent='ما انقرأ الباركود. صوّره من أقرب وبإضاءة أوضح، أو اكتب الرقم المطبوع تحته.'};
$('c-form').onsubmit=e=>{e.preventDefault();const c=digits($('c-n').value);if(c){$('c-n').value='';sc.last='';hit(c)}};
const code=(c,ok,then)=>{const p=byCode(c);if(p)return ok(p);if($('scn').open)$('scn').close();if(need()){prodForm(null,{b:c},then);toast('منتج جديد. كمّل بياناته ونضيفه')}};

// ---------- الأوامر ----------
// ---------- التجربة والتفعيل ----------
let LS=null;const licNow=()=>{if(!window.AndroidApp?.license)return null;try{LS=JSON.parse(AndroidApp.license())}catch{LS=null}if(LS?.state==='free')LS=null;return LS};
const left=ms=>{const m=Math.max(1,Math.ceil(ms/6e4)),h=Math.floor(m/60),d=Math.floor(h/24);return d>=2?`${d} أيام`:h>=1?`${h} ساعة`+(m%60?` و${m%60} دقيقة`:''):`${m} دقيقة`};
const licText=()=>({active:'التطبيق مفعّل على هذا الموبايل',trial:'نسخة تجريبية، باقي '+left(LS.left),expired:'انتهت الفترة التجريبية',clock:'تاريخ الموبايل غير صحيح. صحّحه من إعدادات الموبايل'})[LS.state]||'';
const locked=()=>!!licNow()&&LS.state!=='active'&&LS.state!=='trial';
// المسموح بعد القفل: تصفّح البيانات، والنسخة الاحتياطية، والتفعيل
const OPEN=new Set('go close settings inv pinv per payf sec flt more cust bill state csv bksave bkload bkgo clopen cloud cloudgo lic licsend licok licpaste yes no golow cart scanx phno'.split(' '));
function licForm(){if(!licNow())return;form={type:'lic'};const on=LS.state==='active';
  sheet(on?'التطبيق مفعّل':'تفعيل التطبيق',`<p class="${on||LS.state==='trial'?'dim':'bad'}" style="font-weight:600">${licText()}</p>${on||LS.state==='trial'?'':'<p class="dim">بياناتك محفوظة كلها. تقدر تشوفها وتنزّل نسخة منها، وبعد التفعيل تكمل من نفس المكان.</p>'}
  <div class="ln"><span class="sm dim">رقم هذا الجهاز</span><b class="num" style="font-size:19px;white-space:normal;overflow-wrap:anywhere;text-align:center">${esc(LS.device)}</b><button class="b i w" data-a="licsend">إرسال رقم الجهاز</button></div>
  ${on?'':`<label>كود التفعيل<textarea id="l-c" rows="4" dir="ltr" autocomplete="off" spellcheck="false" placeholder="GH1-..."></textarea></label><div class="g2"><button class="b s" data-a="licpaste">لصق</button><button class="b" data-a="licok">تفعيل</button></div>`}`)}
function licOk(){const t=$('l-c').value;if(!t.trim())return toast('الصق كود التفعيل');const r=AndroidApp.activate(t);if(r==='ok'){close();toast('تم التفعيل. شكراً لك');redraw()}else toast(r==='old'?'هذا الكود انتهت مدته':'الكود مو لهذا الجهاز، أو ناقص. انسخه كامل')}
let wasLocked=false;const licTick=()=>{const l=locked();if(l&&!wasLocked){for(const i of['cf','ph','scn'])if($(i).open)$(i).close();licForm()}wasLocked=l;if(tab==='home')redraw()};
setInterval(licTick,30000);document.addEventListener('visibilitychange',()=>document.hidden||licTick());setTimeout(licTick,1200);

// ---------- الأقسام ----------
function secForm(){if(!need())return;form={type:'secs'};const c={};for(const p of P.values())c[p.c]=(c[p.c]||0)+1;
  sheet('الأقسام',`<div class="row"><input id="n-s" placeholder="اسم قسم جديد" autocomplete="off" aria-label="اسم قسم جديد"><button class="b" data-a="secadd">إضافة</button></div><ul class="list">${secs().map(n=>`<li class="row" style="padding:8px 0"><input data-sn="${esc(n)}" value="${esc(n)}" autocomplete="off" aria-label="اسم القسم"><span class="sm dim" style="flex:none">${c[n]||0} منتج</span><button class="xb" data-a="secdel" data-v="${esc(n)}" aria-label="حذف ${esc(n)}">${ic('x')}</button></li>`).join('')}</ul>${S.cats?'<button class="b s w" data-a="secreset">رجّع الأقسام الجاهزة</button>':''}`)}
const reCat=async(a,b)=>{for(const p of [...P.values()])if(p.c===a)await queue('p'+p.id,()=>again(()=>db.doc('products/'+p.id).update({c:b})))};
async function secRename(a,e){const b=e.value.trim();if(b===a)return;const l=secs();if(!b||b===NOSEC||l.includes(b)){e.value=a;return toast(b?'في قسم بنفس الاسم':'اكتب اسم القسم')}try{await setS({cats:l.map(x=>x===a?b:x)});await reCat(a,b);if(sec===a)sec=b;toast('تغيّر اسم القسم');secForm()}catch(x){failed(x)}}
const A={lic:()=>licForm(),licsend:()=>share(`${SHOP.full}\nرقم الجهاز: ${LS.device}`),licok:()=>licOk(),licpaste:()=>{$('l-c').value=AndroidApp.clip()||'';if(!$('l-c').value)toast('ما في شي منسوخ')},secs:()=>secForm(),secadd:async()=>{const n=$('n-s').value.trim(),l=secs();if(!n)return toast('اكتب اسم القسم');if(l.includes(n)||n===NOSEC)return toast('في قسم بنفس الاسم');await setS({cats:[n,...l]});secForm()},
 secdel:v=>{const n=[...P.values()].filter(p=>p.c===v).length;ask(`حذف قسم ${v}؟`,n?`فيه ${n} منتج. المنتجات تبقى، بس تصير بدون قسم.`:'القسم فاضي.','حذف',async()=>{try{await setS({cats:secs().filter(x=>x!==v)});await reCat(v,'');if(sec===v)sec='all';secForm()}catch(e){failed(e)}})},
 secreset:async()=>{const l=secs();await setS({cats:[...CATALOG.map(c=>c[0]),...l.filter(x=>!CATALOG.some(c=>c[0]===x))]});secForm()},
 sec:v=>{sec=v;more.stock=60;draw[tab]()},payf:v=>{payF=v;more.inv=30;draw.rep()},unit:v=>setUnit(v),sugg:(v,b)=>{$('f-n').value=v;setUnit(b.dataset.u);suggest()},
 wq:v=>{form.q=+v;weighUI()},wsm:(v,b)=>{form.sm=!!v;for(const e of b.parentNode.children)e.classList.toggle('on',e===b);weighUI();$('w-w').focus()},weighok:()=>weighOk(),weighno:()=>{const k=form.kept;cartSheet();fillCart(k)},cw:v=>{const l=cart[v],p=P.get(l.i);if(!p)return toast('هذا المنتج محذوف');weigh({...p,u:l.u},+v,grabCart())},
 shoot:()=>shoot(),gal:()=>$('p-f').click(),phx:()=>setPic(null),phok:()=>{const v=$('ph-v');if(!v.videoWidth)return;const d=shrink(v,v.videoWidth,v.videoHeight);$('ph').close();setPic(d)},phno:()=>$('ph').close(),
 rm:(v,b)=>{form.rm=v;for(const e of b.parentNode.children)e.classList.toggle('on',e===b)},
 ret:v=>retForm(v),retok:(v,b)=>retOk(b),dmg:(v,b)=>{form.dmg=!!v;for(const e of b.parentNode.children)e.classList.toggle('on',e===b)},
 bill:v=>{const s=find('s',v);if(s)share(bill(s),C.get(s.c)?.ph)},newc:()=>custForm(),cust:v=>custShow(v),custe:()=>custForm(form.id),custok:(v,b)=>custSave(b),
 custdel:()=>{const c=C.get(form.id);if(debt(c))return toast('حسابه مو صافي. صفّي الدين أول');ask(`حذف ${c.n}؟`,'ينشال من دفتر الديون. فواتيره القديمة تبقى.','حذف',async()=>{close();try{await queue('c'+c.id,()=>again(()=>db.doc('customers/'+c.id).delete()));toast('انحذف الزبون')}catch(e){failed(e)}})},
 pm:(v,b)=>{form.m=v;for(const e of b.parentNode.children)e.classList.toggle('on',e===b)},payin:(v,b)=>payGo(b,1),payout:(v,b)=>payGo(b,-1),state:()=>{const c=C.get(form.id);share(statement(c),c.ph)},
 payx:v=>{const z=find('c',v),id=form.id;z&&ask('حذف هذه الحركة؟',`${z.n||'تسديد'}: ${money(Math.abs(z.a))}. يتعدل رصيد الزبون.`,'حذف',async()=>{try{await cancel('c',v);await owe(id,z.a);redraw();custShow(id)}catch(e){failed(e)}})},
 till:()=>tillForm(),tillok:async(v,b)=>{const n=num($('z-n').value),o=opt('z-o'),p=opt('z-s');if(!(n>=0)||!(o>=0)||!(p>=0))return toast('اكتب كم لقيت بالصندوق');b.disabled=true;try{await log('z',{t:Date.now(),o,s:p,e:tillExp(),n});close();toast('انحفظ الجرد')}catch(e){b.disabled=false;failed(e)}},
go:v=>go(v),newp:()=>prodForm(null,tab==='sell'&&$('s-q').value?(/^\d+$/.test(digits($('s-q').value))?{b:digits($('s-q').value)}:{n:$('s-q').value}):{}),edit:v=>prodForm(v),close,
 add:v=>P.has(v)&&add(P.get(v)),cart:()=>cartSheet(),pay:v=>{pay=v;redoCart()},crm:v=>{cart.splice(v,1);keep();redoCart()},cclear:()=>ask('تفريغ السلة؟','راح تنشال كل الأصناف من السلة.','فرّغ',()=>{cart=[];keep();close();draw.sell()}),
 cq:(v,b)=>{const l=cart[v];l.q=r6(l.q+ +b.dataset.d);if(l.q<=0)cart.splice(v,1);keep();redoCart()},sale:(v,b)=>sale(b),
 inv:v=>showInv('s',v),pinv:v=>showInv('p',v),
 'void-s':v=>ask('إلغاء الفاتورة؟','ترجع البضاعة للمخزون وتنحذف من الأرباح.','إلغاء الفاتورة',()=>{const s=find('s',v);close();s&&undoSale(v,s)}),
 'void-p':v=>ask('إلغاء الشراء؟','تنقص الكمية من المخزون. راجع رأس مال المنتج بعدها، لأنه ما يرجع لوحده.','إلغاء الشراء',async()=>{const s=find('p',v);close();if(s)try{await cancel('p',v);await moves(s.i.map(l=>[l.i,-l.q]));toast('انلغى الشراء')}catch(e){failed(e)}}),
 scansell:()=>scan(c=>code(c,add,add),true,'سكان للبيع'),scanstock:()=>scan(c=>code(c,p=>prodForm(p.id)),false),scanbuy:()=>scan(c=>code(c,addBuy,p=>{addBuy(p)}),false,'سكان للشراء'),
 scanf:()=>scan(c=>{$('f-b').value=c;const d=byCode(c);if(d&&d.id!==form?.id)toast(`هذا الباركود مستخدم للمنتج: ${d.n}`)},false),scanx:()=>$('scn').close(),photo:()=>$('c-f').click(),
 auto:(v,b)=>{$('f-b').value=nextNo();b.remove()},
 delp:()=>{const id=form.id,p=P.get(id);ask(`حذف ${p.n}؟`,'ينشال من المخزون والبيع. فواتيره القديمة تبقى.','حذف',async()=>{close();const{id:_,...d}=p,ph=F.get(id);try{await queue('p'+id,()=>again(()=>db.doc('products/'+id).delete()));if(ph)await again(()=>db.doc('photos/'+id).delete());toast(`انحذف ${p.n}`,()=>again(()=>db.doc('products/'+id).set(d)).then(()=>ph&&again(()=>db.doc('photos/'+id).set({d:ph}))).catch(failed))}catch(e){failed(e)}})},
 waste:()=>{const p=P.get(form.id);form={type:'waste',id:p.id};sheet('تسجيل تالف',`<p><b>${esc(p.n)}</b></p><p class="dim sm">للمنتهي أو المكسور. تنقص الكمية وتنحسب خسارة برأس المال.</p>${fld('w-q','كم '+un(p.u).n+'؟',1,dec)}<button class="b w" data-a="wasteok">تسجيل</button>`)},
 wasteok:async(v,b)=>{const p=P.get(form.id),q=num($('w-q').value);if(!(q>0))return toast('اكتب الكمية');b.disabled=true;try{await log('x',{t:Date.now(),n:`${nm(p)} × ${uq(q,p.u)}`,a:r6(q*p.k),w:1,i:p.id,q});await moves([[p.id,-q]]);close();toast('انسجل التالف')}catch(e){b.disabled=false;failed(e)}},
 flt:v=>{flt=v;draw.stock()},golow:()=>{flt=prods().some(p=>stock(p)<=0)?'out':'low';go('stock')},more:v=>{more[v]+=60;draw[v==='inv'?'rep':'stock']()},
 tobuy:v=>addBuy(P.get(v)),addbuy:v=>addBuy(P.get(v)),newbuy:()=>{const q=digits($('b-q').value);prodForm(null,/^\d+$/.test(q)?{b:q}:{n:$('b-q').value.trim()},addBuy)},brm:v=>{buy.i.splice(v,1);keep();lines()},savebuy:(v,b)=>saveBuy(b),
 per:v=>{per=v;more.inv=30;if(v==='cus'&&!$('r-from').value){$('r-from').value=back(30);$('r-to').value=day()}draw.rep();loadOld()},
 newx:()=>{if(!need())return;form={type:'exp'};sheet('مصروف جديد',`<div class="chips" style="flex-wrap:wrap">${['إيجار','كهرباء','رواتب','إنترنت','ضريبة','نقل'].map(n=>`<button data-a="xn" data-v="${n}">${n}</button>`).join('')}</div>${fld('x-n','على شو؟','')}${fld('x-a','المبلغ','',dec)}${fld('x-d','التاريخ',day(),'type="date"')}<button class="b w" data-a="savex">حفظ المصروف</button>`)},
 xn:v=>{$('x-n').value=v;$('x-a').focus()},savex:async(v,b)=>{const n=$('x-n').value.trim(),a=num($('x-a').value),d=$('x-d').value||day();if(!n||!(a>0))return toast('اكتب الاسم والمبلغ');b.disabled=true;try{await log('x',{t:d===day()?Date.now():noon(d),n,a},d);if(d<LIVE0)got.clear();close();toast('انحفظ المصروف');redraw();loadOld()}catch(e){b.disabled=false;failed(e)}},
 delx:v=>{const x=find('x',v);ask('حذف هذا المصروف؟',x.n,'حذف',async()=>{try{await cancel('x',v);if(x.w)await moves([[x.i,x.q]]);toast('انحذف');redraw()}catch(e){failed(e)}})},
 settings:()=>{if(mode!=='live')return need();form={type:'set'};sheet('الإعدادات',`<label>العملة<select id="g-c">${CUR.map((c,i)=>`<option value="${i}" ${c[0]===S.cur?'selected':''}>${c[1]} (${c[0]})</option>`).join('')}</select></label>${fld('g-l','تنبيه النقص للمنتجات الجديدة عند',S.low,dec)}<p class="dim sm">تغيير العملة يغيّر الرمز فقط، ولا يحوّل الأسعار.</p><button class="b w" data-a="saveset">حفظ</button><button class="b i w" data-a="secs">الأقسام</button><h2>النسخة الاحتياطية</h2><p class="dim sm">بياناتك محفوظة على هذا الجهاز فقط. نزّل نسخة كل يوم واحفظها بمكان ثاني، مثل واتساب أو Google Drive.${window.AndroidApp?' والتطبيق يحفظ نسخة تلقائية كل يوم بمجلد Download/'+SHOP.id+' على الموبايل.':''}</p>${window.Cloud?`<p class="sm ${Cloud.kind()&&Cloud.kind()!=='local'&&!Cloud.failed()?'good':'bad'}">${{drive:'مربوط بـ Google Drive',other:'مربوط بمكان خارجي',local:'النسخة على الموبايل نفسه، مو على Google Drive','':'النسخة التلقائية غير مربوطة'}[Cloud.kind()]}${Cloud.kind()&&Cloud.last()?`. آخر نسخة: ${dt(Cloud.last())}`:''}${Cloud.kind()&&Cloud.failed()?'. آخر محاولة فشلت':''}</p><button class="b w" data-a="cloud">${Cloud.kind()?'تغيير الربط':'ربط بالإيميل (Google Drive)'}</button>`:''}<div class="g2"><button class="b i" data-a="bksave">تنزيل نسخة</button><button class="b s" data-a="bkload">استرجاع نسخة</button></div>${licNow()?`<h2>التفعيل</h2><p class="sm ${LS.state==='active'?'good':'bad'}">${licText()}</p><button class="b s w" data-a="lic">رقم الجهاز وكود التفعيل</button>`:''}${SHOP.by?`<p class="dim sm" style="text-align:center">${esc(SHOP.by)}</p>`:''}`)},
 bksave:async()=>{try{await Backup.save();toast('نزلت النسخة الاحتياطية');redraw()}catch(e){console.error(e);toast('ما قدرنا ننزّل النسخة')}},bkload:()=>window.Cloud?Cloud.open():$('bk-f').click(),
 cloud:()=>{form={type:'cloud'};sheet('ربط بالإيميل','<p>راح تفتح لك شاشة حفظ ملف. اعمل هيك:</p><ol style="margin:0;padding-inline-start:22px;display:grid;gap:8px"><li>اضغط على الخطوط الثلاثة فوق.</li><li>اختار <b>Drive</b> مع إيميلك، ثم <b>My Drive</b>.</li><li>اضغط <b>حفظ</b> بدون ما تغيّر الاسم.</li></ol><p class="dim sm">إذا ما ظهر Drive، افتح تطبيق Google Drive أول وادخل بإيميلك. استخدم كل ملف نسخة على موبايل واحد.</p><button class="b w" data-a="cloudgo">متابعة</button>')},cloudgo:()=>{close();Cloud.link()},clopen:()=>{form={type:'cloud'};sheet('استرجاع النسخة','<p>اضغط الخطوط الثلاثة فوق، اختار <b>Drive</b> مع نفس إيميلك، ثم الملف <b class="num">'+SHOP.id+'-backup.json</b>.</p><button class="b w" data-a="bkgo">متابعة</button>')},bkgo:()=>{close();Cloud.open()},
 saveset:()=>{const c=CUR[$('g-c').value],l=num($('g-l').value);if(!(l>=0))return toast('اكتب رقم التنبيه');setS({cur:c[0],dec:c[2],low:l}).then(close)},cur:v=>setS({cur:CUR[v][0],dec:CUR[v][2],low:S.low}),
 csv:async()=>{const[a,b]=range(),g=agg(a,b),q=x=>{x=String(x);if(/^[=+\-@]/.test(x)&&isNaN(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'},R=[['التاريخ','النوع','البيان','الكمية','السعر','رأس المال','المبلغ','الدفع','الوحدة']];
  for(const s of g.s){for(const l of s.i)R.push([new Date(s.t).toLocaleString('sv'),s.r?'إرجاع':s.m==='debt'?'بيع بالدين':'بيع',l.n,r6(l.q),l.p,l.k,r2(l.q*l.p),how(s),un(l.u).n]);if(s.d)R.push([new Date(s.t).toLocaleString('sv'),'خصم','','','','',-s.d])}
  for(const s of recs('p',a,b))for(const l of s.i)R.push([new Date(s.t).toLocaleString('sv'),'شراء',l.n,l.q,'',l.k,r2(-l.q*l.k),'',un(l.u).n]);for(const x of g.x)R.push([x.D,x.w?'تالف':'مصروف',x.n,'','','',-x.a]);
  try{await dl.save({filename:`${SHOP.id}-${a}_${b}.csv`,data:'\ufeff'+R.map(r=>r.map(q).join(',')).join('\r\n')})}catch(e){if(e?.code!=='declined')toast(e?.code==='host_unavailable'?'التنزيل ما يشتغل داخل تطبيق Claude. افتح الرابط من المتصفح':'ما قدرنا ننزّل الملف')}},
 yes:()=>{const f=yes;$('cf').close();f?.()},no:()=>$('cf').close()};
async function setS(p){const o={...S,...p};delete o.w;try{await again(()=>db.doc('settings/main').set(o));S=o;setDoc=true;redraw()}catch(e){failed(e)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){if(!OPEN.has(b.dataset.a)&&locked())return licForm();A[b.dataset.a]?.(b.dataset.v,b)}});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='pf')locked()?licForm():saveProd()});
$('s-q').oninput=()=>draw.sell();$('k-q').oninput=()=>{more.stock=60;draw.stock()};$('b-q').oninput=buyRes;$('r-from').onchange=$('r-to').onchange=()=>{draw.rep();loadOld()};
// قارئ باركود خارجي (USB أو بلوتوث) يكتب الرقم ثم Enter
$('s-q').onkeydown=e=>{if(e.key!=='Enter')return;if(locked())return licForm();const q=digits(e.target.value);if(!q)return;const p=byCode(q)||(l=>l.length===1?l[0]:null)(prods().filter(p=>match(p,q)));if(p){e.target.value='';add(p)}else if(/^\d{4,}$/.test(q)){e.target.value='';code(q,add,add)}draw.sell()};
$('b-q').onkeydown=e=>{if(e.key!=='Enter')return;if(locked())return licForm();const q=digits(e.target.value),p=byCode(q);if(p)addBuy(p);else if(/^\d{4,}$/.test(q))code(q,addBuy,addBuy)};
document.addEventListener('input',e=>{const t=e.target,i=t.id;if(i==='f-k'||i==='f-p')margin();if(i==='f-n')suggest();if(i==='w-w'||i==='w-a')weighIn(i);if(i==='c-d'||i==='c-g'||i==='c-c')sums();if(t.dataset.r)retSum();if(i==='z-o'||i==='z-s'||i==='z-n')tillSum();if(i==='d-q')draw.debt();if(i==='b-sup'){buy.sup=t.value;keep()}if(t.dataset.b){buy.i[t.dataset.v][t.dataset.b]=t.value;keep();bTot()}});
document.addEventListener('change',e=>{const t=e.target;if((t.dataset.sn||t.dataset.c)&&locked())return licForm();if(t.id==='f-c')suggest();if(t.dataset.sn)secRename(t.dataset.sn,t);if(t.dataset.c){const v=num(t.value),l=cart[t.dataset.v];if(v>0||t.dataset.c==='p'&&v===0)l[t.dataset.c]=v;keep();setTimeout(()=>{if($('sh').open&&form?.type==='cart'&&!e.target.contains(document.activeElement)){const f=document.activeElement?.id;redoCart();f&&$(f)?.focus()}},180)}});
addEventListener('claude:export',e=>e.detail.setRows('#k-list',prods().map(p=>({'المنتج':nm(p),'الرقم':p.b,'القسم':p.c||'','رأس المال':p.k,'سعر البيع':p.p,'الكمية':uq(stock(p),p.u)}))));
new ResizeObserver(()=>tab==='rep'&&redraw()).observe($('r-days'));
function restore(t,after){let d;try{d=Backup.read(t)}catch{return toast('هذا الملف مو نسخة احتياطية من التطبيق')}
  ask('استرجاع النسخة؟',`كل البيانات الحالية على هذا الجهاز تنمسح، ويحل محلها ${d.filter(x=>x[0].startsWith('products/')).length} منتج مع فواتيرهم.`,'استرجاع',async()=>{try{await Backup.restore(d);after?.();cart=[];buy={sup:'',i:[]};keep();location.reload()}catch(x){failed(x)}})}
$('p-f').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const b=await createImageBitmap(f,{imageOrientation:'from-image'});setPic(shrink(b,b.width,b.height));b.close()}catch{toast('ما قدرنا نفتح هذه الصورة')}};
$('bk-f').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)restore(await f.text())};
addEventListener('cloud',({detail:e})=>{if(e.t==='opened')e.x===null?toast('ما قدرنا نفتح الملف. تأكد من الإنترنت'):restore(e.x,()=>Cloud.use());
  else if(e.t==='linked')toast(Cloud.kind()==='local'?'اخترت مكان على الموبايل. اربطه مرة ثانية واختار Drive':'انربط. جاري حفظ أول نسخة');
  else if(e.t==='done'&&!e.ok)toast('ما انحفظت النسخة على Drive. نجرب مرة ثانية لوحدنا');
  redraw()});
window.appBack=()=>{for(const i of['cf','ph','scn','sh'])if($(i).open){if(i==='sh')form=null;$(i).close();return true}if(tab!=='home'){go('home');return true}return false};
let today=day();setInterval(()=>{if(day()!==today||tab==='home'){today=day();redraw()}},60000);

// ---------- البداية ----------
const snap=()=>({tab,per,flt,form:form&&form.type==='prod'?{id:form.id,v:Object.fromEntries(['n','b','c','k','p','q','l','w'].map(k=>[k,$('f-'+k)?.value??'']).concat([['u',form.u]]))}:null});
window.claude?.hot?.snapshot(snap);
let boot;function start(d){boot=d?.form||null;per=d?.per||per;flt=d?.flt||flt;go(d?.tab||'home');connect()}
function up(k){if(k)ready[k]=1;if(ready.p&&ready.d){clearTimeout(slow);mode='live';if(boot){const f=boot;boot=null;if(!f.id||P.has(f.id))prodForm(f.id,f.v)}}redraw()}
let slow;async function connect(){slow=setTimeout(()=>{if(mode==='load'){mode='slow';redraw()}},12000);
  const c=window.claude;if(!c?.use){mode='off';clearTimeout(slow);return redraw()}
  c.use('downloads').then(x=>{dl=x;$('r-csv').hidden=!x}).catch(()=>{});
  db=await c.use('db').catch(()=>null);if(!db){mode='off';clearTimeout(slow);return redraw()}
  const dead=e=>{console.error(e);clearTimeout(slow);mode='off';redraw();toast('انقطع الاتصال بالبيانات. سكّر الصفحة وافتحها من جديد')};
  db.doc('settings/main').onSnapshot(s=>{if(s.exists){S={...S,...s.data()};if(S.cur==='ل.س')S.dec=2;setDoc=true}redraw()},dead);
  db.collection('products').onSnapshot(s=>{P=new Map(s.docs.map(d=>[d.id,{...d.data(),id:d.id}]));up(s.metadata.fromCache?'':'p')},dead);
  db.collection('photos').onSnapshot(s=>{F=new Map(s.docs.map(d=>[d.id,d.data().d]));for(const[k,u]of urls)if(!F.has(k)){URL.revokeObjectURL(u.u);urls.delete(k)}redraw()},dead);
  db.collection('customers').onSnapshot(s=>{C=new Map(s.docs.map(d=>[d.id,{...d.data(),id:d.id}]));redraw()},dead);
  db.collection('days').where('d','>=',LIVE0).onSnapshot(s=>{live=new Map(s.docs.map(d=>[d.id,d.data()]));up(s.metadata.fromCache?'':'d')},dead)}
const h=window.claude?.hot;h?.ready?h.ready(start):start(h?.data);
}
