const {makeRpc,validConfig,SCOPES}=require('../github-pages/api.js');
const assert=require('node:assert/strict');
(async()=>{
 const config={CLIENT_ID:'123-test.apps.googleusercontent.com',DEPLOYMENT_ID:'AKfycb_12345678901234567890'};
 let count=0;const test=async(n,f)=>{await f();count++;console.log('OK '+n);};
 const response=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});
 await test('IDs públicos válidos',()=>assert(validConfig(config)));
 await test('Placeholder não aceito',()=>assert(!validConfig({...config,DEPLOYMENT_ID:'COLE_AQUI_O_ID_DA_IMPLANTACAO_API'})));
 await test('Escopos do cliente iguais ao manifesto',()=>assert.deepEqual(SCOPES.split(' '),require('../apps-script/appsscript.json').oauthScopes));
 await test('OAuth em memória, parâmetros e resultado',async()=>{const rpc=makeRpc({config,getToken:()=> 'token-teste',fetcher:async(url,req)=>{assert.equal(url,'https://script.googleapis.com/v1/scripts/'+config.DEPLOYMENT_ID+':run');assert.equal(req.headers.Authorization,'Bearer token-teste');assert.equal(req.credentials,'omit');assert.deepEqual(JSON.parse(req.body),{function:'command',parameters:['start','17:00'],devMode:false});return response(200,{done:true,response:{result:{state:{status:'Pronto'}}}});}});assert.deepEqual(await rpc('command','start','17:00'),{state:{status:'Pronto'}});});
 await test('Sem token não chama API',async()=>{const rpc=makeRpc({config,getToken:()=>'',fetcher:()=>assert.fail()});await assert.rejects(rpc('getSnapshot'),/conta Google/);});
 await test('Operação não permitida',async()=>{const rpc=makeRpc({config,getToken:()=> 'x',fetcher:()=>assert.fail()});await assert.rejects(rpc('configurarInicial'),/não permitida/);});
 await test('401 encerra sessão',async()=>{let logout=false;const rpc=makeRpc({config,getToken:()=> 'x',onUnauthorized:()=>logout=true,fetcher:async()=>response(401,{})});await assert.rejects(rpc('getSnapshot'),/expirada/);assert(logout);});
 await test('Erro do backend não é sucesso',async()=>{const rpc=makeRpc({config,getToken:()=> 'x',fetcher:async()=>response(200,{done:true,error:{details:[{errorMessage:'Fila indisponível'}]}})});await assert.rejects(rpc('getSnapshot'),/Fila indisponível/);});
 await test('Resposta incerta exige conferência',async()=>{const rpc=makeRpc({config,getToken:()=> 'x',fetcher:async()=>response(200,{done:false})});await assert.rejects(rpc('getSnapshot'),/não confirmado/);});
 await test('Falha de rede não dispara repetição',async()=>{let n=0;const rpc=makeRpc({config,getToken:()=> 'x',fetcher:async()=>{n++;throw Error('offline');}});await assert.rejects(rpc('command','start','17:00'),/Atualize/);assert.equal(n,1);});
 console.log(count+' testes passaram.');
})().catch(e=>{console.error(e);process.exit(1);});
