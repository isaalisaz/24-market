// تخزين البيانات على الجهاز نفسه (IndexedDB). لا يُرسل أي شيء إلى الإنترنت.
{
const open=new Promise((ok,no)=>{const r=indexedDB.open('24hours',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const mem=new Map(),subs=new Set(),bc='BroadcastChannel'in self?new BroadcastChannel('24hours'):null;
const load=async()=>{const d=await open;await new Promise((ok,no)=>{const t=d.transaction('docs'),s=t.objectStore('docs'),k=s.getAllKeys(),v=s.getAll();t.oncomplete=()=>{mem.clear();k.result.forEach((p,i)=>mem.set(p,v.result[i]));ok()};t.onerror=()=>no(t.error)})};
const ready=load();const fire=()=>subs.forEach(f=>f());
if(bc)bc.onmessage=()=>load().then(fire);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?merge(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
// كل كتابة: قراءة ثم دمج ثم حفظ داخل عملية واحدة
const write=async(p,f)=>{await ready;const d=await open;let v,miss=false;
  await new Promise((ok,no)=>{const t=d.transaction('docs','readwrite'),s=t.objectStore('docs'),g=s.get(p);
    g.onsuccess=()=>{try{v=f(g.result)}catch(e){miss=e;t.abort();return}v===undefined?s.delete(p):s.put(v,p)};
    t.oncomplete=ok;t.onabort=t.onerror=()=>no(miss||{code:t.error?.name==='QuotaExceededError'?'quota_exceeded':'failed',message:String(t.error)})});
  v===undefined?mem.delete(p):mem.set(p,v);fire();bc?.postMessage(1)};
const snap=p=>({id:p.split('/').pop(),exists:mem.has(p),data:()=>mem.get(p),metadata:{fromCache:false}});
const listen=(q,next,err)=>{const f=()=>next(q());ready.then(()=>{subs.add(f);f()},err);return()=>subs.delete(f)};
const doc=p=>({get:()=>ready.then(()=>snap(p)),set:d=>write(p,()=>d),delete:()=>write(p,()=>undefined),
  update:d=>write(p,o=>{if(!o)throw{code:'invalid_argument',message:'missing'};return merge(o,d)}),onSnapshot:(n,e)=>listen(()=>snap(p),n,e)});
const col=(c,w=[])=>{const q=()=>({docs:[...mem.keys()].filter(k=>k.startsWith(c+'/')&&w.every(([f,o,v])=>o==='>='?mem.get(k)[f]>=v:mem.get(k)[f]<v)).map(snap),metadata:{fromCache:false}});
  return{where:(f,o,v)=>col(c,[...w,[f,o,v]]),limit:()=>col(c,w),get:()=>ready.then(q),onSnapshot:(n,e)=>listen(q,n,e)}};
const save=async({filename,data})=>{if(window.AndroidApp){if(!AndroidApp.save(filename,data))throw{code:'failed',message:'save'};return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
window.claude={use:async n=>n==='db'?(await ready,{doc,collection:col}):n==='downloads'?{save}:null};
window.Backup={
  async save(){await ready;const n=new Date(),d=[n.getFullYear(),n.getMonth()+1,n.getDate()].map(x=>String(x).padStart(2,'0')).join('-');await save({filename:`24-hours-backup-${d}.json`,data:JSON.stringify({app:'24hours',v:1,docs:[...mem]})});try{localStorage.setItem('24bak',Date.now())}catch{}},
  read(t){const j=JSON.parse(t);if(j.app!=='24hours'||!Array.isArray(j.docs)||!j.docs.every(x=>Array.isArray(x)&&/^(settings|products|days)\/[\w.-]+$/.test(x[0])&&x[1]&&typeof x[1]==='object'))throw Error('bad file');return j.docs},
  async restore(docs){const d=await open;await new Promise((ok,no)=>{const t=d.transaction('docs','readwrite'),s=t.objectStore('docs');s.clear();for(const[k,v]of docs)s.put(v,k);t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error)});bc?.postMessage(1)}};
// تطبيق أندرويد: نسخة تلقائية مرة باليوم بمجلد Download/24-market
const today=()=>{const n=new Date();return[n.getFullYear(),n.getMonth()+1,n.getDate()].map(x=>String(x).padStart(2,'0')).join('-')};
const auto=async()=>{await ready;if(!window.AndroidApp||!mem.size)return;try{if(localStorage.getItem('24auto')===today())return;if(AndroidApp.auto(`24-hours-auto-${today()}.json`,JSON.stringify({app:'24hours',v:1,docs:[...mem]})))localStorage.setItem('24auto',today())}catch(e){console.error(e)}};
auto();setInterval(auto,6e5);
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&!window.AndroidApp&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
