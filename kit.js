// kit.js — peças de personagem (rosto, olhos, boca, dentes, cabelo, marcas...) que variam com a idade.
// Kit.criar({ idade, sexo, semente, ...escolhas }) -> ficha para Rosto.desenhar(ctx, canais, ficha)
// Mesma semente = mesmo personagem. Qualquer peça pode ser escolhida pelo nome; o resto é sorteado.
(function (raiz) {
  'use strict';

  const PELES = { clara: '#f0c8a8', rosada: '#e8b698', morena_clara: '#daa885', morena: '#c99670', parda: '#b27c56', negra_clara: '#94603f', negra: '#70462f', retinta: '#4f3224' };
  const CORES_CABELO = { preto: '#1e1614', castanho_escuro: '#33211a', castanho: '#5a3822', castanho_claro: '#8a5c34', loiro: '#c89a50', ruivo: '#9a4520', grisalho: '#8d8680', branco: '#d6d0c8' };
  const IRIS = { castanho_escuro: '#3a2010', castanho: '#5a3216', mel: '#8a5a1c', verde: '#4a6a3a', azul: '#3a6a92', cinza: '#66747e' };
  const ROUPAS = ['#2c6a78', '#2c8078', '#35608c', '#8a3c4a', '#6a4a8a', '#b0642c', '#4a7a3a', '#a83c34', '#3c4658', '#c09030'];

  const ROSTOS = {
    redondo:     { larg: 92, queixo: 98,  mand: 0.55, boch: 1.05, testa: 1 },
    oval:        { larg: 84, queixo: 103, mand: 0.5,  boch: 0.98, testa: 1 },
    quadrado:    { larg: 91, queixo: 106, mand: 0.95, boch: 1.01, testa: 1.02 },
    comprido:    { larg: 80, queixo: 116, mand: 0.6,  boch: 0.97, testa: 0.98 },
    coracao:     { larg: 87, queixo: 104, mand: 0.2,  boch: 0.93, testa: 1.04 },
    largo:       { larg: 97, queixo: 103, mand: 0.8,  boch: 1.04, testa: 0.98 },
    magro:       { larg: 79, queixo: 106, mand: 0.45, boch: 0.89, testa: 1.03 },
    bochechudo:  { larg: 92, queixo: 101, mand: 0.62, boch: 1.1,  testa: 0.96 }
  };
  const OLHOS = {
    redondos:  { olho: 1.1,  olhoAlt: 1.12, olhoIncl: 0,    olhoDist: 1,    palpebra: 0 },
    amendoados:{ olho: 1.04, olhoAlt: 0.88, olhoIncl: 2.5,  olhoDist: 1,    palpebra: 0 },
    puxados:   { olho: 0.98, olhoAlt: 0.66, olhoIncl: 4,    olhoDist: 1.02, palpebra: 0.06 },
    caidos:    { olho: 1,    olhoAlt: 0.92, olhoIncl: -4,   olhoDist: 1,    palpebra: 0.1 },
    grandes:   { olho: 1.24, olhoAlt: 1.05, olhoIncl: 0.5,  olhoDist: 1.03, palpebra: 0 },
    pequenos:  { olho: 0.82, olhoAlt: 0.9,  olhoIncl: 0,    olhoDist: 0.96, palpebra: 0 },
    juntos:    { olho: 1,    olhoAlt: 1,    olhoIncl: 0,    olhoDist: 0.86, palpebra: 0 },
    afastados: { olho: 1,    olhoAlt: 0.95, olhoIncl: 1,    olhoDist: 1.14, palpebra: 0 },
    pesados:   { olho: 1,    olhoAlt: 0.9,  olhoIncl: -1,   olhoDist: 1,    palpebra: 0.24 }
  };
  const SOBRANCELHAS = {
    finas:     { sobr: 0.4,  sobrArco: 1.1 },
    medias:    { sobr: 0.85, sobrArco: 1 },
    grossas:   { sobr: 1.6,  sobrArco: 0.8 },
    arqueadas: { sobr: 0.75, sobrArco: 1.9 },
    retas:     { sobr: 1,    sobrArco: 1, sobrReta: true },
    falhada:   { sobr: 1.1,  sobrArco: 0.9, sobrFalha: 1 }
  };
  const NARIZES = {
    botao:     { nariz: 0.7,  narizDy: -3, ponta: 0 },
    pequeno:   { nariz: 0.82, narizDy: -1, ponta: 0 },
    medio:     { nariz: 1,    narizDy: 0,  ponta: 0 },
    largo:     { nariz: 1.38, narizDy: 1,  ponta: 0 },
    comprido:  { nariz: 1,    narizDy: 9,  ponta: 0.3 },
    adunco:    { nariz: 1.12, narizDy: 4,  ponta: 1 },
    grande:    { nariz: 1.3,  narizDy: 6,  ponta: 0.4 }
  };
  const BOCAS = {
    fina:      { bocaW: 1,    fina: 0.55 },
    media:     { bocaW: 1,    fina: 0.95 },
    carnuda:   { bocaW: 1.05, fina: 1.55 },
    larga:     { bocaW: 1.26, fina: 0.95 },
    pequena:   { bocaW: 0.78, fina: 1.1 },
    coracao:   { bocaW: 0.86, fina: 1.4 }
  };

  const base = { cor: [242, 237, 224], larg: 0.74, alt: 0, curva: 2, centrais: 0.8, vao: 0 };
  const D = (o) => Object.assign({}, base, o);
  const DENTES = {
    certinhos:      D({ larg: 0.76, curva: 3.2, centrais: 1.1 }),
    retos:          D({ curva: 0.6, centrais: 0.2, larg: 0.8 }),
    coelho:         D({ centrais: 4, alt: 0.4, larg: 0.68 }),
    separados:      D({ vao: 2.4 }),
    tortos:         D({ torto: [-0.34, 2.6], curva: 0.9, cor: [232, 221, 194] }),
    lascado:        D({ falta: [0.17, 0.09], cor: [236, 228, 208] }),
    amarelados:     D({ cor: [214, 192, 140], curva: 1.2 }),
    falhos:         D({ cor: [216, 196, 152], larg: 0.68, alt: -1.2, curva: 1.6, centrais: 0.4, vao: 2.2, falta: [-0.5, 0.2] }),
    bem_falhos:     D({ cor: [206, 184, 138], larg: 0.62, alt: -1, centrais: 0.2, vao: 3.4, falta: [0.42, 0.3] }),
    dente_de_ouro:  D({ ouro: 0.36, cor: [234, 224, 200] }),
    aparelho:       D({ aparelho: '#3c7fd0', larg: 0.76, curva: 2.4 }),
    janelinha:      D({ cor: [245, 242, 233], larg: 0.62, alt: -0.5, curva: 1.2, centrais: 2.6, vao: 1.1, falta: [0.42, 0.17] }),
    de_leite:       D({ cor: [247, 245, 238], larg: 0.6, alt: -1.4, curva: 1, centrais: 0.5, vao: 1.6 }),
    primeiros:      D({ bebe: true, cor: [248, 246, 240] }),
    sem_dentes:     D({ sem: true }),
    dentadura:      D({ cor: [250, 248, 244], larg: 0.82, curva: 1, centrais: 0, alt: 0.8 })
  };

  const PENTEADOS = ['curtinho', 'curto', 'espetado', 'longo', 'chanel', 'rabo', 'trancas', 'coque', 'cacheado', 'blackpower', 'calvo', 'careca', 'bebe', 'raspado', 'degrade', 'topete', 'social', 'moicano', 'dreads'];
  const BARBAS = ['nenhuma', 'porfazer', 'cavanhaque', 'cheia', 'longa', 'queixo', 'costeletas'];
  const BIGODES = ['padrao', 'fino', 'grosso', 'guidao'];
  const MARCAS = ['sardas', 'pinta', 'covinhas', 'rosadas', 'olheiras', 'rugas', 'manchas', 'cicatriz', 'nascenca'];

  // o que cada idade permite (o primeiro de cada lista é o mais comum) e como ela muda as proporções
  const IDADES = {
    bebe:        { nome: 'bebê (0 a 2)', larg: 1.02, queixo: 0.8,  cranio: 112, olho: 1.3,  nariz: 0.55, sobr: 0.3,  pesc: 26, olhoDy: 9,  narizDy: 1,  bocaDy: -6, ruga: 0.15, vinco: 0, corado: 0.45, escala: 0.86,
      rostos: ['bochechudo', 'redondo'], narizes: ['botao'], bocas: ['pequena', 'coracao'], dentes: ['primeiros', 'sem_dentes'], penteados: ['bebe', 'careca', 'cacheado'], penteadosF: ['bebe', 'cacheado'], marcas: ['rosadas', 'covinhas'], cabelos: ['preto', 'castanho', 'castanho_claro', 'loiro', 'ruivo'] },
    crianca:     { nome: 'criança (3 a 11)', larg: 1.02, queixo: 0.95, cranio: 106, olho: 1.1, nariz: 0.78, sobr: 0.85, pesc: 33, olhoDy: 4, narizDy: 0, bocaDy: -2, ruga: 0.3, vinco: 0, corado: 0.38, escala: 0.93,
      rostos: ['redondo', 'oval', 'bochechudo', 'coracao'], narizes: ['botao', 'pequeno'], bocas: ['media', 'pequena', 'carnuda', 'larga'], dentes: ['janelinha', 'de_leite', 'coelho', 'separados'], penteados: ['curtinho', 'espetado', 'cacheado', 'blackpower', 'degrade', 'raspado', 'moicano', 'social'], penteadosF: ['chanel', 'trancas', 'rabo', 'longo', 'cacheado', 'blackpower'], marcas: ['sardas', 'covinhas', 'pinta', 'nascenca', 'rosadas'] },
    adolescente: { nome: 'adolescente (12 a 19)', larg: 0.96, queixo: 1.01, cranio: 101, olho: 1.04, nariz: 0.92, sobr: 1, pesc: 36, olhoDy: 1, narizDy: 0, bocaDy: 0, ruga: 0.4, vinco: 0, corado: 0.3, escala: 0.97,
      rostos: ['oval', 'magro', 'redondo', 'comprido', 'coracao'], dentes: ['aparelho', 'certinhos', 'separados', 'coelho', 'tortos'], penteados: ['degrade', 'topete', 'moicano', 'dreads', 'raspado', 'espetado', 'curtinho', 'blackpower', 'cacheado'], penteadosF: ['longo', 'rabo', 'chanel', 'trancas', 'cacheado', 'blackpower'], marcas: ['sardas', 'olheiras', 'pinta', 'covinhas', 'cicatriz'] },
    adulto:      { nome: 'adulto (20 a 39)', larg: 1, queixo: 1.04, cranio: 100, olho: 0.98, nariz: 1, sobr: 1.05, pesc: 41, olhoDy: 0, narizDy: 0, bocaDy: 0, ruga: 0.65, vinco: 0.04, corado: 0.22, escala: 1,
      dentes: ['certinhos', 'retos', 'separados', 'tortos', 'lascado', 'dente_de_ouro'], penteados: ['curto', 'espetado', 'blackpower', 'cacheado', 'careca', 'degrade', 'topete', 'social', 'raspado', 'dreads'], penteadosF: ['longo', 'chanel', 'rabo', 'trancas', 'coque', 'cacheado', 'blackpower'], marcas: ['pinta', 'covinhas', 'sardas', 'cicatriz', 'olheiras', 'nascenca'] },
    maduro:      { nome: 'maduro (40 a 59)', larg: 1.01, queixo: 1.04, cranio: 100, olho: 0.95, nariz: 1.08, sobr: 1.05, pesc: 43, olhoDy: 0, narizDy: 1, bocaDy: 0, ruga: 0.85, vinco: 0.16, corado: 0.2, escala: 1,
      dentes: ['amarelados', 'retos', 'tortos', 'lascado', 'dente_de_ouro', 'certinhos'], penteados: ['social', 'curto', 'calvo', 'careca', 'raspado', 'cacheado'], penteadosF: ['chanel', 'coque', 'longo', 'rabo', 'cacheado'], marcas: ['olheiras', 'rugas', 'pinta', 'cicatriz'], cabelos: ['castanho_escuro', 'preto', 'castanho', 'grisalho'] },
    idoso:       { nome: 'idoso (60+)', larg: 1, queixo: 1, cranio: 99, olho: 0.92, nariz: 1.16, sobr: 0.85, pesc: 40, olhoDy: 1, narizDy: 3, bocaDy: 1, ruga: 1, vinco: 0.32, corado: 0.22, escala: 0.98,
      bocas: ['fina', 'media', 'larga', 'pequena'], dentes: ['falhos', 'bem_falhos', 'dentadura', 'amarelados', 'sem_dentes'], penteados: ['calvo', 'careca', 'curto', 'social', 'raspado'], penteadosF: ['coque', 'chanel', 'cacheado'], marcas: ['rugas', 'manchas', 'olheiras', 'pinta'], sempre: ['rugas'], cabelos: ['branco', 'grisalho'] }
  };

  function sorteador(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function criar(o) {
    o = o || {};
    const idade = IDADES[o.idade] ? o.idade : 'adulto', I = IDADES[idade], sexo = o.sexo === 'm' ? 'm' : 'f', semente = o.semente === undefined ? 1 : o.semente;
    const r = sorteador(semente * 7919 + 13), um = (l) => l[Math.floor(r() * l.length)];
    const pega = (nome, tabela, lista) => { const sorteado = um(lista || Object.keys(tabela)); return o[nome] && (Array.isArray(tabela) ? tabela.indexOf(o[nome]) >= 0 : tabela[o[nome]]) ? o[nome] : sorteado; };

    const escolha = {
      pele: pega('pele', PELES),
      rosto: pega('rosto', ROSTOS, I.rostos),
      olhos: pega('olhos', OLHOS),
      iris: pega('iris', IRIS, ['castanho_escuro', 'castanho_escuro', 'castanho', 'castanho', 'mel', 'verde', 'azul', 'cinza']),
      sobrancelhas: pega('sobrancelhas', SOBRANCELHAS, sexo === 'f' ? ['medias', 'finas', 'arqueadas', 'retas'] : ['medias', 'grossas', 'retas', 'arqueadas', 'falhada']),
      nariz: pega('nariz', NARIZES, I.narizes),
      boca: pega('boca', BOCAS, I.bocas),
      dentes: pega('dentes', DENTES, I.dentes),
      penteado: pega('penteado', PENTEADOS, sexo === 'f' ? I.penteadosF : I.penteados),
      cabelo: pega('cabelo', CORES_CABELO, I.cabelos || ['preto', 'preto', 'castanho_escuro', 'castanho_escuro', 'castanho', 'castanho_claro', 'loiro', 'ruivo']),
    };
    const temBarba = sexo === 'm' && (idade === 'adulto' || idade === 'maduro' || idade === 'idoso');
    escolha.barba = pega('barba', BARBAS, temBarba ? (idade === 'idoso' ? ['nenhuma', 'cheia', 'longa', 'costeletas', 'cavanhaque'] : ['nenhuma', 'nenhuma', 'porfazer', 'cavanhaque', 'cheia', 'queixo', 'costeletas']) : ['nenhuma']);
    escolha.bigode = o.bigode !== undefined ? !!o.bigode : temBarba && escolha.barba !== 'porfazer' && r() < 0.35;

    escolha.tipoBigode = pega('tipoBigode', BIGODES);

    let marcas = o.marcas;
    if (!marcas) { marcas = (I.sempre || []).slice(); const n = Math.floor(r() * 3); for (let i = 0; i < n; i++) { const m = um(I.marcas); if (marcas.indexOf(m) < 0) marcas.push(m); } }
    escolha.marcas = marcas.slice();

    const R = ROSTOS[escolha.rosto], O = OLHOS[escolha.olhos], S = SOBRANCELHAS[escolha.sobrancelhas], N = NARIZES[escolha.nariz], B = BOCAS[escolha.boca];
    const masc = sexo === 'm' && idade !== 'bebe' && idade !== 'crianca';
    const roupa = um(ROUPAS), brinco = sexo === 'f' && idade !== 'bebe' && r() < 0.4 ? '#d8a83c' : null;
    const pele = PELES[escolha.pele], escura = parseInt(pele.slice(1, 3), 16) < 0x98;

    return Object.assign({
      id: [idade, sexo, semente].join('-'), idade, sexo, semente, escolha, escala: I.escala,
      pele, iris: IRIS[escolha.iris], labio: escura ? '#8a4440' : sexo === 'f' && !['bebe', 'crianca', 'idoso'].includes(idade) ? '#b04a48' : '#a85a4a',
      cabelo: CORES_CABELO[escolha.cabelo], roupa, brinco,
      larg: R.larg * I.larg * (masc ? 1.03 : 1), queixo: R.queixo * I.queixo * (masc ? 1.02 : 1), mand: Math.min(1, R.mand + (masc ? 0.2 : 0)), boch: R.boch, testa: R.testa, cranio: I.cranio,
      olho: O.olho * I.olho, olhoAlt: O.olhoAlt, olhoIncl: O.olhoIncl, olhoDist: O.olhoDist, palpebra: O.palpebra,
      sobr: S.sobr * I.sobr, sobrArco: S.sobrArco, sobrReta: !!S.sobrReta, sobrFalha: S.sobrFalha,
      nariz: N.nariz * I.nariz, narizDy: N.narizDy + I.narizDy, ponta: N.ponta,
      bocaW: B.bocaW * (idade === 'bebe' ? 0.78 : 1), fina: B.fina * (idade === 'idoso' ? 0.75 : idade === 'bebe' ? 0.6 : 1), bocaDy: I.bocaDy, olhoDy: I.olhoDy,
      pesc: I.pesc * (masc ? 1.16 : 1), ruga: I.ruga, vinco: I.vinco, corado: I.corado, infantil: idade === 'bebe' || idade === 'crianca', idosa: idade === 'idoso',
      cilios: sexo === 'f' && idade !== 'bebe', penteado: escolha.penteado, dentes: DENTES[escolha.dentes],
      bigode: !!escolha.bigode, barba: escolha.barba === 'nenhuma' ? null : escolha.barba, bigodeTipo: escolha.tipoBigode,
      marcas: escolha.marcas
    }, o.ajustes || {});
  }

  const Kit = { criar, PELES, CORES_CABELO, IRIS, ROSTOS, OLHOS, SOBRANCELHAS, NARIZES, BOCAS, DENTES, PENTEADOS, BARBAS, BIGODES, MARCAS, IDADES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kit;
  if (raiz) raiz.Kit = Kit;
})(typeof window !== 'undefined' ? window : null);
