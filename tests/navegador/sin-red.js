// Comprueba que Chrome no sale a internet, incluso sin las rutas falsas de la app.
const {chromium}=require('playwright-core');
const {OPCIONES_SIN_RED}=require('../apoyo/sin-red');
const assert=require('assert');

module.exports=async()=>{
  const navegador=await chromium.launch({channel:'chrome',headless:true,...OPCIONES_SIN_RED});
  try{
    const page=await navegador.newPage();
    for(const url of ['http://192.0.2.1/','https://prueba.invalid/'])
      await assert.rejects(page.goto(url,{timeout:10000}),/ERR_PROXY_CONNECTION_FAILED|ERR_TUNNEL_CONNECTION_FAILED/,url);
  }finally{await navegador.close();}
};
