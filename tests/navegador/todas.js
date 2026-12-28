// Corre los casos en Chrome. Para correr solo algunos: node --require ../apoyo/sin-red.js todas.js 17 19
const fs=require('fs');
const {E}=require('../apoyo/casos');
const {correr}=require('../apoyo/navegador');
const comprobarSinRed=require('./sin-red');

fs.readdirSync(__dirname).filter(f=>/^\d\d-.*\.js$/.test(f)).sort().forEach(f=>require('./'+f));

comprobarSinRed().then(
  ()=>{console.log('✔ Chrome sin salida a internet');return correr(E);},
  e=>{console.error('✖ No se pudo comprobar el bloqueo de red; no se corre nada.\n  '+e.message.split('\n')[0]);process.exit(1);});
