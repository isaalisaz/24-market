#!/usr/bin/env python3
"""يحط بطاقة محل على نسخة من التطبيق: brand.py shops/<id> <مجلد>"""
import json,re,shutil,sys
src,out=sys.argv[1:3];c=json.load(open(src+'/shop.json'));W=out+'/assets/www/'
esc=lambda s:s.replace('&','&amp;').replace('<','&lt;').replace('"','&quot;')
assert re.fullmatch(r'[a-z][a-z0-9]{1,20}',c['id']) and re.fullmatch(r'[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+',c['package'])
for k in('main','accent','accentText','accentNight','dial1','dial2'):assert re.fullmatch('#[0-9a-f]{6}',c['colors'][k])
open(W+'shop.js','w').write('window.SHOP='+json.dumps({'id':c['id'],'full':c['full'],'by':c.get('by','')},ensure_ascii=False).replace('<','\\u003c')+';\n')
h=open(W+'index.html').read();o=c['colors']
def R(a,b):
    global h
    assert a in h,a;h=h.replace(a,b)
R('<title>تونتي فور اورز</title>',f"<title>{esc(c['name'])}</title>");R('--indigo:#23266d',f"--indigo:{o['main']}");R('content="#23266d"',f"content=\"{o['main']}\"")
R('--mag:light-dark(#c4166f,#ff6db4);--btn:#c4166f;--d1:#ff4fa3;--d2:#3fd0ee',f"--mag:light-dark({o['accentText']},{o['accentNight']});--btn:{o['accent']};--d1:{o['dial1']};--d2:{o['dial2']}")
R('src="sign.jpg" alt="تونتي فور اورز ماركت، Twenty Four Hours"',f"src=\"sign.png\" alt=\"{esc(c['full'])}\"")
open(W+'index.html','w').write(h)
a=open(W+'app.js').read().replace('fill="#c4166f"',f"fill=\"{o['accent']}\"");open(W+'app.js','w').write(a)
import os
os.remove(W+'sign.jpg');shutil.copy(src+'/sign.png',W+'sign.png')
for n in('icon-192.png','icon-512.png'):shutil.copy(src+'/icon.png',W+n)
shutil.copy(src+'/icon.png',out+'/res/mipmap-xxxhdpi/icon.png')
open(out+'/res/values/base.xml','w').write(f"<resources><string name=\"app\">{esc(c['name'])}</string><string name=\"shop\">{c['id']}</string><string name=\"lock\">0</string><string name=\"trial_minutes\">{int(c['trialMinutes'])}</string><color name=\"bg\">{o['main']}</color></resources>")
for v in('values','values-night'):
    p=f'{out}/res/{v}/app.xml';x=open(p).read();open(p,'w').write(x.replace('#23266d',o['main']))
p=out+'/AndroidManifest.xml';x=open(p).read();x=x.replace('package="io.github.isaalisaz.market24"',f"package=\"{c['package']}\"");x=re.sub('versionCode="\\d+"',f"versionCode=\"{int(c['versionCode'])}\"",x);x=re.sub('versionName="[^"]+"',f"versionName=\"{c['versionName']}\"",x);open(p,'w').write(x)
