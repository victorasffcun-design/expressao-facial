// rosto.js — rosto controlado por canais. Canvas 2D puro.
// Rosto.desenhar(ctx, canais, 'crianca'|'mulher'|'homem'|'velha'): cabeça centrada em (0,0), ~400 unidades de altura.
// E = esquerda do PERSONAGEM (direita de quem olha). Canais: ver CONTRATO. Só desenha; não guarda estado.
(function (raiz) {
  'use strict';
  const TAU = Math.PI * 2;
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(lim(v, 0, 255))).join(',')},${a})`;
  const mis = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const mul = (a, r, g, b) => [a[0] * r, a[1] * g, a[2] * b];
  const sorte = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const tonsPele = (b) => ({ alta: mis(b, [255, 238, 214], 0.6), luz: mis(b, [255, 220, 184], 0.32), base: b, sombra: mul(b, 0.8, 0.65, 0.6), funda: mul(b, 0.56, 0.4, 0.39), linha: mul(b, 0.34, 0.2, 0.18) });
  const tons = (cor) => { const b = rgb(cor), l = (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) / 255; return { alta: mis(b, [255, 248, 230], 0.18 + 0.34 * l), luz: mis(b, [255, 240, 208], 0.1 + 0.16 * l), base: b, sombra: mul(b, 0.64, 0.58, 0.68), funda: mul(b, 0.38, 0.33, 0.44), linha: mul(b, 0.22, 0.17, 0.24) }; };

  const FICHAS = {
    crianca: { pele: '#dcaa82', iris: '#5a3216', labio: '#a85a4a', cabelo: '#33211a', roupa: '#2c6a78', larg: 92, queixo: 100, mand: 0.62, olho: 1.16, nariz: 0.78, sobr: 0.9, pesc: 35, ruga: 0.3, fina: 0.95 },
    mulher: { pele: '#daa885', iris: '#4e2c16', labio: '#b04a48', cabelo: '#4a2a1c', roupa: '#2c8078', larg: 81, queixo: 102, mand: 0.48, olho: 1.08, nariz: 0.86, sobr: 0.72, pesc: 34, ruga: 0.65, fina: 1.2 },
    homem: { pele: '#c99670', iris: '#4a2e1a', labio: '#94564a', cabelo: '#2c201c', roupa: '#35608c', larg: 91, queixo: 110, mand: 0.92, olho: 0.95, nariz: 1.2, sobr: 1.35, pesc: 49, ruga: 0.85, fina: 0.9, bigode: true },
    velha: { pele: '#c8946e', iris: '#4a2c18', labio: '#9a5248', cabelo: '#b4aca6', roupa: '#8a3c4a', larg: 87, queixo: 100, mand: 0.6, olho: 0.98, nariz: 1.08, sobr: 0.85, pesc: 40, ruga: 1, fina: 0.72, idosa: true },
  };

  Object.assign(FICHAS.crianca, { penteado: 'curtinho', infantil: true, cranio: 104, olhoDy: 4, corado: 0.38 });
  Object.assign(FICHAS.mulher, { penteado: 'longo', corado: 0.38, cilios: true });
  Object.assign(FICHAS.homem, { penteado: 'curto', vinco: 0.14 });
  Object.assign(FICHAS.velha, { penteado: 'coque', vinco: 0.3, brinco: '#d8a83c', corSobr: '#8e8580' });

  // ------------------------------------------------------------ formas
  function macia(pts, tens = 0.5) {
    const p = new Path2D(), n = pts.length, q = (i) => pts[(i + n) % n], t = tens / 3;
    p.moveTo(...pts[0]);
    for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); p.bezierCurveTo(b[0] + (c[0] - a[0]) * t, b[1] + (c[1] - a[1]) * t, c[0] - (d[0] - b[0]) * t, c[1] - (d[1] - b[1]) * t, c[0], c[1]); }
    p.closePath();
    const xs = pts.map((v) => v[0]), ys = pts.map((v) => v[1]);
    return { p, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  const elipse = (x, y, rx, ry, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, TAU); const m = Math.max(rx, ry); return { p, x0: x - m, y0: y - m, x1: x + m, y1: y + m }; };
  /** sombra (ou luz) que entra pela borda. shadowBlur/offset não seguem a transformação: k = escala atual */
  function dentro(c, f, cor, borra, dx, dy) {
    const m = 90 + borra * 2, q = new Path2D(), t = c.getTransform(), k = Math.hypot(t.a, t.b), vira = t.a * t.d - t.b * t.c < 0, cs = (vira ? t.d : t.a) / k, sn = (vira ? -t.c : t.b) / k; // canvas espelhado: a luz continua do mesmo lado
    q.rect(f.x0 - m, f.y0 - m, f.x1 - f.x0 + m * 2, f.y1 - f.y0 + m * 2); q.addPath(f.p);
    c.save(); c.shadowColor = cor; c.shadowBlur = borra * k; c.shadowOffsetX = (dx * cs - dy * sn) * k; c.shadowOffsetY = (dx * sn + dy * cs) * k; c.fillStyle = '#000'; c.fill(q, 'evenodd'); c.restore();
  }
  // desenho feito com c.scale(-1, 1): o degradê vira junto e a luz continua vindo da esquerda
  let espelho = false;
  function espelhado(sim, f) { const antes = espelho; espelho = !!sim; try { f(); } finally { espelho = antes; } }
  function volume(c, f, t, o = {}, extra) {
    const w = f.x1 - f.x0, h = f.y1 - f.y0, ga = espelho ? 0.8 : 0.2;
    c.save(); c.clip(f.p);
    const g = c.createLinearGradient(f.x0 + w * ga, f.y0, f.x0 + w * (1 - ga), f.y1); g.addColorStop(0, css(t.luz)); g.addColorStop(0.42, css(t.base)); g.addColorStop(1, css(mis(t.base, t.sombra, 0.75)));
    c.fillStyle = g; c.fillRect(f.x0 - 8, f.y0 - 8, w + 16, h + 16);
    if (extra) extra();
    const b = Math.min(34, Math.min(w, h) * 0.3);
    dentro(c, f, css(t.funda, 0.62), b, -b * 0.62, -b * 0.42);
    dentro(c, f, css(t.funda, 0.4), b * 0.35, -b * 0.16, -b * 0.12);
    dentro(c, f, css(t.alta, 0.6), b * 0.55, b * 0.3, b * 0.26);
    c.restore();
    if (o.linha !== 0) { c.strokeStyle = css(t.linha); c.lineWidth = o.linha || 4.5; c.stroke(f.p); }
  }
  function risco(c, a, m, b, w, cor) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w;
    c.fillStyle = cor; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(m[0] + nx, m[1] + ny, ...b); c.quadraticCurveTo(m[0] - nx, m[1] - ny, ...a); c.fill();
  }
  function mancha(c, x, y, rx, ry, cor, a) {
    if (a <= 0.002) return;
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, css(cor, a)); g.addColorStop(0.5, css(cor, a * 0.55)); g.addColorStop(1, css(cor, 0));
    c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
  }
  function fios(c, a, b, n, t, seed, w = 1.5, f = 1) {
    const r = sorte(seed); c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const k = (i + r() * 0.8) / n, q = a.map((p, j) => [mix(p[0], b[j][0], k) + (r() - 0.5) * 5, mix(p[1], b[j][1], k) + (r() - 0.5) * 5]), v = r(); c.strokeStyle = v < 0.45 ? css(t.funda, 0.5 * f) : v < 0.8 ? css(t.luz, 0.42 * f) : css(t.alta, 0.4 * f); c.lineWidth = w * (0.6 + r() * 1.1); c.beginPath(); c.moveTo(...q[0]); c.bezierCurveTo(...q[1], ...q[2], ...q[3]); c.stroke(); }
  }
  function mecha(c, a, m, b, w, t, linha = true) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w, p = new Path2D();
    p.moveTo(a[0] + nx * 0.2, a[1] + ny * 0.2); p.quadraticCurveTo(m[0] + nx, m[1] + ny, ...b); p.quadraticCurveTo(m[0] - nx, m[1] - ny, a[0] - nx * 0.2, a[1] - ny * 0.2); p.closePath();
    const g = c.createLinearGradient(m[0] - nx, m[1] - ny, m[0] + nx, m[1] + ny), inv = nx < 0; g.addColorStop(inv ? 1 : 0, css(t.luz)); g.addColorStop(0.45, css(t.base)); g.addColorStop(inv ? 0 : 1, css(t.sombra)); c.fillStyle = g; c.fill(p);
    if (linha) { c.strokeStyle = css(t.linha, 0.75); c.lineWidth = 1.8; c.stroke(p); }
    risco(c, [a[0] - nx * 0.2, a[1] - ny * 0.2], [m[0] - nx * 0.45, m[1] - ny * 0.45], b, 1.3, css(t.alta, 0.45));
  }
  const curva = (c, a, c1, c2, b, w, cor) => { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...c1, ...c2, ...b); c.stroke(); };
  const gota = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r * 2.1); c.bezierCurveTo(x + r * 0.5, y - r, x + r, y - r * 0.6, x + r, y); c.arc(x, y, r, 0, Math.PI); c.bezierCurveTo(x - r, y - r * 0.6, x - r * 0.5, y - r, x, y - r * 2.1); c.fillStyle = 'rgba(190,226,255,0.88)'; c.fill(); c.strokeStyle = 'rgba(60,110,165,0.8)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.15, r * 0.22, r * 0.4, 0.4, 0, TAU); c.fill(); };

  // ------------------------------------------------------------ canais
  // dentição: cor, larg (largura da arcada), alt (quanto aparecem), curva, centrais (os dois da frente mais longos),
  // vao (fresta no meio), falta ([posição -1..1, largura] = dente que falta), torto ([posição, descida])
  const DENTES = {
    crianca: { cor: [244, 241, 232], larg: 0.62, alt: -0.5, curva: 1.2, centrais: 2.6, vao: 1.1, falta: [0.42, 0.17] },
    mulher:  { cor: [245, 241, 233], larg: 0.76, alt: 0.4, curva: 3.2, centrais: 1.1, vao: 0 },
    homem:   { cor: [230, 217, 188], larg: 0.82, alt: -0.8, curva: 0.9, centrais: 0.3, vao: 0, torto: [-0.34, 2.2] },
    velha:   { cor: [216, 196, 152], larg: 0.68, alt: -1.2, curva: 1.6, centrais: 0.4, vao: 2.2, falta: [-0.5, 0.2] }
  };
  for (const n in DENTES) FICHAS[n].dentes = DENTES[n];
  const NOMES = ['sobr_int_E', 'sobr_int_D', 'sobr_ext_E', 'sobr_ext_D', 'palp_sup_E', 'palp_sup_D', 'olhar_x', 'olhar_y', 'pupila', 'boca_canto_E', 'boca_canto_D', 'boca_larga', 'cab_giro', 'cab_incl', 'cab_tomba',
    'sobr_franzir', 'palp_inf_E', 'palp_inf_D', 'bochecha', 'nariz', 'mand_abre', 'boca_bico', 'labio_sup', 'labio_inf', 'labio_aperta', 'lingua', 'dentes', 'rubor', 'palidez', 'lagrima', 'suor'];
  const SINAL = 15; // os primeiros 15 vão de -1 a 1
  function ler(canais) { const k = {}; NOMES.forEach((n, i) => { const v = +(canais && canais[n]) || 0; k[n] = lim(v, i < SINAL ? -1 : 0, 1); }); return k; }

  // ------------------------------------------------------------ cabeça
  // Ficha com queixoTipo = rosto do kit (geometria completa). Sem queixoTipo = os 4 fixos, desenho de sempre.
  // px/py mexem no maxilar, bx/by na quina do queixo, meio = quanto o centro passa de q
  const QUEIXOS = {
    redondo:  { px: 1, py: 1, bx: (j) => 0.24 + j * 0.16, by: 0.97, meio: 2 },
    pontudo:  { px: 0.92, py: 0.97, bx: () => 0.19, by: 0.98, meio: 6 },
    quadrado: { px: 1.03, py: 1.03, bx: (j) => 0.37 + j * 0.12, by: 1, meio: 2 },
    furo:     { px: 1, py: 1.02, bx: (j) => 0.27 + j * 0.13, by: 1.01, meio: -1 },
    recuado:  { px: 1.04, py: 0.98, bx: (j) => 0.33 + j * 0.1, by: 0.93, meio: -4 },
    duplo:    { px: 1, py: 0.96, bx: (j) => 0.25 + j * 0.12, by: 0.95, meio: 0 },
    saliente: { px: 0.94, py: 0.95, bx: (j) => 0.28 + j * 0.08, by: 0.98, meio: 5 }
  };
  const alturaCranio = (F, crianca) => (F.cranio || (crianca ? 104 : 100)) * (F.testaAlt || 1);
  /** contorno de um lado (s = 1 ou -1), de cima para baixo; folga = para fora (barba) */
  function ladoCabeca(F, u, q, s, crianca, folga = 0) {
    const W = F.larg, j = F.mand, cr = alturaCranio(F, crianca), te = F.testa || 1, bo = F.boch || 1, Q = QUEIXOS[F.queixoTipo] || QUEIXOS.redondo, f = Math.max(0, s * u), t = Math.max(0, -s * u);
    // rosto do kit: topo redondo (um ponto a mais no alto) e maxilar que acompanha a bochecha
    const kit = !!F.queixoTipo, tw = F.topoW || 0.46, topo = kit ? [[W * tw, -cr * 0.94], [W * mix(tw, 0.95 * te, 0.64), -cr * 0.73]] : [[W * 0.56, -cr * 0.9]], mx = Q.px * (kit ? 1 + (bo - 1) * 0.6 : 1);
    return [...topo, [W * (0.95 * te - f * 0.05 + t * 0.08), -cr * 0.42], [W * (1 - f * 0.05 + t * 0.06) + folga * 0.2, 4], [W * (0.955 * bo - t * 0.02) + folga * 0.6, 36 + (F.bochY || 0)], [W * ((0.6 + j * 0.24) * mx - f * 0.03 - t * 0.04) + folga, q * 0.74 * Q.py + folga * 0.6], [W * Q.bx(j) + folga, q * Q.by + folga]].map(([x, y], i) => [s * x + u * (kit ? [-6, -5, -4, 0, 6, 16, 22] : [-6, -4, 0, 6, 16, 22])[i], y]);
  }
  /** meia largura do rosto na altura y */
  function larguraEm(F, q, y, crianca) {
    const p = ladoCabeca(F, 0, q, 1, crianca);
    for (let i = 1; i < p.length; i++) if (y <= p[i][1]) return mix(p[i - 1][0], p[i][0], lim((y - p[i - 1][1]) / (p[i][1] - p[i - 1][1] || 1)));
    return p[p.length - 1][0];
  }
  function formaCabeca(F, u, q, crianca) {
    const meio = (QUEIXOS[F.queixoTipo] || QUEIXOS.redondo).meio;
    const pts = [[-u * 6, -alturaCranio(F, crianca)], ...ladoCabeca(F, u, q, 1, crianca), [u * 23, q + meio], ...ladoCabeca(F, u, q, -1, crianca).reverse()];
    const final = F.queixoTipo ? suave(pts) : pts;
    return Object.assign(macia(final), { pts: final });
  }
  /** até onde o contorno pronto vai do lado l (1 ou -1) na altura y */
  function bordaEm(pts, y, l) {
    let m = -Infinity;
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= y) !== (b[1] <= y)) m = Math.max(m, l * mix(a[0], b[0], (y - a[1]) / (b[1] - a[1]))); });
    return m;
  }
  /** contorno sem quina: percorre a curva em passos iguais e tira a média com os vizinhos (borra = raio em unidades) */
  function suave(pts, borra = 15, total = 72) {
    const n = pts.length, q = (i) => pts[(i + n) % n], d = [];
    for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2); for (let j = 0; j < 12; j++) { const s = j / 12, s2 = s * s, s3 = s2 * s; d.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * s2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * s3))); } }
    const m = d.length, ac = [0]; for (let i = 0; i < m; i++) { const b = d[(i + 1) % m]; ac.push(ac[i] + Math.hypot(b[0] - d[i][0], b[1] - d[i][1])); }
    const passo = ac[m] / total, r = []; for (let i = 0, k = 0; i < total; i++) { const alvo = i * passo; while (ac[k + 1] < alvo) k++; const v = (alvo - ac[k]) / (ac[k + 1] - ac[k] || 1), b = d[(k + 1) % m]; r.push([mix(d[k][0], b[0], v), mix(d[k][1], b[1], v)]); }
    const sig = borra / passo, al = Math.ceil(sig * 2.5);
    return r.map((_, i) => { let x = 0, y = 0, w = 0; for (let j = -al; j <= al; j++) { const g = Math.exp(-(j * j) / (2 * sig * sig)), p = r[(i + j + total) % total]; x += p[0] * g; y += p[1] * g; w += g; } return [x / w, y / w]; });
  }

  // ------------------------------------------------------------ nariz do kit
  // p: lado direito, de cima ('T' = entre os olhos) até o meio embaixo, em unidades de F.nariz; de: onde o contorno começa; n: narina [x, y, rx, ry]
  const NARIZES = {
    botao:      { p: [[3, -10], [8, -6], [9.5, 0], [5, 5], [0, 6]], de: 2, n: [4, 2.5, 2, 1.3] },
    bola:       { p: [[5, -20], [9, -14], [15, -7], [16, 2], [10, 8], [0, 11]], de: 2, n: [7, 6.5, 3, 1.7] },
    batata:     { p: [[4, -22], [9, -14], [16, -8], [20, 0], [14, 6], [8, 6], [0, 10]], de: 2, n: [12, 4.5, 3.6, 2.2] },
    largo:      { p: [[4, -16], [8, -10], [17, -7], [22, 0], [16, 6], [7, 5], [0, 7]], de: 2, n: [12, 3, 5, 2.4] },
    reto:       { p: [[5, 'T'], [6, -20], [9, -9], [14, -1], [9, 6], [4, 5], [0, 8]], de: 2, n: [7, 3, 3.2, 1.9], ponte: 1 },
    fino:       { p: [[3, 'T'], [4, -18], [6, -8], [8.5, -1], [6.5, 6], [0, 9]], de: 2, n: [4, 3.5, 1.8, 1.6], ponte: 1 },
    gancho:     { p: [[4, 'T'], [10, -27], [8, -14], [12, -6], [13, 0], [8, 9], [0, 13]], de: 2, n: [9.5, 3, 2.6, 1.8], ponte: 1 },
    triangular: { p: [[3, 'T'], [5, -18], [11, -4], [17, 4], [9, 6], [0, 8]], de: 2, n: [9, 3, 3.4, 1.8], ponte: 1 },
    arrebitado: { p: [[4, -17], [8, -12], [12, -6], [13, 1], [8, 5], [0, 4]], de: 2, n: [6, -0.5, 3.4, 2.8] }
  };
  const fundoNariz = (F) => { const n = NARIZES[F.narizTipo]; return n ? n.p[n.p.length - 1][1] : 9; };
  function aberta(pts, tens = 0.7) {
    const p = new Path2D(), n = pts.length, q = (i) => pts[lim(i, 0, n - 1)], t = tens / 3; p.moveTo(...pts[0]);
    for (let i = 0; i < n - 1; i++) { const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2); p.bezierCurveTo(b[0] + (d[0] - a[0]) * t, b[1] + (d[1] - a[1]) * t, d[0] - (e[0] - b[0]) * t, d[1] - (e[1] - b[1]) * t, d[0], d[1]); }
    return p;
  }
  function narizKit(c, F, k, T, g) {
    const { nx, ny, nn, fx, olhoY, u, inc, sg, na } = g, M = NARIZES[F.narizTipo], topo = olhoY - 2 - ny;
    const R = M.p.map(([x, y]) => [x * nn, y === 'T' ? topo : Math.max(topo + 5, y * nn)]), baixo = R[R.length - 1][1];
    const pt = (l) => ([x, y]) => [mix(nx, fx, y < 0 ? lim(y / topo) : 0) + l * x * (1 - 0.3 * Math.max(0, l * u)), ny + y];
    const D = R.map(pt(1)), E = R.map(pt(-1)), f = macia([...D, ...E.slice(0, -1).reverse()], 0.75);
    mancha(c, nx + 3, ny + baixo + 1, 17 * nn, 8, T.sombra, 0.6);
    if (M.ponte) risco(c, [fx + sg * 6, -8 + olhoY], [fx + sg * 10 + u * 7, 14 + olhoY], [nx + sg * 12 * nn, ny - 2], 8, css(T.sombra, 0.45));
    c.save(); c.clip(f.p);
    const cor = mis(T.base, [214, 104, 78], 0.16 + 0.3 * Math.max(k.lagrima, k.rubor * 0.7)), gv = c.createLinearGradient(0, f.y0, 0, f.y1);
    gv.addColorStop(0, css(cor, 0)); gv.addColorStop(0.45, css(mis(cor, T.luz, 0.4), 0.75)); gv.addColorStop(1, css(cor)); c.fillStyle = gv; c.fillRect(f.x0 - 4, f.y0 - 4, f.x1 - f.x0 + 8, f.y1 - f.y0 + 8);
    mancha(c, nx + 11 * nn, ny + 1, 13 * nn, 17 * nn, T.funda, 0.6); mancha(c, nx, ny + baixo + 1, 20 * nn, 7 * nn, T.funda, 0.45);
    mancha(c, nx - 4 * nn, ny - 7 * nn, 8 * nn, 7 * nn, T.alta, 0.95);
    if (M.ponte) mancha(c, mix(nx, fx, 0.5) - 1.5, ny + topo * 0.45, 5, -topo * 0.42, T.alta, 0.6);
    c.restore();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = css(T.linha, 0.68); c.lineWidth = 2.3;
    c.stroke(aberta([...D.slice(M.de), ...E.slice(M.de, -1).reverse()]));
    if (M.ponte && M.de) { c.strokeStyle = css(T.linha, 0.3); c.lineWidth = 2; c.stroke(aberta((sg > 0 ? D : E).slice(0, M.de + 1))); }
    const [ox, oy, rx, ry] = M.n;
    for (const l of [-1, 1]) {
      c.fillStyle = css(T.linha, 0.85); c.beginPath(); c.ellipse(nx + l * ox * nn, ny + oy * nn - Math.max(0, inc) * 1.5, rx * nn * (1 - 0.4 * Math.max(0, l * u)), Math.max(0.6, ry + Math.max(0, inc) * 1.6 + na * 0.7) * nn, l * 0.35, 0, TAU); c.fill();
      if (na > 0.15) risco(c, [nx + l * 15 * nn, ny - 6 - na * 3], [nx + l * (21 + na * 3) * nn, ny], [nx + l * 17 * nn, ny + 7], 2.4, css(T.funda, 0.7 * na));
    }
  }

  function cabeloTras(c, quem, F, u, t) {
    const W = F.larg;
    const pt = F.penteado;
    if (pt === 'blackpower' || pt === 'cacheado') { c.fillStyle = css(t.sombra); c.beginPath(); c.ellipse(-u * 8, -46, W + 6, 92, 0, 0, TAU); c.fill(); } // fundo: sem buraco entre os cachos
    if (pt === 'blackpower') cachos(c, anel(0, -52, W + 30, 104, 22, -u * 8), 27, t);
    if (pt === 'cacheado') cachos(c, [...anel(0, -40, W + 8, 90, 16, -u * 8), [-W - 8, 30], [W + 8, 30], [-W - 4, 66], [W + 4, 66], [-W + 12, 90], [W - 12, 90]], 24, t);
    if (pt === 'chanel') volume(c, macia([[-u * 10, -122], [W + 8, -84], [W + 20, -8], [W + 18, 62], [W - 4, 80], [0, 70], [-W + 4, 80], [-W - 18, 62], [-W - 20, -8], [-W - 8, -84]], 0.6), t, { linha: 3.4 }, () => mancha(c, 0, 70, 90, 40, t.funda, 0.8));
    if (pt === 'rabo') { const l = u > 0.1 ? -1 : 1; volume(c, macia([[l * (W * 0.55), -106], [l * (W + 46), -92], [l * (W + 58), -8], [l * (W + 34), 70], [l * (W + 36), 10], [l * (W + 14), -44]], 0.7), t, { linha: 3.2 }, () => fios(c, [[l * W * 0.7, -100], [l * (W + 36), -80], [l * (W + 44), -10], [l * (W + 36), 60]], [[l * W * 0.8, -90], [l * (W + 56), -70], [l * (W + 52), 0], [l * (W + 34), 66]], 18, t, 31, 1.5)); }
    if (pt === 'trancas') for (const l of [-1, 1]) for (let i = 0; i < 8; i++) { const y = -4 + i * 21, x = l * (W + 6 + Math.sin(i * 0.8) * 3); volume(c, elipse(x, y, 15 - i * 0.7, 15, l * (i % 2 ? 0.45 : -0.45)), t, { linha: 2.6 }); if (i === 7) { mecha(c, [x, y + 10], [x + l * 4, y + 24], [x + l * 2, y + 36], 10, t); c.fillStyle = css(rgb(F.laco || '#c8433c')); c.beginPath(); c.ellipse(x, y + 11, 9, 4.5, 0, 0, TAU); c.fill(); } }
    if (pt === 'longo') {
      const f = macia([[-u * 10, -120], [W + 6, -84], [W + 20, 0], [W + 14, 66], [W + 20, 122], [W - 6, 150], [0, 152], [-W + 6, 150], [-W - 20, 122], [-W - 14, 66], [-W - 20, 0], [-W - 6, -84]], 0.6);
      volume(c, f, t, { linha: 3.4 }, () => { mancha(c, 0, 110, 90, 60, t.funda, 0.85); });
    }
    if (pt === 'coque') volume(c, elipse(-u * 34, -126, 40, 33), t, { linha: 3.4 }, () => fios(c, [[-u * 34 - 34, -120], [-u * 34 - 20, -160], [-u * 34 + 20, -160], [-u * 34 + 34, -122]], [[-u * 34 - 20, -104], [-u * 34 - 10, -124], [-u * 34 + 10, -124], [-u * 34 + 22, -104]], 18, t, 6, 1.4));
  }

  const anel = (x, y, rx, ry, n, dx) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (0.86 + (i / (n - 1)) * 1.28); return [x + dx + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  // volume crespo: uma massa só (contorno por fora), com os caracóis riscados por dentro
  function cachos(c, pts, r, t) {
    const n = sorte(pts.length * 101 + Math.round(r)), bolas = [];
    pts.forEach(([x, y], i) => { const prox = pts[(i + 1) % pts.length], perto = Math.hypot(prox[0] - x, prox[1] - y) < r * 3; bolas.push([x, y, r * (0.92 + n() * 0.16)]); if (perto) bolas.push([(x + prox[0]) / 2 + (n() - 0.5) * 6, (y + prox[1]) / 2 + (n() - 0.5) * 6, r * 0.8]); });
    const todas = new Path2D(); bolas.forEach(([x, y, rr]) => { todas.moveTo(x + rr, y); todas.arc(x, y, rr, 0, TAU); });
    c.strokeStyle = css(t.linha); c.lineWidth = 5.5; c.stroke(todas);
    const ys = bolas.map((v) => v[1]), g = c.createLinearGradient(0, Math.min(...ys) - r, 0, Math.max(...ys) + r); g.addColorStop(0, css(t.luz)); g.addColorStop(0.45, css(t.base)); g.addColorStop(1, css(t.sombra)); c.fillStyle = g; c.fill(todas);
    c.lineCap = 'round';
    bolas.forEach(([x, y, rr]) => { for (let i = 0; i < 4; i++) { const cx = x + (n() - 0.5) * rr * 1.2, cy = y + (n() - 0.5) * rr * 1.2, a = n() * TAU; c.strokeStyle = i < 2 ? css(t.funda, 0.6) : css(t.alta, 0.4); c.lineWidth = 1.8; c.beginPath(); c.arc(cx, cy, rr * (0.18 + n() * 0.14), a, a + 3.9); c.stroke(); } });
  }

  // mechas compridas que caem na frente dos ombros, uma de cada lado: o pescoço fica livre
  function mechasOmbro(c, F, u, t) {
    const W = F.larg;
    for (const l of [-1, 1]) {
      const v = Math.max(0, -l * u) * 10, p = [[W - 4, -40], [W + 15, -20], [W + 21, 24], [W + 15, 74], [W + 21, 118], [W + 8, 150], [W - 14, 166], [W - 20, 146], [W - 25 - v, 112], [W - 17 - v, 72], [W - 14, 24]].map(([x, y]) => [l * x, y]);
      volume(c, macia(p, 0.6), t, { linha: 3.2 }, () => fios(c, [[l * (W - 6), -36], [l * (W - 8), 30], [l * (W - 20), 90], [l * (W - 16), 158]], [[l * (W + 14), -30], [l * (W + 22), 30], [l * (W + 10), 90], [l * (W + 6), 152]], 26, t, 21 + l, 1.6));
    }
  }

  function cabeloFrente(c, quem, F, u, t) {
    const W = F.larg, dx = u * 18, pt = F.penteado;
    const lados = (ate) => { for (const l of [-1, 1]) { const v = Math.max(0, l * u), x = l * W, at = Math.max(0, -l * u) * 22, af = F.recorte ? 1 - v : 1; volume(c, macia([[x - l * (12 + at), -84], [x + l * 5, -70], [x + l * 7, -24], [x + l * (4 - v * 6), ate], [x - l * (8 + at * 0.7) * af, ate + 6], [x - l * (15 + at - v * 6) * af, -30]], 0.55), t, { linha: 2.6 }, () => fios(c, [[x - l * (14 + at), -80], [x - l * (16 + at), -40], [x - l * 12, -20], [x - l * (8 + at * 0.6), ate + 4]], [[x + l * 6, -70], [x + l * 8, -40], [x + l * 7, -20], [x + l * 2, ate]], 14, t, 5 + l, 1.2)); } };
    const brilho = (...a) => { c.save(); if (F.recorte) F.recorte(); mancha(c, ...a); c.restore(); };
    if (pt === 'careca') { brilho(-28 + dx, -82, 34, 16, [255, 244, 228], 0.55); }
    else if (pt === 'bebe') { brilho(-28 + dx, -82, 34, 16, [255, 244, 228], 0.4); for (let i = 0; i < 4; i++) mecha(c, [dx - 6 + i * 4, -100], [dx - 10 + i * 9, -122], [dx + 4 + i * 8, -116 + i * 3], 4.5, t); }
    else if (pt === 'calvo') { brilho(-26 + dx, -84, 36, 18, [255, 244, 228], 0.5); for (const l of [-1, 1]) volume(c, macia([[-15, -80], [4, -80], [10, -54], [9, -10], [-3, 8], [-7, -28], [-14, -60]].map(([d, y]) => [l * ((F.contorno ? F.contorno(y) : W) + d), y]), 0.6), t, { linha: 2.6 }, () => fios(c, [[l * (W - 22), -86], [l * (W - 6), -70], [l * (W - 4), -40], [l * (W - 6), -4]], [[l * (W - 2), -84], [l * (W + 9), -62], [l * (W + 9), -30], [l * (W + 3), 4]], 20, t, 51 + l, 1.3)); for (let i = 0; i < 3; i++) curva(c, [-22 + i * 9 + dx, -99], [-10 + i * 10 + dx, -108], [14 + i * 9 + dx, -108], [30 + i * 9 + dx, -98], 1.3, css(t.sombra, 0.7)); }
    else if (pt === 'blackpower' || pt === 'cacheado') { cachos(c, [[-W - 2, -30], [-W + 2, -56], [-W * 0.74, -80], [-W * 0.44, -96], [-W * 0.14 + dx, -100], [W * 0.16 + dx, -100], [W * 0.46, -96], [W * 0.76, -80], [W - 2, -56], [W + 2, -30]], pt === 'blackpower' ? 19 : 18, t); cachos(c, [[-W * 0.5, -108], [-W * 0.16, -116], [W * 0.18, -116], [W * 0.52, -108]], 22, t); }
    else if (pt === 'espetado') {
      lados(-6);
      for (let i = 0; i < 9; i++) { const k = i / 8, x = -W * 0.8 + k * W * 1.6; mecha(c, [x, -84], [x + (k - 0.5) * 18, -116], [x + (k - 0.5) * 44, -138 - (i % 2) * 14 + Math.abs(k - 0.5) * 26], 17, t); }
      volume(c, macia([[-W - 6, -26], [-W - 6, -64], [-W * 0.7, -102], [0, -112], [W * 0.7, -102], [W + 6, -64], [W + 6, -26], [W * 0.82, -62], [30 + dx, -82], [-30 + dx, -84], [-W * 0.82, -62]], 0.6), t, { linha: 2.8 }, () => fios(c, [[-30, -84], [-60, -108], [-90, -80], [-W - 2, -30]], [[30, -84], [70, -110], [96, -80], [W + 2, -30]], 40, t, 14, 1.4));
    }
    else if (pt === 'raspado' || pt === 'degrade' || pt === 'moicano' || pt === 'topete' || pt === 'social') {
      const casco = (topo) => macia([[-W - 2, -16], [-W - 3, -62], [-W * 0.7, -102 - topo], [0, -112 - topo], [W * 0.7, -102 - topo], [W + 3, -62], [W + 2, -16], [W * 0.88, -48], [W * 0.66 + dx, -80], [dx, -84], [-W * 0.66 + dx, -80], [-W * 0.88, -48]], 0.6);
      const raso = (forte) => { const f = casco(0); c.save(); if (F.recorte) F.recorte(); c.save(); c.clip(f.p); c.fillStyle = css(t.base, forte); c.fill(f.p); c.restore(); pontos(c, f, css(t.funda, 0.7), 900, 23); c.restore(); };
      if (pt === 'raspado') raso(0.55);
      if (pt === 'degrade') { raso(0.3); volume(c, macia([[-W * 0.9, -62], [-W * 0.86, -100], [-W * 0.5, -124], [dx * 0.6, -132], [W * 0.5, -124], [W * 0.86, -100], [W * 0.9, -62], [W * 0.66 + dx, -82], [dx, -86], [-W * 0.66 + dx, -82]], 0.55), t, { linha: 0 }, () => { fios(c, [[-W * 0.8, -76], [-W * 0.7, -108], [-30, -128], [0, -130]], [[W * 0.8, -76], [W * 0.7, -108], [30, -126], [10, -128]], 90, t, 24, 1.3); mancha(c, -26, -114, 40, 10, t.alta, 0.45); }); }
      if (pt === 'moicano') {
        raso(0.2);
        const crista = [[-24 + dx, -84], [-30, -112], [-22, -136], [-8, -128], [0, -152], [10, -132], [24, -146], [24, -120], [30, -110], [24 + dx, -84], [dx, -88]];
        volume(c, macia(crista, 0.25), t, { linha: 3 }, () => fios(c, [[-20 + dx, -86], [-26, -110], [-20, -130], [-18, -138]], [[20 + dx, -86], [26, -110], [24, -130], [22, -142]], 30, t, 25, 1.5));
      }
      if (pt === 'topete') { lados(-2); volume(c, macia([[-W - 4, -40], [-W * 0.86, -100], [-W * 0.4, -142], [20 + dx, -162], [W * 0.78, -140], [W * 0.66, -126], [W + 4, -78], [W + 4, -40], [W * 0.82, -66], [34 + dx, -86], [-30 + dx, -78], [-W * 0.82, -60]], 0.6), t, { linha: 3 }, () => { fios(c, [[-30 + dx, -82], [-70, -120], [-20, -156], [W * 0.6, -146]], [[40 + dx, -86], [0, -110], [30, -138], [W * 0.66, -134]], 60, t, 26, 1.7); mancha(c, -10, -140, 40, 12, t.alta, 0.5); }); }
      if (pt === 'social') { lados(4); const p0 = [-34 + dx, -88]; volume(c, macia([[-W - 6, -22], [-W - 5, -66], [-W * 0.68, -108], [-20, -122], [W * 0.66, -114], [W + 7, -68], [W + 6, -22], [W * 0.82, -56], [46 + dx, -72], [0 + dx, -80], p0, [-W * 0.82, -56]], 0.6), t, { linha: 3 }, () => { fios(c, [[p0[0], p0[1]], [-10, -112], [40, -112], [W + 2, -50]], [[p0[0] + 6, -112], [20, -132], [80, -112], [W + 4, -30]], 55, t, 27, 1.6); risco(c, p0, [p0[0] - 6, -106], [p0[0] + 2, -120], 3, css(t.funda, 0.9)); }); }
    }
    else if (pt === 'dreads') {
      // cada dread é um rolo grosso, de ponta arredondada, com os nós riscados
      const rolo = (a0, m, b0, w) => { curva(c, a0, m, m, b0, w + 4.5, css(t.linha)); curva(c, a0, m, m, b0, w, css(t.base)); curva(c, [a0[0] - 2, a0[1]], [m[0] - 3, m[1]], [m[0] - 3, m[1]], [b0[0] - 2, b0[1]], w * 0.25, css(t.luz, 0.55)); for (let j = 1; j < 9; j++) { const s = j / 9, q = 1 - s, x = q * q * q * a0[0] + 3 * q * s * m[0] + s * s * s * b0[0], y = q * q * q * a0[1] + 3 * q * s * m[1] + s * s * s * b0[1]; curva(c, [x - w * 0.36, y - 1], [x - w * 0.1, y + 3], [x + w * 0.1, y + 3], [x + w * 0.36, y - 1], 1.5, css(t.funda, 0.8)); } };
      for (const l of [-1, 1]) for (let i = 3; i >= 0; i--) rolo([l * (30 + i * 12) + dx, -106 + i * 7], [l * (W + 6 + i * 6), -92 + i * 12], [l * (W + 2 + i * 7), 6 + i * 22], 14);
      volume(c, macia([[-W - 4, -40], [-W - 4, -72], [-W * 0.7, -110], [0, -122], [W * 0.7, -110], [W + 4, -72], [W + 4, -40], [W * 0.8, -70], [30 + dx, -86], [-30 + dx, -86], [-W * 0.8, -70]], 0.6), t, { linha: 2.8 });
      for (let i = 0; i < 8; i++) { const x = -W * 0.68 + i * W * 0.194; rolo([x * 0.25 + dx * 0.6, -122], [x * 0.95, -118], [x * 1.12 + dx * 0.5, -78 + Math.abs(i - 3.5) * 5], 12); }
    }
    else if (pt === 'curtinho') {
      lados(-10);
      const m = macia([[-W - 7, -22], [-W - 9, -64], [-W * 0.72, -112], [-dx * 0.4, -128], [W * 0.7, -114], [W + 9, -66], [W + 7, -22], [W * 0.78 + dx * 0.3, -54], [34 + dx, -74], [-20 + dx, -70], [-W * 0.72 + dx * 0.4, -52]], 0.55);
      volume(c, m, t, { linha: 3.4 }, () => { fios(c, [[10, -124], [-60, -118], [-96, -80], [-W - 4, -26]], [[24, -126], [80, -120], [100, -80], [W + 4, -26]], 70, t, 11, 1.7); mancha(c, -34, -100, 46, 16, t.alta, 0.4); });
      const r = sorte(7); for (let i = 0; i < 12; i++) { const k = ((i * 5) % 12) / 11, x0 = -W * 0.66 + k * W * 1.3 + dx * 0.8, y0 = -116 + Math.abs(k - 0.45) * 34, d = -16 + k * 34 + (r() - 0.5) * 14, h = 52 - Math.abs(k - 0.4) * 30 + r() * 11; mecha(c, [x0 - d * 0.5, y0], [x0 + d * 0.2, y0 + h * 0.45], [x0 + d, y0 + h], 15, t, i % 3 === 0); }
      for (let i = 0; i < 4; i++) { const x = -26 + i * 17; mecha(c, [x, -112], [x + 2 + i * 2, -130], [x + 14 + i * 4, -136 + i * 4], 8, t); }
    } else if (pt === 'curto') {
      lados(10);
      const m = macia([[-W - 6, -20], [-W - 6, -62], [-W * 0.7, -104], [0, -114], [W * 0.7, -106], [W + 6, -62], [W + 6, -20], [W * 0.84, -60], [46 + dx, -86], [10 + dx, -80], [-40 + dx, -90], [-W * 0.82, -58]], 0.6);
      volume(c, m, t, { linha: 3 }, () => { fios(c, [[-30 + dx, -82], [-60, -110], [-90, -80], [-W - 2, -26]], [[40 + dx, -82], [70, -112], [96, -80], [W + 2, -26]], 60, t, 4, 1.5); for (const l of [-1, 1]) mancha(c, l * W, -40, 18, 34, [190, 184, 176], 0.55); mancha(c, -30, -98, 40, 10, t.alta, 0.45); });
      for (let i = 0; i < 7; i++) mecha(c, [-34 + i * 11 + dx, -106], [-36 + i * 12 + dx, -96], [-30 + i * 11 + dx, -80 - (i % 2) * 5], 7, t, false);
    } else if (pt === 'coque') {
      lados(-4);
      const p0 = [dx * 1.2, -70], m = macia([[-W - 7, -14], [-W - 8, -60], [-W * 0.7, -106], [-dx * 0.3, -118], [W * 0.7, -106], [W + 8, -60], [W + 7, -14], [W * 0.8 + dx * 0.2, -48], [40 + dx, -68], p0, [-40 + dx, -68], [-W * 0.8 + dx * 0.2, -48]], 0.6);
      volume(c, m, t, { linha: 3.2 }, () => { for (const l of [-1, 1]) fios(c, [[p0[0] + l * 2, p0[1] - 2], [l * 30 + dx, -68], [l * W * 0.8, -50], [l * (W + 4), -18]], [[p0[0] + l * 6, -114], [l * 40, -114], [l * W * 0.9, -90], [l * (W + 4), -44]], 32, t, 8 + l, 1.6, 1.2); risco(c, p0, [p0[0] * 0.7, -94], [-dx * 0.2, -116], 3, css(t.funda, 0.7)); mancha(c, -40, -92, 34, 12, [255, 255, 255], 0.5); });
    } else {
      const p0 = [dx * 1.2 - 12, -72], m = macia([[-W - 14, 10], [-W - 14, -56], [-W * 0.76, -112], [-dx * 0.4, -126], [W * 0.76, -112], [W + 14, -56], [W + 14, 10], [W * 0.88 + dx * 0.1, -22], [44 + dx, -64], p0, [-48 + dx, -58], [-W * 0.88 + dx * 0.1, -18]], 0.6);
      volume(c, m, t, { linha: 3.2 }, () => { for (const l of [-1, 1]) fios(c, [[p0[0] + l * 2, p0[1]], [l * 34 + dx, -62], [l * W * 0.86, -34], [l * (W + 6), 10]], [[p0[0] + l * 6, -122], [l * 50, -122], [l * W, -90], [l * (W + 12), -20]], 40, t, 9 + l, 1.7); mancha(c, -46, -90, 40, 13, [255, 190, 130], 0.4); risco(c, p0, [p0[0] * 0.7, -96], [-dx * 0.3 - 6, -122], 3, css(t.funda, 0.8)); });
    }
  }

  // ------------------------------------------------------------ olho
  function olho(c, F, k, l, x, y, w, T, P) {
    const s = l > 0 ? 'E' : 'D', O = F.olho * 1.13, A = F.olhoAlt || 1, OA = O * A;
    const sup = k['palp_sup_' + s], inf = k['palp_inf_' + s], boch = k.bochecha, riso = Math.max(0, k['boca_canto_' + s]);
    const ap = 1 + sup - (F.palpebra || 0) * (sup > -0.9 ? 1 : 0);
    const fechY = 5 - inf * 12 - boch * 4;                                  // onde as pálpebras se encontram
    const baixoAberto = 10 * OA - inf * 11 * OA - boch * 3.5 - riso * inf * 2 + Math.max(0, sup) * 2.5;
    const cima = ap <= 1 ? mix(fechY, -14 * OA, ap) : -14 * OA - (ap - 1) * 8 * OA;
    const baixo = Math.max(cima, mix(fechY, baixoAberto, lim(ap * 1.6)));
    const cy = -1.5 + Math.max(0, k['sobr_int_' + s]) * 2 - k['sobr_ext_' + s] * 2 - (F.olhoIncl || 0); // canto de fora
    const yE = l < 0 ? cy : 1.5, yD = l < 0 ? 1.5 : cy;
    const C = (m, ya, yb) => (m - (ya + yb) / 8) / 0.75;
    const cT = C(cima, yE, yD), cB = C(baixo, yE, yD);
    const P1 = (yy) => [-w * 0.62, yy], P2 = (yy) => [w * 0.62, yy];
    c.save(); c.translate(x, y);
    mancha(c, 0, -3, w * 1.35, 21 * O, T.sombra, 0.34);
    if (baixo - cima > 0.8) {
      const f = new Path2D(); f.moveTo(-w, yE); f.bezierCurveTo(...P1(cT), ...P2(cT), w, yD); f.bezierCurveTo(...P2(cB), ...P1(cB), -w, yE);
      c.save(); c.clip(f);
      const g = c.createRadialGradient(0, 0, 4, 0, 0, w * 1.1); g.addColorStop(0, '#fffdf8'); g.addColorStop(0.72, '#f8f0e6'); g.addColorStop(1, '#cdb2a4'); c.fillStyle = g; c.fillRect(-w - 2, -46, w * 2 + 4, 92);
      const r = 12.4 * O * (F.irisTam || 1), ix = k.olhar_x * (w - r * 0.75) + P.u * 1.5, iy = -1.5 - k.olhar_y * 8.5 - Math.max(0, k.olhar_y - 0.8) * 50, // acima de 0,8 o olho vira para dentro da pálpebra
        I = rgb(F.iris);
      const gi = c.createRadialGradient(ix, iy + r * 0.45, 1, ix, iy, r); gi.addColorStop(0, css(mis(I, [240, 170, 90], 0.55))); gi.addColorStop(0.6, css(mis(I, [160, 96, 44], 0.2))); gi.addColorStop(1, css(mul(I, 0.35, 0.3, 0.3))); c.fillStyle = gi; c.beginPath(); c.arc(ix, iy, r, 0, TAU); c.fill();
      for (let i = 0; i < 14; i++) { const a = i * 0.449, q = (d) => [ix + Math.cos(a) * r * d, iy + Math.sin(a) * r * d]; risco(c, q(0.5), q(0.7), q(0.92), 0.7, css(mis(I, [255, 200, 130], 0.4), 0.5)); }
      c.strokeStyle = css(mul(I, 0.25, 0.2, 0.2)); c.lineWidth = 2.4; c.beginPath(); c.arc(ix, iy, r, 0, TAU); c.stroke();
      c.fillStyle = '#0c0606'; c.beginPath(); c.arc(ix, iy, r * (0.5 + 0.27 * k.pupila), 0, TAU); c.fill();
      const gs = c.createLinearGradient(0, cima, 0, cima + 12); gs.addColorStop(0, 'rgba(40,14,20,0.55)'); gs.addColorStop(1, 'rgba(40,14,20,0)'); c.fillStyle = gs; c.fillRect(-w - 2, -46, w * 2 + 4, 92);
      c.fillStyle = 'rgba(255,255,255,0.97)'; c.beginPath(); c.ellipse(ix - r * 0.36, iy - r * 0.34, r * 0.28, r * 0.32, -0.4, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,240,220,0.65)'; c.beginPath(); c.arc(ix + r * 0.42, iy + r * 0.42, r * 0.15, 0, TAU); c.fill();
      if (k.lagrima > 0) { c.fillStyle = `rgba(205,235,255,${0.75 * lim(k.lagrima * 2.5)})`; c.beginPath(); c.ellipse(0, baixo - 1, w * 0.7, 2 + 3 * k.lagrima, 0, 0, TAU); c.fill(); mancha(c, 0, 0, w * 1.2, 20, [220, 80, 70], 0.22 * k.lagrima); }
      c.restore();
    }
    // pálpebra de cima: pele entre a dobra e a borda (desce junto, cobrindo a íris)
    const dobra = Math.min(-17.5 * OA, cima - 6), cD = C(dobra, yE, yD), fecha = lim(1 - ap);
    const pa = new Path2D(); pa.moveTo(-w - 2, yE); pa.bezierCurveTo(...P1(cD), ...P2(cD), w + 2, yD); pa.bezierCurveTo(...P2(cT), ...P1(cT), -w - 2, yE);
    const gp = c.createLinearGradient(0, dobra, 0, Math.max(cima, dobra + 4)); gp.addColorStop(0, css(T.base)); gp.addColorStop(0.75, css(mis(T.base, T.luz, fecha))); gp.addColorStop(1, css(mis(T.base, T.sombra, 0.7))); c.fillStyle = gp; c.fill(pa);
    curva(c, [-w * 0.9, yE - 5], [-w * 0.6, cD - 1], [w * 0.6, cD - 1], [w * 0.9, yD - 5], 2, css(T.funda, 0.55));
    const cilio = css(mul(T.linha, 0.5, 0.45, 0.45));
    curva(c, [-w - 1, yE], P1(cT), P2(cT), [w + 1, yD], F.cilios ? 6 : 5, cilio);
    if (F.cilios) for (let i = 0; i < 3; i++) { const t = l > 0 ? 0.72 + i * 0.11 : 0.28 - i * 0.11, q = 1 - t, bx = q * q * q * -w + 3 * q * q * t * -w * 0.62 + 3 * q * t * t * w * 0.62 + t * t * t * w, by = q * q * q * yE + 3 * cT * (q * q * t + q * t * t) + t * t * t * yD; risco(c, [bx, by], [bx + l * 5, by - 2], [bx + l * (8 + i * 2), by - 7 + i * 2 + fecha * 11], 2, cilio); }
    // pálpebra de baixo
    curva(c, [-w * 0.92, yE + 1], P1(cB + 0.5), P2(cB + 0.5), [w * 0.92, yD + 1], 2.2, css(T.linha, 0.7 * lim(ap * 2)));
    const bolsa = lim(inf * 0.8 + boch * 0.6 + (F.idosa ? 0.4 : 0) + (F.bolsa || 0));
    if (bolsa > 0.02) {
      const yb = baixo + 8 - boch * 1.5;
      mancha(c, 0, baixo + 4, w * 0.95, 6, T.alta, 0.55 * Math.max(inf, boch));
      curva(c, [-w * 0.85, yb - 3], [-w * 0.45, yb + 4], [w * 0.45, yb + 4], [w * 0.85, yb - 3], 2.2, css(T.funda, 0.6 * bolsa));
    }
    mancha(c, 0, baixo + 9, w * 1.1, 11, [92, 58, 96], 0.75 * k.palidez * inf); // olheira
    // pés de galinha
    const pg = lim((inf * 0.55 + boch * 0.6) * (0.35 + riso) + (F.idosa ? 0.3 : 0));
    if (pg > 0.03 && P.semPe !== l) for (let i = -1; i <= 1; i++) risco(c, [l * (w + 5), cy + i * 4], [l * (w + 11), cy + i * 8 - 1], [l * (w + 17 + pg * 3), cy + i * 12 - 1], 1.7 * (0.5 + pg * 0.6), css(T.funda, 0.8 * pg));
    c.restore();
    return { baixo, cima };
  }

  // ------------------------------------------------------------ boca
  function boca(c, F, k, mx, my, T, P) {
    const cE = k.boca_canto_E, cD = k.boca_canto_D, riso = (Math.max(0, cE) + Math.max(0, cD)) / 2, med = (cE + cD) / 2;
    const bico = k.boca_bico, aperta = k.labio_aperta, jaw = k.mand_abre * 31;
    const w = Math.min(27 * (1 + 0.46 * k.boca_larga + 0.12 * riso) * (1 - 0.45 * bico) * (1 - 0.1 * aperta) * (P.crianca ? 0.94 : 1) * (1 - 0.12 * Math.abs(P.u)) * (F.bocaW || 1), P.maxW || 999);
    const canto = (v, l) => -v * 14 - ((F.bocaIncl || 0) + l * (F.bocaTorta || 0)) * 14 * (1 - 0.8 * Math.abs(v)) + jaw * (0.46 - 0.34 * Math.max(0, v)); // aberta sem sorriso = oval, não meia-lua feliz
    const a = [mx - w, my + canto(cD, -1)], b = [mx + w, my + canto(cE, 1)];
    const furo = bico * (1 - lim(aperta * 1.6)); // bico com labio_aperta = beiço fechado; sem = assobio
    // o lábio de cima quase não se mexe; quem abre é o queixo e o lábio de baixo
    const sobe = k.labio_sup * 8 + k.dentes * 4 + furo * 3 + Math.min(2.5, jaw * 0.2), desce = k.labio_inf * 9 + k.dentes * 4 + jaw + k.lingua * 3 + Math.max(0, k.lingua - 0.35) * 16 + furo * 8;
    const aberta = lim((sobe + desce) / 10);
    const yCima = my - sobe + med * 2.5 - jaw * 0.06, yBaixo = Math.max(yCima, my + desce + med * 2.5);
    const ab = mix(mix(0.42, 0.62, lim(jaw / 30 + k.dentes)), 1, bico), ca = (a[1] + b[1]) / 2;
    const ctl = (m) => (m - ca * 0.25) / 0.75;
    const bez = (yc) => (t) => { const q = 1 - t; return [q * q * q * a[0] + 3 * q * q * t * (mx - w * ab) + 3 * q * t * t * (mx + w * ab) + t * t * t * b[0], q * q * q * a[1] + 3 * (q * q * t + q * t * t) * yc + t * t * t * b[1]]; };
    const fc = bez(ctl(yCima)), fb = bez(ctl(yBaixo)), N = 24;
    const pc = [], pb = []; for (let i = 0; i <= N; i++) { pc.push(fc(i / N)); pb.push(fb(i / N)); }
    const poli = (p) => p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
    const volta = (p) => { for (let i = p.length - 1; i >= 0; i--) c.lineTo(...p[i]); };
    const L = mis(rgb(F.labio), [176, 162, 160], 0.55 * k.palidez), linha = css(mul(L, 0.36, 0.2, 0.22));

    if (yBaixo - yCima > 0.6) {
      c.save(); c.beginPath(); poli(pc); volta(pb); c.closePath(); c.clip();
      const g = c.createLinearGradient(0, yCima - 4, 0, yBaixo); g.addColorStop(0, '#2a0a0f'); g.addColorStop(1, '#5c1f26'); c.fillStyle = g; c.fillRect(mx - w - 20, my - 60, w * 2 + 40, 170);
      const alt = yBaixo - yCima;
      // língua: fica no fundo, apoiada no queixo; sem risco no meio
      if (alt > 8) { const lg = c.createLinearGradient(0, yBaixo - alt * 0.45, 0, yBaixo); lg.addColorStop(0, '#a8474b'); lg.addColorStop(1, '#c4605f'); c.fillStyle = lg; c.beginPath(); c.ellipse(mx, yBaixo + 3, w * 0.6, Math.min(15, 3 + alt * 0.34), 0, 0, TAU); c.fill(); }
      // ponta da língua atrás dos dentes de cima (L, N, T)
      if (k.lingua > 0.45 && k.lingua <= 0.75 && alt > 5) { c.fillStyle = '#c4605f'; c.beginPath(); c.ellipse(mx, my + 6, w * 0.34, 4.5, 0, 0, TAU); c.fill(); }
      const D = F.dentes || DENTES.mulher, esm = D.cor;
      // uma arcada = uma peça só, mais estreita que a boca, escurecendo nos cantos (sem separar dente por dente)
      // uma peça só; a borda de baixo é que dá a identidade (centrais, fresta, falha, dente torto)
      const arcada = (topo, fim, meia, curva, cor, d) => {
        const sombra = mul(cor, 0.74, 0.62, 0.62), gd = c.createLinearGradient(mx - meia, 0, mx + meia, 0);
        gd.addColorStop(0, css(sombra)); gd.addColorStop(0.2, css(cor)); gd.addColorStop(0.8, css(cor)); gd.addColorStop(1, css(sombra));
        const perto = (x, c0, m) => lim((m - Math.abs(x - c0)) / 0.9); // 0 fora, 1 dentro, borda macia
        c.fillStyle = gd; c.beginPath(); c.moveTo(mx - meia, topo); c.lineTo(mx + meia, topo);
        for (let i = 90; i >= 0; i--) {
          const x = -meia + (meia * 2 * i) / 90, t = Math.abs(x) / meia;
          let y = fim + curva * (0.35 - t * t * 0.8) - (t > 0.82 ? ((t - 0.82) / 0.18) ** 2 * 6 : 0);
          if (d) {
            if (d.centrais) y += d.centrais * perto(x, 0, meia * 0.27);
            if (d.torto) { const cx = d.torto[0] * meia, m = meia * 0.09; y += d.torto[1] * perto(x, cx, m) * lim(0.5 + (x - cx) / (2 * m)); }
            if (d.vao) y -= (d.centrais + 5) * lim(1 - Math.abs(x) / d.vao);
            if (d.falta) y -= (d.centrais + 5.5) * perto(x, d.falta[0] * meia, (d.falta[1] * meia) / 2);
          }
          c.lineTo(mx + x, Math.max(topo, y));
        }
        c.closePath(); c.fill();
      };
      const meia = w * D.larg * (1 - 0.3 * bico);
      // inferiores: presos ao queixo (descem com ele); quase não aparecem na fala
      const yInf = my + 6 + jaw * 0.95 - 2 * k.dentes;
      if (!D.sem) arcada(yInf + 14, yInf, meia * (D.bebe ? 0.34 : 0.82), -1.5, mul(esm, 0.84, 0.81, 0.78), D.bebe ? { centrais: 0, vao: 1 } : null);
      // superiores: presos ao crânio, não acompanham lábio nem queixo
      if (bico < 0.75 && (D.sem || D.bebe)) { c.fillStyle = '#b4636a'; c.beginPath(); c.moveTo(mx - meia, my - 40); c.lineTo(mx + meia, my - 40); c.lineTo(mx + meia, my - 3); c.quadraticCurveTo(mx, my + 4, mx - meia, my - 3); c.fill(); }
      else if (bico < 0.75) {
        const yBorda = my + 4.5 + 1.5 * k.dentes + D.alt;
        c.fillStyle = '#9a4a50'; c.fillRect(mx - meia, my - 40, meia * 2, 40 - 9); // gengiva, só se o lábio subir muito
        arcada(my - 9.5, yBorda, meia, D.curva, mul(esm, 1 - 0.25 * bico, 1 - 0.3 * bico, 1 - 0.3 * bico), D);
        const fim = yBorda + D.curva * 0.35 + D.centrais;
        if (D.ouro !== undefined) { const x = mx + D.ouro * meia, l = meia * 0.19; c.fillStyle = '#e2b13c'; c.fillRect(x - l / 2, yBorda - 6, l, 6 + D.curva * 0.2); c.fillStyle = 'rgba(255,245,190,0.9)'; c.fillRect(x - l / 2 + 1, yBorda - 4, 1.4, 3); }
        if (D.aparelho) { c.strokeStyle = 'rgba(110,124,140,0.95)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(mx - meia, yBorda - 4); c.quadraticCurveTo(mx, yBorda - 1.5, mx + meia, yBorda - 4); c.stroke(); for (let i = -3; i <= 3; i++) { const x = mx + i * meia * 0.25, y = yBorda - 2.7 - (i * i) * 0.14; c.fillStyle = '#c9d4de'; c.fillRect(x - 2, y - 2, 4, 4); c.fillStyle = D.aparelho; c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); } }
        if (!D.vao) risco(c, [mx, fim - 4.5], [mx, fim - 2], [mx, fim - 0.2], 0.8, 'rgba(120,90,80,0.4)');
        if (D.torto) { const x = mx + D.torto[0] * meia; risco(c, [x - meia * 0.09, yBorda - 4], [x - meia * 0.1, yBorda - 1], [x - meia * 0.08, yBorda + 0.5], 0.8, 'rgba(120,90,70,0.45)'); }
      }
      const gs = c.createLinearGradient(0, yCima - 3, 0, yCima + 6); gs.addColorStop(0, 'rgba(30,4,8,0.55)'); gs.addColorStop(1, 'rgba(30,4,8,0)'); c.fillStyle = gs; c.fillRect(mx - w - 6, yCima - 40, w * 2 + 12, 52);
      c.restore();
    }
    const gr = F.fina * (1 - 0.72 * aperta * (1 - bico)) * (1 + 0.15 * bico) * (1 - 0.2 * riso), grC = gr * (F.labioCima || 1), grB = gr * (F.labioBaixo || 1);
    const perfil = (t, e) => Math.pow(Math.max(0, Math.sin(Math.PI * t)), e);
    const sup = pc.map((q, i) => { const t = i / N; return [q[0], q[1] - 7.6 * grC * perfil(t, 0.65) * (1 - (F.arcoBoca || 0.26) * Math.exp(-((t - 0.5) ** 2) / 0.004))]; });
    const inf = pb.map((q, i) => [q[0], q[1] + 10.5 * grB * perfil(i / N, 0.8)]);
    c.fillStyle = css(mis(L, T.base, 0.2)); c.beginPath(); poli(sup); volta(pc); c.closePath(); c.fill();
    c.fillStyle = css(L); c.beginPath(); poli(pb); volta(inf); c.closePath(); c.fill();
    mancha(c, mx - 3, fb(0.5)[1] + 4.5 * grB, w * 0.45, 2.8 * grB, [255, 214, 196], 0.6);
    c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = linha; c.lineWidth = mix(3, 1.8, aberta) + 1.2 * aperta * (1 - aberta);
    c.beginPath(); poli(pc); c.stroke(); if (aberta > 0.05) { c.lineWidth = 1.1; c.strokeStyle = css(mul(L, 0.6, 0.45, 0.45), 0.8); c.beginPath(); poli(pb); c.stroke(); }

    if (k.lingua > 0.35) { // língua para fora
      const e = (k.lingua - 0.35) / 0.65, y0 = fb(0.5)[1] - 4, len = 30 * e, lw = w * 0.52;
      c.beginPath(); c.moveTo(mx - lw, y0); c.bezierCurveTo(mx - lw, y0 + len * 1.35, mx + lw, y0 + len * 1.35, mx + lw, y0); c.quadraticCurveTo(mx, y0 + 4, mx - lw, y0); c.fillStyle = '#df6a68'; c.fill(); c.strokeStyle = 'rgba(110,30,36,0.85)'; c.lineWidth = 2; c.stroke();
      risco(c, [mx, y0 + 2], [mx + 1, y0 + len * 0.45], [mx, y0 + len * 0.8], 1.6, 'rgba(120,32,40,0.7)');
    }
    // covinhas, vincos dos cantos
    if (P.clipe) { c.save(); c.clip(P.clipe); }
    for (const [q, l, v] of [[a, -1, cD], [b, 1, cE]]) {
      if (v > 0.08) risco(c, [q[0] + l, q[1] - 8], [q[0] + l * 8, q[1] - 1], [q[0] + l * 2, q[1] + 7], 2.8, css(T.funda, lim(v) * 0.75));
      if (v < -0.08) risco(c, [q[0] + l * 1, q[1] + 1], [q[0] + l * 7, q[1] + 7], [q[0] + l * 7, q[1] + 19], 3, css(T.funda, -v * (0.5 + 0.3 * F.ruga)));
    }
    if (P.clipe) c.restore();
    return { a, b, baixo: fb(0.5)[1] + 11 * grB, cima: fc(0.5)[1] - 7.6 * grC };
  }

  // ------------------------------------------------------------ marcas e barba
  function marcas(c, F, T, g) {
    const m = F.marcas || [], tem = (n) => m.indexOf(n) >= 0;
    if (tem('sardas')) { const r = sorte(F.semente || 3); c.fillStyle = css(T.funda, 0.5); for (let i = 0; i < 46; i++) { const l = i % 2 ? 1 : -1, x = i < 36 ? g.fx + l * (16 + r() * 34) : g.nx + (r() - 0.5) * 22, y = i < 36 ? 24 + g.fy + (r() - 0.5) * 22 : g.ny - 12 + r() * 10; c.beginPath(); c.arc(x, y, 0.9 + r() * 1.3, 0, TAU); c.fill(); } }
    if (tem('pinta')) { c.fillStyle = css(mul(T.linha, 1.1, 1, 1)); c.beginPath(); c.arc(g.fx + 34, 50 + g.fy, 3.4, 0, TAU); c.fill(); }
    if (tem('manchas')) { const r = sorte((F.semente || 3) + 9); for (let i = 0; i < 14; i++) mancha(c, g.fx + (r() - 0.5) * 130, -62 + r() * 120 + g.fy, 3 + r() * 5, 2.5 + r() * 4, T.funda, 0.55); }
    if (tem('cicatriz')) { const x = g.fx - 46, y = 12 + g.fy; curva(c, [x, y], [x + 6, y + 14], [x + 14, y + 24], [x + 24, y + 34], 3.4, css(mis(T.alta, [225, 120, 120], 0.45), 0.95)); for (let i = 1; i < 4; i++) { const cx = x + i * 6, cy = y + i * 8.4; curva(c, [cx - 5, cy + 3], [cx - 2, cy + 1], [cx + 2, cy - 1], [cx + 5, cy - 3], 1.6, css(T.funda, 0.6)); } }
    if (tem('nascenca')) mancha(c, g.fx + 52, -30 + g.fy, 17, 22, [150, 60, 60], 0.6);
    if (tem('olheiras')) for (const l of [-1, 1]) mancha(c, g.fx + l * 39, g.olhoY + 17, 24, 9, [92, 54, 100], 0.55);
    if (tem('rosadas')) for (const l of [-1, 1]) mancha(c, g.fx + l * 45, 34 + g.fy, 24, 18, [224, 80, 80], 0.5);
    if (tem('covinhas')) for (const l of [-1, 1]) risco(c, [g.mx + l * g.cov, g.my - 9], [g.mx + l * (g.cov + 4), g.my], [g.mx + l * g.cov, g.my + 9], 2.2, css(T.funda, 0.6));
    if (tem('rugas')) for (const l of [-1, 1]) { risco(c, [g.fx + l * 22, g.olhoY + 24], [g.fx + l * 40, g.olhoY + 30], [g.fx + l * 56, g.olhoY + 20], 1.8, css(T.funda, 0.55)); risco(c, [g.mx + l * 30, g.my + 14], [g.mx + l * 36, g.my + 24], [g.mx + l * 34, g.my + 36], 2, css(T.funda, 0.5)); }
  }
  // fiozinhos curtos (cabelo raspado, barba por fazer)
  function pontos(c, forma, cor, n, seed) {
    const r = sorte(seed); c.save(); c.clip(forma.p); c.strokeStyle = cor; c.lineWidth = 1.5; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = mix(forma.x0, forma.x1, r()), y = mix(forma.y0, forma.y1, r()); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 2, y + 2.2); c.stroke(); }
    c.restore();
  }
  function barba(c, F, k, g) {
    const t = tons(F.corBarba || F.cabelo), W = F.larg, j = F.mand, { mx, my, q, u } = g, tipo = F.barba;
    // contorno do maxilar, igual ao da cabeça, com folga para o volume
    const L = (y) => larguraEm(F, q, y, F.infantil), b = lim(F.bocaW || 1, 0.8, 1.4), X = (v) => mx + v * Math.min(b, (L(my) - 6) / 30), y0 = my - 18, xb = Math.min(40 * Math.max(1, b), L(y0) - 14), meio = (QUEIXOS[F.queixoTipo] || QUEIXOS.redondo).meio;
    const lado = (s, f) => ladoCabeca(F, u, q, s, F.infantil, f).slice(-4);
    const cheia = (folga, ponta) => { const e = L(-14) + 1, m = L(20), a = Math.max(xb + 5, L(38) * 0.82), dentroB = [[-m * 0.86, 4], [-a, Math.min(38, y0 - 4)], [-xb, y0], [mx - 20, my - 19], [mx, my - 16]]; return macia([[-e, -14], ...dentroB, ...dentroB.slice(0, 4).reverse().map(([x, y]) => [x === mx - 20 ? mx + 20 : -x, y]), [e, -14], ...lado(1, folga), [u * 23, q + meio + folga + 1 + ponta], ...lado(-1, folga).reverse()], 0.45); };
    const corpo = (forma, n, seed) => volume(c, forma, t, { linha: 2.4 }, () => pontos(c, forma, css(t.alta, 0.34), n, seed));
    if (tipo === 'porfazer') { const f = cheia(0, 0); c.save(); c.clip(f.p); c.fillStyle = css(t.base, 0.2); c.fill(f.p); c.restore(); pontos(c, f, css(t.funda, 0.5), 800, 17); return; }
    if (tipo === 'cheia') { corpo(cheia(5, 4), 500, 43); return; }
    if (tipo === 'longa') { const f = cheia(9, 58); volume(c, f, t, { linha: 2.8 }, () => fios(c, [[-W * 0.9, 20], [-60, 60], [-36, 100], [-6, q + 66]], [[W * 0.9, 20], [60, 60], [36, 100], [6, q + 66]], 110, t, 47, 1.6)); return; }
    if (tipo === 'costeletas') { for (const l of [-1, 1]) { const af = 1 - 1.2 * Math.max(0, l * u); corpo(macia([[l * (L(-16) + 2), -16], [l * (L(-12) - 15 * af), -12], [l * (L(30) - 18 * af), 30], [l * (L(56) - 30 * af), 56], [l * (L(70) - 3), 70], [l * (L(36) + 3), 36]], 0.4), 90, 45 + l); } return; }
    if (tipo === 'cavanhaque') { corpo(macia([[X(-32), my + 1], [X(-20), my - 3], [X(-17), my + 17], [mx, my + 14], [X(17), my + 17], [X(20), my - 3], [X(32), my + 1], [X(26), q - 4], [mx + u * 14, q + meio + 7], [X(-26), q - 4]], 0.45), 110, 41); return; }
    if (tipo === 'queixo') corpo(macia([[mx - 17, my + 22], [mx, my + 18], [mx + 17, my + 22], [mx + 15, q - 2], [mx, q + meio + 8], [mx - 15, q - 2]], 0.6), 70, 39);
  }
  function bigodes(c, F, k, bx, by) {
    const t = tons(F.corBarba || F.cabelo), tipo = F.bigodeTipo || 'padrao', fino = 1 - 0.55 * k.boca_bico;
    for (const l of [-1, 1]) {
      const v = k['boca_canto_' + (l > 0 ? 'E' : 'D')], s = v * 9 + k.labio_sup * 2;
      if (tipo === 'padrao') { for (let i = 0; i < 6; i++) mecha(c, [bx + l * (1 + i * 2.2), by - 4 + i * 0.3], [bx + l * (12 + i * 3.4) * fino, by - 4 + i * 0.6 - s * 0.3], [bx + l * (18 + i * 4) * fino, by + 1.5 + (5 - i) * 0.3 - s], 4.6, t, i === 5); continue; }
      const x = (d) => bx + l * d * fino;
      const p = tipo === 'fino' ? [[x(1), by - 1], [x(14), by - 4], [x(33), by + 4 - s], [x(14), by + 1]]
        : tipo === 'grosso' ? [[x(0), by - 9], [x(18), by - 9], [x(38), by + 5 - s], [x(34), by + 12 - s], [x(16), by + 5], [x(0), by + 3]]
        : [[x(0), by - 6], [x(20), by - 5], [x(36), by + 3 - s], [x(46), by - 9 - s], [x(47), by + 4 - s], [x(34), by + 10 - s], [x(14), by + 4], [x(0), by + 2]];
      const f = macia(p, 0.6); volume(c, f, t, { linha: 1.8 }, () => pontos(c, f, css(t.alta, 0.4), 40, 61 + l));
    }
  }

  // outro arquivo do kit, se existir (script na página ou require no node)
  const achados = {};
  function extra(nome, arq) {
    if (raiz) return raiz[nome];
    if (!(nome in achados)) { achados[nome] = null; if (typeof require === 'function') try { achados[nome] = require(arq); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
    return achados[nome];
  }

  // ------------------------------------------------------------ rosto inteiro
  // opcoes.vista: 'frente' (padrão), 'tres_quartos' ou 'perfil'; opcoes.lado: 1 olha para a direita de quem vê, -1 para a esquerda.
  // As vistas de lado precisam de perfil.js; sem ele, a cabeça de frente só vira o quanto dá.
  function desenhar(c, canais, personagem, opcoes) {
    const vista = (opcoes && opcoes.vista) || 'frente', lado = opcoes && opcoes.lado < 0 ? -1 : 1;
    if (vista !== 'frente' && vista !== 'tres_quartos' && vista !== 'perfil') throw new Error('vista desconhecida: ' + vista);
    const Pf = vista === 'frente' ? null : extra('Perfil', './perfil.js'), tq = vista === 'tres_quartos' && Pf;
    const proprio = personagem && typeof personagem === 'object';
    const quem = proprio ? personagem.id || 'proprio' : FICHAS[personagem] ? personagem : 'mulher', F = proprio ? personagem : FICHAS[quem], k = ler(canais), crianca = !!F.infantil;
    if (vista === 'perfil' && Pf) return Pf.desenhar(c, k, F, lado);
    const u = vista === 'frente' ? k.cab_giro * 0.62 : tq ? lado * 0.95 + k.cab_giro * 0.12 : lado * 0.62, inc = k.cab_incl, P = { u, inc, crianca, quem };
    let pele = mis(rgb(F.pele), [226, 221, 214], 0.62 * k.palidez);
    pele = mis(pele, [214, 84, 66], 0.14 * k.rubor);
    const T = tonsPele(pele), cab = tons(F.cabelo), W = F.larg;
    const fx = u * 30, fy = -inc * 20, ey = F.olhoDy || 0, ndy = F.narizDy || 0, bdy = F.bocaDy || 0, novo = !!F.queixoTipo;
    const mx = fx * 0.92 + u * 5, my = 62 + bdy + fy * 0.9 + (F.bigode ? 9 : 0) - k.nariz * 2;
    let q = F.queixo + k.mand_abre * 22 - inc * 14;
    if (novo) q = Math.max(q, my + k.mand_abre * 31 + k.labio_inf * 9 + k.dentes * 4 + k.lingua * 3 + Math.max(0, k.lingua - 0.35) * 16 + k.boca_bico * 6 + 10.5 * F.fina * (F.labioBaixo || 1) * (1 - 0.6 * k.labio_aperta) + 9); // queixo curto cede quando a boca abre
    // cabelo e chapéu foram desenhados para um crânio de altura 100: esticam (a partir de y = -20) e seguem a largura da testa
    const cr = alturaCranio(F, crianca), kc = novo ? (cr - 20) / 80 : 1, sobe = novo ? -Math.max(0, F.queixo - 108) * 0.7 + Math.max(0, 100 - F.queixo) * 0.85 : 0; // queixo comprido não entra na gola; curto não deixa o pescoço de fora
    const FC = Object.assign({}, F, novo ? { larg: W * Math.pow(F.testa || 1, 0.6) } : null); // sempre cópia: a ficha de quem chamou não muda
    const estica = (ate) => { if (kc !== 1) { const e = ate === -20 ? kc : (ate + 20 + 80 * kc) / (ate + 100); c.translate(0, ate); c.scale(1, e); c.translate(0, -ate); } };

    c.save(); c.scale(1.2, 1.2); c.translate(0, -6);
    // ombros e pescoço (não tombam junto)
    const roupa = tons(F.roupa), n = F.pesc;
    const lean = Math.sin(k.cab_tomba * 0.32) * 46 + u * 8;
    const hy = -inc * 9, tomba = () => { c.translate(0, 112); c.rotate(k.cab_tomba * 0.32); c.translate(0, -112); };
    const G = tq && Pf.geo(F, vista), deLado = (f) => { c.save(); c.scale(lado, 1); espelhado(lado < 0, f); c.restore(); }; // perfil.js desenha sempre olhando para +x
    if (tq) { c.save(); tomba(); if (sobe) c.translate(0, sobe); c.translate(0, hy); deLado(() => Pf.cabeloTras(c, G, cab)); c.restore(); }
    else { c.save(); tomba(); if (sobe) c.translate(0, sobe); c.translate(-u * 6, hy); estica(['longo', 'chanel', 'trancas'].includes(F.penteado) ? 150 : -20); cabeloTras(c, quem, FC, u, cab); c.restore(); } // atrás do pescoço
    if (!F.semTronco) {
    volume(c, macia([[-n + lean, 40], [n + lean, 40], [n * 0.98, 118], [n * 1.1, 130], [0, 144], [-n * 1.1, 130], [-n * 0.98, 118]], 0.35), T, { linha: 3.4 }, () => { mancha(c, lean, q - 4, n * 1.7, 34, T.sombra, 0.85); mancha(c, lean, q - 6, n * 1.2, 20 + Math.max(0, inc) * 8, T.funda, 0.5); });

    volume(c, macia([[-n - 4, 116], [0, 128], [n + 4, 116], [n + 56, 136], [n + 74, 172], [0, 174], [-n - 74, 172], [-n - 56, 136]], 0.45), roupa, { linha: 4 });
    }

    tomba(); if (sobe) c.translate(0, sobe);
    if (F.penteado === 'longo' && !tq) { c.save(); c.translate(-u * 6, hy); mechasOmbro(c, FC, u, cab); c.restore(); }
    if (!tq) for (const l of [-1, 1]) { // orelhas
      const v = l * u; if (v > 0.32) continue;
      const x = l * (W * (1 - Math.max(0, -v) * 0.16)) + 1, oy = inc * 9 + (F.orelhaDy || 0), or = F.orelha || 1, ab = or * (F.orelhaAba || 1), A = (dx, dy) => [x + l * dx * (dx > 0 ? ab : 1), dy * or + oy];
      volume(c, macia([A(-9, -20), A(7, -22), A(15, -8), A(11, 12), A(2, 26), A(-8, 18)]), T, { linha: 3.4 }, () => { risco(c, A(2, -15), A(11, -4), A(4, 12), 2.6, css(T.funda, 0.7)); mancha(c, x + l * 2, oy, 9, 14, [200, 60, 45], 0.3 + 0.55 * k.rubor); if (ab > 1.4) risco(c, A(5, -13), A(14, -4), A(6, 14), 2.2, css(T.funda, 0.6)); });
    }
    if (F.queixoTipo === 'duplo' && tq) { const L = larguraEm(F, q, q * 0.76, crianca), v = 35 * Math.abs(u); volume(c, macia([[v - L * 0.98, q * 0.8], [v - L * 0.62, q + 3], [v - L * 0.1, q + 10], [v + L * 0.34, q + 3], [v + L * 0.42, q * 0.86], [v, q * 0.7]].map(([x, y]) => [lado * x, y]), 0.7), T, { linha: 3 }); }
    else if (F.queixoTipo === 'duplo') { const L = larguraEm(F, q, q * 0.76, crianca); volume(c, macia([[-L * 0.84 + u * 16, q * 0.76], [-L * 0.62 + u * 18, q + 4], [u * 20, q + 11], [L * 0.62 + u * 18, q + 4], [L * 0.84 + u * 16, q * 0.76], [u * 20, q * 0.7]], 0.7), T, { linha: 3 }); }
    const olhoY = fy + ey;
    const pts34 = tq && suave(Pf.contorno34(G, u, q, k, olhoY), 8, 120), cabeca34 = tq && Object.assign(macia(pts34), { pts: pts34 });
    const cabeca = !tq ? formaCabeca(F, u, q, crianca) : lado > 0 ? cabeca34 : ((p) => Object.assign(macia(p), { pts: p }))(pts34.map(([x, y]) => [-x, y]));
    P.maxW = novo ? larguraEm(F, q, my + 8 * k.mand_abre, crianca) - 9 : 0;
    if (tq) P.maxW = Math.min(P.maxW || 999, bordaEm(cabeca.pts, my + 6 * k.mand_abre, lado) - lado * mx - 5); // a boca não passa da bochecha de lá
    FC.contorno = novo ? (y) => larguraEm(F, q, -20 + (y + 20) * kc, crianca) : null;
    FC.recorte = novo ? () => { c.translate(0, -20); c.scale(1, 1 / kc); c.translate(0, 20 - hy); c.clip(cabeca.p); c.translate(0, hy - 20); c.scale(1, kc); c.translate(0, 20); } : null;
    const si = (s) => k['sobr_int_' + s], se = (s) => k['sobr_ext_' + s];
    const franz = k.sobr_franzir;
    volume(c, cabeca, T, { linha: 0 }, () => {
      mancha(c, fx * 0.5 - 18, -62 + fy, 62, 34, T.alta, 0.42);
      for (const l of [-1, 1]) {
        const s = l > 0 ? 'E' : 'D', x = fx + l * 37 * (1 - 0.2 * Math.max(0, l * u)), riso = Math.max(0, k['boca_canto_' + s]), sb = Math.max(k.bochecha, riso * 0.35);
        mancha(c, x, fy - 2, 32, 24, T.sombra, 0.45);
        mancha(c, x + l * 8, 42 + fy - sb * 12, 30, 20, [214, 92, 74], F.corado === undefined ? 0.22 : F.corado);
        mancha(c, x - 2, 31 + fy - sb * 12, 24 + sb * 5, 13 + sb * 3, T.alta, 0.3 + 0.5 * k.bochecha); // maçã do rosto sobe
        mancha(c, x + l * 4, 52 + fy - sb * 8, 24, 9, T.funda, 0.34 * k.bochecha);
        mancha(c, x + l * 9, 30 + fy, 40, 26, [216, 46, 40], 0.6 * k.rubor);
      }
      mancha(c, fx, 38 + fy, 74, 20, [216, 46, 40], 0.3 * k.rubor); mancha(c, fx, -50 + fy, 74, 30, [216, 60, 46], 0.18 * k.rubor);
      mancha(c, fx, -46 + fy, 96, 50, [128, 150, 176], 0.36 * k.palidez); mancha(c, fx, 60 + fy, 70, 40, [128, 150, 160], 0.2 * k.palidez);
      mancha(c, u * 24, q - 8, 24, 12, T.alta, 0.32); mancha(c, W * 0.9, 40, 40, 70, T.funda, 0.32);
      if (!(novo && ['careca', 'bebe', 'calvo'].includes(F.penteado))) mancha(c, fx * 0.4, -80 + hy, 110, 34, T.funda, 0.5); // sombra do cabelo
      mancha(c, u * 22, q + 6, 54, 15, T.sombra, 0.6);
      if (F.encovado) for (const l of [-1, 1]) { mancha(c, l * W * 0.62 + u * 12, 52 + fy, 17, 30, T.funda, 0.62 * F.encovado * (1 - 0.6 * k.bochecha)); mancha(c, l * W * 0.68 + u * 8, 20 + fy, 20, 9, T.alta, 0.6 * F.encovado); }
      if (F.boch > 1.05) for (const l of [-1, 1]) { const y = 40 + (F.bochY || 0) + fy - k.bochecha * 8, x = l * W * 0.66 + u * 12; mancha(c, x, y, 26, 22, T.alta, 0.4); risco(c, [x - l * 13, y + 20], [x + l * 4, y + 31], [x + l * 20, y + 20], 2.4, css(T.funda, 0.32)); }
      if (F.queixoTipo === 'saliente') { mancha(c, u * 24 - 4, q - 9, 20, 12, T.alta, 0.7); }
    });
    if (tq) { P.clipe = cabeca.p; P.semPe = lado; } // vinco nenhum passa da bochecha de lá
    { // contorno: some onde o queixo encontra o pescoço
      const g = c.createRadialGradient(u * 16, q, n * 0.6, u * 16, q, n * 1.25); g.addColorStop(0, css(T.linha, (novo ? 0.6 : 0.25) + (novo ? 0.25 : 0.5) * k.mand_abre)); g.addColorStop(1, css(T.linha)); c.strokeStyle = g; c.lineWidth = novo ? 3.8 : 4.5; c.stroke(cabeca.p);
      if (tq) { c.save(); c.clip(cabeca.p); }
      risco(c, [u * 21 - n * 0.6, q - 3], [u * 22, q + 5], [u * 21 + n * 0.6, q - 3], 2.6, css(T.funda, 0.42));
      if (F.queixoTipo === 'furo') risco(c, [u * 23, q - 17], [u * 23 + 2, q - 10], [u * 23, q - 4], 4, css(T.funda, 0.55));
      if (F.queixoTipo === 'recuado') risco(c, [u * 23 - 21, q - 15], [u * 23, q - 1], [u * 23 + 21, q - 15], 3, css(T.funda, 0.6));
      if (F.queixoTipo === 'saliente') for (const l of [-1, 1]) risco(c, [u * 23 + l * 19, q - 17], [u * 23 + l * 27, q - 8], [u * 23 + l * 21, q + 1], 2.6, css(T.funda, 0.38));
      if (tq) c.restore();
    }

    // rugas da testa e glabela
    const alta = lim(((Math.max(0, si('E')) + Math.max(0, si('D')) + Math.max(0, se('E')) + Math.max(0, se('D'))) / 4) * 1.15) * (0.35 + 0.65 * F.ruga);
    const triste = lim((si('E') + si('D') - Math.max(0, se('E')) - Math.max(0, se('D'))) / 2) * (0.5 + 0.5 * F.ruga);
    const base = F.vinco || 0;
    for (let i = 0; i < 3; i++) {
      const y = (novo ? -47 - i * 9 * kc + ey - (F.sobrDy || 0) - (kc - 1) * 14 : -56 - i * 10) + fy, a = lim(base + alta * (1 - i * 0.22));
      if (a > 0.03) for (const l of [-1, 1]) { const sob = Math.max(0, (si(l > 0 ? 'E' : 'D') + se(l > 0 ? 'E' : 'D')) / 2); risco(c, [fx + l * 2, y - 1], [fx + l * 24, y - 4 - sob * 6], [fx + l * (46 - i * 4), y + 2 - sob * 2], 2.3, css(T.funda, 0.72 * a * (0.4 + 0.6 * lim(sob + base + triste)))); }
      if (triste > 0.05 && i < 2) risco(c, [fx - 19, y + 3], [fx, y - 8 - triste * 4], [fx + 19, y + 3], 2.4, css(T.funda, 0.75 * triste));
    }
    if (franz > 0.03) {
      for (const l of [-1, 1]) risco(c, [fx + l * 9, -46 + fy], [fx + l * 4, -34 + fy], [fx + l * 7, -20 + fy], 2.2 + franz * 1.4, css(T.funda, 0.9 * franz));
      if (franz > 0.4) risco(c, [fx - 8, -17 + fy], [fx, -20 + fy], [fx + 8, -17 + fy], 2.2, css(T.funda, franz * 0.6));
      mancha(c, fx, -34 + fy, 12, 16, T.funda, 0.4 * franz);
    }

    // olhos
    const olhos = {};
    for (const l of [-1, 1]) {
      const longe = Math.max(0, l * u); let w = 24 * (1 - 0.24 * longe) * (crianca ? 1.06 : 1) * (F.olhoW || 1), x = fx + l * 39 * (F.olhoDist || 1) * (1 - 0.17 * longe);
      if (novo || tq) { const passa = l * x + w + 3 - bordaEm(cabeca.pts, olhoY, l); if (passa > 0) { w -= passa / 2; x -= (l * passa) / 2; } } // cabeça virada: o olho de lá estreita, o canto de dentro fica
      olhos[l] = { x, ...olho(c, F, k, l, x, olhoY, w, T, P) };
    }

    // nariz
    const na = k.nariz, nn = F.nariz * (1 + 0.24 * na), nx = fx + u * 13, ny = 35 + ndy + fy - inc * 6 - na * 4.5 - k.labio_sup * 1.5, sg = u < -0.12 ? -1 : 1;
    if (NARIZES[F.narizTipo]) narizKit(c, F, k, T, { nx, ny, nn, fx, olhoY, u, inc, sg, na }); else {
    risco(c, [fx + sg * 6, -8 + olhoY], [fx + sg * 9 + u * 7, 14 + fy], [nx + sg * 11 * nn, ny - 2], 7, css(T.sombra, 0.42));
    mancha(c, nx, ny - 5, 15 * nn, 13 * nn, [206, 96, 72], 0.24 + 0.4 * Math.max(k.lagrima, k.rubor * 0.7));
    mancha(c, nx - 3, ny - 8, 8 * nn, 7 * nn, T.alta, 0.85);
    if (Math.abs(u) > 0.3) risco(c, [fx + sg * 8, 2 + fy], [fx + sg * 12 + u * 9, 20 + fy], [nx + sg * 13 * nn, ny], 2.4, css(T.linha, 0.55));
    for (const l of [-1, 1]) {
      risco(c, [nx + l * 14 * nn, ny - 2 - na * 3], [nx + l * (16 + na * 4) * nn, ny + 8], [nx + l * 6 * nn, ny + 5], 2.8, css(T.linha, 0.7));
      c.fillStyle = css(T.linha, 0.78); c.beginPath(); c.ellipse(nx + l * 7 * nn, ny + 3 - Math.max(0, inc) * 1.5, 3.6 * nn * (1 - 0.4 * Math.max(0, l * u)), Math.max(0.6, 2.2 + Math.max(0, inc) * 2 + na * 0.8) * nn, l * 0.4, 0, TAU); c.fill();
    }
    if (F.ponta) risco(c, [nx - 8 * nn, ny + 1], [nx, ny + 6 + F.ponta * 8], [nx + 8 * nn, ny + 1], 2.4, css(T.linha, 0.55));
    risco(c, [nx - 6 * nn, ny + 5], [nx, ny + 9], [nx + 6 * nn, ny + 5], 2, css(T.linha, 0.6));
    }
    if (na > 0.05) for (let i = 0; i < 3; i++) { const y = olhoY - 8 + i * 8; for (const l of [-1, 1]) risco(c, [nx * 0.3 + fx * 0.7 + l * 2, y + 3], [fx + l * 9, y], [fx + l * 17, y - 5 - i], 2, css(T.funda, na * (0.85 - i * 0.15))); }

    // boca
    if (tq) { c.save(); c.clip(cabeca.p); }
    marcas(c, F, T, { cov: novo ? Math.min(43 * Math.max(0.85, F.bocaW || 1), P.maxW + 1) : 43, fx, fy, nx, ny, mx, my, olhoY, u, q });
    if (tq) c.restore();
    if (F.barba && tq) deLado(() => Pf.barba(c, G, k, { mx: lado * mx, my, q, xc: lado * mx - 25 * (F.bocaW || 1), frente: bordaEm(pts34, my, 1), queixoX: 35 * Math.abs(u) }, cabeca34));
    else if (F.barba) barba(c, F, k, { mx, my, q, u, fy });
    // sulco nasolabial: acompanha nariz e canto da boca
    if (tq) { c.save(); c.clip(cabeca.p); }
    for (const l of [-1, 1]) {
      const s = l > 0 ? 'E' : 'D', riso = Math.max(0, k['boca_canto_' + s]);
      const a = lim(Math.max(riso * 0.85, na, k.labio_sup * 0.75, k.bochecha * 0.8) + (F.vinco ? F.vinco * 1.15 : 0)) * (0.55 + 0.45 * F.ruga);
      if (a > 0.04) { const cx = 27 * (1 + 0.34 * k.boca_larga + 0.12 * riso) * (1 - 0.3 * k.boca_bico) + 12; risco(c, [nx + l * 17 * nn, ny - 5], [mx + l * (cx + 4 + riso * 4), ny + 8 - riso * 4], [mx + l * cx, my - riso * 12 + 14], 2.2 + a * 1.4, css(T.funda, 0.75 * a)); }
    }
    if (tq) c.restore();
    const B = boca(c, F, k, mx, my, T, P);
    const queixoRuga = lim(k.labio_aperta * 0.8 + Math.max(0, -(k.boca_canto_E + k.boca_canto_D) / 2) * 0.6);
    const yq = Math.min(q - 8, B.baixo + 10);
    mancha(c, mx, yq, 17, 5, T.funda, 0.36 * (1 - k.mand_abre));
    if (queixoRuga > 0.05) { risco(c, [mx - 18, yq + 6], [mx, yq - 4], [mx + 18, yq + 6], 3, css(T.funda, 0.8 * queixoRuga)); for (const [dx, dy] of [[-7, 9], [2, 11], [9, 8], [-1, 6]]) mancha(c, mx + dx, Math.min(q - 4, yq + dy), 3.4, 2.4, T.funda, 0.7 * k.labio_aperta); }
    if (F.bigode && tq) { c.save(); c.translate(mx, 0); c.scale(0.86, 1); c.translate(-mx, 0); }
    if (F.bigode) bigodes(c, F, k, mx, Math.max(novo ? ny + fundoNariz(F) * nn + 3 : ny + 11, Math.min(my - 14, B.cima - 4))); // entre o nariz e o lábio: a boca fica à vista
    if (F.bigode && tq) c.restore();

    // cabelo da frente, sobrancelhas por cima
    const Ac = extra('Acessorios', './acessorios.js');
    if (tq) deLado(() => { const cobre = Pf.cobreOrelha(F), or = () => Pf.orelha(c, G, T, k, inc * 9); if (cobre) or(); c.save(); c.translate(0, hy); Pf.cabeloFrente(c, G, cab, cabeca34, q); c.restore(); if (!cobre) or(); });
    c.save(); c.translate(0, hy); estica(-20); if (!tq) cabeloFrente(c, quem, FC, u, cab);
    if (Ac && Ac.chapeu) Ac.chapeu(c, F, { fx, olhoY: (olhoY - hy + 20) / kc - 20, u, W: FC.larg }); // no espaço do cabelo: acompanha a altura do crânio
    c.restore();
    const sc = tons(F.corSobr || F.cabelo);
    for (const l of [-1, 1]) {
      const s = l > 0 ? 'E' : 'D', longe = Math.max(0, l * u), bx = olhos[l].x, by = olhoY - 35 - (F.sobrDy || 0), sl = F.sobrLarg || 1, si0 = F.sobrIncl || 0, dentroS = F.sobrJunta ? 39 * (F.olhoDist || 1) - 2 : 23 * sl, i1 = si(s), i2 = se(s);
      const arreg = Math.max(0, k['palp_sup_' + s]) * 2;
      const a = [bx - l * (dentroS + (F.sobrJunta ? 0 : franz * 7)) * (1 - 0.2 * longe), by + 3 + si0 - i1 * (15 + 3 * Math.max(0, i1)) + franz * 9 * (1 - 0.85 * Math.max(0, i1)) - arreg], b = [bx + l * 27 * sl * (1 - 0.24 * longe), by + 5 - si0 - i2 * 13 - franz * 1.5 - arreg];
      const retaS = F.sobrReta ? 0.25 : 1;
      const arco = 7 * retaS * (F.sobrArco || 1) + Math.max(0, i2 + i1) * 2.5 - franz * 6 - Math.max(0, -(i1 + i2) / 2) * 5, m = [(a[0] + b[0]) / 2 + l * 4, (a[1] + b[1]) / 2 - arco], g = 6.2 * (0.55 + 0.45 * F.sobr);
      const em = (t) => { const v = 1 - t; return [v * v * a[0] + 2 * v * t * m[0] + t * t * b[0], v * v * a[1] + 2 * v * t * m[1] + t * t * b[1]]; };
      const pts = [], bai = []; for (let i = 0; i <= 8; i++) { const t = i / 8, p = em(t), h = g * (novo ? 0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) - Math.max(0, t - 0.4) * 0.35 : t < 0.15 ? 0.72 + t * 1.8 : 1 - (t - 0.15) * 0.98); pts.push([p[0], p[1] - h]); bai.push([p[0], p[1] + h * 0.8]); }
      const f = macia([...pts, ...bai.reverse()]); c.fillStyle = css(sc.sombra); c.fill(f.p); c.strokeStyle = css(sc.linha, 0.8); c.lineWidth = 1.6; c.stroke(f.p);
      c.save(); c.clip(f.p); for (let i = 0; i < 12; i++) { const p = em(i / 12); risco(c, [p[0] - l * 2, p[1] + g], [p[0] + l * 3, p[1]], [p[0] + l * 8, p[1] - g], 1.1, css(i % 2 ? sc.funda : sc.alta, 0.3)); } c.restore();
      if (F.sobrFalha === l) { const p = em(0.68); curva(c, [p[0] - 2, p[1] - 10], [p[0], p[1] - 3], [p[0], p[1] + 2], [p[0] + 3, p[1] + 9], 3.4, css(T.base)); }
    }
    if (Ac && Ac.oculos) Ac.oculos(c, F, { fx, olhoY, u, W });
    if (F.brinco && !tq) for (const l of [-1, 1]) if (l * u <= 0.32) { c.fillStyle = F.brinco; c.beginPath(); c.arc(l * (W * 1.02) + l * 3, 6 + 26 * (F.orelha || 1) + (F.orelhaDy || 0) + inc * 9, 5, 0, TAU); c.fill(); c.strokeStyle = 'rgba(60,40,10,0.8)'; c.lineWidth = 1.5; c.stroke(); }

    // lágrima
    if (k.lagrima > 0.12) {
      const e = lim((k.lagrima - 0.12) / 0.88);
      for (const l of [-1, 1]) {
        const o = olhos[l], x0 = o.x + l * 8, y0 = olhoY + o.baixo + 1, len = e * (l > 0 ? 72 : 56), x1 = x0 + l * (4 + e * 6), y1 = y0 + len;
        if (e > 0.03) { curva(c, [x0, y0], [x0 + l * 9, y0 + len * 0.3], [x1 + l * 6, y0 + len * 0.65], [x1, y1], 2 + e * 2.2, 'rgba(176,220,252,0.45)'); curva(c, [x0 - 1.5, y0 + 2], [x0 + l * 9 - 1.5, y0 + len * 0.3], [x1 + l * 6 - 1.5, y0 + len * 0.65], [x1 - 1.5, y1 - 2], 0.9, 'rgba(255,255,255,0.75)'); }
        gota(c, x1, y1 + 1, 2 + e * 4); // lágrima pequena fica presa à pálpebra
      }
    }
    // suor
    if (k.suor > 0.02) {
      const gotas = [[-62, -38, 6], [60, -46, 5], [-76, 8, 4.5], [26, -66, 4], [72, 18, 4.5], [-30, -62, 3.6], [-64, 44, 3]], qt = k.suor * gotas.length;
      gotas.forEach(([x, y, r], i) => { const a = lim(qt - i); if (a > 0) { c.save(); c.globalAlpha = a; gota(c, fx * 0.7 + x * (W / 90), y + fy + k.suor * 5, r * (0.6 + 0.6 * k.suor)); c.restore(); } });
      mancha(c, fx - 20, -56 + fy, 30, 12, [255, 255, 255], 0.35 * k.suor);
    }
    c.restore();
  }

  const Rosto = { desenhar, canais: NOMES, personagens: Object.keys(FICHAS), fichas: FICHAS, pincel: { macia, volume, tons, elipse, risco, mancha, tonsPele, rgb, css, mis, mul, sorte, curva, fios, mecha, gota, cachos, pontos, suave, alturaCranio, larguraEm, espelhado, QUEIXOS, DENTES } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rosto;
  if (raiz) raiz.Rosto = Rosto;
})(typeof window !== 'undefined' ? window : null);
