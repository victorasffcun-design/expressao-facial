// kit.js — peças de personagem (rosto, olhos, boca, dentes, cabelo, marcas...) que variam com a idade.
// Kit.criar({ idade, sexo, semente, ...escolhas }) -> ficha para Rosto.desenhar(ctx, canais, ficha)
// Kit.elenco([opcoes, ...], minimo) -> fichas bem diferentes entre si; Kit.diferenca(a, b) -> distância de geometria.
// Mesma semente = mesmo personagem. Qualquer peça pode ser escolhida pelo nome; o resto é sorteado.
(function (raiz) {
  'use strict';

  const PELES = { clara: '#f0c8a8', rosada: '#e8b698', morena_clara: '#daa885', morena: '#c99670', parda: '#b27c56', negra_clara: '#94603f', negra: '#70462f', retinta: '#4f3224' };
  const CORES_CABELO = { preto: '#1e1614', castanho_escuro: '#33211a', castanho: '#5a3822', castanho_claro: '#8a5c34', loiro: '#c89a50', ruivo: '#9a4520', grisalho: '#8d8680', branco: '#d6d0c8' };
  const IRIS = { castanho_escuro: '#3a2010', castanho: '#5a3216', mel: '#8a5a1c', verde: '#4a6a3a', azul: '#3a6a92', cinza: '#66747e' };
  const ROUPAS = ['#2c6a78', '#2c8078', '#35608c', '#8a3c4a', '#6a4a8a', '#b0642c', '#4a7a3a', '#a83c34', '#3c4658', '#c09030'];

  // Silhueta da cabeça. larg = meia largura nas orelhas; topoW = largura do topo; testa/boch = largura nas têmporas/bochechas;
  // bochY = altura da bochecha (- = maçã alta, + = caída); testaAlt = altura do crânio; encovado = bochecha funda
  const ROSTOS = {
    redondo:    { larg: 93, queixo: 97, mand: 0.6, boch: 1.03, testa: 1, topoW: 0.5, testaAlt: 0.98, bochY: 3 },
    oval:       { larg: 82, queixo: 106, mand: 0.46, boch: 0.97, testa: 1, topoW: 0.46, testaAlt: 1.04, bochY: 0 },
    quadrado:   { larg: 90, queixo: 105, mand: 0.92, boch: 1.02, testa: 1.02, topoW: 0.57, testaAlt: 0.96, bochY: 4 },
    comprido:   { larg: 75, queixo: 118, mand: 0.6, boch: 0.98, testa: 0.98, topoW: 0.47, testaAlt: 1.08, bochY: 3 },
    coracao:    { larg: 90, queixo: 107, mand: 0.2, boch: 0.92, testa: 1.06, topoW: 0.54, testaAlt: 1.03, bochY: -5 },
    largo:      { larg: 101, queixo: 97, mand: 0.78, boch: 1, testa: 0.98, topoW: 0.52, testaAlt: 0.93, bochY: 2 },
    magro:      { larg: 77, queixo: 111, mand: 0.42, boch: 0.9, testa: 1.03, topoW: 0.48, testaAlt: 1.04, bochY: -4, encovado: 0.75 },
    bochechudo: { larg: 89, queixo: 101, mand: 0.75, boch: 1.1, testa: 0.95, topoW: 0.47, testaAlt: 0.97, bochY: 7 },
    pera:       { larg: 86, queixo: 107, mand: 0.9, boch: 1.08, testa: 0.94, topoW: 0.47, testaAlt: 1, bochY: 10 },
    losango:    { larg: 89, queixo: 110, mand: 0.22, boch: 0.96, testa: 0.95, topoW: 0.46, testaAlt: 1.06, bochY: -7, encovado: 0.35 },
    ovo:        { larg: 86, queixo: 101, mand: 0.27, boch: 0.92, testa: 1.07, topoW: 0.55, testaAlt: 1.11, bochY: -3 },
    tijolo:     { larg: 79, queixo: 114, mand: 0.9, boch: 1.02, testa: 1.03, topoW: 0.57, testaAlt: 0.99, bochY: 6 }
  };
  // d = quanto o tipo desce (ou sobe) a ponta do queixo; sobra = espaço a mais que ele pede embaixo da boca
  const QUEIXOS = { redondo: { d: 0, sobra: 0 }, pontudo: { d: 4, sobra: 0 }, quadrado: { d: 0, sobra: 0 }, furo: { d: 1, sobra: 5 }, recuado: { d: -4, sobra: 2 }, duplo: { d: -3, sobra: 0 }, saliente: { d: 3, sobra: 7 } };
  const TESTAS = { baixa: { alt: 0.93, olho: -3 }, media: { alt: 1, olho: 0 }, alta: { alt: 1.08, olho: 4 } };
  const ORELHAS = { pequenas: { orelha: 0.78 }, medias: { orelha: 0.94 }, grandes: { orelha: 1.14 }, abano: { orelha: 0.98, orelhaAba: 1.32 }, baixas: { orelha: 1, orelhaDy: 7 } };
  const OLHOS = {
    redondos:    { olho: 1.07, olhoW: 0.95, olhoAlt: 1.12, olhoIncl: 0,    olhoDist: 1,    palpebra: 0 },
    amendoados:  { olho: 1,    olhoW: 1.1,  olhoAlt: 0.86, olhoIncl: 3,    olhoDist: 1,    palpebra: 0 },
    puxados:     { olho: 0.95, olhoW: 1.1,  olhoAlt: 0.68, olhoIncl: 4.5,  olhoDist: 1.03, palpebra: 0.04 },
    caidos:      { olho: 1,    olhoW: 1.03, olhoAlt: 0.92, olhoIncl: -5.5, olhoDist: 1,    palpebra: 0.1 },
    grandes:     { olho: 1.2,  olhoW: 1.16, olhoAlt: 1.02, olhoIncl: 0.5,  olhoDist: 1.03, palpebra: 0 },
    pequenos:    { olho: 0.8,  olhoW: 0.82, olhoAlt: 0.94, olhoIncl: 0,    olhoDist: 0.95, palpebra: 0 },
    juntos:      { olho: 0.95, olhoW: 0.9,  olhoAlt: 1,    olhoIncl: 0,    olhoDist: 0.84, palpebra: 0 },
    afastados:   { olho: 0.97, olhoW: 0.95, olhoAlt: 0.95, olhoIncl: 1,    olhoDist: 1.17, palpebra: 0 },
    pesados:     { olho: 1.02, olhoW: 1.08, olhoAlt: 0.92, olhoIncl: -1.5, olhoDist: 1,    palpebra: 0.24, bolsa: 0.45 },
    esbugalhados:{ olho: 1.12, olhoW: 1.05, olhoAlt: 1.12, olhoIncl: 0,    olhoDist: 1.02, palpebra: 0, irisTam: 0.86, bolsa: 0.35 },
    miudos:      { olho: 0.78, olhoW: 0.74, olhoAlt: 1.04, olhoIncl: 0,    olhoDist: 1,    palpebra: 0, irisTam: 1.08 }
  };
  const SOBRANCELHAS = {
    finas:     { sobr: 0.4,  sobrArco: 1.1 },
    medias:    { sobr: 0.85, sobrArco: 1 },
    grossas:   { sobr: 1.4,  sobrArco: 0.8 },
    arqueadas: { sobr: 0.75, sobrArco: 1.9 },
    retas:     { sobr: 1,    sobrArco: 1, sobrReta: true },
    falhada:   { sobr: 1.1,  sobrArco: 0.9, sobrFalha: 1 },
    caidas:    { sobr: 0.9,  sobrArco: 1.1, sobrIncl: -4 },
    bravas:    { sobr: 1.3,  sobrArco: 0.8, sobrIncl: 3.5 },
    juntas:    { sobr: 1.25, sobrArco: 0.8, sobrJunta: true }
  };
  // tipo = desenho em rosto.js; fundo = quanto ele desce abaixo da base (em unidades de nariz)
  const NARIZES = {
    botao:      { nariz: 0.95, narizDy: -4, narizTipo: 'botao', fundo: 6 },
    pequeno:    { nariz: 0.8,  narizDy: -2, narizTipo: 'arrebitado', fundo: 5 },
    medio:      { nariz: 0.92, narizDy: 0,  narizTipo: 'reto', fundo: 8 },
    largo:      { nariz: 1.12, narizDy: 0,  narizTipo: 'largo', fundo: 7 },
    comprido:   { nariz: 1.18, narizDy: 8, narizTipo: 'fino', fundo: 9 },
    adunco:     { nariz: 1.14, narizDy: 4,  narizTipo: 'gancho', fundo: 13 },
    grande:     { nariz: 1.28, narizDy: 4,  narizTipo: 'batata', fundo: 10 },
    bola:       { nariz: 1.12, narizDy: 0,  narizTipo: 'bola', fundo: 11 },
    batata:     { nariz: 0.98, narizDy: 0,  narizTipo: 'batata', fundo: 10 },
    arrebitado: { nariz: 1.1,  narizDy: -4, narizTipo: 'arrebitado', fundo: 5 },
    triangular: { nariz: 1.08, narizDy: 3,  narizTipo: 'triangular', fundo: 8 }
  };
  // labioCima/labioBaixo multiplicam fina; bocaIncl = canto parado (+ sobe, - desce); arcoBoca = profundidade do "coração"
  const BOCAS = {
    fina:      { bocaW: 1.08, fina: 0.5 },
    media:     { bocaW: 1,    fina: 0.95 },
    carnuda:   { bocaW: 1.1,  fina: 1.5 },
    larga:     { bocaW: 1.27, fina: 0.8 },
    pequena:   { bocaW: 0.78, fina: 0.95 },
    coracao:   { bocaW: 0.82, fina: 1.35, arcoBoca: 0.5 },
    caida:     { bocaW: 1.15, fina: 0.75, bocaIncl: -0.24 },
    sorriso:   { bocaW: 1.2,  fina: 0.8,  bocaIncl: 0.26 },
    beicuda:   { bocaW: 0.92, fina: 1.1,  labioCima: 0.65, labioBaixo: 1.4 },
    torta:     { bocaW: 1.12, fina: 0.8,  bocaTorta: 0.15 }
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
    bebe:        { nome: 'bebê (0 a 2)', larg: 1.02, queixo: 0.8,  cranio: 112, olho: 1.3,  nariz: 0.55, sobr: 0.3,  pesc: 26, olhoDy: 9,  narizDy: 1,  bocaDy: -6, ruga: 0.15, vinco: 0, corado: 0.45, escala: 0.86, exagero: 0.8,
      rostos: ['bochechudo', 'redondo', 'ovo', 'pera', 'largo'], queixos: ['redondo', 'redondo', 'duplo', 'recuado', 'furo'], olhosL: ['redondos', 'grandes', 'grandes', 'amendoados', 'miudos', 'puxados', 'afastados', 'caidos'], narizes: ['botao', 'pequeno', 'bola'], bocas: ['pequena', 'coracao', 'media', 'caida', 'sorriso', 'beicuda'], dentes: ['primeiros', 'sem_dentes'], penteados: ['bebe', 'careca', 'cacheado'], penteadosF: ['bebe', 'cacheado'], marcas: ['rosadas', 'covinhas'], cabelos: ['preto', 'castanho', 'castanho_claro', 'loiro', 'ruivo'] },
    crianca:     { nome: 'criança (3 a 11)', larg: 1.02, queixo: 0.95, cranio: 106, olho: 1.1, nariz: 0.78, sobr: 0.85, pesc: 33, olhoDy: 4, narizDy: 0, bocaDy: -2, ruga: 0.3, vinco: 0, corado: 0.38, escala: 0.93, exagero: 0.95,
      rostos: ['redondo', 'oval', 'bochechudo', 'coracao', 'ovo', 'largo', 'pera', 'quadrado', 'comprido'], queixos: ['redondo', 'redondo', 'pontudo', 'recuado', 'furo'], narizes: ['botao', 'pequeno', 'bola', 'arrebitado', 'batata', 'largo', 'medio'], dentes: ['janelinha', 'de_leite', 'coelho', 'separados'], penteados: ['curtinho', 'espetado', 'cacheado', 'blackpower', 'degrade', 'raspado', 'moicano', 'social'], penteadosF: ['chanel', 'trancas', 'rabo', 'longo', 'cacheado', 'blackpower'], marcas: ['sardas', 'covinhas', 'pinta', 'nascenca', 'rosadas'] },
    adolescente: { nome: 'adolescente (12 a 19)', larg: 0.96, queixo: 1.01, cranio: 101, olho: 1.04, nariz: 0.92, sobr: 1, pesc: 36, olhoDy: 1, narizDy: 0, bocaDy: 0, ruga: 0.4, vinco: 0, corado: 0.3, escala: 0.97, exagero: 0.95, dentes: ['aparelho', 'certinhos', 'separados', 'coelho', 'tortos'], penteados: ['degrade', 'topete', 'moicano', 'dreads', 'raspado', 'espetado', 'curtinho', 'blackpower', 'cacheado'], penteadosF: ['longo', 'rabo', 'chanel', 'trancas', 'cacheado', 'blackpower'], marcas: ['sardas', 'olheiras', 'pinta', 'covinhas', 'cicatriz'] },
    adulto:      { nome: 'adulto (20 a 39)', larg: 1, queixo: 1.04, cranio: 100, olho: 0.98, nariz: 1, sobr: 1.05, pesc: 41, olhoDy: 0, narizDy: 0, bocaDy: 0, ruga: 0.65, vinco: 0.04, corado: 0.22, escala: 1,
      dentes: ['certinhos', 'retos', 'separados', 'tortos', 'lascado', 'dente_de_ouro'], penteados: ['curto', 'espetado', 'blackpower', 'cacheado', 'careca', 'degrade', 'topete', 'social', 'raspado', 'dreads'], penteadosF: ['longo', 'chanel', 'rabo', 'trancas', 'coque', 'cacheado', 'blackpower'], marcas: ['pinta', 'covinhas', 'sardas', 'cicatriz', 'olheiras', 'nascenca'] },
    maduro:      { nome: 'maduro (40 a 59)', larg: 1.01, queixo: 1.04, cranio: 100, olho: 0.95, nariz: 1.08, sobr: 1.05, pesc: 43, olhoDy: 0, narizDy: 1, bocaDy: 0, ruga: 0.85, vinco: 0.16, corado: 0.2, escala: 1,
      dentes: ['amarelados', 'retos', 'tortos', 'lascado', 'dente_de_ouro', 'certinhos'], penteados: ['social', 'curto', 'calvo', 'careca', 'raspado', 'cacheado'], penteadosF: ['chanel', 'coque', 'longo', 'rabo', 'cacheado'], marcas: ['olheiras', 'rugas', 'pinta', 'cicatriz'], cabelos: ['castanho_escuro', 'preto', 'castanho', 'grisalho'] },
    idoso:       { nome: 'idoso (60+)', larg: 1, queixo: 1, cranio: 99, olho: 0.92, nariz: 1.16, sobr: 0.85, pesc: 40, olhoDy: 1, narizDy: 3, bocaDy: 1, ruga: 1, vinco: 0.32, corado: 0.22, escala: 0.98,
      bocas: ['fina', 'fina', 'media', 'larga', 'pequena', 'caida', 'sorriso', 'beicuda', 'torta'], dentes: ['falhos', 'bem_falhos', 'dentadura', 'amarelados', 'sem_dentes'], penteados: ['calvo', 'careca', 'curto', 'social', 'raspado'], penteadosF: ['coque', 'chanel', 'cacheado'], marcas: ['rugas', 'manchas', 'olheiras', 'pinta'], sempre: ['rugas'], cabelos: ['branco', 'grisalho'] }
  };

  function sorteador(s) { s = (s >>> 0) || 1; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.copia = () => sorteador(s); return r; }

  // Todo sorteio acontece sempre, na mesma ordem, mesmo quando a peça veio escolhida: assim a linha Kit.criar(...)
  // com a semente e todas as escolhas (a que kit.html escreve) devolve o mesmo personagem.
  function criar(o) {
    o = o || {};
    const idade = IDADES[o.idade] ? o.idade : 'adulto', I = IDADES[idade], sexo = o.sexo === 'm' ? 'm' : 'f', semente = o.semente === undefined ? 1 : o.semente;
    const r = sorteador(semente * 7919 + 13), um = (l) => l[Math.floor(r() * l.length)];
    const pega = (nome, tabela, lista) => { const sorteado = um(lista || Object.keys(tabela)); return o[nome] && (Array.isArray(tabela) ? tabela.indexOf(o[nome]) >= 0 : tabela[o[nome]]) ? o[nome] : sorteado; };

    const pele0 = pega('pele', PELES), rosto = pega('rosto', ROSTOS, I.rostos), larguinho = ROSTOS[rosto].larg > 84 && ROSTOS[rosto].boch > 0.95; // papada só em rosto cheio
    const escolha = {
      pele: pele0,
      rosto,
      olhos: pega('olhos', OLHOS, I.olhosL),
      queixo: pega('queixo', QUEIXOS, I.queixos || Object.keys(QUEIXOS).filter((n) => n !== 'duplo' || larguinho)),
      testa: pega('testa', TESTAS),
      orelhas: pega('orelhas', ORELHAS, ['pequenas', 'medias', 'medias', 'medias', 'grandes', 'abano', 'baixas']),
      iris: pega('iris', IRIS, ['castanho_escuro', 'castanho_escuro', 'castanho', 'castanho', 'mel', 'verde', 'azul', 'cinza']),
      sobrancelhas: pega('sobrancelhas', SOBRANCELHAS, sexo === 'f' ? ['medias', 'finas', 'arqueadas', 'retas', 'caidas', 'grossas'] : ['medias', 'grossas', 'retas', 'arqueadas', 'falhada', 'caidas', 'bravas', 'juntas']),
      nariz: pega('nariz', NARIZES, I.narizes),
      boca: pega('boca', BOCAS, I.bocas),
      dentes: pega('dentes', DENTES, I.dentes),
      penteado: pega('penteado', PENTEADOS, sexo === 'f' ? I.penteadosF : I.penteados),
      cabelo: pega('cabelo', CORES_CABELO, I.cabelos || ['preto', 'preto', 'castanho_escuro', 'castanho_escuro', 'castanho', 'castanho_claro', 'loiro', 'ruivo']),
    };
    const temBarba = sexo === 'm' && (idade === 'adulto' || idade === 'maduro' || idade === 'idoso');
    const barbas = temBarba ? (idade === 'idoso' ? ['nenhuma', 'cheia', 'longa', 'costeletas', 'cavanhaque'] : ['nenhuma', 'nenhuma', 'porfazer', 'cavanhaque', 'cheia', 'queixo', 'costeletas']) : ['nenhuma'], barbaSorteada = um(barbas), vb = temBarba && barbaSorteada !== 'porfazer' ? r() : 1;
    escolha.barba = BARBAS.indexOf(o.barba) >= 0 ? o.barba : barbaSorteada;
    escolha.bigode = o.bigode !== undefined ? !!o.bigode : escolha.barba !== 'porfazer' && vb < 0.35;

    escolha.tipoBigode = pega('tipoBigode', BIGODES);

    const marcas = (I.sempre || []).slice(), quantas = Math.floor(r() * 3); for (let i = 0; i < quantas; i++) { const m = um(I.marcas); if (marcas.indexOf(m) < 0) marcas.push(m); }
    escolha.marcas = (o.marcas || marcas).slice();

    const masc = sexo === 'm' && idade !== 'bebe' && idade !== 'crianca';
    const roupa = um(ROUPAS), brinco = sexo === 'f' && idade !== 'bebe' && r() < 0.4 ? '#d8a83c' : null;
    const pele = PELES[escolha.pele], escura = parseInt(pele.slice(1, 3), 16) < 0x98;

    // geometria e dentes têm sorteadores próprios, que só dependem da semente (com a idade e o sexo), nunca das escolhas
    const rg = r.copia(), g = geometria(escolha, I, idade, masc, rg), rd = rg.copia(), dentes = Object.assign({}, DENTES[escolha.dentes]), j = (a) => (rd() - 0.5) * 2 * a;
    // dois "certinhos" também não são iguais: arcada, altura, curva, centrais e tom mudam um pouco
    dentes.larg += j(0.04); dentes.alt += j(0.4); dentes.curva += j(0.5); dentes.centrais = Math.max(0, dentes.centrais + j(0.35));
    const tom = 1 - rd() * 0.05; dentes.cor = dentes.cor.map((v, i) => Math.round(v * (i === 2 ? tom * tom : tom)));

    const ficha = Object.assign({
      id: [idade, sexo, semente].join('-'), idade, sexo, semente, escolha, escala: I.escala,
      pele, iris: IRIS[escolha.iris], labio: escura ? '#8a4440' : sexo === 'f' && !['bebe', 'crianca', 'idoso'].includes(idade) ? '#b04a48' : '#a85a4a',
      cabelo: CORES_CABELO[escolha.cabelo], roupa, brinco,
      ruga: I.ruga, vinco: I.vinco, corado: I.corado, infantil: idade === 'bebe' || idade === 'crianca', idosa: idade === 'idoso',
      cilios: sexo === 'f' && idade !== 'bebe', penteado: escolha.penteado, dentes,
      bigode: !!escolha.bigode, barba: escolha.barba === 'nenhuma' ? null : escolha.barba, bigodeTipo: escolha.tipoBigode,
      marcas: escolha.marcas
    }, g);
    const Ac = extra('Acessorios', './acessorios.js'), Co = extra('CorpoKit', './corpo-kit.js');
    if (Ac && Ac.escolher) Object.assign(ficha, Ac.escolher(o, idade, semente));
    if (Co && Co.criar) ficha.corpo = Co.criar(o, idade, sexo, semente);
    return Object.assign(ficha, o.ajustes || {});
  }

  // outro arquivo do kit, se existir (script na página ou require no node)
  const achados = {};
  function extra(nome, arq) {
    if (raiz) return raiz[nome];
    if (!(nome in achados)) { achados[nome] = null; if (typeof require === 'function') try { achados[nome] = require(arq); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
    return achados[nome];
  }

  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  /** junta as peças, aplica a idade, varia um pouco e acomoda tudo: olhos dentro do rosto, boca entre nariz e queixo */
  function geometria(e, I, idade, masc, r) {
    const R = ROSTOS[e.rosto], O = OLHOS[e.olhos], S = SOBRANCELHAS[e.sobrancelhas], N = NARIZES[e.nariz], B = BOCAS[e.boca], Q = QUEIXOS[e.queixo], T = TESTAS[e.testa], OR = ORELHAS[e.orelhas];
    const x = I.exagero || 1, A = (v, meio) => meio + (v - meio) * x, j = (a) => (r() - 0.5) * 2 * a, crianca = idade === 'bebe' || idade === 'crianca', velho = idade === 'idoso', bebe = idade === 'bebe';
    const larg = lim(A(R.larg, 90) * I.larg * (masc ? 1.03 : 1) + j(3), 68, 111);
    let queixo = lim(A(R.queixo + Q.d, 105) * I.queixo + (masc ? 2 : 0) + j(3), 74, 130);
    const testaAlt = lim(A(R.testaAlt * T.alt, 1) + j(0.02), 0.82, 1.25);
    // olhos
    const olho = lim(A(O.olho, 1) * I.olho + j(0.04), 0.58, 1.5), olhoDy = lim(I.olhoDy + T.olho * x + j(4), -9, 11), fator = crianca ? 1.06 : 1;
    let olhoW = lim(A(O.olhoW, 1) * (bebe ? 1.12 : 1) + j(0.04), 0.58, 1.3); const fora = larg * 0.9;
    olhoW = Math.min(olhoW, (fora - 6) / (48 * fator)); const wp = 24 * olhoW * fator;
    const olhoDist = lim(39 * A(O.olhoDist, 1) * Math.pow(larg / 88, 0.6) + j(1.5), wp + 5.5, fora - wp) / 39;
    // de cima para baixo: olho, nariz, boca, queixo
    const nariz = lim(A(N.nariz, 1) * I.nariz + j(0.05), 0.5, 1.7);
    const narizDy = lim(Math.max(N.narizDy * x + I.narizDy + olhoDy * 0.5 + (queixo - 105) * 0.12 + j(2), olhoDy + 15 * olho * O.olhoAlt - 20), -8, 16);
    const fina = B.fina * (velho ? 0.75 : bebe ? 0.6 : 1) * (1 + j(0.06)), cima = B.labioCima || 1, baixo = B.labioBaixo || 1;
    const alto = 35 + narizDy + Math.max(15, N.fundo * nariz + 8 + 7.6 * fina * cima) + (e.bigode ? 8 : 0), resto = 12 + 10.5 * fina * baixo + Q.sobra;
    const boca = Math.max(alto, Math.min(62 + I.bocaDy + (queixo - 105) * 0.4 + j(4), queixo - resto));
    queixo = Math.max(queixo, boca + resto);
    return {
      larg, queixo, mand: lim(R.mand + (masc ? 0.15 : bebe ? 0.4 : 0) + j(0.05), 0, 1), boch: A(R.boch, 1) + (bebe ? 0.07 : 0) + j(0.02), bochY: lim(R.bochY * x + (velho ? 5 : 0) + j(2), -12, 16), testa: A(R.testa, 1) + j(0.015), testaAlt, topoW: A(R.topoW, 0.47) + j(0.02),
      queixoTipo: e.queixo, encovado: (R.encovado || 0) * (crianca ? 0 : 1), cranio: I.cranio,
      orelha: lim(A(OR.orelha, 1) * (bebe ? 0.85 : velho ? 1.1 : 1) + j(0.05), 0.68, 1.45), orelhaAba: A(OR.orelhaAba || 1, 1), orelhaDy: (OR.orelhaDy || 0) * x + olhoDy * 0.5,
      olho, olhoW, olhoAlt: O.olhoAlt, olhoIncl: O.olhoIncl * x + j(0.6), olhoDist, olhoDy, irisTam: O.irisTam || 1, palpebra: O.palpebra, bolsa: crianca ? 0 : O.bolsa || 0,
      sobr: S.sobr * I.sobr, sobrArco: S.sobrArco, sobrReta: !!S.sobrReta, sobrFalha: S.sobrFalha || 0, sobrIncl: S.sobrIncl || 0, sobrJunta: !!S.sobrJunta && !bebe, sobrLarg: lim(Math.min(Math.pow(olhoW, 0.6), (larg * Math.min(1, R.testa) * 0.93 - 39 * olhoDist) / 27), 0.6, 1.15), sobrDy: lim((olho * O.olhoAlt - 1) * 14, -5, 10) + j(2),
      nariz, narizDy, narizTipo: N.narizTipo, narizFundo: N.fundo,
      bocaW: A(B.bocaW, 1) * (bebe ? 0.82 : 1), fina, labioCima: cima, labioBaixo: baixo, bocaIncl: B.bocaIncl || 0, bocaTorta: B.bocaTorta || 0, arcoBoca: B.arcoBoca || 0.26, bocaDy: boca - 62 - (e.bigode ? 9 : 0),
      pesc: I.pesc * (masc ? 1.16 : 1) * Math.pow(larg / 90, 0.7)
    };
  }

  // [faixa, valor quando a ficha não traz o campo]; só geometria: sem cabelo, barba, pele, íris, roupa
  const FAIXAS = { larg: [38, 88], queixo: [46, 105], mand: [1, 0.6], boch: [0.36, 1], bochY: [26, 0], testa: [0.33, 1], testaAlt: [0.42, 1], topoW: [0.4, 0.46], orelha: [0.75, 1], orelhaAba: [1.4, 1], olho: [0.8, 1], olhoW: [0.7, 1], olhoAlt: [0.65, 1], olhoIncl: [13, 0], olhoDist: [0.5, 1], olhoDy: [20, 0], irisTam: [0.7, 1], nariz: [1.1, 1], narizDy: [22, 0], bocaW: [0.75, 1], fina: [1.4, 1], bocaIncl: [0.9, 0], bocaDy: [26, 0] };
  /** quão diferentes são dois rostos (0 = iguais); cada campo vale a diferença dividida pela faixa dele */
  function diferenca(a, b) {
    let s = 0;
    for (const n in FAIXAS) { const [f, p] = FAIXAS[n], v = (o) => (o[n] === undefined ? p : o[n]); s += ((v(a) - v(b)) / f) ** 2; }
    for (const n of ['queixoTipo', 'narizTipo']) if ((a[n] || 'redondo') !== (b[n] || 'redondo')) s += 0.36;
    return Math.sqrt(s);
  }
  /** vários personagens bem diferentes entre si: troca a semente até cada par passar do mínimo, e evita dentes repetidos */
  function elenco(lista, minimo = 1.2) {
    const prontos = [];
    lista.forEach((o, i) => {
      const inicio = o.semente === undefined ? 1 + i * 101 : o.semente; let melhor = null, nota = -Infinity;
      for (let n = 0; n < 400; n++) {
        const f = criar(Object.assign({}, o, { semente: inicio + n })), d = prontos.reduce((m, p) => Math.min(m, diferenca(f, p)), 9);
        const repete = (peca) => prontos.filter((p) => p.escolha[peca] === f.escolha[peca]).length, passa = d >= minimo;
        if (passa && o.semente !== undefined && !repete('dentes')) { melhor = f; break; } // semente pedida: a primeira que serve
        const v = (passa ? 100 : 0) + d - 0.35 * (repete('dentes') + repete('rosto') + repete('nariz')) - 0.2 * (repete('olhos') + repete('queixo') + repete('boca'));
        if (v > nota) { nota = v; melhor = f; }
        if (n >= 60 && nota > 50) break;
      }
      prontos.push(melhor);
    });
    return prontos;
  }

  const Kit = { criar, diferenca, elenco, QUEIXOS, TESTAS, ORELHAS, PELES, CORES_CABELO, IRIS, ROSTOS, OLHOS, SOBRANCELHAS, NARIZES, BOCAS, DENTES, PENTEADOS, BARBAS, BIGODES, MARCAS, IDADES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kit;
  if (raiz) raiz.Kit = Kit;
})(typeof window !== 'undefined' ? window : null);
