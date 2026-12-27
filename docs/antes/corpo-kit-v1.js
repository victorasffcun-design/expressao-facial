// corpo-kit.js — só dados e sorteio do corpo (quem desenha é corpo.js).
// CorpoKit.criar(opcoes, idade, sexo, semente) -> objeto de ficha.corpo. Mesma semente = mesmo corpo.
//   opcoes: o mesmo de Kit.criar; usa opcoes.corpo (nome do tipo) e opcoes.roupa ({cima, baixo, calcado, corCima, corBaixo, corCalcado}).
//
// UNIDADE: altura da cabeça (topo do crânio ao queixo) = 1. Para pixels, multiplique tudo pela altura da cabeça desenhada.
//   cabecas   proporção nominal da idade
//   altura    altura real do personagem, do chão ao topo, em pé e ereto (cabecas ±4%); = 1 + pescoco + tronco + perna
//   pescoco   queixo até a linha dos ombros
//   tronco    linha dos ombros até o quadril (junta Hips)
//   perna     quadril até a sola (coxa + canela + altura do pé)
//   ombro, cintura, quadril   LARGURAS totais, de frente
//   barriga   quanto a barriga salta além da cintura (para a frente, visto de lado)
//   braco     comprimento do ombro ao punho (sem a mão); mao e pe são comprimentos
//   bracoEsp, pernaEsp   diâmetro na parte mais grossa (braço junto ao ombro, coxa)
//   curvatura 0 (ereto) a 1 (bem curvado); não é medida
(function (raiz) {
  'use strict';

  // multiplicadores sobre as medidas da idade; barriga e curvatura são somadas
  const TIPOS = {
    magro:     { ombro: 0.88, cintura: 0.82, quadril: 0.87, esp: 0.76, barriga: 0,    curva: 0 },
    medio:     { ombro: 1,    cintura: 1,    quadril: 1,    esp: 1,    barriga: 0.04, curva: 0 },
    gordo:     { ombro: 1.1,  cintura: 1.5,  quadril: 1.32, esp: 1.38, barriga: 0.3,  curva: 0 },
    forte:     { ombro: 1.24, cintura: 1.04, quadril: 1.02, esp: 1.34, barriga: 0,    curva: 0 },
    barrigudo: { ombro: 1.02, cintura: 1.3,  quadril: 1.05, esp: 0.98, barriga: 0.52, curva: 0.05 },
    curvado:   { ombro: 0.94, cintura: 0.96, quadril: 0.98, esp: 0.9,  barriga: 0.08, curva: 0.6 }
  };

  // [f, m] quando o sexo muda a medida. tipos: sorteio (repetir = mais comum)
  const IDADES = {
    bebe:        { cabecas: 3,   pescoco: 0.03, pernaFr: 0.42, ombro: [0.92, 0.94], cintura: [0.86, 0.88], quadril: [0.9, 0.9],   braco: 0.27, mao: 0.24, pe: 0.34, bracoEsp: 0.27, pernaEsp: 0.4,  barriga: 0.12, curva: 0,
      tipos: ['medio', 'medio', 'gordo', 'magro'] },
    crianca:     { cabecas: 3.8, pescoco: 0.1,  pernaFr: 0.49, ombro: [1.1, 1.16],  cintura: [0.82, 0.86], quadril: [0.94, 0.92], braco: 0.31, mao: 0.3,  pe: 0.46, bracoEsp: 0.25, pernaEsp: 0.4,  barriga: 0.04, curva: 0,
      tipos: ['medio', 'medio', 'magro', 'magro', 'gordo', 'barrigudo'] },
    adolescente: { cabecas: 5,   pescoco: 0.18, pernaFr: 0.55, ombro: [1.4, 1.6],   cintura: [0.88, 1.02], quadril: [1.24, 1.14], braco: 0.33, mao: 0.4,  pe: 0.64, bracoEsp: 0.29, pernaEsp: 0.5,  barriga: 0,    curva: 0,
      tipos: ['medio', 'medio', 'magro', 'magro', 'gordo', 'forte', 'barrigudo'] },
    adulto:      { cabecas: 5.6, pescoco: 0.2,  pernaFr: 0.55, ombro: [1.6, 1.95],  cintura: [1.02, 1.3],  quadril: [1.46, 1.34], braco: 0.34, mao: 0.45, pe: 0.72, bracoEsp: 0.34, pernaEsp: 0.6,  barriga: 0,    curva: 0,
      tipos: ['medio', 'medio', 'magro', 'gordo', 'forte', 'barrigudo', 'curvado'] },
    maduro:      { cabecas: 5.5, pescoco: 0.18, pernaFr: 0.54, ombro: [1.6, 1.92],  cintura: [1.14, 1.4],  quadril: [1.5, 1.36],  braco: 0.34, mao: 0.45, pe: 0.72, bracoEsp: 0.35, pernaEsp: 0.6,  barriga: 0.04, curva: 0.08,
      tipos: ['medio', 'medio', 'magro', 'gordo', 'forte', 'barrigudo', 'barrigudo', 'curvado'] },
    idoso:       { cabecas: 5.2, pescoco: 0.14, pernaFr: 0.53, ombro: [1.45, 1.74], cintura: [1.12, 1.32], quadril: [1.42, 1.28], braco: 0.34, mao: 0.43, pe: 0.69, bracoEsp: 0.3,  pernaEsp: 0.52, barriga: 0.05, curva: 0.28,
      tipos: ['curvado', 'curvado', 'magro', 'medio', 'gordo', 'barrigudo'] }
  };
  const PROIBIDOS = { bebe: ['forte', 'barrigudo'] }; // nem pedindo

  const CIMAS = ['camiseta', 'camisa', 'regata', 'vestido', 'casaco'];
  const BAIXOS = ['calca', 'bermuda', 'saia', 'short'];
  const CALCADOS = ['tenis', 'sapato', 'chinelo', 'bota', 'descalco'];
  const CORES = {
    cima: ['#2c6a78', '#2c8078', '#35608c', '#8a3c4a', '#6a4a8a', '#b0642c', '#4a7a3a', '#a83c34', '#3c4658', '#c09030', '#d8d0c0'],
    baixo: ['#2e3c58', '#3a3a40', '#5a4632', '#8a7654', '#44607a', '#4e5a3a', '#6e3038'],
    calcado: ['#2a2224', '#5a3822', '#e8e4da', '#a83c34', '#35506c']
  };
  // roupa sorteada por idade e sexo (o que for pedido vale sempre, menos baixo com vestido)
  function guardaRoupa(idade, f) {
    const velho = idade === 'maduro' || idade === 'idoso';
    if (idade === 'bebe') return { cima: f ? ['camiseta', 'regata', 'vestido', 'casaco'] : ['camiseta', 'regata', 'casaco'], baixo: ['short', 'calca', 'bermuda'], calcado: ['descalco', 'descalco', 'tenis'] };
    return {
      cima: f ? (velho ? ['vestido', 'camisa', 'camiseta', 'casaco'] : ['camiseta', 'vestido', 'regata', 'camisa', 'casaco']) : (velho ? ['camisa', 'camisa', 'camiseta', 'casaco'] : ['camiseta', 'camiseta', 'camisa', 'regata', 'casaco']),
      baixo: f ? (velho ? ['saia', 'calca'] : ['calca', 'saia', 'short', 'bermuda']) : (velho ? ['calca', 'calca', 'bermuda'] : ['calca', 'bermuda', 'short']),
      calcado: velho ? ['sapato', 'sapato', 'chinelo', 'tenis', 'bota'] : ['tenis', 'tenis', 'chinelo', 'sapato', 'bota', 'descalco']
    };
  }

  function sorteador(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const arred = (v) => Math.round(v * 1000) / 1000;

  function criar(opcoes, idade, sexo, semente) {
    const o = opcoes || {};
    idade = IDADES[idade] ? idade : 'adulto';
    const I = IDADES[idade], s = sexo === 'm' ? 1 : 0;
    const r = sorteador((semente === undefined ? 1 : semente) * 104729 + 71);
    const um = (l) => l[Math.floor(r() * l.length)];
    const varia = (q) => 1 + (r() * 2 - 1) * q;
    const vale = (v, lista) => lista.indexOf(v) >= 0;

    // todo sorteio acontece sempre, na mesma ordem: escolher uma peça não muda as outras
    const sorteado = um(I.tipos);
    const pedido = o.corpo && typeof o.corpo === 'object' ? o.corpo.tipo : o.corpo;
    const tipo = TIPOS[pedido] && !vale(pedido, PROIBIDOS[idade] || []) ? pedido : sorteado;
    const T = TIPOS[tipo];

    const altura = I.cabecas * varia(0.04);
    const pescoco = I.pescoco, resto = altura - 1 - pescoco;
    const perna = arred(resto * I.pernaFr * varia(0.03)), tronco = arred(altura - 1 - pescoco - perna);
    const larg = varia(0.05), esp = varia(0.07);

    const medidas = {
      tipo, altura: arred(altura), cabecas: I.cabecas, pescoco, tronco, perna,
      ombro: arred(I.ombro[s] * T.ombro * larg),
      cintura: arred(I.cintura[s] * T.cintura * larg),
      quadril: arred(I.quadril[s] * T.quadril * larg),
      barriga: arred((I.barriga + T.barriga) * varia(0.15)),
      braco: arred(altura * I.braco * varia(0.03)),
      bracoEsp: arred(I.bracoEsp * T.esp * esp * (s && idade !== 'bebe' && idade !== 'crianca' ? 1.1 : 1)),
      pernaEsp: arred(I.pernaEsp * T.esp * esp),
      mao: arred(I.mao * varia(0.06) * (s ? 1.05 : 0.95)),
      pe: arred(I.pe * varia(0.06) * (s ? 1.05 : 0.95)),
      curvatura: arred(Math.min(1, (I.curva + T.curva) * varia(0.15)))
    };

    const G = guardaRoupa(idade, !s);
    const p = o.roupa && typeof o.roupa === 'object' ? o.roupa : {};
    const sCima = um(G.cima), sSemVestido = um(G.cima.filter((c) => c !== 'vestido')), sBaixo = um(G.baixo), sCalcado = um(G.calcado);
    const corCima = um(CORES.cima), corBaixo = um(CORES.baixo), corCalcado = um(CORES.calcado);
    const temBaixo = vale(p.baixo, BAIXOS);
    const cima = vale(p.cima, CIMAS) ? p.cima : temBaixo && sCima === 'vestido' ? sSemVestido : sCima;
    const vestido = cima === 'vestido';
    medidas.roupa = {
      cima,
      baixo: vestido ? null : temBaixo ? p.baixo : sBaixo,
      calcado: vale(p.calcado, CALCADOS) ? p.calcado : sCalcado,
      corCima: p.corCima || corCima,
      corBaixo: vestido ? null : p.corBaixo || corBaixo,
      corCalcado: p.corCalcado || corCalcado
    };
    return medidas;
  }

  const CorpoKit = { criar, TIPOS, IDADES, CIMAS, BAIXOS, CALCADOS, CORES };
  if (typeof module !== 'undefined' && module.exports) module.exports = CorpoKit;
  if (raiz) raiz.CorpoKit = CorpoKit;
})(typeof window !== 'undefined' ? window : null);
