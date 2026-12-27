// acessorios.js — óculos e chapéus no traço de rosto.js. Canvas 2D puro.
// Acessorios.oculos(c, F, geo) / Acessorios.chapeu(c, F, geo), geo = { fx, olhoY, u, W } (espaço de desenho de rosto.js).
// F.oculos / F.chapeu dizem o tipo (sem tipo, não desenha). F.corOculos / F.corChapeu trocam a cor.
// Ordem: depois de cabelo e sobrancelhas; chapéu antes dos óculos.
(function (raiz) {
  'use strict';
  const TAU = Math.PI * 2;
  const OCULOS = ['redondo', 'quadrado', 'gatinho', 'meialua'];
  const CHAPEUS = ['bone', 'palha', 'gorro', 'lenco', 'social'];

  // ------------------------------------------------------------ pincel (mesma receita de rosto.js)
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(lim(v, 0, 255))).join(',')},${a})`;
  const mis = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const mul = (a, r, g, b) => [a[0] * r, a[1] * g, a[2] * b];
  const tons = (cor) => { const b = rgb(cor), l = (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) / 255; return { alta: mis(b, [255, 248, 230], 0.18 + 0.34 * l), luz: mis(b, [255, 240, 208], 0.1 + 0.16 * l), base: b, sombra: mul(b, 0.64, 0.58, 0.68), funda: mul(b, 0.38, 0.33, 0.44), linha: mul(b, 0.22, 0.17, 0.24) }; };
  function macia(pts, tens = 0.5) {
    const p = new Path2D(), n = pts.length, q = (i) => pts[(i + n) % n], t = tens / 3;
    p.moveTo(...pts[0]);
    for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); p.bezierCurveTo(b[0] + (c[0] - a[0]) * t, b[1] + (c[1] - a[1]) * t, c[0] - (d[0] - b[0]) * t, c[1] - (d[1] - b[1]) * t, c[0], c[1]); }
    p.closePath();
    const xs = pts.map((v) => v[0]), ys = pts.map((v) => v[1]);
    return { p, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  const elipse = (x, y, rx, ry) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return { p, x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry }; };
  function dentro(c, f, cor, borra, dx, dy) {
    const m = 90 + borra * 2, q = new Path2D(), t = c.getTransform(), k = Math.hypot(t.a, t.b), cs = t.a / k, sn = t.b / k;
    q.rect(f.x0 - m, f.y0 - m, f.x1 - f.x0 + m * 2, f.y1 - f.y0 + m * 2); q.addPath(f.p);
    c.save(); c.shadowColor = cor; c.shadowBlur = borra * k; c.shadowOffsetX = (dx * cs - dy * sn) * k; c.shadowOffsetY = (dx * sn + dy * cs) * k; c.fillStyle = '#000'; c.fill(q, 'evenodd'); c.restore();
  }
  function volume(c, f, t, o = {}, extra) {
    const w = f.x1 - f.x0, h = f.y1 - f.y0;
    c.save(); c.clip(f.p);
    const g = c.createLinearGradient(f.x0 + w * 0.2, f.y0, f.x0 + w * 0.8, f.y1); g.addColorStop(0, css(t.luz)); g.addColorStop(0.42, css(t.base)); g.addColorStop(1, css(mis(t.base, t.sombra, 0.75)));
    c.fillStyle = g; c.fillRect(f.x0 - 8, f.y0 - 8, w + 16, h + 16);
    if (extra) extra();
    const b = Math.min(34, Math.min(w, h) * 0.3);
    dentro(c, f, css(t.funda, 0.62), b, -b * 0.62, -b * 0.42);
    dentro(c, f, css(t.alta, 0.6), b * 0.55, b * 0.3, b * 0.26);
    c.restore();
    c.strokeStyle = css(t.linha); c.lineWidth = o.linha || 4; c.lineJoin = 'round'; c.stroke(f.p);
  }
  const curva = (c, a, c1, c2, b, w, cor) => { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...c1, ...c2, ...b); c.stroke(); };
  const reta = (c, a, b, w, cor) => curva(c, a, a, b, b, w, cor);
  /** sombra que a aba joga na testa */
  function sombraAba(c, x, y, rx) {
    c.save(); c.translate(x, y); c.scale(1, 0.14);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(50,20,20,0.34)'); g.addColorStop(0.7, 'rgba(50,20,20,0.2)'); g.addColorStop(1, 'rgba(50,20,20,0)');
    c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
  }

  // ------------------------------------------------------------ óculos
  function oculos(c, F, geo) {
    const tipo = F && F.oculos;
    if (OCULOS.indexOf(tipo) < 0) return;
    const { fx, olhoY, u, W } = geo;
    const t = tons(F.corOculos || { redondo: '#4a3426', quadrado: '#26262c', gatinho: '#a8283c', meialua: '#8a6a34' }[tipo]);
    const cresce = lim((F.olho || 1) * (F.olhoAlt || 1), 0.9, 1.25), meia = tipo === 'meialua';
    const y = olhoY + (meia ? 13 : 0);
    const lentes = [-1, 1].map((l) => {
      const longe = Math.max(0, l * u), dist = 39 * (F.olhoDist || 1) * (1 - 0.17 * longe);
      const hw = Math.min(31, dist - 5) * (1 - 0.22 * longe), hh = 24 * cresce, x = fx + l * dist + l * 1.5;
      const P = (px, py) => [x + l * px * hw, y + py * hh]; // px > 0 = lado de fora
      let f;
      if (tipo === 'redondo') f = elipse(x, y, hw, Math.min(hw, hh * 1.14));
      else if (tipo === 'quadrado') f = macia([P(-1, -0.9), P(0, -0.95), P(1, -0.9), P(1.04, 0), P(0.92, 0.88), P(0, 0.93), P(-0.9, 0.86), P(-1.02, 0)], 0.3);
      else if (tipo === 'gatinho') f = macia([P(-0.95, -0.55), P(0, -0.8), P(1.24, -1.14), P(1.02, 0.15), P(0.55, 0.8), P(-0.3, 0.86), P(-0.92, 0.3)], 0.5);
      else f = macia([P(-0.96, -0.18), P(0, -0.2), P(0.96, -0.18), P(0.76, 0.48), P(0, 0.76), P(-0.76, 0.48)], 0.42);
      return { l, f, x, hw, hh, P };
    });
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    const esp = tipo === 'quadrado' ? 5.5 : tipo === 'gatinho' ? 5 : tipo === 'redondo' ? 3.8 : 2.8;
    for (const o of lentes) {
      const { l, P, f } = o;
      c.fillStyle = 'rgba(200,230,255,0.13)'; c.fill(f.p);
      c.save(); c.clip(f.p); reta(c, P(-0.75, meia ? 0.2 : -0.2), P(-0.25, meia ? -0.15 : -0.75), 4, 'rgba(255,255,255,0.45)'); reta(c, P(-0.7, meia ? 0.45 : 0.2), P(-0.5, meia ? 0.3 : -0.1), 2, 'rgba(255,255,255,0.35)'); c.restore();
      c.strokeStyle = css(t.linha); c.lineWidth = esp + 2; c.stroke(f.p);
      c.strokeStyle = css(t.base); c.lineWidth = esp - 0.6; c.stroke(f.p);
      c.save(); c.clip(elipse(o.x, y - o.hh, o.hw * 1.5, o.hh * 0.9).p); c.strokeStyle = css(t.alta, 0.75); c.lineWidth = 1.2; c.stroke(f.p); c.restore();
      if (l * u <= 0.32) { // haste até a orelha
        const a = P(tipo === 'gatinho' ? 1.16 : 1, tipo === 'gatinho' ? -0.96 : meia ? -0.14 : -0.3), b = [l * (W * (1 - Math.max(0, -l * u) * 0.16) + 5), olhoY - 8];
        reta(c, a, b, 5.5, css(t.linha)); reta(c, a, b, 2.6, css(t.base));
      }
    }
    const [e, d] = lentes, a = e.P(-0.96, meia ? -0.16 : -0.35), b = d.P(-0.96, meia ? -0.16 : -0.35), alto = y - (meia ? 14 : 18);
    curva(c, a, [mix(a[0], b[0], 0.3), alto], [mix(a[0], b[0], 0.7), alto], b, 5.5, css(t.linha));
    curva(c, a, [mix(a[0], b[0], 0.3), alto], [mix(a[0], b[0], 0.7), alto], b, 2.6, css(t.base));
    c.restore();
  }

  // ------------------------------------------------------------ chapéus
  // altura da copa conforme o penteado, para o cabelo alto não furar o chapéu
  const TOPO = { blackpower: -172, cacheado: -156, moicano: -164, topete: -172, espetado: -162, coque: -164, dreads: -148, curtinho: -148 };
  const CORES = { bone: '#2f5f9e', palha: '#d8b45c', gorro: '#b23a36', lenco: '#c4486a', social: '#5a4434' };

  function chapeu(c, F, geo) {
    const tipo = F && F.chapeu;
    if (CHAPEUS.indexOf(tipo) < 0) return;
    const { fx, olhoY, u, W } = geo;
    const t = tons(F.corChapeu || CORES[tipo]);
    const dx = u * 18, base = olhoY - 70, topo = TOPO[F.penteado] || -140;
    const volumoso = F.penteado === 'blackpower' || F.penteado === 'cacheado';
    const R = W + (volumoso ? 20 : 12); // meia largura da copa
    // copa: cúpula de base levemente curva
    const copa = (alt, larg, yb) => macia([[-larg, yb], [-larg * 0.97, mix(yb, alt, 0.5)], [-larg * 0.66 + dx * 0.3, mix(yb, alt, 0.9)], [dx * 0.4, alt], [larg * 0.66 + dx * 0.3, mix(yb, alt, 0.9)], [larg * 0.97, mix(yb, alt, 0.5)], [larg, yb], [larg * 0.55 + dx, yb - 9], [dx, yb - 11], [-larg * 0.55 + dx, yb - 9]], 0.5);
    const faixaCurva = (larg, y, alt, cor) => { const f = macia([[-larg, y - alt], [dx, y - alt - 11], [larg, y - alt], [larg + 1, y], [dx, y - 11], [-larg - 1, y]], 0.35); volume(c, f, cor, { linha: 2.6 }); return f; };
    c.save(); c.lineCap = 'round';
    sombraAba(c, fx * 0.6, base + 3, W * 0.98);

    if (tipo === 'bone') {
      volume(c, copa(topo, R, base + 2), t, { linha: 3.6 }, () => { for (const l of [-1, 1]) curva(c, [dx * 0.4, topo], [l * R * 0.45 + dx, topo + 8], [l * R * 0.62 + dx, base - 45], [l * R * 0.56 + dx, base - 8], 2, css(t.funda, 0.8)); });
      volume(c, elipse(dx * 0.4, topo + 1, 8, 5), t, { linha: 2.4 });
      volume(c, macia([[-W * 0.82 + dx * 1.4, base - 12], [dx * 1.6, base - 24], [W * 0.82 + dx * 1.4, base - 12], [W * 0.7 + dx * 2, base + 3], [dx * 2.2, base + 12], [-W * 0.7 + dx * 2, base + 3]], 0.55), tons(F.corChapeu || '#24497a'), { linha: 3.6 });
    } else if (tipo === 'palha') {
      const aba = elipse(dx * 0.6, base - 16, W + 54, 25);
      const trama = () => { for (let i = -14; i <= 14; i++) { reta(c, [i * 12, topo], [i * 12 + 34, base + 12], 1.3, css(t.funda, 0.35)); reta(c, [i * 12, topo], [i * 12 - 34, base + 12], 1.3, css(t.alta, 0.4)); } };
      volume(c, aba, t, { linha: 3.6 }, trama);
      volume(c, copa(Math.min(topo, -148), R - 4, base - 12), t, { linha: 3.6 }, trama);
      faixaCurva(R - 4, base - 12, 17, tons('#a8342c'));
    } else if (tipo === 'gorro') {
      const alto = topo - 6;
      volume(c, copa(alto, R + 1, base - 8), t, { linha: 3.6 }, () => { for (let i = -4; i <= 4; i++) curva(c, [i * R * 0.23 + dx, base - 12], [i * R * 0.24 + dx, mix(base, alto, 0.6)], [i * R * 0.13 + dx, alto + 10], [dx * 0.4, alto], 2.2, css(t.funda, 0.5)); });
      faixaCurva(R + 3, base + 6, 22, t);
      for (let i = -7; i <= 7; i++) { const x = i * (R / 7.6), y = base + 4 - 11 * Math.max(0, 1 - ((x - dx) / (R + 3)) ** 2); reta(c, [x, y - 2], [x, y - 17], 2.2, css(t.funda, 0.65)); }
      const pom = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, r = i % 2 ? 15 : 19; pom.push([dx * 0.4 + Math.cos(a) * r, alto - 8 + Math.sin(a) * r]); }
      volume(c, macia(pom, 0.6), tons('#ece2d0'), { linha: 2.8 });
    } else if (tipo === 'lenco') {
      const l = u > 0.1 ? -1 : 1, alt = Math.min(topo + 8, -136);
      const bolas = () => { for (let j = 0; j < 9; j++) for (let i = -8; i <= 8; i++) { c.fillStyle = 'rgba(255,244,230,0.8)'; c.beginPath(); c.arc(i * 22 + (j % 2) * 11, alt + j * 22, 3.2, 0, TAU); c.fill(); } };
      // pontas e nó do lado
      for (const [px, py] of [[34, 62], [12, 72]]) volume(c, macia([[l * (R - 4), base + 10], [l * (R + px), base + py * 0.55], [l * (R + px - 4), base + py], [l * (R + px - 22), base + py * 0.7]], 0.4), t, { linha: 3 });
      volume(c, macia([[-R - 3, base + 16], [-R - 5, base - 26], [-R * 0.68, mix(base, alt, 0.86)], [dx * 0.4, alt], [R * 0.68, mix(base, alt, 0.86)], [R + 5, base - 26], [R + 3, base + 16], [R * 0.82, base + 2], [R * 0.5 + dx, base - 9], [dx, base - 12], [-R * 0.5 + dx, base - 9], [-R * 0.82, base + 2]], 0.5), t, { linha: 3.4 }, () => { bolas(); for (const k of [-1, 1]) curva(c, [l * (R - 4), base + 6], [l * R * 0.4, base - 30 + k * 12], [-l * R * 0.2, mix(base, alt, 0.6) + k * 14], [-l * R * 0.75, mix(base, alt, 0.6) + k * 16], 2.2, css(t.funda, 0.55)); });
      volume(c, elipse(l * (R + 2), base + 8, 14, 13), t, { linha: 3 });
    } else { // social (fedora)
      volume(c, elipse(dx * 0.6, base - 10, W + 36, 17), t, { linha: 3.6 });
      const alt = Math.min(topo, -150), l = R - 8;
      volume(c, macia([[-l, base - 8], [-l * 0.86, mix(base, alt, 0.62)], [-l * 0.68 + dx * 0.4, alt + 4], [-l * 0.3 + dx * 0.5, alt - 2], [dx * 0.6, alt + 15], [l * 0.3 + dx * 0.5, alt - 2], [l * 0.68 + dx * 0.4, alt + 4], [l * 0.86, mix(base, alt, 0.62)], [l, base - 8], [dx, base - 19]], 0.45), t, { linha: 3.6 }, () => curva(c, [dx * 0.6, alt + 15], [dx * 0.7, alt + 28], [dx * 0.8, alt + 34], [dx, alt + 44], 2.6, css(t.funda, 0.8)));
      faixaCurva(l - 1, base - 8, 19, tons('#2a2024'));
      curva(c, [-W - 30 + dx, base - 6], [-W * 0.5, base + 11], [W * 0.5 + dx, base + 11], [W + 30 + dx, base - 6], 2, css(t.alta, 0.5));
    }
    c.restore();
  }

  // ------------------------------------------------------------ escolha
  const CHANCE = { bebe: [0, 0.2], crianca: [0.1, 0.18], adolescente: [0.16, 0.18], adulto: [0.2, 0.15], maduro: [0.32, 0.16], idoso: [0.42, 0.22] };
  const LISTA_CHAPEU = { bebe: ['gorro'], crianca: ['bone', 'bone', 'gorro', 'palha'], adolescente: ['bone', 'bone', 'gorro'], adulto: ['bone', 'gorro', 'palha', 'social'], maduro: ['social', 'palha', 'bone'], idoso: ['social', 'palha', 'gorro'] };
  function sorteador(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** pedido (nome válido) é respeitado; 'nenhum', null ou false = sem; undefined = sorteio. Bebê nunca tem óculos. */
  function escolher(opcoes, idade, semente) {
    const o = opcoes || {}, id = CHANCE[idade] ? idade : 'adulto';
    const r = sorteador(Math.imul(semente === undefined ? 1 : semente | 0, 2654435761) ^ 0x5ace55);
    const sorteio = (lista, chance) => { const a = r(), b = r(); return a < chance ? lista[Math.floor(b * lista.length)] : null; };
    const so = sorteio(OCULOS, CHANCE[id][0]), sc = sorteio(LISTA_CHAPEU[id], CHANCE[id][1]);
    const final = (pedido, lista, sorte) => (pedido === null || pedido === false || pedido === 'nenhum' ? null : lista.indexOf(pedido) >= 0 ? pedido : sorte);
    return { oculos: id === 'bebe' ? null : final(o.oculos, OCULOS, so), chapeu: final(o.chapeu, CHAPEUS, sc) };
  }

  const Acessorios = { oculos, chapeu, escolher, OCULOS, CHAPEUS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Acessorios;
  if (raiz) raiz.Acessorios = Acessorios;
})(typeof window !== 'undefined' ? window : null);
