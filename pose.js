// pose.js — captura de movimento (movimento-humano/dados.js) -> juntas 2D para desenhar no canvas.
// Pose.juntas(MOVIMENTOS, clipId, t, vista, ficha) -> { nome: {x, y, z} }
//   vista: 'frente' | 'tres_quartos' | 'perfil' (projeção ortográfica; no perfil a pessoa olha para +x)
//   y para baixo, z maior = mais perto de quem vê, chão em y=0, altura da cabeça = 400.
// ficha.corpo (opcional), nas unidades de corpo-kit.js (cabeça = 1): altura (ou cabecas), pescoco, tronco, perna
//   (Hips à sola), braco (ombro ao punho), mao. ombro e quadril são LARGURAS de fora a fora: a distância
//   entre as juntas é a largura menos a espessura do membro (bracoEsp, pernaEsp). Medida ausente = mocap.
(function (raiz) {
  'use strict';

  const CABECA = 400, CABECAS = 5.6, PESCOCO = 0.2;
  const GIRO = { frente: 0, tres_quartos: Math.PI / 4, perfil: Math.PI / 2 };
  const cache = new WeakMap();   // MOVIMENTOS -> { clipes, chao: Map }

  const norma = (v) => Math.hypot(v[0], v[1], v[2]);

  function mult(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }

  function gira(q, v) {
    const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
    return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty,
      v[1] + q[3] * ty + q[2] * tx - q[0] * tz,
      v[2] + q[3] * tz + q[0] * ty - q[1] * tx];
  }

  // esqueleto (offsets em metros) reescalado pelas medidas da ficha
  function esqueleto(M, corpo) {
    const i = {};
    M.ossos.forEach((o, k) => { i[o.nome] = k; });
    const off = M.ossos.map((o) => o.offset.slice());
    const media = (f) => (f('Left') + f('Right')) / 2;
    const L = (n) => norma(off[i[n]]);
    const coxaCanela = media((l) => L(l + 'Leg') + L(l + 'Foot'));
    const sola = media((l) => -off[i[l + 'ToeBase']][1]);
    const desce = media((l) => -off[i[l + 'UpLeg']][1]);
    const perna = coxaCanela + sola;                       // junta do quadril à sola
    const sobe = (nomes) => nomes.reduce((s, n) => s + off[i[n]][1], 0);
    const TRONCO = ['LowerBack', 'Spine', 'Spine1', 'Neck'], CRANIO = ['Neck1', 'Head', 'fim_Head'];
    const altura = desce + perna + sobe(TRONCO) + sobe(CRANIO);

    const c = corpo || {};
    const tem = (v) => Number.isFinite(v) && v > 0;
    const total = tem(c.altura) ? c.altura : tem(c.cabecas) ? c.cabecas : CABECAS;
    const cab = altura / total;                            // uma cabeça, em metros
    const escala = (nomes, k, eixos) => nomes.forEach((n) => (eixos || [0, 1, 2]).forEach((e) => { off[i[n]][e] *= k; }));
    let kp = 1;
    if (corpo) {
      // pernas: sem medida, mantêm a fração da altura que têm no mocap
      if (tem(c.perna)) kp = c.perna * cab / (desce + perna);
      for (const l of ['Left', 'Right']) {
        escala([l + 'Leg', l + 'Foot', l + 'ToeBase', 'fim_' + l + 'ToeBase'], kp);
        escala([l + 'UpLeg'], kp, [1, 2]);
        off[i[l + 'Arm']][1] = 0;                          // linha dos ombros = base do pescoço
      }
      // queixo até os ombros + cabeça; o que sobra é do tronco
      const topo = (1 + (tem(c.pescoco) ? c.pescoco : PESCOCO)) * cab;
      const tronco = tem(c.tronco) ? c.tronco * cab : Math.max(0.5 * cab, altura - topo - (desce + perna) * kp);
      escala(TRONCO, tronco / sobe(TRONCO));
      escala(CRANIO, topo / sobe(CRANIO));
      if (tem(c.braco)) {
        const k = c.braco * cab / media((l) => L(l + 'ForeArm') + L(l + 'Hand'));
        for (const l of ['Left', 'Right']) escala([l + 'ForeArm', l + 'Hand', 'fim_' + l + 'Hand'], k);
      }
      if (tem(c.mao)) for (const l of ['Left', 'Right']) escala(['fim_' + l + 'Hand'], c.mao * cab / L('fim_' + l + 'Hand'));
      for (const [medida, esp, osso] of [['ombro', 'bracoEsp', 'Arm'], ['quadril', 'pernaEsp', 'UpLeg']]) {
        if (!tem(c[medida])) continue;
        const entre = Math.max(c[medida] - (tem(c[esp]) ? c[esp] : 0), 0.3 * c[medida]);
        const k = entre * cab / Math.abs(off[i['Left' + osso]][0] - off[i['Right' + osso]][0]);
        escala(['Left' + osso, 'Right' + osso], k, [0]);
      }
    }
    const pes = [];
    for (const l of ['Left', 'Right']) for (const n of [l + 'Foot', l + 'ToeBase', 'fim_' + l + 'ToeBase']) pes.push(i[n]);
    return { off, pes, kp, px: CABECA / cab, chave: JSON.stringify([corpo ? off : null]) };
  }

  // cinemática direta de um quadro (com a raiz já reescalada)
  function posicoes(M, esq, quadro) {
    const n = M.ossos.length, P = new Array(n), G = new Array(n);
    const quat = (k) => {
      const q = [quadro[3 + 4 * k], quadro[4 + 4 * k], quadro[5 + 4 * k], quadro[6 + 4 * k]];
      const s = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      return q.map((v) => v / s);
    };
    P[0] = [quadro[0] * esq.kp, quadro[1] * esq.kp, quadro[2] * esq.kp];
    G[0] = quat(0);
    for (let k = 1; k < n; k++) {
      const p = M.ossos[k].pai, d = gira(G[p], esq.off[k]);
      P[k] = [P[p][0] + d[0], P[p][1] + d[1], P[p][2] + d[2]];
      G[k] = mult(G[p], quat(k));
    }
    return P;
  }

  // quadro no instante t; laço acumula o deslocamento da raiz no plano do chão
  function amostra(M, clipe, t) {
    const Q = clipe.quadros, n = Q.length;
    let f = (Number.isFinite(t) ? t : 0) * M.fps, voltas = 0;
    if (clipe.laco && n > 1) { voltas = Math.floor(f / n); f -= voltas * n; } else f = Math.min(Math.max(f, 0), n - 1);
    const a = Math.min(Math.floor(f), n - 1), w = f - a;
    const fecha = clipe.laco && a === n - 1;
    const b = fecha ? 0 : Math.min(a + 1, n - 1);
    // avanço de um ciclo: do quadro 0 ao último, mais um passo (média das velocidades das pontas)
    const avanco = [0, 0, 0];
    if (clipe.laco && n > 1) for (const e of [0, 2]) avanco[e] = Q[n - 1][e] - Q[0][e] + (Q[n - 1][e] - Q[n - 2][e] + Q[1][e] - Q[0][e]) / 2;
    const A = Q[a], B = Q[b], r = A.slice();
    for (let e = 0; e < 3; e++) r[e] = A[e] * (1 - w) + (B[e] + (fecha ? avanco[e] : 0)) * w + voltas * avanco[e];
    for (let k = 3; k < r.length; k += 4) {
      const s = A[k] * B[k] + A[k + 1] * B[k + 1] + A[k + 2] * B[k + 2] + A[k + 3] * B[k + 3] < 0 ? -1 : 1;
      for (let e = 0; e < 4; e++) r[k + e] = A[k + e] * (1 - w) + s * B[k + e] * w;
    }
    return r;
  }

  function juntas(M, clipId, t, vista, ficha) {
    const giro = GIRO[vista || 'frente'];
    if (giro === undefined) throw new Error('vista desconhecida: ' + vista);
    let m = cache.get(M);
    if (!m) cache.set(M, m = { clipes: new Map(M.clipes.map((c) => [c.id, c])), chao: new Map() });
    const clipe = m.clipes.get(clipId);
    if (!clipe) throw new Error('clipe desconhecido: ' + clipId);
    const esq = esqueleto(M, ficha && ficha.corpo);

    // chão fixo: o pé mais baixo do clipe inteiro
    const chave = clipId + '|' + esq.chave;
    let chao = m.chao.get(chave);
    if (chao === undefined) {
      chao = Infinity;
      for (const q of clipe.quadros) {
        const P = posicoes(M, esq, q);
        for (const k of esq.pes) chao = Math.min(chao, P[k][1]);
      }
      m.chao.set(chave, chao);
    }

    const P = posicoes(M, esq, amostra(M, clipe, t)), cos = Math.cos(giro), sen = Math.sin(giro), saida = {};
    M.ossos.forEach((o, k) => {
      const [x, y, z] = P[k];
      saida[o.nome] = { x: (x * cos + z * sen) * esq.px, y: (chao - y) * esq.px, z: (z * cos - x * sen) * esq.px };
    });
    return saida;
  }

  const Pose = { juntas, CABECA };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pose;
  if (raiz) raiz.Pose = Pose;
})(typeof window !== 'undefined' ? window : null);
