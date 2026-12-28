// Registro de los casos que corren en el navegador
const {assert}=require('./navegador');
const E=[];const caso=(n,f)=>E.push([n,f]);
const semana='week_2026-12-14',anterior='week_2026-12-07';
module.exports={caso,E,assert,semana,anterior};
