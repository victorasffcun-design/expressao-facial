// corpo-kit.js — só dados e sorteio do corpo (quem desenha é corpo.js).
// CorpoKit.criar(opcoes, idade, sexo, semente) -> objeto de ficha.corpo. Mesma semente = mesmo corpo.
//   opcoes: o mesmo de Kit.criar; usa opcoes.corpo (nome do tipo), opcoes.roupa ({cima, baixo, calcado, corCima, corBaixo, corCalcado,
//     estampa, estampaBaixo, detalheBaixo, detalheCalcado, fecho, porDentro, corCinto}), opcoes.acessorios (lista de nomes; [] = nenhum),
//     opcoes.corAcessorio, opcoes.pose (nome ou {nome, lado, braco, abre}), opcoes.pelos (0 a 1) e opcoes.unhas (cor ou null).
//   estampa: nome de ESTAMPAS ou {tipo, cor, figura}; só pedir muda: o sorteio destes detalhes é separado do sorteio do corpo.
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
    bebe:        { cabecas: 3,   pescoco: 0.03, pernaFr: 0.36, ombro: [0.84, 0.86], cintura: [0.88, 0.9],  quadril: [0.95, 0.95], braco: 0.255, mao: 0.23, pe: 0.35, bracoEsp: 0.27, pernaEsp: 0.42, barriga: 0.22, curva: 0,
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

  // ------------------------------------------------------------ detalhes: estampa, costura, acessório, pose parada
  const ESTAMPAS = ['lisa', 'listras', 'listras_v', 'xadrez', 'floral', 'bolinhas', 'desenho', 'faixa', 'raglan'];
  const FIGURAS = ['estrela', 'coracao', 'raio', 'sol', 'gato', 'numero'];
  const DETALHES = { calca: ['jeans', 'social', 'cargo', 'moletom', 'simples'], bermuda: ['jeans', 'cargo', 'moletom', 'simples'], short: ['jeans', 'moletom', 'simples'], saia: ['pregas', 'botoes', 'babado', 'bolsos', 'simples'], vestido: ['babado', 'botoes', 'pregas', 'simples'] };
  const DET_CALCADO = { tenis: ['cor', 'branco'], sapato: ['cadarco', 'fivela', 'mocassim'], bota: ['cadarco', 'fivela'], chinelo: ['cadarco'], descalco: ['cadarco'] };
  const ACESSORIOS = ['relogio', 'pulseira', 'colar', 'mochila', 'bolsa', 'suspensorio', 'gravata', 'babador'];
  const POSES = ['neutra', 'apoio', 'cintura', 'gesto', 'firme'];
  const CORES_DET = { estampa: ['#f0e8d8', '#2b3350', '#d8a83c', '#c8503c', '#4a9098', '#e2a0a0', '#5a8a50', '#e07a3c'], acessorio: ['#a83c34', '#35608c', '#5a3822', '#c09030', '#4a7a3a', '#6a4a8a', '#2c8078', '#3a3a44'], cinto: ['#4a3020', '#26201e', '#7a4e2a'], unhas: ['#c03848', '#d87a8a', '#7a3a70', '#e8c0b8'] };
  // chance de cada acessório: [mulher, homem]
  const CHANCES = {
    bebe: { babador: [0.6, 0.6] },
    crianca: { mochila: [0.35, 0.35], pulseira: [0.35, 0.1], colar: [0.12, 0], relogio: [0.08, 0.12] },
    adolescente: { mochila: [0.32, 0.36], relogio: [0.2, 0.3], pulseira: [0.45, 0.25], colar: [0.35, 0.15], bolsa: [0.2, 0.04] },
    adulto: { relogio: [0.35, 0.45], pulseira: [0.35, 0.12], colar: [0.4, 0.1], bolsa: [0.35, 0.06], mochila: [0.1, 0.16], gravata: [0, 0.3], suspensorio: [0, 0.06] },
    maduro: { relogio: [0.4, 0.55], pulseira: [0.3, 0.06], colar: [0.45, 0.08], bolsa: [0.38, 0.04], gravata: [0, 0.3], suspensorio: [0, 0.14] },
    idoso: { relogio: [0.3, 0.45], pulseira: [0.25, 0], colar: [0.5, 0], bolsa: [0.35, 0], suspensorio: [0, 0.4], gravata: [0, 0.12] }
  };
  /** o que combina com a peça já escolhida (repetir = mais comum) */
  function estampasDe(cima, idade, f) {
    const novo = idade === 'bebe' || idade === 'crianca' || idade === 'adolescente';
    if (cima === 'vestido') return ['floral', 'floral', 'bolinhas', 'bolinhas', 'listras', 'xadrez', 'lisa', 'lisa'];
    if (cima === 'camisa') return f ? ['lisa', 'lisa', 'floral', 'bolinhas', 'listras_v', 'xadrez'] : ['lisa', 'lisa', 'xadrez', 'xadrez', 'listras_v', 'floral'];
    if (cima === 'casaco') return ['lisa', 'lisa', 'lisa', 'xadrez', 'faixa'];
    if (cima === 'regata') return ['lisa', 'listras', 'faixa', 'desenho', f ? 'floral' : 'lisa', f ? 'bolinhas' : 'listras'];
    return novo ? ['desenho', 'desenho', 'listras', 'raglan', 'faixa', f ? 'bolinhas' : 'listras', 'lisa'] : ['lisa', 'lisa', 'listras', 'raglan', 'desenho', 'faixa', f ? 'floral' : 'listras'];
  }
  function sorteador(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const arred = (v) => Math.round(v * 1000) / 1000;

  const vale = (v, lista) => lista.indexOf(v) >= 0;

  function criar(opcoes, idade, sexo, semente) {
    const o = opcoes || {};
    idade = IDADES[idade] ? idade : 'adulto';
    const I = IDADES[idade], s = sexo === 'm' ? 1 : 0, sem = semente === undefined ? 1 : semente;
    const r = sorteador(sem * 104729 + 71);
    const um = (l) => l[Math.floor(r() * l.length)];
    const varia = (q) => 1 + (r() * 2 - 1) * q;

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
    detalhar(medidas, o, p, idade, s, sorteador(sem * 15485863 + 977));
    return medidas;
  }

  /** sorteador próprio: nada aqui muda tipo, medidas ou peças. Todo sorteio acontece sempre, na mesma ordem */
  function detalhar(C, o, p, idade, s, r) {
    const um = (l) => l[Math.floor(r() * l.length)], R = C.roupa, f = !s, jovem = idade === 'bebe' || idade === 'crianca', cor = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
    const estampa = (pedida, sorteada, corS, fig) => { const e = pedida && typeof pedida === 'object' ? pedida : { tipo: pedida }, tipo = vale(e.tipo, ESTAMPAS) ? e.tipo : sorteada; return tipo === 'lisa' ? { tipo } : Object.assign({ tipo, cor: cor(e.cor) ? e.cor : corS }, tipo === 'desenho' ? { figura: vale(e.figura, FIGURAS) ? e.figura : fig } : null); };
    const eS = um(estampasDe(R.cima, idade, f)), eC = um(CORES_DET.estampa), eF = um(FIGURAS);
    R.estampa = estampa(p.estampa, eS, eC, eF);
    const peca = R.cima === 'vestido' ? 'vestido' : R.baixo, dS = um(DETALHES[peca]);
    R.detalheBaixo = vale(p.detalheBaixo, DETALHES[peca]) ? p.detalheBaixo : idade === 'bebe' && dS !== 'babado' ? 'simples' : dS;
    const bS = um(['lisa', 'lisa', 'lisa', 'xadrez', 'floral', 'bolinhas']), bC = um(CORES_DET.estampa), liso = R.estampa.tipo !== 'lisa' || !(R.baixo === 'saia' || (R.baixo === 'short' && f) || (R.baixo === 'bermuda' && s)); // duas peças estampadas, só pedindo
    R.estampaBaixo = R.baixo ? estampa(p.estampaBaixo, liso || (s && bS !== 'xadrez') ? 'lisa' : bS, bC, eF) : { tipo: 'lisa' };
    const dc = DET_CALCADO[R.calcado], dcS = um(dc); R.detalheCalcado = vale(p.detalheCalcado, dc) ? p.detalheCalcado : dcS;
    const fS = um(['aberto', 'aberto', 'ziper']); R.fecho = p.fecho === 'aberto' || p.fecho === 'ziper' ? p.fecho : fS;
    const pd = r(), podeDentro = !!R.baixo && vale(R.cima, ['camisa', 'camiseta', 'regata']) && !jovem; R.porDentro = podeDentro && (p.porDentro === undefined ? pd < (R.cima === 'camisa' ? 0.5 : 0.22) && C.tipo !== 'gordo' : !!p.porDentro);
    const cc = um(CORES_DET.cinto); R.corCinto = cor(p.corCinto) ? p.corCinto : cc;

    const chance = CHANCES[idade], sorteados = ACESSORIOS.filter((n) => r() < ((chance[n] || [0, 0])[s]));
    let ac = Array.isArray(o.acessorios) ? ACESSORIOS.filter((n) => vale(n, o.acessorios)) : sorteados.filter((n) => !(n === 'bolsa' && vale('mochila', sorteados)) && !(n === 'gravata' && (R.cima !== 'camisa' || vale('suspensorio', sorteados))) && !(n === 'suspensorio' && !(R.porDentro && R.cima === 'camisa')) && !(n === 'colar' && (vale(R.cima, ['camisa', 'casaco']) || vale('mochila', sorteados))));
    C.acessorios = ac;
    const ca = um(CORES_DET.acessorio); C.corAcessorio = cor(o.corAcessorio) ? o.corAcessorio : ca;

    const nS = um({ bebe: ['neutra'], crianca: ['neutra', 'apoio', 'cintura', 'gesto'], idoso: ['neutra', 'neutra', 'apoio', 'gesto'] }[idade] || ['neutra', 'apoio', 'apoio', 'cintura', 'gesto', 'firme']), la = r() < 0.5 ? -1 : 1, br = r() < 0.7 ? -1 : 1, ab = arred(0.15 + r() * 0.85);
    const pp = o.pose && typeof o.pose === 'object' ? o.pose : { nome: o.pose }, nome = vale(pp.nome, POSES) ? pp.nome : C.tipo === 'forte' && nS === 'neutra' ? 'firme' : nS;
    C.pose = { nome, lado: pp.lado === 1 || pp.lado === -1 ? pp.lado : la, braco: pp.braco === 1 || pp.braco === -1 ? pp.braco : br, abre: Number.isFinite(pp.abre) ? pp.abre : ab };

    const pl = r(), homem = s && !jovem && idade !== 'adolescente'; C.pelos = Number.isFinite(o.pelos) ? Math.max(0, Math.min(1, o.pelos)) : homem ? (pl < 0.25 ? 0 : arred(pl)) : 0;
    const temU = r() < 0.4, uC = um(CORES_DET.unhas); C.unhas = o.unhas !== undefined ? (cor(o.unhas) ? o.unhas : null) : f && !jovem && temU ? uC : null;
  }

  const CorpoKit = { criar, TIPOS, IDADES, CIMAS, BAIXOS, CALCADOS, CORES, ESTAMPAS, FIGURAS, DETALHES, DET_CALCADO, ACESSORIOS, POSES };
  if (typeof module !== 'undefined' && module.exports) module.exports = CorpoKit;
  if (raiz) raiz.CorpoKit = CorpoKit;
})(typeof window !== 'undefined' ? window : null);
