#!/usr/bin/env python3
"""Troca o número da versão nos 3 lugares ao mesmo tempo:  python3 trocar_versao.py V132
 - index.html : estilo.css?v=...  e  jogo.js?v=...
 - jogo.js    : NET_CFG.ver  (a fila online só junta aparelhos com a MESMA versão)
Confere antes e depois; aborta se algo não bater."""
import re,sys,os
if len(sys.argv)!=2 or not re.fullmatch(r'V\d+',sys.argv[1]):
    sys.exit('uso: python3 trocar_versao.py V132')
nova=sys.argv[1];pasta=os.path.dirname(os.path.abspath(__file__))
h=open(pasta+'/index.html',encoding='utf-8').read();js=open(pasta+'/jogo.js',encoding='utf-8').read()
a=re.findall(r'estilo\.css\?v=(V\d+)',h);b=re.findall(r'jogo\.js\?v=(V\d+)',h);c=re.findall(r"ver:'(V\d+)'",js)
if len(a)!=1 or len(b)!=1 or len(c)!=1: sys.exit(f'abortado: esperava 1 ocorrência de cada (css={len(a)}, js={len(b)}, ver={len(c)})')
if not (a[0]==b[0]==c[0]): sys.exit(f'abortado: as versões atuais não coincidem (css={a[0]}, js={b[0]}, NET_CFG.ver={c[0]})')
if a[0]==nova: sys.exit(f'a versão já é {nova}')
h=h.replace('estilo.css?v='+a[0],'estilo.css?v='+nova).replace('jogo.js?v='+b[0],'jogo.js?v='+nova)
js=js.replace("ver:'"+c[0]+"'","ver:'"+nova+"'")
open(pasta+'/index.html','w',encoding='utf-8',newline='').write(h);open(pasta+'/jogo.js','w',encoding='utf-8',newline='').write(js)
h2=open(pasta+'/index.html',encoding='utf-8').read();js2=open(pasta+'/jogo.js',encoding='utf-8').read()
x=(re.findall(r'estilo\.css\?v=(V\d+)',h2),re.findall(r'jogo\.js\?v=(V\d+)',h2),re.findall(r"ver:'(V\d+)'",js2))
assert x==([nova],[nova],[nova]),x
print(f'versão trocada: {a[0]} -> {nova} (index.html x2, jogo.js x1)')
