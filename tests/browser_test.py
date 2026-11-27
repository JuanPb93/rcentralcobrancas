from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]/'github-pages'
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page(); errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('https://accounts.google.com/gsi/client',lambda r:r.fulfill(status=200,content_type='application/javascript',body=''))
    page.goto(url);page.wait_for_load_state('load')
    assert page.locator('#app').is_hidden() and page.locator('#loginButton').is_disabled()
    assert 'Configuração pendente' in page.locator('#loginNote').inner_text()
    print('OK navegador: bloqueio inicial com IDs não configurados')
    page.route('**/config.js',lambda r:r.fulfill(status=200,content_type='application/javascript',body="window.RCC_CONFIG={CLIENT_ID:'123-test.apps.googleusercontent.com',DEPLOYMENT_ID:'AKfycb_12345678901234567890'};"))
    page.unroute('https://accounts.google.com/gsi/client')
    page.route('https://accounts.google.com/gsi/client',lambda r:r.fulfill(status=200,content_type='application/javascript',body="window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'fake',expires_in:3600})})}}};"))
    calls=[]
    def mock(r):
      req=r.request
      if req.method=='OPTIONS':
        r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'});return
      calls.append(req.post_data_json)
      result={'state':{'status':'Pronto','id':'test','mode':'simulation','message':'Olá, {nome}!','delay':60},'counts':{'total':1,'pendentes':1,'simulados':0,'enviados':0,'outros':0,'progresso':0},'rows':[{'line':2,'name':'Maria Silva Exemplo','phone':'5586000000000','short':'Maria Silva','status':'Pendente','date':'','reason':''}],'next':0}
      r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps({'done':True,'response':{'result':result}}))
    page.route('https://script.googleapis.com/**',mock)
    page.reload();page.locator('#loginButton').click();page.locator('#app').wait_for(state='visible')
    assert 'Maria Silva Exemplo' in page.locator('#rows').inner_text()
    assert 'Olá, Maria Silva!' in page.locator('#previewText').inner_text()
    assert calls[0]['function']=='getSnapshot'
    print('OK navegador: login e painel com API simulada')
    page.locator('#message').fill('Teste, {nome}!');assert page.locator('#previewText').inner_text()=='Teste, Maria Silva!'
    page.locator('#save').click();page.wait_for_function("document.querySelector('#feedback').textContent.includes('Configuração salva')")
    assert calls[-1]['function']=='saveConfig' and calls[-1]['parameters'][0]['message']=='Teste, {nome}!'
    print('OK navegador: edição, personalização e chamada de configuração')
    page.locator('#logout').click();page.locator('#login').wait_for(state='visible');assert page.locator('#app').is_hidden()
    print('OK navegador: saída retorna ao acesso restrito')
    page.route('https://cdn.sheetjs.com/**',lambda r:r.fulfill(status=200,content_type='application/javascript',body=''))
    page.goto(url+'preview/index.html');page.locator('#sample').click();assert page.locator('#rows tr').count()>1
    print('OK navegador: prévia carrega exemplos sem configuração Google')
    assert not errors,errors
    b.close()
finally:server.shutdown()
