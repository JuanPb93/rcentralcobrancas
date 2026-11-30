(function(root){
  'use strict';
  const SCOPES = [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/script.scriptapp',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/script.external_request'
  ].join(' ');
  const ALLOWED = new Set(['getSnapshot','importFile','uploadImage','imageData','saveConfig','command','markManual','manualNext','exportReport']);
  function validConfig(c){return !!c && /^[\w-]+\.apps\.googleusercontent\.com$/.test(c.CLIENT_ID||'') && /^[A-Za-z0-9_-]{20,}$/.test(c.DEPLOYMENT_ID||'') && !c.DEPLOYMENT_ID.startsWith('COLE_AQUI');}
  function makeRpc({config,getToken,fetcher=fetch,onUnauthorized=()=>{}}){
    return async function rpc(name,...args){
      if(!ALLOWED.has(name))throw Error('Operação não permitida.');
      if(!validConfig(config))throw Error('Preencha os IDs públicos em config.js.');
      const token=getToken();if(!token)throw Error('Entre com a conta Google autorizada.');
      let r;
      try{r=await fetcher('https://script.googleapis.com/v1/scripts/'+encodeURIComponent(config.DEPLOYMENT_ID)+':run',{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({function:name,parameters:args,devMode:false}),cache:'no-store',credentials:'omit',redirect:'error'
      });}catch(e){throw Error('Não foi possível confirmar a operação. Atualize o painel antes de repetir. Verifique sua conexão e a API do Google.');}
      if(r.status===401){onUnauthorized();throw Error('Sessão Google expirada. Entre novamente.');}
      let data;try{data=await r.json();}catch(e){throw Error('Resposta inesperada do Google. Atualize o painel antes de repetir.');}
      if(!r.ok){throw Error(data.error?.message||'Falha de acesso à API ('+r.status+').');}
      if(data.error)throw Error(data.error.details?.find(d=>d.errorMessage)?.errorMessage||data.error.message||'Falha na execução.');
      if(data.done!==true||!data.response||!Object.prototype.hasOwnProperty.call(data.response,'result'))throw Error('Resultado não confirmado. Atualize o painel antes de repetir.');
      return data.response.result;
    };
  }
  const exported={SCOPES,validConfig,makeRpc};if(typeof module!=='undefined'&&module.exports)module.exports=exported;else root.RCC_API=exported;
})(typeof window!=='undefined'?window:globalThis);
