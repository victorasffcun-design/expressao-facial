const fs=require('fs'),path=require('path');
const S=path.resolve(__dirname,'..');
const E=require(path.join(S,'expressoes.json'));
const w={};new Function('window',fs.readFileSync(path.join(S,'expressoes.js'),'utf8'))(w);
const cat=require(path.join(S,'../movimento-humano/catalogo.json'));const corpo=new Set(cat.map(m=>m.id));
const bi='sobr_int_E sobr_int_D sobr_ext_E sobr_ext_D palp_sup_E palp_sup_D olhar_x olhar_y pupila boca_canto_E boca_canto_D boca_larga cab_giro cab_incl cab_tomba'.split(' ');
const uni='sobr_franzir palp_inf_E palp_inf_D bochecha nariz mand_abre boca_bico labio_sup labio_inf labio_aperta lingua dentes rubor palidez lagrima suor'.split(' ');
const R={};bi.forEach(k=>R[k]=-1);uni.forEach(k=>R[k]=0);
const err=[],ids=new Set();
if(JSON.stringify(E)!==JSON.stringify(w.EXPRESSOES))err.push('js != json');
for(const e of E){
 if(ids.has(e.id))err.push('id repetido '+e.id);ids.add(e.id);
 for(const f of ['nome_pt','categoria','nota'])if(!e[f])err.push(e.id+' sem '+f);
 for(const [k,v] of Object.entries(e.canais))if(!(k in R))err.push(e.id+' canal '+k);else if(!(v>=R[k]&&v<=1))err.push(e.id+' faixa '+k+'='+v);
 if(!(e.corpo.length>=1&&e.corpo.length<=3))err.push(e.id+' corpo qtd');
 e.corpo.forEach(c=>corpo.has(c)||err.push(e.id+' corpo inexistente '+c));
 for(const f of ['entra','segura','sai'])if(!(e.tempo[f]>0))err.push(e.id+' tempo '+f);
 if(!Object.keys(e.canais).some(k=>k.startsWith('cab_')))e._semcab=1;
}
// dupla "quase igual": nenhum canal difere 0,35 ou mais
let min=[9,''];
for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){
 const d=Math.max(...Object.keys(R).map(k=>Math.abs((E[i].canais[k]||0)-(E[j].canais[k]||0))));
 if(d<min[0])min=[d,E[i].id+' x '+E[j].id];
 if(d<0.35)err.push('quase iguais '+E[i].id+' x '+E[j].id+' max='+d.toFixed(2));
}
const c={};E.forEach(e=>c[e.categoria]=(c[e.categoria]||0)+1);
const simetricas=E.filter(e=>['sobr_int','sobr_ext','palp_sup','palp_inf','boca_canto'].every(p=>(e.canais[p+'_E']||0)===(e.canais[p+'_D']||0))).map(e=>e.id);
if(E.length<60)err.push('menos de 60');
console.log('total',E.length,'ids unicos',ids.size);console.log(JSON.stringify(c));
console.log('par mais proximo:',min[1],'max dif',min[0].toFixed(2));
console.log('sem cab_*:',E.filter(e=>e._semcab).map(e=>e.id).join(',')||'nenhuma');
console.log('totalmente simetricas:',simetricas.join(',')||'nenhuma');
console.log(err.length?'FALHOU\n'+err.join('\n'):'OK: 0 erros');process.exit(err.length?1:0);
