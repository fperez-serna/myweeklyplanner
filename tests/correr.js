// Un solo comando para todas las pruebas: npm test
const {spawnSync}=require('child_process'),path=require('path');
const candado=path.join(__dirname,'apoyo','sin-red.js');
const env={...process.env,TZ:'America/Mexico_City'};
const inicio=Date.now();

const partes=[
  ['Sin navegador',['--require',candado,'--test','sin-navegador/app.test.js','sin-navegador/sin-red.test.js']],
  ['En Chrome',['--require',candado,'navegador/todas.js']],
];
const fallaron=partes.filter(([nombre,args])=>{
  console.log(`\n=== ${nombre} ===`);
  return spawnSync(process.execPath,args,{cwd:__dirname,env,stdio:'inherit'}).status!==0;
}).map(([nombre])=>nombre);

const s=Math.round((Date.now()-inicio)/1000);
console.log(`\nTiempo total: ${Math.floor(s/60)} min ${s%60} s`);
console.log(fallaron.length?'HAY FALLAS en: '+fallaron.join(', '):'TODO BIEN');
process.exit(fallaron.length?1:0);
