// id|nome|corpo|canais|entra,segura,sai|nota
// par "a/b" = E/D explícito; um valor só = D com 90% (lado esquerdo dominante)
const fs=require('fs'),path=require('path');
const PAR={si:'sobr_int',se:'sobr_ext',ps:'palp_sup',pi:'palp_inf',bc:'boca_canto'};
const UM={fr:'sobr_franzir',bo:'bochecha',na:'nariz',ma:'mand_abre',bi:'boca_bico',bl:'boca_larga',ls:'labio_sup',li:'labio_inf',la:'labio_aperta',ln:'lingua',de:'dentes',ru:'rubor',pa:'palidez',lg:'lagrima',su:'suor',ox:'olhar_x',oy:'olhar_y',pu:'pupila',cg:'cab_giro',ci:'cab_incl',ct:'cab_tomba'};
const T={};
T.alegria=`
contentamento|Contentamento|parado-em-repouso|bc:.35 pi:.2 ps:-.55 bo:.2 ct:.1|.8,2,1|Calmo; só olhos e cantos.
sorriso-leve|Sorriso leve verdadeiro|conversa-calma-gestos-curtos|bc:.55 bo:.4 pi:.35 ct:.08|.6,1.2,.9|Olhos acompanham a boca.
alegria|Alegria|alegre-falando-com-as-maos,pulinho-no-lugar|bc:.9 bo:.8 pi:.6 bl:.5 ma:.35 de:.8 se:.3 ci:.15|.5,1.5,.8|Duchenne: bochecha sobe.
riso|Riso|rir-em-pe|bc:.95 bo:.9 pi:.75 ps:-.55 ma:.65 bl:.6 de:.8 ln:.2 ci:.35|.35,1.5,.9|Ombros sacodem 4-5 Hz.
gargalhada|Gargalhada|gargalhar,rir-dobrando-o-corpo|bc:1 bo:1 pi:.8 ps:-1 ma:1 bl:.7 de:.9 ln:.4 si:.4 lg:.3 ru:.4 ci:.8 ct:.25|.3,2,1.1|Olhos fechados em arco.
euforia|Euforia|pulinho-no-lugar,polichinelos-e-aquecimento|bc:1 bo:.7 ma:.8 bl:.6 de:.9 si:.7 se:.7 ps:.5 pu:.4 ci:.3|.25,1.2,.8|Olhos abertos e brilhantes.
triunfo|Triunfo|pulo-correndo,posicao-de-alerta|bc:.8 bo:.6 ma:.75 bl:.4 de:.9 fr:.45 si:-.2 pi:.4 ci:.45|.25,1.2,.7|Grito de vitória.
orgulho|Orgulho|posicao-de-alerta,andar-de-machao|bc:.5/.4 la:.4 ps:-.5 se:.4 ci:.75|.6,1.8,.8|Peito aberto, olha de cima.
alivio|Alívio|parado-em-repouso|bc:.35 ps:-.85 si:.45 bi:.25 ma:.25 ci:-.15 ct:.2|.3,.9,.9|Solta o ar; ombros caem.
esperanca|Esperança|olhar-ao-redor|si:.6 se:.35 ps:.25 oy:.6 bc:.35 pu:.3 ci:.25|.7,1.5,.8|Inspira e levanta o corpo.
emocionado|Emocionado (feliz e chorando)|chorar-com-a-mao-no-rosto|bc:.6 bo:.5 si:.85 fr:.25 lg:.8 ps:-.35 ru:.3 li:.2 ct:.15|.8,2,1.2|Composta feliz-triste.`;
T.tristeza=`
tristeza-leve|Tristeza leve|andar-triste|si:.75 bc:-.42 ps:-.3 oy:-.35 ci:-.2|1.1,2,1.5|Só sobrancelha e cantos.
tristeza|Tristeza|ficar-triste,andar-triste|si:.85 se:-.35 fr:.3 bc:-.7 ps:-.4 oy:-.5 li:.2 ci:-.4 ct:.1|.9,3,1.5|Piscar lento.
desolacao|Desolação|caminhada-deprimida,sentado-com-o-rosto-nas-maos-pessoa-a|si:1 se:-.6 ps:-.7 oy:-.85 bc:-.5 ma:.25 pa:.45 ci:-.75|1.4,3.5,2|Sem tônus; olhar no chão.
decepcao|Decepção|ficar-chateado|si:.35 se:-.3 la:.6 bc:-.5/-.4 ps:-.45 oy:-.45 ox:-.35 ci:-.3 ct:-.15|.6,1.2,.9|Parte de um sorriso e desaba.
choro-contido|Choro contido|ficar-triste|si:1 fr:.55 la:.85 li:.35 bc:-.65 pi:.45 lg:.45 ru:.45 ci:-.2|1,2,1|Queixo treme.
choro|Choro|chorar-com-a-mao-no-rosto|si:1 fr:.6 ps:-.8 pi:.8 bo:.55 bc:-.85 bl:.55 ma:.55 li:.5 de:.3 lg:1 ru:.6 ci:-.25|.7,2.5,1.5|Soluços, ombros tremem.
pranto|Pranto (berreiro)|chorar-com-a-mao-no-rosto,ficar-chateado|si:1 fr:.8 ps:-1 pi:1 bo:.7 bc:-1 bl:.7 ma:1 ln:.35 de:.5 lg:1 ru:.85 na:.45 ci:.4|.5,2.5,1.8|Boca escancarada, cabeça para trás.
saudade|Saudade|esperando|si:.6 bc:.2/.1 ps:-.4 ox:.5 oy:.35 lg:.2 ct:.45|1.2,3,1.5|Olhar longe e um quase sorriso.
pena|Pena / compaixão|consolar-com-a-mao-no-ombro,ajoelhar-e-consolar-pessoa-b|si:.75 fr:.45 bc:-.2 ma:.2 ci:-.2 ct:.55 se:-.15|.6,2,.9|Cabeça à frente e inclinada.`;
T.medo=`
apreensao|Apreensão|olhar-ao-redor|si:.45 fr:.3 ps:.3 la:.3 ox:.6 ci:-.1|.6,2,.8|Olho vai antes da cabeça.
ansiedade|Ansiedade|andar-de-um-lado-para-o-outro-esperando,sentado-no-banquinho-maos-no-queixo-inquieto|si:.55 fr:.6 la:.5 bl:.45 bc:-.3 ps:.2 ox:-.55 su:.35 ci:-.15|.6,2.5,.8|Olhar salta; piscadas rápidas.
medo|Medo|ficar-com-medo-encolhido,andar-com-medo|si:1 fr:.45 ps:.8 pu:-.4 ma:.3 bl:.65 bc:-.5 li:.3 de:.2 pa:.5 ci:-.25|.2,1.2,.9|Recua, braços fecham.
pavor|Pavor|ficar-com-medo-encolhido|si:1 se:.45 fr:.4 ps:1 pu:-.75 ma:.75 bl:.8 bc:-.65 li:.6 de:.5 pa:.75 su:.6 ci:-.1|.15,1.3,1|Máximo de branco no olho.
panico|Pânico|correr-rapido,ficar-com-medo-encolhido|si:.9 se:.7 ps:1 pu:-.5 ox:.8 ma:1 bl:.5 bc:-.5 de:.6 ln:.2 pa:.6 su:.9 lg:.3 cg:.45|.15,1.5,.8|Cabeça vira procurando fuga.
terror-congelado|Terror congelado|parado-em-pe|si:.7 se:.55 ps:1 pu:-1 la:.2 ma:.2 bl:.55 bc:-.3 pa:1 su:.4 ci:.08|.15,1.5,1|Imóvel; tremor fino 8-10 Hz.
medo-surpreso|Medo com surpresa|recuar-fingir-ataques-e-atacar|si:.8 se:.8 ps:.85 ma:.55 bl:.35 bc:-.25 ci:.15|.12,.6,.5|Antes de entender o perigo.
medo-escondido|Medo disfarçado|esperando|si:.75 fr:.3 bc:.5 la:.35 ps:.65 ox:.3 su:.3 pa:.25 ct:.15|.3,1,.6|Sorriso duro, olhos com medo.`;
T.raiva=`
irritacao|Irritação|ficar-chateado|fr:.6 si:-.4 pi:.45 la:.65 bc:-.2 ox:.35 oy:.4 cg:-.2|.5,1.2,.7|Olha para o lado e expira.
raiva-contida|Raiva contida|posicao-de-alerta|fr:.85 si:-.7 se:.15 pi:.65 ps:.2 la:1 na:.2 ci:-.3 ru:.25|.8,2,1.2|Encara parado; maxilar preso.
raiva|Raiva|andar-com-raiva-e-frustracao,discutir-apontando|fr:.9 si:-.85 se:.35 ps:.35 pi:.5 bc:-.5 bl:.4 ma:.25 de:.7 li:.3 ru:.45 ci:-.35|.35,1.5,1|Cabeça baixa e à frente.
furia|Fúria|grito-de-raiva-no-meio-da-briga,briga-com-gestos-de-raiva|fr:1 si:-1 se:.6 ps:.7 pu:-.5 na:.9 ls:.8 li:.5 ma:.95 bl:.6 bc:-.6 de:1 ru:.9 ci:-.2|.2,1.2,1.2|Grito; tronco avança.
odio|Ódio frio|parado-em-guarda-defensiva|fr:.6 si:-.55 ps:-.3 pi:.7 pu:-.6 la:.45 ls:.35/.15 bc:-.35 ci:-.5|1.2,3,1.5|Quase sem piscar.
indignacao|Indignação|discutir-apontando|fr:.45 si:-.1/.4 se:.65 ps:.55 ma:.55 bc:-.45 bl:.2 ci:.25 ct:-.15|.25,1.2,.8|Como assim?!
birra|Birra emburrada|ficar-chateado|fr:.75 si:-.6 bi:.8 la:.6 bc:-.6 bo:.35 oy:.45 ci:-.45 cg:-.35|.5,2,1|Beiço e rosto virado.
raiva-medo|Raiva com medo (acuado)|parado-em-guarda-defensiva,desviar-de-um-atacante|si:.35 fr:.9 ps:.8 bl:.85 ma:.4 de:.8 bc:-.55 pa:.3 su:.4 ci:-.3|.2,1.2,.8|Dentes à mostra, recuando.`;
T.nojo=`
repulsa-leve|Repulsa leve|recuar-fingir-ataques-e-atacar|na:.7 ls:.4 pi:.5 ps:-.25 fr:.35 bc:-.4/-.1 cg:-.25|.4,.9,.6|Só nariz e um lábio.
nojo|Nojo|abaixar-para-desviar-de-objeto-voando|na:.9 ls:.75 li:.25 fr:.5 si:-.45 pi:.65 ps:-.3 bc:-.45 de:.5 ci:.15 cg:-.35|.3,.9,.6|Vira e recua a cabeça.
ansia|Ânsia de vômito|rir-dobrando-o-corpo|na:1 ls:.6 ps:-.85 fr:.7 ma:.8 ln:.9 bc:-.7 pa:.7 lg:.25 ci:-.35|.25,1.2,.9|Língua para fora.
nojo-raiva|Nojo com raiva|discutir-apontando|fr:.85 si:-.7 na:.8 ls:.55 la:.6 li:.1 bc:-.55 ci:-.15|.4,1.2,.8|Composta.`;
T.surpresa=`
surpresa-leve|Surpresa leve|olhar-ao-redor|si:.55 se:.6 ps:.45 ma:.2 bi:.1 ci:.08|.15,.5,.4|Curta.
surpresa|Surpresa|surpresa-exagerada-de-desenho-animado|si:.9 se:.9 ps:.8 ma:.6 bi:.25 ci:.15|.15,.6,.4|Sobrancelha em arco.
espanto|Espanto|surpresa-exagerada-de-desenho-animado,salto-para-tras-com-giro-e-queda|si:1 se:1 ps:1 pu:-.3 ma:1 bi:.45 ci:.35|.1,1,.6|Queixo cai; overshoot 10%.
susto|Susto|salto-para-tras-com-giro-e-queda,surpresa-exagerada-de-desenho-animado|si:.8 se:.3 fr:.5 ps:1 pu:-.6 ma:.5 bl:.9 bc:-.35 de:.4 ci:-.3|.1,.3,.5|Pulo para trás, ombros sobem.
feliz-surpreso|Surpresa feliz|pulinho-no-lugar,brincar-de-esconde-achou|si:.8 se:.8 ps:.7 bc:.85 bo:.5 ma:.65 de:.6 pu:.4 ci:.2|.2,1,.7|Composta.
admiracao|Admiração|olhar-ao-redor|si:.55 se:.6 ps:.5 ma:.45 bc:.25 pu:.7 oy:.7 ci:.6|.7,2,1|Olha para cima, prende o ar.`;
T.desprezo=`
desprezo|Desprezo|parado-em-pe|bc:-.05/.6 la:.35 ps:-.3 oy:-.3 ci:.3 ct:-.15|.4,1,.6|Um lado só da boca.
desdem|Desdém|dar-de-ombros|se:.7/-.1 ps:-.55 bc:-.35/.15 bi:.3 oy:.3 ox:-.6 cg:-.4 ci:.3|.5,1.2,.7|Vira o rosto.
deboche|Deboche|dar-de-ombros,danca-da-galinha|ln:.85 bc:.6/.35 ma:.45 ps:.1/-1 bo:.5 se:.5/.1 ct:-.4|.3,1.2,.5|Língua e uma piscadela.
sarcasmo|Sorriso sarcástico|conversa-calma-gestos-curtos|bc:.7/-.2 se:-.1/.75 ps:-.45 pi:.3 ox:.3 ct:.3|.6,1.5,.8|Assimetria forte.`;
T.sociais=`
sorriso-social|Sorriso social (falso)|acenar-ola|bc:.75 bl:.45 ct:.1|.2,1.5,.15|Só a boca; entra e corta rápido.
sorriso-amarelo|Sorriso amarelo|dar-de-ombros|bc:.5/.25 bl:.8 de:.9 si:.55 ps:.2 su:.5 ox:-.45 ct:.2|.2,1.3,.5|Dentes à mostra sem alegria.
vergonha|Vergonha|andar-timido|si:.5 la:.55 bc:-.3 ps:-.6 oy:-.8 ox:-.3 ru:.85 ci:-.65|.7,2,1.2|Corpo murcho.
constrangimento|Constrangimento|andar-timido,trocar-o-peso-de-uma-perna-para-outra|bc:.45/.3 la:.55 bo:.4 ru:.7 oy:-.5 ox:.7 cg:.4 ci:-.3 ct:.2|.5,1.5,.9|Sorriso que tenta prender.
timidez|Timidez|andar-timido|bc:.45 ru:.6 ps:-.25 oy:.35 ox:-.65 ci:-.45 cg:.3 ct:.35|.5,1.2,.7|Espia de baixo e desvia.
charme|Charme / paquera|trocar-o-peso-de-uma-perna-para-outra,acenar-mulher|bc:.65/.5 ps:-.5 pi:.3 se:.45/.2 pu:.6 ru:.35 ox:.4 ct:.45|.6,1.2,.8|Olha, desvia, olha de novo.
piscadela|Piscadela cúmplice|acenar-ola|ps:-1/0 pi:.7/0 bc:.7/.35 bo:.5/.1 se:-.2/.45 ct:.25|.12,.25,.2|Um olho só.
culpa|Culpa|parado-em-repouso|si:.75 fr:.35 la:.6 bc:-.25 oy:-.45 ox:-.8 ci:-.35 su:.2|.7,1.8,.9|Espia e desvia.
suplica|Súplica|ajoelhar-e-consolar-pessoa-b|si:1 se:-.2 ps:.45 pu:.9 bi:.4 li:.45 bc:-.35 oy:.6 ci:-.25 ct:.2|.6,2,1|Olho de cachorrinho.
gratidao|Gratidão|reverencia-de-dama,apertar-as-maos|bc:.6 bo:.4 si:.5 ps:-.65 ci:-.35 ct:.15|.7,1.5,1|Aceno lento de cabeça.
ternura|Ternura|consolar-com-a-mao-no-ombro|bc:.5 bo:.3 pi:.3 ps:-.45 si:.3 pu:.8 ct:.5 ru:.15|1,2.5,1.2|Olhar demorado.`;
T.cognitivas=`
interesse|Interesse|conversa-calma-gestos-curtos|se:.65 si:.5 ps:.4 pu:.5 ci:-.1 ct:.35 bc:.25 ma:.12|.4,2,.6|Inclina para a frente.
atencao-escuta|Ouvindo com atenção|esperando|se:.2 ps:.15 cg:.55 ct:.4 ox:-.5 la:.15|.5,2.5,.6|Vira o ouvido.
confusao|Confusão|dar-de-ombros,olhar-ao-redor|fr:.5 si:-.55/.7 se:-.3/.8 pi:.35 bc:-.4/.05 bi:.2 ct:.55|.45,1.5,.6|Cabeça inclina 10-15 graus.
ceticismo|Ceticismo|dar-de-ombros|se:.95/-.45 si:.5/-.4 ps:0/-.45 bc:-.4/.2 la:.3 ct:-.35|.4,1.2,.5|Uma sobrancelha lá em cima.
desconfianca|Desconfiança|parado-em-guarda-defensiva|fr:.45 si:-.3 ps:-.42/-.3 pi:.5 ox:.9 la:.45 cg:-.3 ci:-.1|.7,1.8,.8|Olho vai, cabeça quase não.
concentracao|Concentração|digitar-no-notebook,martelar-um-prego|fr:.55 si:-.3 pi:.4 ps:-.3 ln:.68 oy:-.7 ci:-.35|.7,3,.6|Pontinha da língua; quase sem piscar.
pensando|Pensando|pose-de-pensador,sentado-com-tornozelo-no-joelho-mao-no-queixo|si:.3 se:.5/0 oy:.75 ox:.65 bi:.5 la:.5 bc:-.1/.25 ct:-.2|.5,1.5,.5|Olha para cima e de lado.
ideia|Ideia!|surpresa-exagerada-de-desenho-animado|si:.75 se:.85 ps:.65 bc:.7 ma:.4 de:.5 pu:.5 ci:.3|.15,.8,.6|Sai de 'pensando' de repente.
lembrando|Lembrando|sentado-no-chao-relaxando|ps:-.3 oy:.55 ox:-.75 bc:.2 si:.25 ct:-.3 ma:.1|.9,2,.8|Olhar perdido no passado.
determinacao|Determinação|posicao-de-alerta|fr:.65 si:-.45 la:.7 ps:.1 pi:.35 bc:.1 ci:.05|.5,1.5,.6|Queixo firme, aceno curto.
tedio|Tédio|sentado-no-banquinho-maos-no-queixo-inquieto,esperar-o-onibus|ps:-.6 se:.15 bc:-.25 bi:.15 bo:.25 ox:.45 oy:.15 ct:.6|1.2,3,.8|Suspiro e escorrega.
distraido|Distraído|andar-animado-assobiando|bi:.9 se:.3 ps:-.15 oy:.5 ox:.5 ct:-.25|.8,2,.6|Assobia disfarçando.`;
T['físicas']=`
dor|Dor|mancar-com-a-perna-direita-machucada|fr:.8 si:.4 ps:-.7 pi:.8 bo:.6 na:.45 bl:.75 bc:-.5 de:.85 ma:.2 ci:-.15|.15,.8,.7|Encolhe e leva a mão ao local.
dor-aguda|Dor aguda (grito)|escorregar-em-casca-de-banana,cair-de-cara-no-chao|fr:1 si:.6 ps:-1 pi:1 bo:.7 na:.6 ma:1 bl:.6 bc:-.6 de:.8 ln:.2 lg:.5 ru:.5 ci:.6|.1,.7,1|Cabeça joga para trás.
sono|Sono|espreguicar-e-bocejar|ps:-.75/-.65 se:.3 si:.2 ma:.15 ct:.5 ci:-.3|1.5,2.5,.8|Cabeça cai e volta de repente.
bocejo|Bocejo|espreguicar-e-bocejar|ma:1 bi:.35 ps:-1 si:.7 se:.5 ln:.3 lg:.2 ci:.45|1,1.2,1|Espreguiça junto.
cansaco|Cansaço|caminhada-deprimida|ps:-.5 si:.35 se:-.4 ma:.4 bc:-.3 li:.2 su:.55 ru:.3 ci:-.45|1,2.5,1.2|Arfando.
frio|Frio|tremer-de-frio|fr:.6 si:.4 ps:-.35 bl:.8 de:1 la:.2 bc:-.35 pa:.55 ru:.25 ci:-.4|.4,3,.8|Dentes batendo.
calor|Calor|sentado-no-chao-relaxando|su:1 ru:.7 ps:-.4 ma:.5 ln:.65 si:.35 bc:-.2 ci:.2|.8,3,1|Abana o rosto.
tontura|Tontura|andar-de-bebado|ps:-.3/-.7 ox:.7 oy:.6 si:.6/.1 ma:.35 bc:-.2/.25 pa:.35 ct:.7|.6,2,1|Olhos giram, cabeça oscila.
esforco|Esforço|empurrar-objeto-pesado,mover-caixa-pesada|fr:.85 si:-.6 ps:-.55 pi:.9 bo:.75 la:.35 bl:.85 de:.9 ru:.75 su:.6 ci:-.2|.4,1.8,.8|Prende a respiração.
comendo-gostoso|Saboreando|jantar-comer-a-mesa|bc:.7 ps:-.9 bo:.7 la:.5 ln:.3 si:.4 ct:.35|.4,1.5,.7|Mastiga devagar.
fome|Desejo de comida|jantar-comer-a-mesa,beber-refrigerante|ln:.7 ma:.35 bc:.4 ps:.35 pu:.9 si:.4 oy:-.4 ci:-.15|.5,1.5,.7|Lambe os lábios.`;
T.terror=`
pressentimento|Pressentimento (tem algo ali)|olhar-ao-redor|ox:-1 si:.4 fr:.25 ps:.4 la:.25 pu:-.3 cg:-.1|.3,1.5,.6|Só o olho se mexe.
pavor-paralisante|Ver a assombração|parado-em-pe|si:1 se:.8 ps:1 pu:-1 ma:.9 bl:.3 bc:-.4 pa:1 su:.5 ci:.05|.25,2,1.2|Grito que não sai.
grito-de-terror|Grito de terror|ficar-com-medo-encolhido,correr-rapido|si:1 fr:.75 ps:.9 pu:-.8 ma:1 bl:1 bc:-.7 ls:.6 li:.7 de:1 ln:.4 pa:.6 lg:.4 ci:.4|.1,1.2,.8|Boca no limite.
transe|Transe / enfeitiçado|andar-de-zumbi|ps:.45 pu:1 ma:.2 pa:.4 oy:.1 ct:.15|2,4,2|Olhar vazio, não pisca.
possuido|Possuído|andar-de-zumbi|oy:1 ps:.3 pi:.4 pu:-1 bc:.5/-.7 ma:.55 de:.7 pa:.9 fr:.3 ct:-.8 ci:-.2|.6,2.5,1.5|Olhos virados, cabeça torta.
sorriso-macabro|Sorriso macabro|andar-furtivo|bc:1 bl:1 de:1 ma:.15 ps:.7 pu:-.8 si:-.5 fr:.5 ci:-.55|1.8,3,1.5|Sorriso sem os olhos, lento demais.
olhar-ameacador|Olhar ameaçador|andar-furtivo,parado-em-pe|fr:.8 si:-.9 se:.5 oy:.7 ps:-.2 bc:.15/.05 ci:-.8|1,3,1.2|Olha por baixo da testa.
riso-maligno|Riso maligno|rir-em-pe,gargalhar|fr:.7 si:-.8 se:.6 bc:.9/.7 ma:.8 de:1 bl:.7 pi:.6 ci:.5 ct:-.2|.5,2,1|Vilão de folclore.
assombrado-esgotado|Assombrado (noites sem dormir)|andar-com-cuidado|ps:.2/0 pi:.75 si:.7 se:-.5 ma:.2 bc:-.35 pa:.8 su:.25 pu:-.4 oy:-.2 ci:-.2|1.5,3,2|Olheiras; sobressaltos.
espiando-escondido|Espiando escondido|andar-agachado,andar-sorrateiro|ox:.9 ps:.6 si:.55 la:.8 su:.45 ct:-.45 cg:.6|.5,2,.5|Prende a respiração.`;
const out=[];
for(const [cat,txt] of Object.entries(T)) for(const l of txt.trim().split('\n')){
 const [id,nome_pt,corpo,cs,tp,nota]=l.split('|'); const canais={};
 for(const tok of cs.split(' ')){const [k,v]=tok.split(':');
  if(PAR[k]){const [a,b]=v.split('/').map(Number);canais[PAR[k]+'_E']=a;canais[PAR[k]+'_D']=b===undefined?Math.round(a*90)/100:b;}
  else{if(!UM[k])throw new Error(id+' chave '+k);canais[UM[k]]=Number(v);}}
 for(const k in canais)if(!canais[k])delete canais[k];
 const [entra,segura,sai]=tp.split(',').map(Number);
 out.push({id,nome_pt,categoria:cat,canais,corpo:corpo.split(','),tempo:{entra,segura,sai},nota});
}
const S=path.resolve(__dirname,'..');
const j='[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n]';
fs.writeFileSync(path.join(S,'expressoes.json'),j+'\n');
fs.writeFileSync(path.join(S,'expressoes.js'),'window.EXPRESSOES='+j+';\n');
