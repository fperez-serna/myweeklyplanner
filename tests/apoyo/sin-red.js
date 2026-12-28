// Corta la red hacia afuera mientras corren las pruebas.
// En Node se rechaza toda conexión que no sea a esta misma computadora.
// En Chrome se manda todo a un proxy que no existe y no se resuelve ningún nombre.
const net=require('net'),dns=require('dns'),dgram=require('dgram');

const LOCALES=new Set(['localhost','127.0.0.1','::1']);
const error=destino=>Object.assign(new Error('RED BLOQUEADA en pruebas: '+destino),{code:'RED_BLOQUEADA'});

const conectar=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){
  let o=args[0];
  if(Array.isArray(o))o=o[0]; // forma interna de net.connect
  if(typeof o!=='object')o=typeof o==='string'&&isNaN(o)?{path:o}:{port:o,host:typeof args[1]==='string'?args[1]:undefined};
  if(!o.path&&!LOCALES.has(o.host||'localhost'))throw error(o.host+':'+o.port);
  return conectar.apply(this,args);
};

const buscar=dns.lookup,buscarPromesa=dns.promises.lookup;
dns.lookup=function(host,...resto){
  if(!LOCALES.has(host))return process.nextTick(resto[resto.length-1],error(host));
  return buscar.call(this,host,...resto);
};
dns.promises.lookup=async(host,...resto)=>{if(!LOCALES.has(host))throw error(host);return buscarPromesa(host,...resto);};

for(const m of ['send','connect'])dgram.Socket.prototype[m]=()=>{throw error('UDP');};

module.exports.OPCIONES_SIN_RED={
  proxy:{server:'http://127.0.0.1:9'},
  args:['--host-resolver-rules=MAP * ~NOTFOUND','--disable-background-networking',
    '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],
};
