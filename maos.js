// maos.js — mãos de desenho no mesmo traço de rosto.js. Canvas 2D puro; só desenha, não guarda estado.
// Maos.desenhar(c, pose, x, y, angulo, escala, tons, lado)
//   pose: 'aberta' | 'fechada' | 'aponta' | 'segura' | 'relaxada' (outra = relaxada); (x,y) = punho
//   angulo: radianos, para onde a mão aponta; escala: comprimento da mão; tons: Rosto.pincel.tonsPele(rgb)
//   lado: 'E' | 'D' do PERSONAGEM (E fica à direita de quem olha de frente; com a mão para baixo o polegar fica para dentro)
(function (raiz) {
  'use strict';
  const Rosto = (raiz && raiz.Rosto) || (typeof require === 'function' ? require('./rosto.js') : null);

  // Desenho em unidades locais: x = do punho para as pontas (0..100), y positivo = lado do polegar.
  // dedos (indicador -> mínimo): [baseX, baseY, ângulo, comprimento, meiaLargura, dobra]
  // juntos = dedos encostados (a linha que os separa vai da ponta até essa fração a partir da base)
  // polegar: [[x, y, meiaLargura], ...] da base à ponta; frente = passa por cima dos dedos
  const POSES = {
    aberta: {
      uniao: 0.04, frente: false,
      dedos: [[52, 16, 0.2, 43, 7.2, 0], [55, 4, 0.03, 48, 7.3, 0], [54, -8.5, -0.14, 44, 7, 0], [49, -19, -0.34, 34, 6.2, 0]],
      polegar: [[18, 8, 13], [34, 27, 9.5], [49, 40, 7.2]],
    },
    relaxada: {
      juntos: 0.34, frente: false,
      dedos: [[50, 13, 0.04, 37, 7.4, 0.42], [52, 2.5, -0.01, 41, 7.4, 0.4], [51, -8, -0.05, 38, 7.1, 0.38], [47, -17, -0.12, 30, 6.3, 0.36]],
      polegar: [[16, 7, 12], [33, 21, 8.8], [52, 23, 6.4]],
    },
    fechada: {
      juntos: 0.5, frente: true,
      dedos: [[46, 14, 0.04, 23, 8.2, 0], [49, 2, 0, 24, 8.2, 0], [48, -9.5, -0.03, 22, 7.8, 0], [44, -19.5, -0.1, 19, 7, 0]],
      polegar: [[27, 15, 8.6], [47, 15, 8], [54, 0, 6.2]],
    },
    aponta: {
      juntos: 0.5, frente: true,
      dedos: [[50, 14, 0.02, 50, 7.6, 0], [46, 2, 0, 24, 8.2, 0], [45, -9.5, -0.03, 22, 7.8, 0], [41, -19.5, -0.1, 19, 7, 0]],
      polegar: [[24, 15, 8.6], [43, 14, 8], [51, -2, 6.2]],
    },
    // de perfil: um contorno só em forma de gancho (dedos empilhados, o indicador na frente) e o polegar do outro lado, formando um C
    segura: {
      frente: false, dedos: [],
      contorno: [[-3, 15.5], [12, 17.5], [28, 17], [44, 8], [53, 6], [58, 13], [61, 23], [68, 26], [73, 20], [75, 14], [78, 9], [76, 3], [76, -4], [72, -8], [68, -15], [62, -17], [55, -21], [42, -23], [27, -22], [10, -18], [-3, -15.5]],
      linhas: [[[73, 20], [70, 5], [59, -1], [47, -1]], [[76, 3], [70, -6], [60, -9], [48, -9]], [[68, -15], [62, -14], [55, -15], [46, -16]]],
      polegar: [[14, 9, 12], [28, 28, 8.8], [48, 35, 6.6]],
    },
  };

  const dir = (a) => [Math.cos(a), Math.sin(a)];
  const soma = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const meio = (a, b, k = 0.5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  /** eixo do dedo: base, junta, ponta, e os pontos do contorno (lado do polegar primeiro) */
  function dedo([bx, by, a, L, w, dobra]) {
    const B = [bx, by], J = soma(B, dir(a), L * 0.52), u = dir(a + dobra), n = [-u[1], u[0]], P = soma(J, u, Math.max(1, L * 0.48 - w * 0.8));
    const nj = dir(a + dobra / 2 + Math.PI / 2), nb = dir(a + Math.PI / 2);
    const em = (p, v, k, q, m = 0) => soma(soma(p, v, k), q || v, m);
    return {
      B, J, P, w,
      ida: [soma(meio(B, J, 0.45), nb, w * 0.98), soma(J, nj, w * 0.94), soma(P, n, w * 0.84)],
      topo: [em(P, u, w * 0.66, n, w * 0.52), soma(P, u, w * 0.86), em(P, u, w * 0.66, n, -w * 0.52)],
      volta: [soma(P, n, -w * 0.84), soma(J, nj, -w * 0.94), soma(meio(B, J, 0.45), nb, -w * 0.98)],
    };
  }

  /** contorno único da palma com os quatro dedos + as linhas que separam os dedos */
  function contorno(M) {
    const ds = M.dedos.map(dedo), fendas = [];
    if (M.contorno) return { ds, fendas: M.linhas, pts: M.contorno };
    const pts = [[-3, 15.5], [12, 17.5], [30, 21], soma(ds[0].B, dir(M.dedos[0][2] + Math.PI / 2), ds[0].w * 0.9)];
    ds.forEach((d, i) => {
      // dedos juntos: o contorno só passa pelas pontas; as laterais de dentro viram linha
      if (!M.juntos) pts.push(...d.ida);
      else if (i === 0) pts.push(...d.ida);
      else pts.push(d.ida[2]);
      pts.push(...d.topo);
      if (!M.juntos || i === 3) pts.push(...d.volta); else pts.push(d.volta[0]);
      const e = ds[i + 1];
      if (!e) return;
      const base = meio(d.B, e.B);
      if (M.juntos) {
        const u = dir(M.dedos[i][2] + M.dedos[i][5]), f = soma(meio(d.P, e.P), u, d.w * 0.3);
        pts.push(f); fendas.push([f, meio(meio(d.J, e.J), meio(d.P, e.P), 0.3), meio(base, f, M.juntos)]);
      } else {
        const f = meio(base, meio(d.P, e.P), 0.04);
        pts.push(f);
      }
    });
    const u = ds[3];
    pts.push(soma(u.B, dir(M.dedos[3][2] - Math.PI / 2), u.w * 0.95), [27, -22], [10, -18], [-3, -15.5]);
    return { pts, ds, fendas };
  }

  /** polegar: lado de fora (+), ponta arredondada, lado de dentro (-) */
  function polegarPts([a, b, p]) {
    const nor = (p0, p1) => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; };
    const n1 = nor(a, b), n2 = nor(b, p), nm = nor(a, p), u = [n2[1], -n2[0]], w = p[2];
    return [soma(a, [-u[0], -u[1]], a[2] * 0.3), soma(a, n1, a[2]), soma(meio(a, b), n1, (a[2] + b[2]) / 2), soma(b, nm, b[2]), soma(p, n2, w), soma(soma(p, u, w * 0.75), n2, w * 0.65), soma(p, u, w * 1.05), soma(soma(p, u, w * 0.75), n2, -w * 0.65),
      soma(p, n2, -w), soma(b, nm, -b[2] * 0.9), soma(meio(a, b), n1, -(a[2] + b[2]) * 0.45), soma(a, n1, -a[2] * 0.8)];
  }

  function traco(c, pts, cor, w) {
    c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], ...meio(pts[i], pts[i + 1]));
    c.lineTo(...pts[pts.length - 1]); c.stroke();
  }

  function desenhar(c, pose, x, y, angulo, escala, tons, lado) {
    const nome = Object.prototype.hasOwnProperty.call(POSES, pose) ? pose : 'relaxada', M = POSES[nome];
    if (!(escala > 0)) return;
    const { macia, volume, css, mancha } = Rosto.pincel, T = tons;
    const a = Number.isFinite(angulo) ? angulo : Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a), sg = lado === 'D' ? -1 : 1;
    // os pontos já saem girados: o canvas só translada e escala, e a luz continua vindo do mesmo lado do rosto
    const R = ([px, py]) => [px * cs - py * sg * sn, px * sn + py * sg * cs], RR = (l) => l.map(R);
    const { pts, ds, fendas } = contorno(M), pol = polegarPts(M.polegar);

    const dedao = () => {
      const f = macia(RR(pol), 0.5);
      if (M.frente) {
        // por cima dos dedos: a cor nasce transparente na base, para o polegar brotar da palma sem emenda
        const g = c.createLinearGradient(...R(M.polegar[0]), ...R(M.polegar[1]));
        g.addColorStop(0, css(T.base, 0)); g.addColorStop(1, css(T.luz));
        c.fillStyle = g; c.fill(f.p);
      } else volume(c, f, T, { linha: 0 }, () => mancha(c, ...R(M.polegar[2]), 9, 9, T.sombra, 0.3));
      traco(c, RR(M.frente ? pol.slice(2, 11) : pol), css(T.linha), 3.1);
      const [, b, p] = M.polegar, m = meio(b, p, 0.45), l = Math.hypot(p[0] - b[0], p[1] - b[1]) || 1, n = [-(p[1] - b[1]) / l, (p[0] - b[0]) / l];
      if (nome !== 'aberta') traco(c, RR([soma(m, n, p[2] * 0.75), soma(m, n, p[2] * 0.2), soma(m, n, -p[2] * 0.2)]), css(T.linha, 0.45), 1.5);
    };

    c.save();
    c.translate(x, y); c.scale(escala / 100, escala / 100);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (!M.frente) dedao();
    volume(c, macia(RR(pts), 0.5), T, { linha: 3.2 }, () => {
      mancha(c, ...R([0, 0]), 22, 22, T.sombra, 0.4);
      if (M.contorno) mancha(c, ...R([69, 18]), 11, 11, [232, 120, 104], 0.2);
      for (const d of ds) mancha(c, ...R(d.P), d.w * 1.5, d.w * 1.5, [232, 120, 104], 0.2);
    });
    // separação dos dedos: da ponta em direção à base
    for (const f of fendas) traco(c, RR(f), css(T.linha, 0.8), 2.2);
    // nós dos dedos (mão fechada) e prega da palma (mão aberta)
    if (M.frente) ds.forEach((d, i) => {
      if (nome === 'aponta' && i === 0) return;
      const k = soma(d.B, dir(M.dedos[i][2]), 3);
      traco(c, RR([[k[0] - 1, k[1] + d.w * 0.55], [k[0] + 2.5, k[1]], [k[0] - 1, k[1] - d.w * 0.55]]), css(T.linha, 0.4), 1.6);
    });
    if (nome === 'aberta') {
      traco(c, RR([[45, -17], [39, -5], [41, 9]]), css(T.linha, 0.3), 1.6);
      traco(c, RR([[17, 0], [27, 9], [40, 15]]), css(T.linha, 0.34), 1.7);
    }
    if (M.frente) dedao();
    c.restore();
  }

  const Maos = { desenhar, poses: Object.keys(POSES) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Maos;
  if (raiz) raiz.Maos = Maos;
})(typeof window !== 'undefined' ? window : null);
