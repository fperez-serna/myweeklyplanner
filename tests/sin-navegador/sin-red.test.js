// Comprueba que el candado de red está puesto. Usa direcciones reservadas, que no son de nadie.
const test=require('node:test'),assert=require('assert'),net=require('net'),dns=require('dns');

test('red: Node no puede conectarse hacia afuera',async()=>{
  assert.throws(()=>net.connect(80,'192.0.2.1'),{code:'RED_BLOQUEADA'});
  await assert.rejects(fetch('https://prueba.invalid/'),e=>e.cause?.code==='RED_BLOQUEADA');
  await assert.rejects(dns.promises.lookup('prueba.invalid'),{code:'RED_BLOQUEADA'});
});
