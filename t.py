import subprocess as sp,json,time,urllib.request as u,websocket,re
PK='io.github.isaalisaz.market24';ACT=PK+'/io.github.isaalisaz.market24.Main'
sh=lambda c:sp.run(c,shell=True,capture_output=True,text=True).stdout.strip()
def conn():
    global ws
    pid=sh(f'adb shell pidof {PK}');sh(f'adb forward tcp:9222 localabstract:webview_devtools_remote_{pid}')
    t=json.load(u.urlopen('http://localhost:9222/json'))[0]['webSocketDebuggerUrl'];ws=websocket.create_connection(t,suppress_origin=True,timeout=60)
n=0
def js(c,w=1.2):
    global n;n+=1;ws.send(json.dumps({'id':n,'method':'Runtime.evaluate','params':{'expression':c,'awaitPromise':True,'returnByValue':True,'userGesture':True}}))
    while True:
        r=json.loads(ws.recv())
        if r.get('id')==n:break
    time.sleep(w);r=r['result'];return r.get('exceptionDetails',{}).get('exception',{}).get('description') or r['result'].get('value')
shot=lambda x:sh(f'adb exec-out screencap -p > shot-{x}.png')

import base64,glob
q=lambda s:f"document.querySelector({json.dumps(s)})"
conn();print('UA',js('navigator.userAgent'));js(q('[data-a=cur][data-v="2"]')+'.click()')
js(q('#nav [data-v=sell]')+'.click()');js(q('[data-a=scansell]')+'.click()',8);print('CAM',js("(v=>v.videoWidth+'x'+v.videoHeight+' t='+v.currentTime)(document.getElementById('c-v'))"),'TOOLS',js("!document.getElementById('c-tl').hidden+' '+JSON.stringify((c=>({t:c.torch,z:c.zoom}))(document.getElementById('c-v').srcObject.getVideoTracks()[0].getCapabilities()))"));shot('2-scan')
print('MSG',js("document.getElementById('c-msg').textContent"));js(q('[data-a=scanx]')+'.click()')
for f in sorted(glob.glob('*.jpg')):
    u='data:image/jpeg;base64,'+base64.b64encode(open(f,'rb').read()).decode()
    print('READ',f,js("(async()=>{const i=new Image();i.src='"+u+"';await i.decode();const c=document.createElement('canvas');c.width=c.videoWidth=1080;c.height=c.videoHeight=1920;c.getContext('2d').drawImage(i,0,0);const t=performance.now();for(let j=1;j<9;j++){const r=await Barcode.frame(c);if(r)return r+' frames '+j+' ms '+((performance.now()-t)/j|0)}return 'none'})()",.1))
