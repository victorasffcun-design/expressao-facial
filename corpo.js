// corpo.js — corpo inteiro no mesmo traço de rosto.js. Canvas 2D puro; só desenha, não guarda estado.
// Corpo.parado(ficha, vista) -> juntas {nome: {x, y, z}} com os nomes do mocap (mesma convenção de pose.js):
//   y para baixo, chão em y=0, z maior = mais perto, altura da cabeça = 400; de perfil a pessoa olha para +x.
// Corpo.desenhar(c, ficha, juntas, {vista, canais, maoE, maoD}) -> {ordem: [partes, na ordem em que foram desenhadas]}
//   vista: 'frente' | 'tres_quartos' | 'perfil'; maoE/maoD: 'aberta' | 'fechada' | 'aponta' | 'segura' | 'relaxada'
// Corpo.curvar(juntas, ficha, vista) -> juntas com as costas curvadas (ficha.corpo.curvatura). parado já aplica; pose.js não.
//
// Corpo.curvar em clipe de mocap: quanto mais o clipe já inclina o tronco, menos curva soma (deitado = nenhuma).
// Escolhas em ficha.corpo (sorteadas por corpo-kit.js): roupa.estampa, roupa.detalheBaixo..., acessorios, pose, pelos, unhas.
// Com perfil.js na página, a cabeça de três quartos e de perfil é a de perfil.js; sem ele, a de frente vira o quanto dá.
//
// Como funciona: o tronco é uma pilha de elipses (largura e fundo de cada altura) vista pelo ângulo em que as juntas estão,
// por isso a mesma conta serve de frente, de três quartos e de lado. Braço e perna são cadeias de discos: a borda é a
// cadeia engordada por baixo, então dobra e junta nunca mostram emenda. Estampa, costura e bolso são pontos da mesma
// superfície ("malha": ângulo em volta do corpo + distância de cima para baixo), então giram junto com a pessoa.
(function (raiz) {
  'use strict';
  const pega = (nome, arq) => (raiz && raiz[nome]) || (typeof require === 'function' ? (() => { try { return require(arq); } catch (e) { return null; } })() : null);
  const Rosto = pega('Rosto', './rosto.js');
  const { macia, risco, mancha, tons, tonsPele, rgb, css, mis, sorte } = Rosto.pincel;

  const H = 400, LINHA = 7, TAU = Math.PI * 2;
  const GIRO = { frente: 0, tres_quartos: Math.PI / 4, perfil: Math.PI / 2 };
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;

  // ------------------------------------------------------------ contas
  const P3 = (x, y, z) => ({ x, y, z });
  const soma = (a, b, k = 1) => P3(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
  const sub = (a, b) => P3(a.x - b.x, a.y - b.y, a.z - b.z);
  const mix3 = (a, b, k) => P3(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k));
  const ponto = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cruz = (a, b) => P3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const comp = (a) => Math.hypot(a.x, a.y, a.z);
  const unit = (a, reserva) => { const l = comp(a); return l > 1e-3 ? P3(a.x / l, a.y / l, a.z / l) : reserva; };
  const roda = (v, k, a) => { const cs = Math.cos(a), sn = Math.sin(a), x = cruz(k, v), d = ponto(k, v) * (1 - cs); return P3(v.x * cs + x.x * sn + k.x * d, v.y * cs + x.y * sn + k.y * d, v.z * cs + x.z * sn + k.z * d); };
  const bezier = (a, b, c, t) => { const u = 1 - t; return P3(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z); };
  /** curva que passa pelos pontos [x, valor] sem ondular entre eles */
  function curva(ch) {
    const n = ch.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((ch[i + 1][1] - ch[i][1]) / (ch[i + 1][0] - ch[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
    return (x) => {
      if (x <= ch[0][0]) return ch[0][1];
      if (x >= ch[n - 1][0]) return ch[n - 1][1];
      let i = 0; while (x > ch[i + 1][0]) i++;
      const h = ch[i + 1][0] - ch[i][0], t = (x - ch[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ch[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ch[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }

  // ------------------------------------------------------------ pincel do corpo
  /** sombra ou luz borrada em qualquer forma (o desenho em si fica fora da tela; só a mancha aparece) */
  function brilho(c, p, cor, borra, dx = 0, dy = 0, regra = 'nonzero') {
    const t = c.getTransform(), k = Math.hypot(t.a, t.b) || 1, cs = t.a / k, sn = t.b / k, fora = 9000;
    c.save(); c.shadowColor = cor; c.shadowBlur = borra * k;
    c.shadowOffsetX = ((fora + dx) * cs - dy * sn) * k; c.shadowOffsetY = ((fora + dx) * sn + dy * cs) * k;
    c.translate(-fora, 0); c.fillStyle = '#000'; c.fill(p, regra); c.restore();
  }
  /** sombra que entra pela borda de uma forma simples {p, x0, y0, x1, y1}: devolve o volume que a estampa tapou */
  function sombraBorda(c, f, cor, borra, dx, dy) { const q = new Path2D(), m = borra * 3 + 60; q.rect(f.x0 - m, f.y0 - m, f.x1 - f.x0 + 2 * m, f.y1 - f.y0 + 2 * m); q.addPath(f.p); brilho(c, q, cor, borra, dx, dy, 'evenodd'); }
  /** cadeia de discos {x, y, r} -> Path2D. mais = engorda; iniReto/fimReto = ponta cortada reta */
  function cadeia(pts, mais = 0, iniReto = false, fimReto = false) {
    const p = new Path2D(), n = pts.length, A = pts[0], Z = pts[n - 1], vaza = (a, q) => Math.hypot(a.x - q.x, a.y - q.y) < a.r + mais;
    if (fimReto && n > 2) { // barra: disco que passaria da ponta não entra
      const v = direcao2(pts[Math.max(0, n - 4)], Z), r = Math.max(0.5, Z.r + mais);
      p.moveTo(Z.x - v[1] * r, Z.y + v[0] * r); p.quadraticCurveTo(Z.x + v[0] * r * 0.32, Z.y + v[1] * r * 0.32, Z.x + v[1] * r, Z.y - v[0] * r); p.closePath();
    }
    pts.forEach((a, i) => {
      const r = Math.max(0.5, a.r + mais);
      if (!((iniReto && vaza(a, A)) || (fimReto && vaza(a, Z)))) { p.moveTo(a.x + r, a.y); p.arc(a.x, a.y, r, 0, TAU, true); }
      if (i === n - 1) return;
      const b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
      if (l < 0.01) return;
      const s = Math.max(0.5, b.r + mais), nu = (q) => (iniReto && vaza(q, A)) || (fimReto && vaza(q, Z));
      const normal = (j) => { const u = [dx / l, dy / l], q = pts[j], v = direcao2(pts[Math.max(0, j - 1)], pts[Math.min(n - 1, j + 1)], u); return v[0] * u[0] + v[1] * u[1] > (nu(q) ? 0.5 : 0.97) ? [-v[1], v[0]] : [-u[1], u[0]]; };
      const m = normal(i), w = normal(i + 1);
      p.moveTo(a.x + m[0] * r, a.y + m[1] * r); p.lineTo(b.x + w[0] * s, b.y + w[1] * s); p.lineTo(b.x - w[0] * s, b.y - w[1] * s); p.lineTo(a.x - m[0] * r, a.y - m[1] * r); p.closePath();
    });
    return p;
  }
  const direcao2 = (a, b, r = [0, 1]) => { const l = Math.hypot(b.x - a.x, b.y - a.y); return l > 0.5 ? [(b.x - a.x) / l, (b.y - a.y) / l] : r; };
  const estica = (pts, ini, fim) => { // alonga as pontas (para a linha da barra aparecer)
    const q = pts.map((p) => Object.assign({}, p)), n = q.length, a = direcao2(q[1], q[0]), b = direcao2(q[n - 2], q[n - 1]);
    q[0].x += a[0] * ini; q[0].y += a[1] * ini; q[n - 1].x += b[0] * fim; q[n - 1].y += b[1] * fim; return q;
  };
  /** só a borda. some = [de, até]: fração da cadeia em que a linha nasce (junta sem emenda) */
  function borda(c, pts, t, o = {}) {
    const q = o.fimReto ? estica(pts, 0, o.fimAberto ? -LINHA : LINHA) : pts, a = pts[0], b = pts[pts.length - 1];
    if (o.some && Math.hypot(b.x - a.x, b.y - a.y) > 1) {
      const g = c.createLinearGradient(mix(a.x, b.x, o.some[0]), mix(a.y, b.y, o.some[0]), mix(a.x, b.x, o.some[1]), mix(a.y, b.y, o.some[1]));
      g.addColorStop(0, css(t.linha, 0)); g.addColorStop(1, css(t.linha)); c.fillStyle = g;
    } else c.fillStyle = css(t.linha);
    c.fill(cadeia(q, LINHA, o.iniReto, o.fimReto));
  }
  const tomSombra = (t) => mis(t.sombra, t.funda, 0.22);
  /** membro com volume: fundo na cor da sombra, miolo claro borrado, luz do lado esquerdo */
  function membro(c, pts, t, o = {}, extra) {
    if (o.linha !== 0) borda(c, pts, t, o);
    const p = cadeia(pts, 0, o.iniReto, o.fimReto), R = Math.max(...pts.map((v) => v.r)), n = pts.length - 1;
    c.fillStyle = css(tomSombra(t)); c.fill(p);
    c.save(); c.clip(p);
    const solto = (i) => (o.emenda ? 1 - lim((i / n - 0.12) / 0.2) : 0), fim = (i) => (o.fimReto ? lim((i / n - 0.9) / 0.1) : 0);
    const miolo = pts.map((v, i) => { const k = solto(i); return { x: v.x - v.r * 0.2 * (1 - k), y: v.y - v.r * 0.1 * (1 - k), r: v.r * mix(0.8, 1.5, k) }; });
    brilho(c, cadeia(o.fimReto ? estica(miolo, 0, R * 0.5) : miolo), css(t.base), R * 0.5);
    if (o.emenda) { c.fillStyle = css(t.base); c.beginPath(); c.arc(pts[0].x, pts[0].y, pts[0].r * 0.9, 0, TAU); c.fill(); }
    const luz = pts.map((v, i) => ({ x: v.x - v.r * 0.4, y: v.y - v.r * 0.1, r: v.r * 0.3 * (1 - solto(i)) }));
    brilho(c, cadeia(luz), css(t.luz, 0.9), R * 0.5);
    if (o.estampa) { o.estampa(); brilho(c, cadeia(pts.map((v, i) => ({ x: v.x + v.r * 1.02, y: v.y + v.r * 0.25, r: v.r * 0.5 * (1 - solto(i)) }))), css(t.funda, 0.55), R * 0.5); }
    if (extra) extra();
    c.restore();
    return p;
  }
  /** contorno com cantos arredondados */
  function arredonda(pts, raio) {
    const q = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p[0] - a[0], p[1] - a[1]) > 0.5; }), p = new Path2D(), n = q.length;
    if (n < 3) return p;
    const perto = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(0.5, raio / l); return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };
    p.moveTo(...perto(q[0], q[1]));
    for (let i = 1; i <= n; i++) { const a = q[i % n]; p.lineTo(...perto(a, q[i - 1])); p.quadraticCurveTo(a[0], a[1], ...perto(a, q[(i + 1) % n])); }
    p.closePath(); return p;
  }
  function casco(pts) {
    const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), v = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const meio = (l) => { const r = []; for (const p of l) { while (r.length > 1 && v(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
    return [...meio(s), ...meio(s.reverse())];
  }

  /** sombra que uma peça faz na que está por baixo dela */
  const sombraEm = (c, alvo, peca, t, k = 0.55) => { c.save(); c.clip(alvo); brilho(c, peca, css(t.funda, k), 0.07 * H, 4, 0.055 * H); c.restore(); };

  // ------------------------------------------------------------ costura, prega e estampa
  const xy = (p) => [p[0], p[1]];
  const tracado = (c, pts, fecha) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (fecha) c.closePath(); };
  /** linha fina; ponto = [cheio, vazio] para costura aparente */
  function fio(c, pts, w, cor, ponto) { if (pts.length < 2) return; c.save(); c.strokeStyle = cor; c.lineWidth = w; c.lineCap = ponto ? 'butt' : 'round'; c.lineJoin = 'round'; if (ponto) c.setLineDash(ponto); tracado(c, pts); c.stroke(); c.restore(); }
  const PONTO = [11, 7];
  /** dobra de pano ou de pele: sulco escuro com a luz do lado de cima */
  function prega(c, a, m, b, w, t, k = 1) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 2) return;
    let nx = -dy / l, ny = dx / l; if (ny < 0) { nx = -nx; ny = -ny; } // n aponta para baixo: a sombra fica sob a crista
    const g = Math.min(w * 1.25, l * 0.2), cunha = (cor, forca, sobe) => {
      const gr = c.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, css(cor, forca)); gr.addColorStop(0.45, css(cor, forca * 0.75)); gr.addColorStop(1, css(cor, 0));
      c.fillStyle = gr; c.beginPath(); c.moveTo(a[0] - nx * sobe, a[1] - ny * sobe);
      c.quadraticCurveTo(m[0] + nx * (g - sobe), m[1] + ny * (g - sobe), b[0] - nx * sobe, b[1] - ny * sobe);
      c.quadraticCurveTo(m[0] - nx * (g * 0.25 + sobe), m[1] - ny * (g * 0.25 + sobe), a[0] - nx * sobe, a[1] - ny * sobe); c.fill();
    };
    cunha(t.alta, 0.34 * k, g * 0.75); cunha(t.funda, 0.68 * k, 0);
  }
  const botao = (c, p, r, t, cor) => { c.fillStyle = css(cor || mis(t.alta, [255, 255, 255], 0.5)); c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); c.strokeStyle = css(t.linha, 0.85); c.lineWidth = 2.4; c.stroke(); c.fillStyle = css(t.linha, 0.8); for (const s of [-1, 1]) { c.beginPath(); c.arc(p[0] + s * r * 0.32, p[1], r * 0.17, 0, TAU); c.fill(); } };
  const METAL = tons('#c9a24a'), PRATA = tons('#b4b8be');
  /** ponto (s = 0..1 ao comprido, k = -1..1 de lado a lado) de uma cadeia */
  const noMembro = (pts) => (s, k = 0) => { const n = pts.length - 1, x = lim(s) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = pts[i], b = pts[i + 1], v = direcao2(pts[Math.max(0, i - 2)], pts[Math.min(n, i + 3)]), r = mix(a.r, b.r, f) * k; return [mix(a.x, b.x, f) + v[1] * r, mix(a.y, b.y, f) - v[0] * r]; };
  /** malha de braço ou perna. eixos {L, f} = lado e frente do corpo (fi = 0 é a frente); sem eixos, fi = 0 é quem olha */
  function malhaCadeia(pts, eixos) {
    const n = pts.length - 1, ac = [0]; for (let i = 1; i <= n; i++) ac.push(ac[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const linha = (s) => {
      let i = 0; while (i < n - 1 && ac[i + 1] < s) i++;
      const a = pts[i], b = pts[i + 1], k = lim((s - ac[i]) / Math.max(0.01, ac[i + 1] - ac[i])), v = direcao2(pts[Math.max(0, i - 2)], pts[Math.min(n, i + 3)]), u = [v[1], -v[0]], x = mix(a.x, b.x, k), y = mix(a.y, b.y, k), r = mix(a.r, b.r, k);
      let fe = Math.PI / 2, sg = 1;
      if (eixos) { const X = eixos.L.x * u[0] + eixos.L.y * u[1], Y = eixos.f.x * u[0] + eixos.f.y * u[1]; if (Math.hypot(X, Y) > 0.2) { fe = Math.atan2(X, Y); const q = fe - Math.PI / 2; sg = eixos.L.z * Math.sin(q) + eixos.f.z * Math.cos(q) < 0 ? -1 : 1; } }
      const em = (fi) => { const h = Math.cos(fi - fe) * r, z = sg * Math.sin(fe - fi), d = Math.max(0, z) * r * 0.16; return Object.assign([x + u[0] * h + v[0] * d, y + u[1] * h + v[1] * d], { z }); };
      return { em, ang: Math.atan2(u[1], u[0]), fis: Array.from({ length: 11 }, (_, j) => fe - sg * Math.PI * (1 - j / 10)) };
    };
    return { comp: ac[n], R: pts.reduce((t, p) => t + p.r, 0) / (n + 1), linha, em: (s, fi) => linha(lim(s) * ac[n]).em(fi) };
  }
  function malhaTronco(M, o) {
    const de = o.de - 0.08, comp = (o.ate + 0.1 - de) * M.Lt, guarda = {}, me = M.corte(0.4, o);
    const linha = (s) => { const ch = Math.round(s); if (guarda[ch]) return guarda[ch]; const co = M.corte(de + s / M.Lt, o); return (guarda[ch] = { fis: M.volta(co, 14), ang: Math.atan2(co.n[1], co.n[0]), em: (fi) => { const p = M.pele(co, fi), d = 0.035 * H * Math.max(0, p.z); return Object.assign([p[0] + co.t[0] * d, p[1] + co.t[1] * d], { z: p.z }); } }); };
    return { comp, R: (me.a + me.fr) / 2, linha };
  }
  /** desenha a estampa na malha; quem chama já recortou pela peça */
  function estampar(c, G, e) {
    if (!e || !(G.comp > 4)) return;
    const P = 0.17 * H * (e.tam || 1), t = e.t, R = Math.max(24, G.R), claro = mis(t.alta, [255, 255, 255], 0.4);
    const banda = (s0, s1, cor, a) => { if (s0 > G.comp) return; const vai = (l) => { const p = l.fis.map(l.em), z = p[p.length - 1], u = [Math.cos(l.ang) * 16, Math.sin(l.ang) * 16]; return [[p[0][0] - u[0], p[0][1] - u[1]], ...p, [z[0] + u[0], z[1] + u[1]]]; }; c.fillStyle = css(cor, a); tracado(c, [...vai(G.linha(s0)), ...vai(G.linha(Math.min(s1, G.comp))).reverse()], true); c.fill(); };
    const nl = Math.max(4, Math.ceil(G.comp / 36)), ls = Array.from({ length: nl + 1 }, (_, i) => G.linha((G.comp * i) / nl));
    const coluna = (f0, f1, cor, a) => { c.fillStyle = css(cor, a); c.beginPath(); for (let i = 0; i < nl; i++) { const q = [ls[i].em(f0), ls[i].em(f1), ls[i + 1].em(f1), ls[i + 1].em(f0)]; if (q.every((p) => p.z > 0)) { q.forEach((p, j) => (j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); } } c.fill(); };
    const colunas = (passo, f) => { const d = passo / R, n = Math.ceil(Math.PI / d); for (let i = -n; i < n; i++) f(i * d, d, i); };
    const espalha = (pl, pc, f) => { for (let j = 0; (j + 0.35) * pl < G.comp; j++) { const l = G.linha((j + 0.35) * pl), d = pc / R, n = Math.ceil(Math.PI / d); for (let i = -n; i < n; i++) { const p = l.em((i + (j % 2) / 2) * d); if (p.z > 0.08) f(p, l.ang, p.z, i, j); } } };
    if (e.tipo === 'listras') for (let s = P * 0.55; s < G.comp; s += P) banda(s, s + P * 0.46, t.base, 0.95);
    else if (e.tipo === 'listras_v') colunas(P * 0.8, (f, d) => coluna(f + d * 0.36, f + d * 0.64, t.base, 0.9));
    else if (e.tipo === 'xadrez') {
      for (let s = P * 0.4; s < G.comp; s += P * 1.5) { banda(s, s + P * 0.72, t.base, 0.5); banda(s + P * 1.06, s + P * 1.14, claro, 0.6); }
      colunas(P * 1.5, (f, d) => { coluna(f - d * 0.24, f + d * 0.24, t.base, 0.5); coluna(f + d * 0.47, f + d * 0.53, claro, 0.6); });
    } else if (e.tipo === 'bolinhas') espalha(P * 0.9, P * 1.05, (p, a, z) => { c.fillStyle = css(t.base); c.beginPath(); c.ellipse(p[0], p[1], Math.max(1, P * 0.21 * z), P * 0.21, a, 0, TAU); c.fill(); });
    else if (e.tipo === 'floral') espalha(P * 1.15, P * 1.35, (p, a, z, i, j) => {
      const r = P * (0.2 + 0.07 * ((i * 7 + j * 3) & 1)); c.save(); c.translate(p[0], p[1]); c.rotate(a); c.scale(Math.max(0.12, z), 1); c.rotate((i * 1.9 + j * 2.7) % TAU);
      c.fillStyle = css(mis([70, 120, 70], t.base, 0.15)); for (const s of [0.6, 3.5]) { c.beginPath(); c.ellipse(Math.cos(s) * r * 1.75, Math.sin(s) * r * 1.75, r * 0.75, r * 0.32, s, 0, TAU); c.fill(); }
      c.fillStyle = css(t.base); for (let k = 0; k < 5; k++) { const s = (k / 5) * TAU; c.beginPath(); c.ellipse(Math.cos(s) * r * 0.72, Math.sin(s) * r * 0.72, r * 0.62, r * 0.46, s, 0, TAU); c.fill(); }
      c.fillStyle = css(mis(t.funda, [250, 200, 70], 0.75)); c.beginPath(); c.arc(0, 0, r * 0.38, 0, TAU); c.fill(); c.restore();
    });
  }
  /** punho e barra de malha: risquinhos ao comprido entre as distâncias s0 e s1 (0..1) */
  function canelado(c, G, s0, s1, t, n = 9) { const A = G.linha(G.comp * s0), B = G.linha(G.comp * s1); fio(c, A.fis.map(A.em), 3.4, css(t.linha, 0.6)); for (let i = 1; i < n; i++) { const fi = mix(A.fis[0], A.fis[A.fis.length - 1], i / n); fio(c, [A.em(fi), B.em(fi)], 2.8, css(t.funda, 0.6)); } }
  const FIGURAS = {
    estrela: (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 40 : 92; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); },
    coracao: (c) => { c.beginPath(); c.moveTo(0, 80); c.bezierCurveTo(-120, 0, -90, -90, -40, -78); c.bezierCurveTo(-14, -74, 0, -54, 0, -40); c.bezierCurveTo(0, -54, 14, -74, 40, -78); c.bezierCurveTo(90, -90, 120, 0, 0, 80); c.closePath(); },
    raio: (c) => { tracado(c, [[22, -98], [-56, 12], [-8, 12], [-28, 98], [58, -22], [10, -22]], true); },
    sol: (c) => { c.beginPath(); c.arc(0, 0, 46, 0, TAU); c.closePath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, p = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; c.moveTo(...p(58, -0.2)); c.lineTo(...p(96, 0)); c.lineTo(...p(58, 0.2)); c.closePath(); } },
    gato: (c) => { c.beginPath(); c.moveTo(-70, -84); c.lineTo(-30, -52); c.lineTo(30, -52); c.lineTo(70, -84); c.bezierCurveTo(92, 10, 70, 70, 0, 74); c.bezierCurveTo(-70, 70, -92, 10, -70, -84); c.closePath(); },
    numero: null
  };
  /** desenho no peito, deitado sobre a superfície */
  function figura(c, M, o, e, n) {
    const co = M.corte(0.36, o), p = M.pele(co, 0); if (p.z < 0.15) return;
    const a = M.pele(co, -0.3), b = M.pele(co, 0.3), L = 2 * co.a * Math.sin(0.3), k = lim((M.C.ombro - M.C.bracoEsp) * 0.95, 0.35, 1.15) * (M.jovem ? 1 : 0.95), nomes = Object.keys(FIGURAS), nome = e.figura in FIGURAS ? e.figura : nomes[n % nomes.length], t = e.t;
    c.save(); c.transform(((b[0] - a[0]) / L) * k, ((b[1] - a[1]) / L) * k, co.t[0] * k, co.t[1] * k, p[0], p[1]); c.lineJoin = 'round'; c.fillStyle = css(t.base); c.strokeStyle = css(t.linha); c.lineWidth = 7;
    if (FIGURAS[nome]) { FIGURAS[nome](c); c.stroke(); c.fill(); }
    else { c.font = 'bold 190px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const s = String(1 + (n % 99)); c.strokeText(s, 0, 6); c.fillText(s, 0, 6); }
    if (nome === 'gato') { c.fillStyle = css(t.linha); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 28, 2, 8, 13, 0, 0, TAU); c.fill(); fio(c, [[s * 44, 30], [s * 92, 22]], 4, css(t.linha)); fio(c, [[s * 44, 40], [s * 90, 46]], 4, css(t.linha)); } c.beginPath(); c.moveTo(-9, 26); c.lineTo(9, 26); c.lineTo(0, 37); c.closePath(); c.fill(); }
    if (nome === 'sol') { c.fillStyle = css(t.funda, 0.5); c.beginPath(); c.arc(0, 0, 46, 0.2, 2.4); c.fill(); }
    c.restore();
  }

  // ------------------------------------------------------------ ficha e juntas
  const NOMES = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine1', 'Neck1', 'Head', 'fim_Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'];
  function lerFicha(f) {
    let F = f && typeof f === 'object' ? f : Rosto.fichas[f] || Rosto.fichas.mulher;
    if (!F.corpo) { const K = pega('CorpoKit', './corpo-kit.js'); F = Object.assign({}, F, { corpo: K.criar({}, F.idade || (F.infantil ? 'crianca' : F.idosa ? 'idoso' : 'adulto'), F.sexo || (F.bigode || F.barba ? 'm' : 'f'), F.semente || 1) }); }
    return F;
  }
  const alturaTornozelo = (C) => C.pe * 0.16;
  const SOLA = 0.24; // ângulo entre a linha tornozelo-bola do pé e a sola (o mesmo do esqueleto do mocap)

  /** cotovelo de um braço de dois ossos (b, a) entre o ombro S e o punho T, dobrando para o lado de dica */
  function cotovelo(S, T, b, a, dica) {
    const v = sub(T, S), l = Math.max(0.05, comp(v)), u = unit(v, P3(0, -1, 0)), d = Math.min(l, (b + a) * 0.995), x = (b * b - a * a + d * d) / (2 * d), h = Math.sqrt(Math.max(0, b * b - x * x)), p = unit(soma(dica, u, -ponto(dica, u)), P3(1, 0, 0));
    return { cot: soma(soma(S, u, x), p, h), mao: soma(S, u, d) };
  }
  // quanto do peso vai para uma perna só, em cada pose parada
  const APOIO = { neutra: 0.3, apoio: 1, cintura: 0.85, gesto: 0.6, firme: 0 };
  function parado(ficha, vista) {
    const F = lerFicha(ficha), C = F.corpo, giro = GIRO[vista] === undefined ? 0 : GIRO[vista], cs = Math.cos(giro), sn = Math.sin(giro), bebe = F.idade === 'bebe';
    const J = {}, poe = (n, x, y, z) => { J[n] = P3((x * cs + z * sn) * H, -y * H, (z * cs - x * sn) * H); };
    const Po = C.pose || {}, nome = Po.nome in APOIO ? Po.nome : 'neutra', s = Po.lado < 0 ? -1 : 1, lb = Po.braco < 0 ? -1 : 1, ab = lim(Po.abre === undefined ? 0.4 : +Po.abre || 0), ap = APOIO[nome] * (bebe ? 0.4 : 1), hx = s * ap * 0.04 * C.quadril;
    const ombros = C.perna + C.tronco, xo = Math.max(C.ombro - C.bracoEsp, 0.3 * C.ombro) / 2, xq = Math.max(C.quadril - C.pernaEsp, 0.3 * C.quadril) / 2, yq = C.perna * 0.9, tn = alturaTornozelo(C);
    poe('Hips', hx, C.perna, 0); poe('LowerBack', hx, C.perna, 0); poe('Spine', hx * 0.6, C.perna + C.tronco * 0.5, 0.05 * C.tronco * 0.5); poe('Spine1', 0, ombros, -0.03); poe('Neck', 0, ombros, -0.03);
    poe('Neck1', 0, ombros + C.pescoco * 0.5, 0); poe('Head', 0, ombros + C.pescoco, 0.03); poe('fim_Head', 0, ombros + C.pescoco + 1, 0.05);
    const passo = vista === 'perfil' ? 0.16 : vista === 'tres_quartos' ? 0.07 : 0, abre = vista === 'perfil' ? 0.12 : vista === 'tres_quartos' ? 0.3 : 0.5;
    const largo = Math.max(xo + 0.07, Math.max(C.quadril / 2, C.cintura / 2) + C.bracoEsp * 0.34) + 0.03 + 0.1 * ab + (bebe ? 0.1 : nome === 'firme' ? 0.06 : 0) - (bebe ? 0.09 : 0);
    for (const [n, l] of [['Left', 1], ['Right', -1]]) {
      const sup = l === s, sol = sup ? 0 : ap, xt = Math.max(xq * 0.86, C.pernaEsp * 0.3) + (nome === 'firme' ? 0.09 : bebe ? 0.05 : 0), xf = sup ? hx + l * xt * mix(1, 0.88, ap) : hx * 0.4 + l * (xt + 0.09 * ap), zt = l * passo;
      const y1 = yq + l * s * ap * 0.018, xh = hx + l * xq, zf = zt - 0.05 + 0.06 * sol, ab1 = abre + 0.28 * sol + (nome === 'firme' ? 0.15 : 0);
      poe(n + 'UpLeg', xh, y1, 0); poe(n + 'Leg', mix(xh, xf, 0.5) + (bebe ? l * 0.03 : 0), mix(y1, tn, 0.5), zt * 0.5 + 0.05 + 0.1 * sol); poe(n + 'Foot', xf, tn, zf);
      const g = tn / Math.tan(SOLA); poe(n + 'ToeBase', xf + l * Math.sin(ab1) * g, 0, zf + Math.cos(ab1) * g);
      const b = C.braco * 0.52, a = C.braco - b, yo = ombros - l * s * ap * 0.02, S = P3(l * xo, yo, 0);
      let E, T, mao;
      if (nome === 'cintura' && l === lb) { // punho fora do corpo, mão pousada no alto do quadril
        const k = cotovelo(S, P3(l * (Math.max(C.cintura, C.quadril * 0.86) / 2 + C.mao * 0.3) + hx, C.perna + C.tronco * 0.17, 0.12), b, a, P3(l, 0, -0.45)); E = k.cot; T = k.mao; mao = 'fechada';
      } else if (nome === 'gesto' && l === lb) { // antebraço para a frente e para fora, como quem conversa
        const k = cotovelo(S, P3(l * Math.max(xo + C.braco * 0.36, C.cintura / 2 + 0.3), ombros - C.braco * 0.42, C.braco * 0.42), b, a, P3(l * 0.12, -1, -0.75)); E = k.cot; T = k.mao; mao = 'aberta';
      } else {
        const an = Math.asin(lim((largo + (sup ? 0 : 0.03) - xo) / C.braco, 0.03, 0.6)), x1 = Math.sin(an + 0.12) * b, y2 = Math.cos(an + 0.12) * b, zm = 0.08 + 0.14 * ab * (sup ? 1 : 0.2);
        E = P3(S.x + l * x1, yo - y2, -0.05); T = P3(E.x + l * Math.sin(an - 0.14) * a, E.y - Math.cos(an - 0.14) * a * 0.985, zm);
      }
      const v = unit(sub(T, E), P3(0, -1, 0));
      poe(n + 'Shoulder', 0, ombros, 0); poe(n + 'Arm', S.x, S.y, S.z); poe(n + 'ForeArm', E.x, E.y, E.z); poe(n + 'Hand', T.x, T.y, T.z); poe('fim_' + n + 'Hand', T.x + v.x * C.mao, T.y + v.y * C.mao, T.z + v.z * C.mao);
      if (mao) J[n + 'Hand'].mao = mao; // pose da mão que combina, se quem chama não pedir outra
    }
    return curvar(J, F, vista);
  }

  /** costas curvadas: dobra no meio das costas; o pescoço vai um pouco à frente, a cabeça fica de pé e os braços pendurados */
  function curvar(juntas, ficha, vista) {
    const F = lerFicha(ficha), J = Object.assign({}, juntas); let k = F.corpo.curvatura || 0;
    if (!k || !J.Hips || !J.Spine1) return J;
    { const v = sub(J.Head || J.Spine1, J.Hips), l = comp(v); if (l > 1) k *= 1 - lim((Math.acos(lim(-v.y / l, -1, 1)) - 0.08) / 0.42); } // o que o clipe já curvou não soma de novo
    const ergue = () => { // cabeça muito caída volta até perto de reta, para o rosto aparecer
      const a = J.Head, b = J.fim_Head; if (!a || !b) return J; const v = sub(b, a), l = comp(v), i = Math.acos(lim(-v.y / Math.max(1, l), -1, 1)); if (i < 0.2 || i > 1.3) return J;
      const e = unit(cruz(v, P3(0, -1, 0)), lateral(vista)); J.fim_Head = soma(a, roda(v, e, (i - 0.2) * 0.65 * lim((F.corpo.curvatura || 0) * 2))); return J;
    };
    if (k < 0.01) return ergue();
    const eixo = J.LeftUpLeg && J.RightUpLeg ? unit(sub(J.LeftUpLeg, J.RightUpLeg), lateral(vista)) : lateral(vista);
    const dobra = (pivo, nomes, a) => { const p = J[pivo]; if (p) for (const n of nomes) if (J[n]) J[n] = soma(p, roda(sub(J[n], p), eixo, -a * k)); };
    const alto = ['Spine1', 'Neck', 'LeftShoulder', 'RightShoulder'], cabeca = ['Neck1', 'Head', 'fim_Head'];
    const antes = { Left: J.LeftArm, Right: J.RightArm };
    dobra('Hips', ['Spine', ...alto, ...cabeca, 'LeftArm', 'RightArm'], 0.08);
    dobra(J.Spine ? 'Spine' : 'Hips', [...alto, ...cabeca, 'LeftArm', 'RightArm'], 0.4);
    dobra('Spine1', cabeca, 0.16); dobra('Head', ['fim_Head'], -0.62);
    for (const l of ['Left', 'Right']) if (antes[l]) { const d = sub(J[l + 'Arm'], antes[l]); for (const n of [l + 'ForeArm', l + 'Hand', 'fim_' + l + 'Hand']) if (J[n]) { const m = J[n].mao; J[n] = soma(J[n], d); if (m) J[n].mao = m; } }
    return ergue();
  }
  function lateral(vista) { const g = GIRO[vista] || 0; return P3(Math.cos(g), 0, -Math.sin(g)); }

  function completa(juntas, F, vista) {
    const ok = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), J = {}; let base = null;
    for (const n in juntas || {}) if (ok(juntas[n])) J[n] = juntas[n];
    for (const n of NOMES) if (!J[n]) { base = base || parado(F, vista); J[n] = J.Hips ? soma(base[n], sub(J.Hips, base.Hips)) : base[n]; }
    return J;
  }

  // ------------------------------------------------------------ tronco
  function modelo(J, F, vista) {
    const C = F.corpo, idade = F.idade || '', bebe = idade === 'bebe', jovem = bebe || idade === 'crianca' || F.infantil;
    const bg = Math.min(C.barriga, 0.31 * C.cintura), N = J.Spine1, Q = J.Hips, S = J.Spine || mix3(N, Q, 0.5), pq = mix3(J.LeftUpLeg, J.RightUpLeg, 0.5), Lt = Math.max(comp(sub(N, Q)), 0.3 * C.tronco * H);
    const sobe = unit(sub(N, Q), P3(0, -1, 0)), lat = lateral(vista), Lo = unit(sub(J.LeftArm, J.RightArm), lat), Lq = unit(sub(J.LeftUpLeg, J.RightUpLeg), Lo);
    const ctrl = soma(S, sub(S, mix3(N, Q, 0.5))), desce = unit(soma(P3(-sobe.x, -sobe.y, -sobe.z), unit(sub(pq, Q), P3(-sobe.x, -sobe.y, -sobe.z)), 0.45), P3(0, 1, 0));
    const topo = unit(sub(N, ctrl), sobe);
    const eixo = (v) => (v < 0 ? soma(N, topo, -v * Lt) : v > 1 ? soma(Q, desce, (v - 1) * Lt) : bezier(N, ctrl, Q, v));
    const aj = Math.max(C.ombro - C.bracoEsp, 0.3 * C.ombro) / 2, ci = C.cintura / 2, qu = C.quadril / 2, be = C.bracoEsp, fem = F.sexo ? F.sexo === 'f' : !F.bigode && !F.barba;
    const busto = fem && !jovem ? 0.1 : 0, forte = C.tipo === 'forte' ? 0.05 : 0, peito = Math.max(aj + be * 0.06, ci * 0.92);
    const A = curva([[0, aj * 0.72], [0.05, aj * 0.88], [0.11, aj * 0.99], [0.18, aj + be * 0.06], [0.3, peito], [0.7, ci], [1.02, qu * 0.99], [1.14, qu], [1.4, qu * 1.02]]);
    // barriga redonda: cheia do alto do estômago ao umbigo, volta para dentro só no pé dela
    const fr = curva([[0, 0.2 * aj + 0.06], [0.1, 0.42 * aj + 0.06 + bg * 0.1], [0.32, 0.56 * peito + busto + forte + bg * 0.34], [0.45, 0.54 * peito + busto * 0.6 + bg * 0.7], [0.57, 0.54 * ci + bg * 0.96], [0.69, 0.54 * ci + bg * 1.08], [0.82, 0.52 * qu + bg * 0.98], [0.95, 0.5 * qu + bg * 0.66], [1.06, 0.48 * qu + bg * 0.3], [1.15, 0.46 * qu + bg * 0.08], [1.27, C.pernaEsp * 0.5 + 0.03], [1.4, C.pernaEsp * 0.5 + 0.04]]);
    const cv = C.curvatura * 0.14, tr = curva([[0, 0.3 * aj + 0.06], [0.14, 0.5 * aj + 0.06 + cv], [0.32, 0.52 * peito + cv + forte], [0.7, 0.44 * ci], [1.0, 0.6 * qu], [1.12, 0.56 * qu], [1.27, C.pernaEsp * 0.5], [1.4, C.pernaEsp * 0.5]]);
    /** corte do tronco na altura v (0 = linha dos ombros, 1 = Hips): centro, normal na tela e medidas em pixels */
    function corte(v, o = {}) {
      const p = eixo(v), a = eixo(v - 0.03), b = eixo(v + 0.03), t = direcao2(a, b, Math.abs(sobe.y) > 0.2 ? [0, Math.sign(-sobe.y)] : [0, 1]), n = [t[1], -t[0]];
      const k = lim(v), L = unit(mix3(Lo, Lq, k * k * (3 - 2 * k)), Lq), f = unit(cruz(unit(sub(a, b), sobe), L), cruz(P3(0, -1, 0), lat));
      const g = o.folga || 0, m = o.medidas ? o.medidas(v) : [A(v), fr(v), tr(v)], a0 = Math.max(0.02, m[0] + g) * H, f0 = Math.max(0.02, m[1] + g) * H, t0 = Math.max(0.02, m[2] + g) * H;
      const ln = L.x * n[0] + L.y * n[1], fn = f.x * n[0] + f.y * n[1];
      return { p, t, n, L, f, a: a0, fr: f0, tr: t0, dir: Math.hypot(a0 * ln, (fn > 0 ? f0 : t0) * fn), esq: Math.hypot(a0 * ln, (fn < 0 ? f0 : t0) * fn), ln, fn };
    }
    /** ponto da superfície: fi = 0 frente, +90° lado esquerdo do personagem; z = quanto olha para quem vê (-1..1) */
    function pele(co, fi, desceu = 0) {
      const s = Math.sin(fi), k = Math.cos(fi), d = k > 0 ? co.fr : co.tr;
      return Object.assign([co.p.x + co.L.x * co.a * s + co.f.x * d * k + co.t[0] * desceu, co.p.y + co.L.y * co.a * s + co.f.y * d * k + co.t[1] * desceu], { z: co.L.z * s + co.f.z * k });
    }
    /** ângulos da volta que aparece, da borda esquerda para a direita da tela */
    function volta(co, n = 10) {
      const fe = Math.atan2(co.a * co.ln, (co.fn > 0 ? co.fr : co.tr) * co.fn), z = (fi) => co.L.z * Math.sin(fi) + co.f.z * Math.cos(fi), s = z(fe - Math.PI / 2) >= z(fe + Math.PI / 2) ? -1 : 1;
      return Array.from({ length: n + 1 }, (_, i) => fe + s * Math.PI * (1 - i / n));
    }
    const lado = (co, s, k = 1) => [co.p.x + co.n[0] * s * k * (s > 0 ? co.dir : co.esq), co.p.y + co.n[1] * s * k * (s > 0 ? co.dir : co.esq)];
    return { C, F, bebe, jovem, fem, N, Q, Lt, sobe, eixo, corte, pele, volta, lado, A, fr, tr, aj, Lo, Lq, frente: cruz(sobe, Lo) };
  }
  /** beirada da gola: em cima abraça o pescoço, embaixo encosta no peito. em(fi, mais) = ponto; fundo(fi) = altura v */
  function aro(M, G, folga = 0) {
    const co = M.corte(G.v, { medidas: () => [G.a, G.f, G.f] }), desce = (fi) => (G.desce ? G.desce(fi) : 0), fundo = (fi) => G.v + (desce(fi) * H) / M.Lt;
    const em = (fi, mais = 0) => { const k = Math.max(0, Math.cos(fi)), v = fundo(fi) + (mais * H) / M.Lt; return M.pele(Object.assign({}, co, { fr: mix(co.fr, Math.max(co.fr, (M.fr(v) + folga) * H), desce(fi) > 0.03 ? k * k : 0) }), fi, (desce(fi) + mais) * H); };
    // volta visível, da borda esquerda à direita: extremos medidos na própria beirada, que não é uma elipse
    const volta = (n = 12) => {
      const N = 72, a = Array.from({ length: N }, (_, i) => em((i / N) * TAU)), l = a.map((p) => p[0] * co.n[0] + p[1] * co.n[1]), e = l.indexOf(Math.min(...l)), d = l.indexOf(Math.max(...l)), ida = (d - e + N) % N, z = (de, passos, s) => { let t = 0; for (let i = 0; i <= passos; i++) t += a[(de + s * i + N * 2) % N].z; return t / (passos + 1); };
      const s = z(e, ida, 1) >= z(e, N - ida, -1) ? 1 : -1, tot = s > 0 ? ida : N - ida;
      const r = Array.from({ length: n + 1 }, (_, i) => ((e + (s * tot * i) / n) / N) * TAU);
      if (Math.abs(co.ln) > 0.4 && desce(0) > 0.15) for (const [fi, pe, poe] of [[r[n], 1, (v) => r.push(v)], [r[0], -1, (v) => r.unshift(v)]]) { // três quartos: a alça do lado de lá sobe até o ombro
        if (desce(fi) < 0.03) continue;
        const alvo = (Math.sign(co.ln) * pe * Math.PI) / 2, dif = Math.atan2(Math.sin(alvo - fi), Math.cos(alvo - fi)); for (let i = 1; i <= 4; i++) poe(fi + (dif * i) / 4);
      }
      return r;
    };
    return { co, em, desce, fundo, volta };
  }
  /** contorno do tronco. gola: {v, a, f, desce(fi)}; de/ate: alturas; barra: quanto a barra desce no meio */
  function contornoTronco(M, o) {
    const pts = [], G = o.gola, n = 17, vs = Array.from({ length: n }, (_, i) => mix(o.de, o.ate, i / (n - 1))), k = o.k || 1;
    const cs = vs.map((v) => M.corte(v, o));
    let ini = [0, 0]; // [esquerda, direita]
    if (G) {
      const g = aro(M, G, o.folga), fis = g.volta(); for (const fi of fis) pts.push(g.em(fi));
      ini = [fis[0], fis[fis.length - 1]].map((fi) => (g.desce(fi) < 0.03 ? 0 : Math.max(0, vs.findIndex((v) => v > g.fundo(fi) + 0.02))));
    }
    cs.slice(ini[1]).forEach((q) => pts.push(M.lado(q, 1, k)));
    const u = cs[n - 1]; if (o.barra !== undefined) { const a = M.lado(u, 1, k * 0.86), b = M.lado(u, -1, k * 0.86); for (let i = 0; i <= 4; i++) { const s = i / 4, d = (0.35 + 2.6 * s * (1 - s)) * o.barra * H; pts.push([mix(a[0], b[0], s) + u.t[0] * d, mix(a[1], b[1], s) + u.t[1] * d]); } }
    cs.slice(ini[0]).reverse().forEach((q) => pts.push(M.lado(q, -1, k)));
    return pts.map((p) => [p[0], p[1]]);
  }
  function pecaTronco(c, M, t, o, extra) {
    const f = macia(contornoTronco(M, o), o.tens || 0.5), larg = M.C.cintura * H;
    c.lineJoin = 'round';
    if (o.linha !== 0) { c.strokeStyle = css(t.linha); c.lineWidth = LINHA * 2; c.stroke(f.p); }
    c.fillStyle = css(tomSombra(t)); c.fill(f.p);
    c.save(); c.clip(f.p);
    // miolo: mais estreito que a peça, mas inteiro em cima (onde o braço encosta) e embaixo quando continua em saia
    const meio = Object.assign({}, o, { folga: (o.folga || 0), de: o.de - 0.1, ate: o.ate + (o.aberta ? 0.3 : 0.04) }), pts = contornoTronco(M, meio), cen = M.eixo(0.5), k = 0.84;
    const p = new Path2D(); pts.forEach(([x, y], i) => { const q = [cen.x + (x - cen.x) * k, y]; if (i) p.lineTo(...q); else p.moveTo(...q); }); p.closePath();
    brilho(c, p, css(t.base), larg * 0.17, -larg * 0.05, -larg * 0.02);
    for (const l of ['Left', 'Right']) if (o.ombros && o.ombros[l]) { const a = o.ombros[l], q = new Path2D(); q.arc(a.x, a.y, a.r * 1.25, 0, TAU); brilho(c, q, css(t.base), a.r * 0.5); }
    const pe = M.corte(0.26, o), lu = M.lado(pe, -1, 0.42); if (o.chapado) { c.fillStyle = css(t.base); c.fill(f.p); } else mancha(c, lu[0], lu[1], larg * 0.34, larg * 0.42, t.luz, 0.75);
    if (o.estampa) { o.estampa(f); sombraBorda(c, f, css(t.funda, 0.5), larg * 0.13, -larg * 0.07, -larg * 0.03); }
    if (extra) extra(f);
    c.restore();
    return f;
  }

  // ------------------------------------------------------------ braço e perna
  const amostra = (a, b, d, raio, desloca) => Array.from({ length: 49 }, (_, i) => {
    const s = i / 48, m = 0.075; let p;
    if (Math.abs(s - 0.5) < m) p = bezier(mix3(a, b, 1 - m * 2), b, mix3(b, d, m * 2), (s - 0.5 + m) / (2 * m)); else p = s < 0.5 ? mix3(a, b, s * 2) : mix3(b, d, s * 2 - 1);
    if (desloca) p = soma(p, desloca(s));
    return { x: p.x, y: p.y, z: p.z, r: Math.max(1, raio(s)) };
  });
  const parte = (pts, de, ate, raio) => { // pedaço da cadeia com outro raio (manga, perna da calça)
    const n = pts.length - 1, q = [];
    const em = (s) => { const i = Math.min(n - 1, Math.floor(s * n)), k = s * n - i, a = pts[i], b = pts[i + 1]; return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), r: mix(a.r, b.r, k) }; };
    for (let i = 0; i <= 28; i++) { const s = mix(de, ate, i / 28), p = em(s); p.r = Math.max(1, raio(p.r, s, i / 28)); q.push(p); }
    return q;
  };
  const escurece = (t, k) => { const o = {}; for (const n in t) o[n] = n === 'linha' ? t[n] : mis(t[n], [30, 22, 40], k); return o; };

  function montaBraco(J, M, l) {
    const C = M.C, r = (C.bracoEsp / 2) * H, F = M.F, gordo = M.bebe || C.tipo === 'gordo', forte = C.tipo === 'forte';
    const perfil = curva(M.bebe ? [[0, 0.88], [0.1, 1], [0.25, 1], [0.47, 0.8], [0.62, 0.94], [0.8, 0.86], [0.9, 0.68], [1, 0.66]] : [[0, 0.88], [0.1, 0.98], [0.22, forte ? 1.05 : gordo ? 0.98 : 0.9], [0.34, forte ? 0.98 : gordo ? 0.92 : 0.82], [0.45, gordo ? 0.8 : 0.71], [0.52, gordo ? 0.76 : 0.69], [0.62, forte ? 0.86 : 0.76], [0.86, 0.55], [1, 0.47]]);
    const ombro = soma(J[l + 'Arm'], M.sobe, -(r * 0.88 + 0.058 * H)), punho = 0.165 * C.mao * H, solta = (s) => { const k = lim((s - 0.78) / 0.22); return k * k * (3 - 2 * k); };
    const pts = amostra(ombro, J[l + 'ForeArm'], J[l + 'Hand'], (s) => mix(r * perfil(s) * (F.idosa ? 0.96 : 1), punho, solta(s)));
    const m = pts[24], u = direcao2(pts[12], pts[36]), meio = M.eixo(0.5); // lado de dentro: o que olha para o tronco
    const dentro = (meio.x - m.x) * u[1] - (meio.y - m.y) * u[0] < 0 ? -1 : 1;
    // ombro em rampa: em cima o braço é fino e puxado para o tronco, então a linha do ombro desce sem fazer bola
    const v = direcao2(pts[0], pts[12]);
    pts.forEach((p, i) => { const k = lim(i / 48 / 0.22), f = M.frente.z < -0.2 ? 1 : mix(0.68, 1, k * (2 - k)), d = p.r * (1 - f) * 0.7 * dentro; const sb = p.r * (1 - f) * 0.9; p.x += v[1] * d + M.sobe.x * sb; p.y += M.sobe.y * sb - v[0] * d; p.r *= f; }); // sobe o que afinou: o alto do braço continua na linha do ombro
    return { l, pts, r, curto: M.bebe, mao: J[l + 'Hand'], cot: J[l + 'ForeArm'], ombro, dentro };
  }
  const MANGA = {
    camiseta: { ate: 0.33, raio: (r, s, i) => r + (0.022 + 0.03 * i) * H },
    camisa:   { ate: 0.97, raio: (r, s, i) => r * mix(1, 1.14, i) + 0.03 * H, punho: true },
    casaco:   { ate: 0.99, raio: (r, s, i) => r * mix(1, 1.2, i) + 0.055 * H, punho: true },
    vestido:  { ate: 0.24, raio: (r, s, i) => r + (0.02 + 0.045 * Math.sin(i * 2.4)) * H }
  };
  function anelBraco(c, B, R) { const m = MANGA[R.cima]; borda(c, B.pts, R.pele, { fimReto: true, fimAberto: true }); if (m) borda(c, parte(B.pts, 0, m.ate, m.raio), R.tCima, { fimReto: true }); }
  // pontas dos dedos em maos.js (unidades locais, x do punho às pontas, y+ = polegar): só nas poses em que se vê o dorso
  const UNHAS = { relaxada: [[80, 21, 7.4, 0.46], [86, 9, 7.4, 0.39], [82, -3.5, 7.1, 0.33], [72, -15, 6.3, 0.24], [53, 23.5, 6.4, 0.1]], aponta: [[95, 15, 7.6, 0.02]], fechada: [[53, 1, 6.2, -1.1]] };
  function unhas(c, pose, B, ang, comp, T, lado, cor) {
    const sg = lado === 'D' ? -1 : 1, cs = Math.cos(ang), sn = Math.sin(ang), k = comp / 100, base = cor ? rgb(cor) : mis(T.alta, [246, 196, 184], 0.55);
    for (const [px, py, w, a] of UNHAS[pose] || []) { c.save(); c.translate(B.mao.x + (px * cs - py * sg * sn) * k, B.mao.y + (px * sn + py * sg * cs) * k); c.rotate(ang + a * sg); c.fillStyle = css(base); c.strokeStyle = css(T.linha, 0.6); c.lineWidth = 1.6; c.beginPath(); c.ellipse(1.5 * k, 0, w * 0.72 * k, w * 0.56 * k, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }
  }
  /** pelos curtos, deitados para a ponta do membro */
  function pelos(c, q, de, ate, quanto, F, semente) {
    const r = sorte(semente), cor = mis(rgb(F.cabelo || '#33211a'), [30, 20, 16], 0.35), n = Math.round(quanto * 46 * (ate - de) * 2); c.lineCap = 'round'; c.lineWidth = 2.1; c.strokeStyle = css(cor, 0.3 + 0.3 * quanto);
    for (let i = 0; i < n; i++) { const s = mix(de, ate, r()), k = (r() - 0.5) * 1.75, a = q(s, k), b = q(s + 0.022, k + (r() - 0.35) * 0.16); c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + b[0]) / 2 + 2, (a[1] + b[1]) / 2, ...b); c.stroke(); }
  }
  function relevoBraco(c, B, T, M) {
    const C = M.C, F = M.F, q = noMembro(B.pts), d = B.dentro, r = B.r, w = Math.max(4.5, r * 0.085);
    if (C.pelos > 0) { pelos(c, q, 0.52, 0.93, C.pelos, F, 7 + (B.l === 'Left' ? 1 : 0)); if (C.pelos > 0.5) pelos(c, q, 0.3, 0.5, C.pelos * 0.4, F, 3); }
    mancha(c, ...q(0.53, -d * 0.35), r * 0.42, r * 0.36, T.sombra, 0.55); risco(c, q(0.49, -d * 0.72), q(0.535, -d * 0.4), q(0.5, -d * 0.12), w, css(T.funda, 0.42)); // cotovelo
    prega(c, q(0.475, d * 1.02), q(0.5, d * 0.62), q(0.492, d * 0.22), w, T, 0.75);
    if (M.bebe) for (const s of [0.27, 0.5, 0.9]) prega(c, q(s, -1), q(s + 0.045, 0), q(s, 1), 8, T, 0.8);
    else if (C.tipo === 'gordo') { prega(c, q(0.51, d), q(0.545, d * 0.2), q(0.52, -d * 0.35), w * 1.2, T, 0.8); prega(c, q(0.92, -0.95), q(0.95, 0), q(0.925, 0.9), 5, T, 0.6); prega(c, q(0.36, d), q(0.39, d * 0.6), q(0.375, d * 0.2), w, T, 0.6); }
    if (C.tipo === 'forte') {
      prega(c, q(0.16, d * 0.92), q(0.27, d * 0.3), q(0.2, -d * 0.62), w * 1.15, T, 0.8); // deltoide
      prega(c, q(0.24, d * 0.62), q(0.36, d * 0.28), q(0.45, d * 0.66), w * 1.15, T, 0.85); mancha(c, ...q(0.33, d * 0.6), r * 0.34, r * 0.5, T.alta, 0.5); // bíceps
      prega(c, q(0.55, d * 0.35), q(0.66, d * 0.02), q(0.77, d * 0.25), w, T, 0.7); prega(c, q(0.58, -d * 0.5), q(0.68, -d * 0.3), q(0.76, -d * 0.4), w * 0.8, T, 0.5);
    }
    if (F.idosa) { prega(c, q(0.44, -d * 0.75), q(0.475, -d * 0.4), q(0.45, -d * 0.05), w, T, 0.7); for (const [s, k] of [[0.62, 0.3], [0.68, -0.4], [0.75, 0.15], [0.83, -0.25], [0.57, -0.1]]) mancha(c, ...q(s, k), r * 0.13, r * 0.1, [120, 74, 48], 0.5); fio(c, [q(0.7, 0.45), q(0.76, 0.2), q(0.82, 0.32), q(0.9, 0.1)], 2.4, css(mis(T.funda, [80, 90, 130], 0.4), 0.4)); }
  }
  /** relógio e pulseira, no punho (por fora da manga comprida, logo depois dela) */
  function noPunho(c, B, M, R, qual, comManga) {
    const s = comManga ? 1 : 0.93, h = 0.028, t = qual === 'relogio' ? tons('#33302f') : R.tAcessorio, q = parte(B.pts, s - h * 2, s, (r) => r + 0.016 * H);
    if (qual === 'relogio') {
      membro(c, q, t, { iniReto: true, fimReto: true }); const p = noMembro(q)(0.5, -B.dentro * 0.12), r = q[14].r * 0.62;
      for (const [k, cor] of [[1.22, t.linha], [1, METAL.base], [0.76, [244, 240, 228]]]) { c.fillStyle = css(cor); c.beginPath(); c.arc(p[0], p[1], r * k, 0, TAU); c.fill(); }
      fio(c, [[p[0], p[1] - r * 0.5], xy(p), [p[0] + r * 0.36, p[1] + r * 0.12]], 2.6, css(t.linha));
    } else { const em = noMembro(q); for (const [g, u] of [[0.2, 0], [0.95, 1]]) for (let i = 0; i < 6; i++) { const p = em(g, mix(-1, 1, (i + 0.5) / 6)); c.fillStyle = css((i + u) % 2 ? t.base : t.luz); c.beginPath(); c.arc(p[0], p[1], 0.023 * H, 0, TAU); c.fill(); c.strokeStyle = css(t.linha); c.lineWidth = 2.6; c.stroke(); } }
  }
  const manga = (B, R) => { const m = MANGA[R.cima]; return parte(B.pts, 0, m.punho ? m.ate : m.ate * (B.curto ? 1.35 : 1), m.raio); };
  const barraReta = (q) => { const a = q[0], z = q[q.length - 1]; return Math.hypot(z.x - a.x, z.y - a.y) > z.r * 1.25; }; // manga apontada para quem vê: ponta redonda
  function anelBraco(c, B, R) { borda(c, B.pts, R.pele, { fimReto: true, fimAberto: true }); if (MANGA[R.cima]) { const q = manga(B, R); borda(c, q, R.tManga, { fimReto: barraReta(q) }); } }
  function braco(c, B, R, M, o) {
    const T = o.longe ? escurece(R.pele, o.longe) : R.pele, m = MANGA[R.cima], some = o.solto ? (R.cima === 'regata' ? [0.34, 0.52] : [0.16, 0.42]) : null, lado = B.l === 'Left' ? 'E' : 'D', ac = M.C.acessorios || [];
    const ang = Math.atan2(B.mao.y - B.cot.y, B.mao.x - B.cot.x) || (Math.hypot(B.mao.x - B.cot.x, B.mao.y - B.cot.y) < 1 ? Math.PI / 2 : 0), d = [Math.cos(ang), Math.sin(ang)];
    const Mm = pega('Maos', './maos.js'), comp = M.C.mao * H, punho = () => { if (ac.includes('relogio') && lado === 'E') noPunho(c, B, M, R, 'relogio', m && m.punho); if (ac.includes('pulseira') && lado === 'D') noPunho(c, B, M, R, 'pulseira', m && m.punho); };
    if (Mm && Mm.desenhar) { Mm.desenhar(c, o.mao, B.mao.x, B.mao.y, ang, comp, T, lado); unhas(c, o.mao, B, ang, comp, T, lado, M.C.unhas); }
    else membro(c, [[0, 0.17], [0.3, 0.21], [0.6, 0.2], [0.85, 0.14]].map(([k, r]) => ({ x: B.mao.x + d[0] * comp * k, y: B.mao.y + d[1] * comp * k, r: r * comp })), T, {});
    let vies = null;
    if (R.cima === 'regata' && o.tronco) { // cava: da alça (no alto do ombro) até a axila; a alça passa por cima do braço
      const em = noMembro(B.pts), t = R.tCima, r = B.pts[12].r, caido = B.cot.y - B.ombro.y > 0.7 * Math.hypot(B.cot.x - B.ombro.x, B.cot.y - B.ombro.y) && M.sobe.y < -0.94, deLado = !caido || Math.abs(M.Lo.x) < 0.35, cava = new Path2D(), pele = new Path2D();
      if (deLado) { // de lado, ou com o braço levantado, a cava aparece inteira, em volta do ombro
        const a = em(0.03, 0), de = [a[0] + M.sobe.x * r * 1.7, a[1] + M.sobe.y * r * 1.7], ax = em(0.34, 0);
        cava.moveTo(...de); cava.bezierCurveTo(...em(0.05, 1.3), ...em(0.3, 2.1), ...ax); cava.bezierCurveTo(...em(0.3, -2.1), ...em(0.05, -1.3), ...de); pele.addPath(cava);
      } else {
        const ax = em(0.3, B.dentro * 0.95), co = M.corte(0, { folga: 0.02 }), lados = [1, -1].map((k) => M.lado(co, k)), perto = lados.reduce((m, q) => (Math.abs(q[0] - B.pts[0].x) < Math.abs(m[0] - B.pts[0].x) ? q : m));
        const meio = M.eixo(0), de = [mix(meio.x, perto[0], 0.86), mix(meio.y, perto[1], 0.86) - 0.04 * H], ctl = [de[0], mix(de[1], ax[1], 0.92)], fora = Math.sign(B.pts[0].x - meio.x) || 1, W = 2 * H;
        cava.moveTo(...de); cava.quadraticCurveTo(...ctl, ...ax);
        pele.addPath(cava); pele.lineTo(ax[0] + fora * W, ax[1]); pele.lineTo(de[0] + fora * W, de[1] - H * 0.4); pele.lineTo(de[0], de[1] - H * 0.4); pele.closePath();
        if (B.mao.y > ax[1] && B.cot.y > ax[1]) { // braço abaixado: o pano cobre o lado de dentro do ombro
          const tampa = new Path2D(); tampa.rect(-9000, -9000, 18000, 18000); tampa.moveTo(...de); tampa.quadraticCurveTo(...ctl, ...ax); tampa.lineTo(meio.x, ax[1]); tampa.lineTo(meio.x, de[1] - H * 0.4); tampa.lineTo(de[0], de[1] - H * 0.4); tampa.closePath();
          c.save(); c.clip(tampa, 'evenodd'); vies = { fim: () => c.restore() };
        }
      }
      const risca = () => { c.save(); c.clip(o.tronco); c.lineJoin = 'round'; c.lineCap = 'round'; for (const [cor, w] of [[t.linha, 0.036 * H + LINHA * 1.6], [mis(t.base, t.sombra, 0.6), 0.036 * H]]) { c.strokeStyle = css(cor); c.lineWidth = w; c.stroke(cava); } c.restore(); };
      c.save(); c.clip(o.tronco); if (deLado) risca(); c.fillStyle = css(T.base); c.fill(pele); c.restore();
      if (!deLado) { // ombro numa linha só, do pescoço ao braço (sem a bola do alto do braço)
        const meio = M.eixo(0), fora = Math.sign(B.pts[0].x - meio.x) || 1, fim = em(0.23, -B.dentro * 0.97), co = M.corte(0, { folga: -0.012 }), l = [1, -1].map((k) => M.lado(co, k, 0.72)), n = (l[0][0] - meio.x) * fora > 0 ? l[0] : l[1];
        const q = [mix(n[0], fim[0], 0.9), mix(n[1], fim[1], 0.1)], ax = em(0.3, B.dentro * 0.95), om = new Path2D(), cima = new Path2D();
        cima.moveTo(n[0], n[1]); cima.quadraticCurveTo(...q, ...fim); om.addPath(cima); om.lineTo(...em(0.27, 0)); om.lineTo(...ax); om.lineTo(n[0], n[1] + 0.06 * H); om.closePath();
        c.save(); c.strokeStyle = css(T.linha); c.lineWidth = LINHA * 2; c.lineCap = 'round'; c.stroke(cima); c.fillStyle = css(T.base); c.fill(om); c.restore();
      }
      if (!deLado) { const antes = vies; vies = { fim: () => { if (antes) antes.fim(); risca(); } }; }
    }
    // o antebraço cobre a base da mão: sem risco no punho
    membro(c, estica(B.pts, 0, comp * 0.09), T, { some, emenda: true, fimReto: true, fimAberto: true }, () => relevoBraco(c, B, T, M));
    if (vies) vies.fim();
    if (!m) { punho(); return; }
    const t = o.longe ? escurece(R.tManga, o.longe) : R.tManga, q = manga(B, R), G = malhaCadeia(q), em = noMembro(q), dd = B.dentro, reta = barraReta(q); if (!m.punho) sombraEm(c, cadeia(B.pts, 0, false, true), cadeia(q, 0, false, reta), T);
    if (m.punho) punho();
    membro(c, q, t, { some: some && [0.2, m.ate > 0.5 ? 0.42 : 0.7], emenda: true, fimReto: reta, estampa: R.eManga && (() => estampar(c, malhaCadeia(estica(q, B.r * 1.1, 0)), R.eManga)) }, () => {
      if (o.solto) fio(c, [em(0.015, -dd * 0.1), em(0.07, dd * 0.55), em(0.15, dd * 0.86), em(0.25, dd * 0.94)], 3, css(t.linha, 0.45)); // costura da cava, só do lado de dentro
      const w = Math.max(6, B.r * 0.12), cruza = (s, ponto, a, l = 2.8) => fio(c, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => { const p = em(s, k), z = em(Math.min(1, s + 0.02), k), h = (1 - k * k) * B.r * 0.2, L = Math.hypot(z[0] - p[0], z[1] - p[1]) || 1; return [p[0] + ((z[0] - p[0]) / L) * h, p[1] + ((z[1] - p[1]) / L) * h]; }), l, css(t.linha, a), ponto);
      if (m.punho) {
        for (const [s, k] of [[0.44, 1], [0.5, 1.15], [0.56, 0.9]]) prega(c, em(s, -dd * 0.2), em(s + (0.5 - s) * 0.4 + 0.01, dd * 0.4), em(s + (s - 0.5) * 0.5, dd * 1.02), w * k, t); // miolo do cotovelo
        prega(c, em(0.46, -dd), em(0.52, -dd * 0.5), em(0.5, -dd * 0.1), w * 0.8, t, 0.7);
        prega(c, em(0.15, dd * 1), em(0.23, dd * 0.4), em(0.2, -dd * 0.2), w, t, 0.8); prega(c, em(0.3, -dd * 0.9), em(0.36, -dd * 0.3), em(0.33, dd * 0.2), w * 0.8, t, 0.55); prega(c, em(0.7, dd * 0.9), em(0.75, dd * 0.2), em(0.72, -dd * 0.3), w * 0.8, t, 0.6);
        prega(c, em(0.84, -dd * 0.95), em(0.87, 0), em(0.835, dd * 0.7), w * 0.9, t, 0.75);
        if (R.cima === 'casaco' && R.fecho === 'ziper') canelado(c, G, 0.91, 1, t);
        else { cruza(0.9, null, 0.7, 3.4); cruza(0.915, PONTO, 0.45, 2.4); const p = em(0.955, -dd * 0.45); botao(c, p, 0.02 * H, t); fio(c, [em(0.84, -dd * 0.45), em(0.9, -dd * 0.45)], 2.8, css(t.linha, 0.55)); }
      } else {
        prega(c, em(0.34, dd * 1), em(0.52, dd * 0.45), em(0.5, -dd * 0.15), w, t, 0.8); prega(c, em(0.6, -dd * 0.95), em(0.72, -dd * 0.45), em(0.7, dd * 0.05), w * 0.8, t, 0.55);
        if (R.cima === 'vestido') { cruza(0.86, null, 0.5); for (let i = -2; i <= 2; i++) fio(c, [em(0.87, i * 0.38), em(0.97, i * 0.41)], 2.8, css(t.funda, 0.6)); } else { cruza(0.88, PONTO, 0.6); cruza(0.92, PONTO, 0.6); }
      }
    });
    if (!m.punho) punho();
  }

  function montaPerna(J, M, l) {
    const C = M.C, R = (C.pernaEsp / 2) * H, gordo = C.tipo === 'gordo', magro = C.tipo === 'magro', sinal = l === 'Left' ? 1 : -1;
    const perfil = curva(M.bebe ? [[0, 1], [0.24, 0.96], [0.46, 0.76], [0.64, 0.78], [0.88, 0.62], [1, 0.58]] : [[0, 1], [0.22, 0.9], [0.44, gordo ? 0.68 : 0.63], [0.51, gordo ? 0.62 : 0.58], [0.65, C.tipo === 'forte' ? 0.66 : 0.61], [0.86, 0.42], [1, magro ? 0.38 : 0.36]]);
    const a = J[l + 'UpLeg'], b = J[l + 'Leg'], d = J[l + 'Foot'], eixo = unit(sub(d, a), P3(0, 1, 0)), f = unit(cruz(P3(-eixo.x, -eixo.y, -eixo.z), M.Lq), M.frente);
    const coxa = curva([[0, 0], [0.24, 0.1], [0.46, 0.04], [0.66, -0.17], [0.88, -0.06], [1, 0]]), fora = curva([[0, 0], [0.24, 0.07], [0.5, 0], [0.64, 0.07], [0.9, 0], [1, 0]]);
    const junta = 0.42 * Math.max(0, C.quadril / 2 - C.pernaEsp) * H, perto = (s) => { const k = lim(1 - s / 0.42); return junta * k * k * (3 - 2 * k); }, torn = Math.min(R * perfil(1), 0.235 * C.pe * H), afina = (s) => lim((s - 0.8) / 0.2);
    const pts = amostra(a, b, d, (s) => mix(R * perfil(s), torn, afina(s)) + perto(s), (s) => { const u = coxa(s) * R, w = (fora(s) * R - perto(s)) * sinal; return P3(f.x * u + M.Lq.x * w, f.y * u + M.Lq.y * w, 0); });
    const dobra = lim(1 - ponto(unit(sub(b, a), eixo), P3(-M.sobe.x, -M.sobe.y, -M.sobe.z)));
    return { l, pts, r: R, a, b, d, dedo: J[l + 'ToeBase'], dobra, sinal, eixos: { L: M.Lq, f } };
  }
  const CALCA = {
    calca:   { ate: 0.965, raio: (r, s, i, R) => Math.max(r + 0.035 * H, R * mix(1.02, 0.56, i)) },
    bermuda: { ate: 0.47, raio: (r, s, i, R) => Math.max(r + 0.04 * H, R * mix(1.03, 0.88, i)) },
    short:   { ate: 0.27, raio: (r, s, i, R) => Math.max(r + 0.04 * H, R * mix(1.03, 1, i)) }
  };
  function pernaCalca(G, R) { const k = CALCA[R.baixo]; return k ? parte(G.pts, 0, R.baixo === 'calca' && R.calcado === 'bota' ? 0.82 : k.ate, (r, s, i) => k.raio(r, s, i, G.r)) : null; } // a calça entra na bota
  function anelPerna(c, G, R) { borda(c, G.pts, R.pele, { fimReto: true, fimAberto: true }); const q = pernaCalca(G, R); if (q) borda(c, q, R.tBaixo, { fimReto: barraReta(q) }); }

  /** pé descalço ou calçado: esferas apoiadas na sola, então serve de frente, de lado e no ar */
  function pe(c, G, R, M, longe) {
    const C = M.C, P = C.pe * H, w = sub(G.dedo, G.d), Lw = comp(w), canela = unit(sub(G.b, G.d), P3(0, -1, 0));
    const wu = unit(w, unit(M.frente, P3(0, 0, 1))), k = ponto(canela, wu);
    const u0 = unit(P3(canela.x - wu.x * k, canela.y - wu.y * k, canela.z - wu.z * k), P3(0, -1, 0));
    const e = unit(soma(P3(wu.x * Math.cos(SOLA), wu.y * Math.cos(SOLA), wu.z * Math.cos(SOLA)), u0, Math.sin(SOLA)), wu), up = unit(soma(P3(u0.x * Math.cos(SOLA), u0.y * Math.cos(SOLA), u0.z * Math.cos(SOLA)), wu, -Math.sin(SOLA)), u0), la = cruz(e, up);
    const g = Lw * Math.cos(SOLA), calc = soma(G.dedo, e, -(g + 0.2 * P)); // calcanhar na sola
    const em = (t, alt, lado) => { const q = soma(soma(soma(calc, e, t * P), up, alt * P), la, lado * P); return q; };
    const estilo = R.calcado, nu = estilo === 'descalco' || estilo === 'chinelo', T0 = nu ? R.pele : R.tCalcado, t = longe ? escurece(T0, longe) : T0, tc = longe ? escurece(R.tCalcado, longe) : R.tCalcado;
    const gordo = nu ? 0.92 : 1.06, alt = estilo === 'tenis' || estilo === 'bota' ? 0.035 : 0.012;
    const discos = [[0.17, 0.15], [0.27, 0.185], [0.44, 0.155], [0.66, 0.125], [0.83, estilo === 'sapato' ? 0.092 : 0.108], [0.88, estilo === 'sapato' ? 0.085 : 0.1]];
    const fila = (s) => discos.map(([x, r], i) => { const rr = r * gordo, q = em(x, rr + alt, s * [0.01, 0.015, 0.035, 0.07, 0.06, 0.045][i]); return { x: q.x, y: q.y, z: q.z, r: rr * P }; });
    const filas = [fila(-1), fila(1)], dedos = [];
    if (nu) for (let i = 0; i < 5; i++) { const s = -G.sinal * (0.105 - i * 0.052), r = [0.062, 0.046, 0.043, 0.04, 0.036][i], q = em([0.93, 0.945, 0.92, 0.89, 0.85][i], r + 0.012, s); dedos.push([{ x: q.x, y: q.y, z: q.z, r: r * P }]); }
    const torn = [Object.assign({}, G.d, { r: Math.min(G.pts[48].r * 1.02, 0.155 * P) }), filas[0][1]], tudo = [...filas, ...dedos, nu ? torn : filas[0]];
    const forma = new Path2D(); for (const q of tudo) forma.addPath(cadeia(q));
    const u2 = Math.hypot(up.x, up.y), dirU = u2 > 0.3 ? [up.x / u2, up.y / u2] : null, faixa = (de, ate) => { const p = new Path2D(), o = em(0.5, 0, 0), h = [-dirU[1], dirU[0]], X = P * 2; const q = (s, a) => [o.x + h[0] * s * X + dirU[0] * a * P * u2, o.y + h[1] * s * X + dirU[1] * a * P * u2]; p.moveTo(...q(-1, de)); p.lineTo(...q(1, de)); p.lineTo(...q(1, ate)); p.lineTo(...q(-1, ate)); p.closePath(); return p; };
    // sola: a mesma forma, encostada no chão
    c.fillStyle = css(t.linha); for (const q of tudo) c.fill(cadeia(q, LINHA));
    if (estilo === 'chinelo' && dirU) { const s = tc; const so = filas.map((f) => f.map((q, i) => { const b = em(i === 5 ? 1.0 : discos[i][0], 0.03, (i === 0 ? 0.03 : 0.1) * (f === filas[0] ? -1 : 1)); return { x: b.x, y: b.y, r: 0.035 * P }; })); so.push([so[0][5], so[1][5]], [so[0][0], so[1][0]]); for (const q of so) borda(c, q, s); c.fillStyle = css(s.base); for (const q of so) c.fill(cadeia(q)); }
    c.fillStyle = css(tomSombra(t)); c.fill(forma);
    c.save(); c.clip(forma);
    const miolo = new Path2D(); for (const q of tudo) miolo.addPath(cadeia(q.map((v) => ({ x: v.x - v.r * 0.16, y: v.y - v.r * 0.22, r: v.r * 0.8 }))));
    brilho(c, miolo, css(t.base), 0.09 * P);
    const pt = em(0.72, 0.17, 0); mancha(c, pt.x - 0.03 * P, pt.y, 0.15 * P, 0.09 * P, nu ? t.alta : t.luz, 0.8);
    const peito = em(0.4, 0.3, 0); if (!nu) mancha(c, peito.x, peito.y, 0.16 * P, 0.12 * P, t.funda, 0.35);
    if (dirU && !nu) {
      const claro = estilo === 'tenis' ? tons('#ece8de') : { base: mis(tc.funda, [0, 0, 0], 0.25), linha: tc.linha };
      const al = estilo === 'tenis' ? 0.085 : estilo === 'bota' ? 0.08 : 0.04;
      c.fillStyle = css(longe ? mis(claro.base, [30, 22, 40], longe) : claro.base); c.fill(faixa(-0.2, al)); c.fillStyle = css(tc.linha, 0.8); c.fill(faixa(al, al + 0.014));
      if (estilo === 'tenis') { c.fillStyle = css(R.detCalcado === 'branco' ? mis(claro.base, claro.linha, 0.4) : mis(tc.base, tc.luz, 0.4)); c.fill(faixa(0.036, 0.052)); }
      if (estilo === 'bota') for (let i = 0; i < 9; i++) { const a = em(0.06 + i * 0.12, 0.0, 0); c.fillStyle = css(tc.linha, 0.55); c.fillRect(a.x - 2.5, a.y - 0.06 * P, 5, 0.09 * P); }
    }
    c.restore();
    const lin = (a, b, d, w0, cor) => risco(c, [a.x, a.y], [b.x, b.y], [d.x, d.y], w0, cor), perto = [-1, 1].filter((s) => la.z * s > -0.25), P2 = (...a) => { const q = em(...a); return [q.x, q.y]; };
    if (estilo === 'tenis') {
      const cd = longe ? 'rgba(190,184,176,0.95)' : 'rgba(248,245,236,0.98)';
      fio(c, [-0.13, -0.08, 0, 0.08, 0.13].map((s) => P2(0.76 + 2.4 * s * s, 0.27 - 9 * s * s, s)), 3.4, css(t.linha, 0.7)); // biqueira
      for (const s of perto) { for (const x of [0.32, 0.41]) lin(em(x, 0.09, s * 0.185), em(x + 0.05, 0.19, s * 0.175), em(x + 0.13, 0.27, s * 0.12), 0.034 * P, css(R.detCalcado === 'branco' ? tc.funda : [244, 240, 230], 0.9)); lin(em(0.2, 0.09, s * 0.19), em(0.16, 0.2, s * 0.18), em(0.17, 0.34, s * 0.12), 4.5, css(t.linha, 0.65)); }
      for (const x of [0.46, 0.53, 0.6, 0.67]) { const h = 0.34 - (x - 0.4) * 0.3; lin(em(x - 0.02, h - 0.05, -0.085), em(x + 0.02, h + 0.035, 0), em(x - 0.02, h - 0.05, 0.085), 5, cd); }
      const no = P2(0.42, 0.37, 0); c.lineCap = 'round'; for (const s of [-1, 1]) { const f = P2(0.44, 0.44, s * 0.13), g = P2(0.5, 0.32, s * 0.15), h = P2(0.56, 0.24, s * 0.12); for (const [cor, w0] of [[css(t.linha), 7.5], [cd, 4]]) { c.strokeStyle = cor; c.lineWidth = w0; c.beginPath(); c.moveTo(...no); c.quadraticCurveTo(...f, ...g); c.quadraticCurveTo((g[0] + no[0]) / 2, g[1] + 3, ...no); c.lineTo(...h); c.stroke(); } } // laço
    }
    if (estilo === 'sapato') {
      const cd = css(mis(t.alta, [255, 255, 255], 0.2), 0.85);
      if (R.detCalcado === 'fivela') { // tira com fivela
        const a = P2(0.46, 0.13, -0.17), m = P2(0.5, 0.42, 0), b = P2(0.46, 0.13, 0.17); c.lineCap = 'butt'; for (const [cor, w0] of [[css(t.linha), 0.1 * P + 8], [css(t.luz), 0.1 * P]]) { c.strokeStyle = cor; c.lineWidth = w0; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); c.stroke(); }
        const f = P2(0.48, 0.24, perto.length > 1 ? 0.03 : perto[0] * 0.13), l = 0.062 * P; c.strokeStyle = css(METAL.linha); c.lineWidth = 9; c.strokeRect(f[0] - l, f[1] - l * 0.9, l * 2, l * 1.8); c.strokeStyle = css(METAL.luz); c.lineWidth = 4.5; c.strokeRect(f[0] - l, f[1] - l * 0.9, l * 2, l * 1.8);
      } else if (R.detCalcado === 'mocassim') { fio(c, [-0.12, -0.09, -0.04, 0.04, 0.09, 0.12].map((s) => P2(0.84 - 14 * s * s, 0.2, s)), 3.6, css(t.linha, 0.8)); lin(em(0.5, 0.2, -0.13), em(0.56, 0.36, 0), em(0.5, 0.2, 0.13), 0.075 * P, css(t.luz)); lin(em(0.48, 0.18, -0.13), em(0.53, 0.34, 0), em(0.48, 0.18, 0.13), 3, css(t.linha, 0.8)); }
      else { for (const x of [0.46, 0.54, 0.62]) { const h = 0.33 - (x - 0.4) * 0.3; lin(em(x, h - 0.05, -0.06), em(x + 0.02, h + 0.02, 0), em(x, h - 0.05, 0.06), 4, cd); } lin(em(0.7, 0.08, -0.14), em(0.72, 0.27, 0), em(0.7, 0.08, 0.14), 3.4, css(t.linha, 0.75)); for (const s of perto) lin(em(0.4, 0.3, s * 0.09), em(0.5, 0.12, s * 0.17), em(0.68, 0.1, s * 0.15), 3.4, css(t.linha, 0.6)); }
      if (dirU) { const a = em(0.03, 0.02, 0), b = em(0.3, 0.02, 0); if (Math.hypot(b.x - a.x, b.y - a.y) > 0.12 * P) fio(c, [P2(0.3, 0, 0), P2(0.31, 0.07, 0)], 4, css(tc.linha)); }
    }
    if (nu) {
      for (let i = 0; i < 4 && estilo !== 'chinelo'; i++) { const s = -G.sinal * (0.079 - i * 0.052); lin(em(0.965 - i * 0.02, 0.03, s), em(0.92 - i * 0.02, 0.075, s), em(0.87 - i * 0.02, 0.1, s), 2.6, css(t.linha, 0.7)); }
      for (let i = 0; i < 5; i++) { const s = -G.sinal * (0.105 - i * 0.052), r = [0.062, 0.046, 0.043, 0.04, 0.036][i], q = em([0.955, 0.965, 0.94, 0.91, 0.87][i], r * 1.55 + 0.012, s); c.fillStyle = css(M.C.unhas ? rgb(M.C.unhas) : mis(t.alta, [246, 196, 184], 0.5)); c.strokeStyle = css(t.linha, 0.65); c.lineWidth = 1.8; c.beginPath(); c.ellipse(q.x, q.y, r * 0.38 * P, r * 0.3 * P, 0, 0, TAU); c.fill(); c.stroke(); }
      for (const s of perto) { const a = em(0.21, 0.36, s * 0.13); mancha(c, a.x - 2, a.y - 3, 0.07 * P, 0.07 * P, t.alta, 0.6); lin(em(0.15, 0.33, s * 0.13), em(0.2, 0.28, s * 0.15), em(0.27, 0.33, s * 0.13), 4, css(t.funda, 0.6)); } // osso do tornozelo
    }
    if (estilo === 'chinelo') { // tira em V: sai dos lados do pé e junta entre os dois primeiros dedos
      const dd = em(0.83, 0.155, -G.sinal * 0.052); c.lineCap = 'round';
      for (const [cor, w0] of [[css(tc.linha), 0.062], [css(tc.base), 0.038]]) { c.strokeStyle = cor; c.lineWidth = w0 * P; for (const s of perto) { const f = em(0.47, 0.085, s * 0.155), m = em(0.62, 0.27, s * 0.085); c.beginPath(); c.moveTo(f.x, f.y); c.quadraticCurveTo(m.x, m.y, dd.x, dd.y); c.stroke(); } }
    }
  }
  /** prega em ângulos do corpo; não desenha o que está do outro lado */
  const sulco = (c, em, [a, m, b], w, t, k) => { const p = em(...a), q = em(...m), z = em(...b); if (q.z > 0.02 && (p.z > -0.35 || z.z > -0.35)) prega(c, p, q, z, w, t, k); };
  const aoLongo = (em, fi, s0, s1, n = 14) => Array.from({ length: n + 1 }, (_, i) => em(mix(s0, s1, i / n), fi)).filter((p) => p.z > 0.02);
  const aoRedor = (G, s) => { const l = G.linha(lim(s) * G.comp); return l.fis.map(l.em); };
  function relevoPerna(c, G, T, M) {
    const C = M.C, F = M.F, mg = malhaCadeia(G.pts, G.eixos), em = mg.em, r = G.r, w = Math.max(5, r * 0.07), j = em(0.5, 0), jr = G.pts[24].r;
    if (C.pelos > 0) { const q = noMembro(G.pts); pelos(c, q, 0.57, 0.92, C.pelos, F, 11 + G.sinal); pelos(c, q, 0.3, 0.45, C.pelos * 0.4, F, 5); }
    mancha(c, em(0.7, 0.2)[0], em(0.7, 0.2)[1], r * 0.22, r * 0.7, T.alta, 0.35);
    if (j.z > -0.1) { // joelho: rótula com luz e as duas dobras
      mancha(c, j[0], j[1] + jr * 0.35, jr * 0.95, jr * 0.8, T.sombra, 0.5); mancha(c, j[0] - jr * 0.12, j[1] - jr * 0.12, jr * 0.6, jr * 0.55, T.alta, 0.55);
      if (!M.bebe) { sulco(c, em, [[0.532, -0.85], [0.562, 0], [0.532, 0.8]], w, T, 0.8); sulco(c, em, [[0.475, -0.75], [0.452, -0.1], [0.468, 0.5]], w * 0.8, T, 0.55); risco(c, em(0.5, -0.8), em(0.52, -0.72), em(0.54, -0.5), w * 0.7, css(T.funda, 0.4)); }
    }
    sulco(c, em, [[0.49, 2.2], [0.505, 3.1], [0.49, 4]], w, T, 0.8); sulco(c, em, [[0.52, 2.5], [0.53, 3.1], [0.52, 3.7]], w * 0.8, T, 0.5);
    if (C.tipo === 'forte') for (const s of [-1, 1]) { sulco(c, em, [[0.57, s * 1.5], [0.68, s * 0.95], [0.79, s * 1.5]], w * 1.1, T, 0.8); sulco(c, em, [[0.3, s * 0.9], [0.4, s * 0.45], [0.46, s * 0.75]], w * 1.1, T, 0.7); }
    if (M.bebe) for (const s of [0.32, 0.52, 0.86]) prega(c, em(s, -1.5), em(s + 0.05, 0), em(s, 1.5), 9, T, 0.85);
    else if (C.tipo === 'gordo') { sulco(c, em, [[0.55, -1.2], [0.59, -0.3], [0.565, 0.6]], w, T, 0.6); sulco(c, em, [[0.92, -1.4], [0.95, 0], [0.92, 1.4]], w * 0.9, T, 0.6); }
    if (F.idosa) for (const [s, f, g] of [[0.62, 0.7, 0.4], [0.72, -0.5, -0.8]]) { const l = [em(s, f), em(s + 0.03, g), em(s + 0.06, f), em(s + 0.1, g)]; if (l.every((p) => p.z > 0)) fio(c, l, 2.6, css(mis(T.funda, [70, 84, 130], 0.45), 0.4)); }
  }
  /** costuras, bolsos e dobras da perna da calça, bermuda ou short; m = malha com fi = 0 na frente da perna */
  function detalhesCalca(c, G, q, t, R) {
    const m = malhaCadeia(q, G.eixos), em = m.em, s = G.sinal, comprida = R.baixo === 'calca', det = R.detBaixo, w = Math.max(7, G.r * 0.08), linhaC = det === 'jeans' ? [206, 150, 78] : t.linha, ac = det === 'jeans' ? 0.95 : 0.5, bar = 1 - (0.05 * H) / Math.max(1, m.comp);
    if (det === 'jeans') for (const [a, h] of comprida ? [[0.24, 1.5], [0.48, 0.8]] : [[0.5, 1]]) { const p = em(a, -0.1); if (p.z > 0) mancha(c, p[0], p[1], G.r * 0.62, G.r * h, t.alta, 0.42); } // lavado
    if (det === 'moletom') { const a = aoLongo(em, s * 1.02, 0, 1, 20), b = aoLongo(em, s * 1.36, 0, 1, 20); if (a.length > 3 && b.length > 3) { c.fillStyle = css(mis(t.alta, [250, 248, 240], 0.7), 0.95); tracado(c, [...a, ...b.reverse()], true); c.fill(); } }
    sulco(c, em, [[comprida ? 0.05 : 0.16, -s * 1.2], [comprida ? 0.1 : 0.3, -s * 0.4], [comprida ? 0.085 : 0.26, s * 0.3]], w, t, 0.8); sulco(c, em, [[comprida ? 0.11 : 0.34, -s * 1.2], [comprida ? 0.17 : 0.5, -s * 0.6], [comprida ? 0.16 : 0.48, 0]], w, t, 0.6);
    if (comprida) {
      for (const [a, k] of [[[[0.47, -1.55], [0.505, -0.6], [0.49, 0.35]], 1], [[[0.54, 1.55], [0.56, 0.6], [0.545, -0.3]], 0.85], [[[0.49, Math.PI - 1.2], [0.51, Math.PI], [0.49, Math.PI + 0.9]], 0.9],
        [[[0.89, -1.55], [0.925, -0.5], [0.9, 0.6]], 0.8], [[[0.945, 1.55], [0.96, 0.5], [0.94, -0.4]], 0.75]]) sulco(c, em, a, w, t, k);
    } else { sulco(c, em, [[0.72, -1.2], [0.8, -0.6], [0.93, -0.5]], w, t, 0.7); sulco(c, em, [[0.66, 0.2], [0.8, 0.5], [0.95, 0.4]], w * 0.9, t, 0.6); }
    if (det === 'social' && comprida) { const v = aoLongo(em, 0, 0.06, 0.985, 22); fio(c, v.map((p) => [p[0] - 3, p[1]]), 3, css(t.alta, 0.5)); fio(c, v, 3.4, css(t.funda, 0.75)); }
    if (det !== 'moletom') { fio(c, aoLongo(em, s * 1.3, 0.02, 0.98, 20), 3, css(t.linha, 0.6)); if (det === 'jeans') for (const f of [1.18, 1.42]) fio(c, aoLongo(em, s * f, 0.02, 0.98, 20), 2.6, css(linhaC, 0.85), PONTO); }
    if (det === 'cargo') { // bolso na lateral da coxa
      const [a, b] = comprida ? [0.33, 0.52] : [0.46, 0.82], f0 = s * 0.45, f1 = s * 1.5, lado = (x) => [0, 0.25, 0.5, 0.75, 1].map((k) => em(x, mix(f0, f1, k)));
      if (em((a + b) / 2, s).z > 0.1) { c.lineJoin = 'round'; tracado(c, [...lado(a), ...lado(b).reverse()], true); c.fillStyle = css(mis(t.base, t.luz, 0.5)); c.fill(); c.strokeStyle = css(t.linha); c.lineWidth = 4.5; c.stroke(); const k = a + (b - a) * 0.3; tracado(c, [...lado(a - 0.01), ...lado(k).reverse()], true); c.fillStyle = css(t.luz); c.fill(); c.stroke(); fio(c, lado(k - 0.012), 2.4, css(t.linha, 0.6), PONTO); botao(c, em(k - 0.025, s), 0.018 * H, t, t.funda); prega(c, em(b - 0.02, mix(f0, f1, 0.35)), em(k + 0.05, mix(f0, f1, 0.4)), em(k + 0.01, mix(f0, f1, 0.4)), 5, t, 0.6); }
    }
    if (det === 'moletom' && comprida) canelado(c, m, 0.945, 1, t);
    else { fio(c, aoRedor(m, bar), 3, css(linhaC, ac), PONTO); fio(c, aoRedor(m, bar + (0.014 * H) / Math.max(1, m.comp)), det === 'jeans' ? 3 : 2, css(linhaC, ac * 0.8), PONTO); }
  }
  /** cano da bota: boca, dobra no tornozelo e cadarço ou fivela */
  function detalhesBota(c, q, eixos, t, det) {
    const m = malhaCadeia(q, eixos), em = m.em, r = q[4].r;
    fio(c, aoRedor(m, 0.1), 3.4, css(t.linha, 0.75)); fio(c, aoRedor(m, 0.14), 2.6, css(t.alta, 0.6), PONTO);
    sulco(c, em, [[0.72, -1.2], [0.8, -0.2], [0.75, 0.8]], 8, t, 0.9); sulco(c, em, [[0.86, 1.2], [0.92, 0.2], [0.88, -0.8]], 8, t, 0.8); sulco(c, em, [[0.55, 1.3], [0.62, 0.6], [0.6, 0.1]], 6, t, 0.6);
    if (det === 'fivela') { const a = aoRedor(m, 0.3), b = aoRedor(m, 0.44); tracado(c, [...a, ...b.slice().reverse()], true); c.fillStyle = css(t.luz); c.fill(); c.strokeStyle = css(t.linha); c.lineWidth = 4; c.stroke(); const p = em(0.37, eixos ? 0.9 * (eixos.lado || 1) : 0); if (p.z > 0) { const l = r * 0.24; for (const [cor, w] of [[METAL.linha, 9], [METAL.luz, 4.5]]) { c.strokeStyle = css(cor); c.lineWidth = w; c.strokeRect(p[0] - l, p[1] - l * 0.8, l * 2, l * 1.6); } } }
    else for (let i = 0; i < 5; i++) { const a = em(0.2 + i * 0.15, -0.38), b = em(0.29 + i * 0.15, 0.38), d = em(0.2 + i * 0.15, 0.38), e = em(0.29 + i * 0.15, -0.38); if (em(0.4, 0).z < 0.1) break; for (const [x, y] of [[a, b], [d, e]]) { fio(c, [x, y], 6.5, css(t.linha, 0.8)); fio(c, [x, y], 3.6, 'rgba(240,232,214,0.95)'); } }
    sulco(c, em, [[0.05, Math.PI - 0.3], [0.14, Math.PI], [0.05, Math.PI + 0.3]], 7, t, 0.8);
  }
  function perna(c, G, R, M, longe) {
    const T = longe ? escurece(R.pele, longe) : R.pele, tb = R.tBaixo && (longe ? escurece(R.tBaixo, longe) : R.tBaixo), q = pernaCalca(G, R), nua = R.calcado === 'descalco' || R.calcado === 'chinelo', eixos = Object.assign({ lado: G.sinal }, G.eixos);
    const bota = R.calcado === 'bota';
    if (!nua && !bota) pe(c, G, R, M, longe);
    if (R.baixo !== 'calca' || nua) {
      if (nua) pe(c, G, R, M, longe);
      if (R.baixo !== 'calca') membro(c, G.pts, T, { some: [0.12, 0.3], emenda: true, fimReto: true, fimAberto: true }, () => relevoPerna(c, G, T, M));
      if (!nua && !bota && R.baixo !== 'calca') { // o cano do calçado passa por cima do tornozelo
        const tc = longe ? escurece(R.tCalcado, longe) : R.tCalcado, qb = parte(G.pts, 0.95, 1, (r) => r + 0.018 * H);
        membro(c, qb, tc, { iniReto: true, fimReto: true, linha: 0 });
        cano(c, G, tc, 0.95, 0.018, R.calcado === 'tenis');
      }
    }
    if (q) {
      if (R.baixo !== 'calca') sombraEm(c, cadeia(G.pts, 0, false, true), cadeia(q, 0, false, barraReta(q)), T);
      membro(c, q, tb, { some: [0.12, R.baixo === 'calca' ? 0.3 : 0.6], emenda: true, fimReto: barraReta(q), estampa: R.eBaixo && (() => estampar(c, malhaCadeia(q, G.eixos), R.eBaixo)) }, () => detalhesCalca(c, G, q, tb, R));
    }
    if (bota) calcarBota(c, G, R, M, longe, eixos);
  }
  /** bota inteira: o contorno do cano vai antes do pé, então os dois viram uma silhueta só */
  function calcarBota(c, G, R, M, longe, eixos) {
    const tc = longe ? escurece(R.tCalcado, longe) : R.tCalcado, sobre = R.baixo === 'calca' ? 0.05 : 0.036;
    const qb = parte(G.pts, 0.74, 0.94, (r, s, i) => Math.max(r + sobre * H, G.r * mix(0.7, 0.42, i)));
    borda(c, qb, tc, { iniReto: true });
    pe(c, G, R, M, longe);
    membro(c, qb, tc, { iniReto: true, linha: 0 }, () => detalhesBota(c, qb, eixos, tc, R.detCalcado));
    const a = qb[0], v = direcao2(a, qb[4]), n = [-v[1], v[0]], r = a.r + LINHA / 2;
    c.strokeStyle = css(tc.linha); c.lineWidth = LINHA; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x + n[0] * r, a.y + n[1] * r); c.quadraticCurveTo(a.x + v[0] * r * 0.35, a.y + v[1] * r * 0.35, a.x - n[0] * r, a.y - n[1] * r); c.stroke();
  }
  function cano(c, G, t, alto, mais, meia) { // boca do calçado: linha do cano (e a meia, no tênis)
    const q = parte(G.pts, alto, 1, (r) => r + mais * H), a = q[0], v = direcao2(a, q[4]), n = [-v[1], v[0]], r = a.r;
    if (meia) { const m = parte(G.pts, alto - 0.075, alto + 0.005, (x) => x + 0.014 * H), tm = tons('#ece8de'); membro(c, m, tm, { iniReto: true, fimReto: true }, () => canelado(c, malhaCadeia(m), 0.28, 1, tm)); }
    c.strokeStyle = css(t.linha); c.lineWidth = LINHA; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x + n[0] * r, a.y + n[1] * r); c.quadraticCurveTo(a.x + v[0] * r * 0.35, a.y + v[1] * r * 0.35, a.x - n[0] * r, a.y - n[1] * r); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(a.x + n[0] * r * s, a.y + n[1] * r * s); for (const z of q.slice(1, 25)) c.lineTo(z.x + n[0] * z.r * s, z.y + n[1] * z.r * s); c.stroke(); }
  }
  /** cós, braguilha e bolsos da calça, no quadril (a blusa por fora cobre a parte de cima) */
  function detalhesQuadril(c, M, R, dob) {
    if (dob > 0.4) return;
    const t = R.tBaixo, o = { folga: 0.02 }, em = (v, fi) => M.pele(M.corte(v, o), fi), det = R.detBaixo, lc = det === 'jeans' ? [206, 150, 78] : t.linha, ve = (l) => l.filter((p) => p.z > 0.05), W = 8;
    const liga = (a, b, m) => Array.from({ length: 9 }, (_, i) => { const k = i / 8, u = 1 - k; return em(u * u * a[0] + 2 * u * k * m[0] + k * k * b[0], u * u * a[1] + 2 * u * k * m[1] + k * k * b[1]); });
    if (det !== 'moletom') { fio(c, ve(liga([1, 0], [1.22, 0], [1.1, 0.01])), 3.4, css(t.linha, 0.75)); fio(c, ve(liga([1, 0.2], [1.19, 0.02], [1.17, 0.22])), 2.8, css(lc, 0.8), PONTO); }
    else for (const s of [-1, 1]) { const l = ve(liga([1.02, s * 0.08], [1.15, s * 0.14], [1.1, s * 0.05])); fio(c, l, 7.5, css(t.linha)); fio(c, l, 4.2, 'rgba(244,240,228,1)'); }
    for (const s of [-1, 1]) {
      const l = liga([1.0, s * 0.62], [1.15, s * 1.35], [1.13, s * 0.7]); fio(c, ve(l), 4.2, css(t.linha, 0.85)); fio(c, ve(liga([1.0, s * 0.54], [1.17, s * 1.35], [1.15, s * 0.62])), 2.6, css(lc, 0.75), PONTO);
      const b = [em(1.07, s * 2.1), em(1.07, s * 2.8), em(1.17, s * 2.75), em(1.19, s * 2.45), em(1.17, s * 2.1)]; if (b.every((p) => p.z > 0.02)) { tracado(c, b, true); c.strokeStyle = css(t.linha, 0.75); c.lineWidth = 3.6; c.stroke(); }
      const p = [em(1.21, s * 0.12), em(1.185, s * 0.4), em(1.18, s * 0.72)]; if (p.every((x) => x.z > 0.05)) prega(c, ...p, W, t, 0.85); const z = [em(1.24, s * 0.16), em(1.235, s * 0.4), em(1.24, s * 0.62)]; if (z.every((x) => x.z > 0.05)) prega(c, ...z, W * 0.9, t, 0.6);
    }
  }
  /** cinto com fivela e passadores, em volta da altura v */
  function cinto(c, M, R, v, tc, passa) {
    const o = { folga: 0.034 }, h = (0.062 * H) / M.Lt, a = M.corte(v - h, o), b = M.corte(v + h, o), sag = (p, co) => [p[0] + co.t[0] * 0.05 * H * Math.max(0, p.z), p[1] + co.t[1] * 0.05 * H * Math.max(0, p.z)], A = M.volta(a, 14).map((f) => sag(M.pele(a, f), a)), B = M.volta(b, 14).map((f) => sag(M.pele(b, f), b));
    c.lineJoin = 'round'; tracado(c, [...A, ...B.slice().reverse()], true); c.strokeStyle = css(tc.linha); c.lineWidth = LINHA * 2; c.stroke(); c.fillStyle = css(tc.base); c.fill();
    const m = A.map((p, i) => [mix(p[0], B[i][0], 0.24), mix(p[1], B[i][1], 0.24)]), n = A.map((p, i) => [mix(p[0], B[i][0], 0.78), mix(p[1], B[i][1], 0.78)]); fio(c, m, 5, css(tc.alta, 0.5)); fio(c, n, 2.4, css(tc.alta, 0.6), PONTO);
    const no = (fi) => { const p = M.pele(a, fi), q = M.pele(b, fi); return [sag(p, a), sag(q, b), Math.min(p.z, q.z)]; };
    if (passa) for (const fi of [-2.2, -1.25, -0.55, 0.55, 1.25, 2.2]) { const [p, q, z] = no(fi); if (z > 0.1) { fio(c, [p, q], 15, css(passa.linha)); fio(c, [p, q], 8.5, css(passa.base)); } }
    const [p, q, z] = no(0); if (z > 0.12) { const l = 0.085 * H * z, x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, g = 0.066 * H; for (const [cor, w] of [[METAL.linha, 13], [METAL.base, 7], [METAL.alta, 2]]) { c.strokeStyle = css(cor); c.lineWidth = w; c.strokeRect(x - l, y - g, 2 * l, 2 * g); } fio(c, [[x - l * 0.2, y], [x + l, y]], 6, css(METAL.luz)); for (const k of [1.9, 2.6]) { const f = no(0.17 * k); if (f[2] > 0.1) { c.fillStyle = css(tc.linha); c.beginPath(); c.arc((f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2, 3.6, 0, TAU); c.fill(); } } }
  }

  // ------------------------------------------------------------ saia
  function saia(c, M, G, t, o) {
    const de = M.corte(o.de, { folga: o.folga }), qd = M.corte(1.16, { folga: o.folga + 0.03 }), dob = Math.max(G[0].dobra, G[1].dobra), k = lim(dob * 1.6), pts = [];
    for (const q of [de, ...[0.8, 0.87, 0.94, 1, 1.05, 1.1].filter((v) => v > o.de).map((v) => M.corte(v, { folga: o.folga + 0.02 * lim((v - o.de) * 4) })), qd]) for (const s of [-1, 1]) pts.push(M.lado(q, s));
    const bar = G.map((g) => { const s = lim(o.ate * mix(1, Math.min(1, 0.5 / o.ate), k), 0.1, 0.95), p = parte(g.pts, 0, s, (r) => r), z = p[p.length - 1], v = direcao2(p[p.length - 3], z); return { z, v, n: [v[1], -v[0]] }; });
    const cen = { x: (bar[0].z.x + bar[1].z.x) / 2, y: (bar[0].z.y + bar[1].z.y) / 2 }, abre = o.roda;
    for (const b of bar) for (const s of [-1, 1]) pts.push([b.z.x + b.n[0] * s * (b.z.r + 0.06 * H), b.z.y + b.n[1] * s * (b.z.r + 0.06 * H)]);
    if (k < 1) for (const s of [-1, 1]) { const w = (s > 0 ? qd.dir : qd.esq) * mix(abre, 0.5, k), y = Math.max(bar[0].z.y, bar[1].z.y); pts.push([cen.x + s * w, mix(y, cen.y, k)]); pts.push([cen.x + s * w * 0.5, mix(y, cen.y, k) + 0.05 * H * (1 - k)]); }
    const cx = casco(pts), p = arredonda(cx, 0.09 * H), xs = cx.map((q) => q[0]), ys = cx.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const g of G) sombraEm(c, cadeia(g.pts, 0, false, true), p, o.pele);
    c.lineJoin = 'round'; c.strokeStyle = css(t.linha); c.lineWidth = LINHA * 2; c.stroke(p);
    c.fillStyle = css(tomSombra(t)); c.fill(p); o.guarda(p);
    c.save(); c.clip(p);
    const mio = new Path2D(), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; cx.forEach(([x, y], i) => { const q = [mx + (x - mx) * 0.84, y < my ? y - 60 : my + (y - my) * 0.93]; if (i) mio.lineTo(...q); else mio.moveTo(...q); }); mio.closePath();
    const W = x1 - x0; brilho(c, mio, css(t.base), W * 0.1, -W * 0.04, -4);
    mancha(c, mx - W * 0.2, my, W * 0.22, (y1 - y0) * 0.4, t.luz, 0.7);
    const corta = (y) => { let a = Infinity, b = -Infinity; cx.forEach((p, i) => { const q = cx[(i + 1) % cx.length]; if ((p[1] <= y) !== (q[1] <= y)) { const x = p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); } }); return a < b ? [a, b] : [mx - 1, mx + 1]; };
    const alt = y1 - y0, frz = Math.max(-0.05, M.frente.z), f0 = Math.atan2(M.frente.x, M.frente.z), fis = Array.from({ length: 13 }, (_, i) => -Math.PI / 2 + (i / 12) * Math.PI);
    const linha = (s) => { const y = y0 + lim(s / Math.max(1, alt), 0.004, 0.996) * alt, [a, b] = corta(y); return { ang: 0, fis, em: (fi) => Object.assign([mix(a, b, (Math.sin(fi) + 1) / 2), y + 0.045 * H * Math.cos(fi)], { z: Math.cos(fi) }) }; }, G2 = { comp: alt, R: W / 2.4, linha }, em = (s, fi) => linha(s * alt).em(fi);
    if (o.estampa) { estampar(c, G2, o.estampa); sombraBorda(c, { p, x0, y0, x1, y1 }, css(t.funda, 0.5), W * 0.1, -W * 0.05, -6); }
    if (k < 0.6) { // pregas: da cintura para a barra
      const reto = o.det === 'pregas', l = reto ? [-1.2, -0.82, -0.48, -0.16, 0.16, 0.48, 0.82, 1.2] : [-1.05, -0.55, -0.1, 0.35, 0.8], fim = o.det === 'babado' ? 0.8 : 1;
      l.forEach((f, i) => { const s = reto ? 0.16 : [0.45, 0.62, 0.36, 0.56, 0.42][i]; prega(c, em(fim, f), em(mix(s, fim, 0.5), f * 0.97 + 0.03), em(s, f * 0.9), reto ? 9 : 11, t, reto ? 1 : 0.9); });
      if (!reto) for (const [f, s] of [[-0.75, 0.3], [0.1, 0.22], [0.55, 0.32]]) prega(c, em(0.02, f), em(s * 0.5, f + 0.03), em(s, f * 1.05), 7, t, 0.65); // franzido na cintura
      if (o.det === 'babado') { fio(c, fis.map((f) => em(0.8, f)), 5, css(t.linha, 0.85)); for (let i = 0; i < 11; i++) { const f = mix(-1.35, 1.35, i / 10); prega(c, em(0.81, f), em(0.88, f + 0.02), em(0.97, f + (i % 2 ? 0.05 : -0.04)), 8, t, 0.9); } }
      if (o.det === 'botoes' && frz > 0.05) { for (const d of [-0.07, 0.07]) fio(c, Array.from({ length: 9 }, (_, i) => em(0.04 + i * 0.115, f0 + d)), 3, css(t.linha, 0.6)); for (let i = 0; i < 6; i++) botao(c, em(0.18 + i * 0.14, f0), 0.021 * H, t); }
      if (o.det === 'bolsos') for (const s of [-1, 1]) { const q = [em(0.2, f0 + s * 0.42), em(0.36, f0 + s * 0.5), em(0.37, f0 + s * 1)]; if (Math.abs(f0 + s * 0.7) < 1.4) { risco(c, ...q, 5, css(t.linha, 0.9)); fio(c, q.map((p) => [p[0], p[1] + 9]), 2.4, css(t.linha, 0.55), PONTO); } }
    }
    if (k < 0.4) { fio(c, fis.map((f) => em(0.955, f)), 2.8, css(t.linha, 0.6), PONTO); fio(c, fis.map((f) => em(0.935, f)), 2.4, css(t.alta, 0.4), PONTO); }
    c.restore();
  }

  // ------------------------------------------------------------ cabeça
  function medidasCabeca(F, k) {
    const novo = !!F.queixoTipo, cr = (F.cranio || (F.infantil ? 104 : 100)) * (F.testaAlt || 1), meio = { redondo: 2, pontudo: 6, quadrado: 2, furo: -1, recuado: -4, duplo: 0, saliente: 5 }[F.queixoTipo] || 2;
    const sobe = novo ? -Math.max(0, F.queixo - 108) * 0.7 + Math.max(0, 100 - F.queixo) * 0.85 : 0, esc = H / (1.2 * (cr + F.queixo + meio));
    return { novo, cr, meio, sobe, esc, pesc: F.pesc * 1.2 * esc, q: F.queixo + (k.mand_abre || 0) * 26 - (k.cab_incl || 0) * 14 };
  }
  const metadeCab = (F) => ((F.larg + 88) / 2) * 1.2; // P de perfil.js, já na escala do rosto
  function cabeca(c, F, k, D, passo) {
    c.save(); c.translate(D.topo[0], D.topo[1]); c.rotate(D.ang); c.scale(D.m.esc, D.m.esc); c.translate(D.vista === 'perfil' ? D.lado * 0.2 * metadeCab(F) : 0, 1.2 * (6 + D.m.cr - D.m.sobe));
    if (passo === 'frente' && F.penteado === 'longo' && D.vista !== 'perfil') { // o cabelo de trás sai junto com o rosto: recorta a frente do pescoço
      const W = F.larg, x = W - 19, q = D.m.q, a = (k.cab_tomba || 0) * 0.32, yx = mix(q * 0.98, q * 0.74, lim((x - W * 0.32) / (W * 0.48))) + 7, p = new Path2D(), tq = D.vista === 'tres_quartos', sx = tq ? D.lado : 1;
      const g = tq ? [[-W * 0.4, q * 0.9], [-W * 0.12, q * 1.0], [W * 0.2, q + 9], [W * 0.62, q + 6], [W * 1.02, q * 0.72], [W * 0.98, 260], [-W * 0.3, 260]] : [[-x, yx], [-W * 0.32, q + 8], [0, q + 11], [W * 0.32, q + 8], [x, yx], [x - 4, 260], [-x + 4, 260]];
      p.rect(-900, -900, 1800, 1800);
      g.forEach(([X, Y], i) => { X *= sx; const y = Y + D.m.sobe - 112, r = [X * Math.cos(a) - y * Math.sin(a), X * Math.sin(a) + y * Math.cos(a) + 106].map((v) => v * 1.2); if (i) p.lineTo(...r); else p.moveTo(...r); }); p.closePath();
      c.clip(p, 'evenodd');
    }
    if (D.costas) nuca(c, F, D.m); else Rosto.desenhar(c, k, Object.assign({}, F, { semTronco: true }), { vista: D.vista, lado: D.lado });
    c.restore();
  }

  /** cabeça vista de trás, nas unidades do rosto (dentro da transformação de cabeca) */
  function nuca(c, F, m) {
    const topo = -(6 + m.cr - m.sobe) * 1.2, base = m.q * 1.2 * 0.92, alt = base - topo, rx = metadeCab(F) * 0.9, cy = topo + alt * 0.48, pele = tonsPele(rgb(F.pele)), cab = tons(F.cabelo || '#33211a'), careca = /careca/.test(F.penteado || ''), curto = /raspado|degrade/.test(F.penteado || ''), comprido = /longo|chanel|trancas|rabo/.test(F.penteado || '');
    const oval = (x, y, a, b, t, cor) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fillStyle = css(cor || t.base); c.fill(); c.strokeStyle = css(t.linha); c.lineWidth = 7; c.stroke(); };
    for (const s of [-1, 1]) oval(s * rx * 0.99, cy + alt * 0.06, rx * 0.15, alt * 0.1, pele);
    oval(0, cy, rx, alt * 0.48, pele);
    if (careca) return;
    c.save(); c.beginPath(); c.ellipse(0, cy, rx * 1.04, alt * 0.5, 0, 0, TAU); c.clip();
    c.fillStyle = css(cab.base, curto ? 0.85 : 1); c.beginPath(); c.ellipse(0, topo + alt * 0.2, rx * 1.5, alt * (comprido ? 0.95 : 0.6), 0, 0, TAU); c.fill(); c.restore();
    c.strokeStyle = css(cab.linha); c.lineWidth = 7; c.beginPath(); c.ellipse(0, cy, rx * 1.02, alt * 0.49, 0, Math.PI, TAU); c.stroke();
    if (comprido) oval(0, base + alt * 0.04, rx * (/longo/.test(F.penteado) ? 0.8 : 0.3), alt * 0.24, cab);
    if (!curto) for (const s of [-0.45, 0, 0.45]) risco(c, [s * rx * 0.3, topo + alt * 0.1], [s * rx * 1.3, cy - alt * 0.05], [s * rx, cy + alt * 0.22], 9, css(cab.funda, 0.5));
  }

  // ------------------------------------------------------------ acessórios do corpo
  /** caixa com volume presa ao corpo: centro, três eixos (largura e, altura d, espessura n) e meias medidas */
  function caixa(c, ce, e, d, n, w, h, g, t, raio, extra) {
    const p = (x, y, z) => { const q = soma(soma(soma(ce, e, x * w), d, y * h), n, z * g); return [q.x, q.y]; }, pts = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push(p(x * (z > 0 ? 0.9 : 1), y * (z > 0 ? 0.92 : 1), z));
    const cc = casco(pts), xs = cc.map((q) => q[0]), ys = cc.map((q) => q[1]), f = { p: arredonda(cc, raio), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    c.lineJoin = 'round'; c.strokeStyle = css(t.linha); c.lineWidth = LINHA * 2; c.stroke(f.p); c.fillStyle = css(t.base); c.fill(f.p); c.save(); c.clip(f.p); mancha(c, f.x0 + (f.x1 - f.x0) * 0.3, f.y0 + (f.y1 - f.y0) * 0.25, (f.x1 - f.x0) * 0.6 + 10, (f.y1 - f.y0) * 0.5 + 10, t.alta, 0.45); sombraBorda(c, f, css(t.funda, 0.6), 0.06 * H, -0.03 * H, -0.03 * H); if (extra) extra(p, f); c.restore();
  }
  function mochila(c, M, t) {
    const co = M.corte(0.42), n = P3(-co.f.x, -co.f.y, -co.f.z), g = 0.2 * H, ce = soma(co.p, n, co.tr + g * 0.9), w = lim(M.A(0.2) * 0.82, 0.3, 0.72) * H, h = lim(M.Lt * 0.42, 0.42 * H, 0.86 * H), d = P3(-M.sobe.x, -M.sobe.y, -M.sobe.z);
    { const a = soma(soma(ce, d, -h * 0.98), co.L, -0.13 * H), b = soma(soma(ce, d, -h * 0.98), co.L, 0.13 * H), m = soma(ce, d, -h * 1.36); for (const [cor, l] of [[t.linha, 26], [t.base, 13]]) { c.strokeStyle = css(cor); c.lineWidth = l; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(m.x, m.y, b.x, b.y); c.stroke(); } }
    caixa(c, ce, co.L, d, n, w, h, g, t, 0.12 * H, (p) => {
      fio(c, [p(-1.1, -0.55, 0.2), p(1.1, -0.55, 0.2)], 4, css(t.linha, 0.8)); fio(c, [p(0, -0.55, -1.2), p(0, -0.55, 1.2)], 4.5, css(t.linha, 0.85)); fio(c, [p(0, -0.52, -1.2), p(0, -0.52, 1.2)], 5, css(PRATA.luz), [5, 4]);
      const b = [p(0, 0.05, 0.25), p(0, 0.05, 1.2), p(0, 0.8, 1.2), p(0, 0.8, 0.25)]; tracado(c, b, true); c.strokeStyle = css(t.linha, 0.85); c.lineWidth = 4.5; c.stroke(); fio(c, [p(0, 0.2, 0.25), p(0, 0.2, 1.2)], 3, css(t.alta, 0.6), PONTO);
      if (n.z > 0.3) { tracado(c, [p(-0.7, 0.02, 1), p(0.7, 0.02, 1), p(0.7, 0.8, 1), p(-0.7, 0.8, 1)], true); c.stroke(); }
    });
  }
  /** alça ou tira deitada no tronco. pts = [altura v, ângulo fi]; recorta em forma */
  function fita(c, M, o, forma, pts, larg, t, ponto = true) {
    const l = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 8; j++) { const k = j / 8; l.push([mix(pts[i][0], pts[i + 1][0], k), mix(pts[i][1], pts[i + 1][1], k)]); } l.push(pts[pts.length - 1]);
    const g = Object.assign({}, o, { folga: (o.folga || 0) + 0.01 }), trechos = [[]]; for (const [v, fi] of l) { const p = M.pele(M.corte(v, g), fi); if (p.z > -0.12) trechos[trechos.length - 1].push(p); else if (trechos[trechos.length - 1].length) trechos.push([]); }
    for (const fo of forma) { c.save(); c.clip(fo); for (const q of trechos) { if (q.length < 2) continue; const s = new Path2D(); c.save(); c.lineCap = 'butt'; c.lineJoin = 'round'; c.shadowColor = 'rgba(20,14,20,0.4)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.strokeStyle = css(t.linha); c.lineWidth = larg + 11; tracado(c, q); c.stroke(); c.restore(); fio(c, q, larg, css(t.base)); if (ponto) for (const d of [-0.32, 0.32]) fio(c, q.map((p) => [p[0] + larg * d, p[1]]), 2.4, css(t.alta, 0.65), PONTO); }
    c.restore(); }
  }
  const ALCAS = (s) => [[-0.08, s * 0.5], [0.12, s * 0.5], [0.3, s * 0.62], [0.46, s * 0.95], [0.55, s * 1.5], [0.58, s * 2]];
  const TIRACOLO = [[[-0.08, 0.75], [0.15, 0.5], [0.45, 0.05], [0.75, -0.55], [0.97, -1.02], [1.12, -1.12]], [[-0.08, 0.75], [0.1, 1.9], [0.35, 2.9], [0.7, 4], [0.97, 4.9], [1.12, 5.1]]];
  function bolsa(c, M, o, t) { // no quadril direito, um pouco para a frente
    const fi = -1.12, co = M.corte(1.06, o), s = Math.sin(fi), k = Math.cos(fi), n = unit(P3(co.L.x * s + co.f.x * k, co.L.y * s + co.f.y * k, co.L.z * s + co.f.z * k), co.L), d = P3(-M.sobe.x, -M.sobe.y, -M.sobe.z), e = unit(cruz(d, n), co.f), p = M.pele(co, fi), g = 0.1 * H, w = lim(M.C.quadril * 0.24, 0.17, 0.32) * H, h = w * 0.82, z = co.L.z * co.a * s + co.f.z * co.fr * k, ce = soma(P3(p[0], p[1], z), n, g * 0.8);
    caixa(c, ce, e, d, n, w, h, g, t, 0.07 * H, (q) => {
      if (n.z < 0.12) { fio(c, [q(0, -0.2, -1.1), q(0, -0.2, 1.1)], 4, css(t.linha, 0.8)); return; }
      const a = [q(-1.1, -1.1, 1), q(1.1, -1.1, 1), q(0.98, 0.1, 1), q(0.5, 0.32, 1), q(-0.5, 0.32, 1), q(-0.98, 0.1, 1)]; c.save(); c.shadowColor = 'rgba(20,14,20,0.5)'; c.shadowBlur = 9; c.shadowOffsetY = 5; c.fillStyle = css(mis(t.base, t.luz, 0.6)); tracado(c, a, true); c.fill(); c.restore(); c.strokeStyle = css(t.linha); c.lineWidth = 4.5; c.stroke();
      fio(c, [q(-0.86, 0, 1), q(-0.45, 0.2, 1), q(0.45, 0.2, 1), q(0.86, 0, 1)], 2.6, css(t.alta, 0.7), PONTO); const f = q(0, 0.3, 1), l = 0.036 * H; c.fillStyle = css(METAL.linha); c.fillRect(f[0] - l * n.z - 4, f[1] - l - 4, 2 * l * n.z + 8, 2 * l + 8); c.fillStyle = css(METAL.luz); c.fillRect(f[0] - l * n.z, f[1] - l, 2 * l * n.z, 2 * l);
    });
  }
  function colar(c, M, R, pecas, an, alto, semente) {
    const longo = semente % 2, g = aro(M, { v: alto * 0.55, a: an * 1.14, f: an * 1.02, desce: (fi) => { const q = Math.cos(fi); return q > 0 ? (longo ? 0.36 : 0.23) * (M.jovem ? 0.7 : 1) * Math.pow(q, 1.4) : 0.02 * q * q; } }, pecas.folga), t = R.tAcessorio, v = g.volta(26).map((fi) => g.em(fi, 0.01));
    if (semente % 3 === 0) { fio(c, v.map((p) => [p[0] + 2, p[1] + 5]), 13, 'rgba(20,14,20,0.25)'); const m = []; let falta = 0; for (let i = 1; i < v.length; i++) { const a = v[i - 1], b = v[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = falta; while (d < l) { m.push([mix(a[0], b[0], d / l), mix(a[1], b[1], d / l)]); d += 0.045 * H; } falta = d - l; } for (const p of m) { c.fillStyle = css(t.linha); c.beginPath(); c.arc(p[0], p[1], 0.027 * H, 0, TAU); c.fill(); c.fillStyle = css(t.base); c.beginPath(); c.arc(p[0], p[1], 0.019 * H, 0, TAU); c.fill(); c.fillStyle = css(t.alta); c.beginPath(); c.arc(p[0] - 2, p[1] - 2.5, 0.007 * H, 0, TAU); c.fill(); } return; }
    fio(c, v, 7, css(METAL.linha)); fio(c, v, 3.6, css(METAL.luz), [7, 3]); const p = g.em(0, 0.05); if (p.z > 0.05) { const r = 0.045 * H; c.fillStyle = css(METAL.linha); c.beginPath(); c.arc(p[0], p[1], r + 4, 0, TAU); c.fill(); c.fillStyle = css(METAL.base); c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); c.fillStyle = css(t.base); c.beginPath(); c.arc(p[0], p[1], r * 0.55, 0, TAU); c.fill(); }
  }
  function gravata(c, M, o, t) {
    const em = (v, fi) => M.pele(M.corte(v, Object.assign({}, o, { folga: o.folga + 0.012 })), fi), vs = Array.from({ length: 9 }, (_, i) => mix(0.05, 0.74, i / 8)), l = (s) => vs.map((v, i) => em(v, s * mix(0.07, 0.17, i / 8))); if (em(0.3, 0).z < 0.1) return;
    const pt = [...l(-1), em(0.84, 0), ...l(1).reverse()]; c.save(); c.lineJoin = 'round'; tracado(c, pt, true); c.strokeStyle = css(t.linha); c.lineWidth = 9; c.stroke(); c.fillStyle = css(t.base); c.fill(); c.clip(); for (let i = 0; i < 9; i++) fio(c, [em(0.08 + i * 0.09, -0.22), em(0.14 + i * 0.09, 0.22)], 9, css(t.alta, 0.6)); c.restore();
    const n = [em(-0.02, -0.13), em(-0.02, 0.13), em(0.065, 0.075), em(0.065, -0.075)]; tracado(c, n, true); c.strokeStyle = css(t.linha); c.lineWidth = 9; c.lineJoin = 'round'; c.stroke(); c.fillStyle = css(t.luz); c.fill();
  }
  function babador(c, M, o, t) {
    const g = Object.assign({}, o, { folga: o.folga + 0.012 }), em = (k) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return M.pele(M.corte(0.2 + 0.25 * k * Math.sin(a), g), 0.7 * k * Math.cos(a)); }).filter((p) => p.z > -0.05), a = em(1), b = em(0.84); if (a.length < 6) return;
    const cl = tons('#f2ece0'); c.lineJoin = 'round'; tracado(c, a, true); c.strokeStyle = css(t.linha); c.lineWidth = LINHA * 2; c.stroke(); c.fillStyle = css(t.base); c.fill(); if (b.length > 5) { tracado(c, b, true); c.fillStyle = css(cl.base); c.fill(); fio(c, b, 2.6, css(t.linha, 0.5), PONTO); }
    figura(c, M, Object.assign({}, g, {}), { t, figura: 'coracao' }, 0);
  }
  const ehLiso = (e) => !e || !e.tipo || e.tipo === 'lisa';

  // ------------------------------------------------------------ tudo junto
  const GOLAS = { camiseta: [1.22, 0.1, 1.5], camisa: [1.12, 0.05, 1], regata: [1.45, 0.34, 2], vestido: [1.4, 0.24, 1.6], casaco: [1.3, 0.06, 1] };
  /** cor da estampa que não some em cima do tecido */
  const contraste = (e, base) => { const cor = rgb(/^#[0-9a-f]{6}$/i.test(e.cor || '') ? e.cor : '#f0e8d8'), dif = Math.abs(cor[0] - base[0]) * 0.3 + Math.abs(cor[1] - base[1]) * 0.59 + Math.abs(cor[2] - base[2]) * 0.11, luz = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11, q = dif > 36 ? cor : luz > 120 ? mis(cor, [34, 40, 62], 0.75) : mis(cor, [244, 236, 220], 0.75); return Object.assign({}, e, { t: tons('#' + q.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')) }); };
  function desenhar(c, ficha, juntas, opcoes) {
    const o = opcoes || {}, vista = GIRO[o.vista] === undefined ? 'frente' : o.vista, F = lerFicha(ficha), C = F.corpo, J = completa(juntas, F, vista), k = Object.assign({}, o.canais), ordem = [];
    const M = modelo(J, F, vista), r0 = C.roupa || {}, cor = (v, d) => tons(/^#[0-9a-f]{6}$/i.test(v || '') ? v : d), ac = C.acessorios || [];
    let pl = mis(rgb(F.pele), [226, 221, 214], 0.62 * lim(+k.palidez || 0)); pl = mis(pl, [214, 84, 66], 0.14 * lim(+k.rubor || 0));
    const R = { cima: GOLAS[r0.cima] ? r0.cima : 'camiseta', baixo: r0.cima === 'vestido' ? null : r0.baixo || 'calca', calcado: r0.calcado || 'tenis', pele: tonsPele(pl), tCima: cor(r0.corCima, F.roupa || '#35608c'), tBaixo: cor(r0.corBaixo, '#3a3a40'), tCalcado: cor(r0.corCalcado, '#2a2224'), detBaixo: r0.detalheBaixo || 'simples', detCalcado: r0.detalheCalcado || 'cadarco', fecho: r0.fecho || 'aberto', tAcessorio: cor(C.corAcessorio, '#a83c34') };
    if (R.cima === 'vestido') R.tBaixo = R.tCima;
    R.tManga = R.tCima;
    const e1 = ehLiso(r0.estampa) ? null : contraste(r0.estampa, R.tCima.base), corrida = e1 && !['desenho', 'faixa', 'raglan'].includes(e1.tipo) ? e1 : null;
    R.eCima = e1; R.eManga = corrida; R.eBaixo = ehLiso(r0.estampaBaixo) || !R.baixo ? null : contraste(r0.estampaBaixo, R.tBaixo.base); if (e1 && e1.tipo === 'raglan') R.tManga = e1.t;
    R.dentro = !!r0.porDentro && !!R.baixo && ['camisa', 'camiseta', 'regata'].includes(R.cima);

    // cabeça: topo do crânio e inclinação vêm das juntas; o tamanho é sempre o mesmo
    const m = medidasCabeca(F, k), eixoCab = unit(sub(J.fim_Head, J.Head), unit(sub(J.fim_Head, M.N), M.sobe)), plano = Math.hypot(eixoCab.x, eixoCab.y), dc = plano > 0.15 ? [eixoCab.x / plano, eixoCab.y / plano] : [0, -1];
    const lado = M.frente.x < -0.1 ? -1 : 1, deLado = vista !== 'frente' && !!pega('Perfil', './perfil.js'), cenCab = [J.fim_Head.x - eixoCab.x * H * 0.5, J.fim_Head.y - eixoCab.y * H * 0.5];
    const D = { m, topo: [cenCab[0] + dc[0] * H * 0.5, cenCab[1] + dc[1] * H * 0.5], ang: Math.atan2(dc[0], -dc[1]), vista: deLado ? vista : 'frente', lado, costas: M.frente.z < -0.4 && M.sobe.y < -0.4 };
    if (!deLado) k.cab_giro = lim((+k.cab_giro || 0) + (vista === 'frente' ? 0 : vista === 'perfil' ? 1 : 0.62) * lado, -1, 1);
    k.cab_incl = lim((+k.cab_incl || 0) - (Math.abs(eixoCab.z) > 0.25 && vista !== 'perfil' ? eixoCab.z * 0.8 : 0), -1, 1);

    const pernas = ['Right', 'Left'].map((l) => montaPerna(J, M, l)), bracos = ['Right', 'Left'].map((l) => montaBraco(J, M, l)), nome = (l) => (l === 'Left' ? 'E' : 'D');
    const zt = (M.N.z + M.Q.z) / 2, mao = (b) => o['mao' + nome(b.l)] || b.mao.mao || 'relaxada';
    for (const b of bracos) { b.z = (J[b.l + 'Arm'].z + b.cot.z + b.mao.z) / 3 - zt; b.atras = b.z < -0.13 * H; b.rosto = !b.atras && b.mao.y < M.N.y - 0.1 * H && b.mao.z > J.Head.z; }
    const longeB = (b) => lim(-(J[b.l + 'Arm'].z - M.N.z) / H, 0, 1) * 0.3, longeP = (g) => lim(-(g.a.z - M.Q.z) / H, 0, 1) * 0.42;
    pernas.sort((a, b) => a.a.z + a.b.z + a.d.z - (b.a.z + b.b.z + b.d.z));
    bracos.sort((a, b) => a.z - b.z);
    const ombros = {}; for (const b of bracos) ombros[b.l] = { x: b.ombro.x, y: b.ombro.y, r: b.r };
    const costas = M.frente.z < -0.2, bolsaAntes = M.Lo.z > 0.3;

    // 1. o que fica atrás de tudo
    if (ac.includes('mochila') && !costas) mochila(c, M, R.tAcessorio);
    if (F.penteado === 'longo') { cabeca(c, F, k, D, 'tras'); ordem.push('cabeloTras'); }
    for (const b of bracos) if (b.atras) { braco(c, b, R, M, { mao: mao(b), longe: longeB(b) }); ordem.push('braco' + nome(b.l)); }

    // 2. pernas, quadril e saia (sentado de frente, com o joelho apontando para quem vê, vêm depois do tronco)
    let deBaixo = null; const guarda = (p) => { deBaixo = p; }, dobra = lim(Math.max(pernas[0].dobra, pernas[1].dobra) * 1.5);
    const grupoPernas = () => {
      for (const g of pernas) anelPerna(c, g, R);
      const tq = R.baixo && R.baixo !== 'saia' ? R.tBaixo : R.cima === 'vestido' ? R.tCima : R.pele, oq = { de: 0.94, ate: mix(M.bebe ? 1.13 : 1.24, 1.08, lim(Math.max(pernas[0].dobra, pernas[1].dobra))), folga: 0.016, barra: 0.03 };
      const f = arredonda(contornoTronco(M, oq), 0.1 * H);
      c.lineJoin = 'round'; c.strokeStyle = css(tq.linha); c.lineWidth = LINHA * 2; c.stroke(f); c.fillStyle = css(tq.base); c.fill(f); ordem.push('quadril');
      if (R.eBaixo && R.baixo !== 'saia') { c.save(); c.clip(f); estampar(c, malhaTronco(M, oq), R.eBaixo); c.restore(); }
      deBaixo = new Path2D(); deBaixo.addPath(f); for (const g of pernas) { const q = pernaCalca(g, R); if (q) deBaixo.addPath(cadeia(q, 0, false, barraReta(q))); }
      for (const g of pernas) { perna(c, g, R, M, longeP(g)); ordem.push('perna' + nome(g.l)); }
      if (R.baixo && R.baixo !== 'saia') { c.save(); c.clip(deBaixo); detalhesQuadril(c, M, R, dobra); c.restore(); }
      const idoso = F.idosa || F.idade === 'idoso' || F.idade === 'maduro';
      if (R.baixo === 'saia') { saia(c, M, pernas, R.tBaixo, { de: 0.8, ate: idoso ? 0.66 : M.jovem ? 0.4 : 0.44, folga: 0.03, roda: 1.12, pele: R.pele, guarda, det: R.detBaixo, estampa: R.eBaixo }); ordem.push('saia'); }
      if (R.cima === 'vestido') { saia(c, M, pernas, R.tCima, { de: 0.735, ate: idoso ? 0.68 : M.jovem ? 0.42 : 0.5, folga: 0.03, roda: 1.24, pele: R.pele, guarda, det: R.detBaixo, estampa: corrida }); ordem.push('saia'); }
    };
    const colo = pernas.some((g) => g.b.z - g.a.z > 0.62 * Math.max(1, comp(sub(g.b, g.a))) && ponto(M.frente, P3(0, 0, 1)) > 0.5);
    if (!colo) grupoPernas();

    // 3. tronco: pele por baixo, pescoço, roupa
    for (const b of bracos) if (!b.atras) anelBraco(c, b, R);
    const an = m.pesc / H, alto = -Math.min(0.14, C.pescoco * 0.7) * H / M.Lt;
    const fPele = pecaTronco(c, M, R.pele, { de: 0.03, ate: 0.62, folga: -0.012, gola: { v: alto * (D.vista === 'perfil' ? 0.45 : 1), a: an * 1.02, f: an * 0.95 }, barra: 0, ombros, chapado: true });
    const base = M.eixo(0.02), dentroCab = [D.topo[0] - dc[0] * H * 0.66, D.topo[1] - dc[1] * H * 0.66], np = D.vista === 'perfil' ? 0.92 : 1;
    const pesc = Array.from({ length: 9 }, (_, i) => ({ x: mix(base.x, dentroCab[0], i / 8), y: mix(base.y, dentroCab[1], i / 8), r: m.pesc * np * (1 + 0.12 * Math.pow(1 - i / 8, 3)) }));
    const adiante = D.vista === 'perfil' ? lado * 0.45 * metadeCab(F) * m.esc : D.vista === 'tres_quartos' ? lado * 0.12 * H : 0, queixo = [D.topo[0] - dc[0] * H * 0.97 + adiante * 0.6, D.topo[1] - dc[1] * H * 0.97];
    const fPesc = membro(c, pesc, R.pele, { some: [0.05, 0.3], emenda: true }, () => { mancha(c, queixo[0] + 6, queixo[1] + 0.03 * H, m.pesc * 1.7, 0.17 * H, R.pele.sombra, 0.95); mancha(c, queixo[0] + 4, queixo[1], m.pesc * 1.3, 0.1 * H, R.pele.funda, 0.6); });
    relevoColo(c, M, R.pele, an, fPele, fPesc, [dentroCab[0] - dc[0] * H * 0.31, dentroCab[1] - dc[1] * H * 0.31], m);
    ordem.push('pescoco');
    const dob = dobra, G = GOLAS[R.cima], fimV = mix({ camiseta: 1.05, camisa: 1.09, regata: 1.03, casaco: 1.24, vestido: 0.74 }[R.cima], R.cima === 'vestido' ? 0.74 : 1.02, dob), folga = { camiseta: 0.03, camisa: 0.035, regata: 0.02, casaco: 0.075, vestido: 0.025 }[R.cima];
    const golaA = Math.max(an * G[0], an + 0.015), golaDesce = (fi) => { const q = Math.cos(fi); return q > 0 ? G[1] * Math.pow(q, G[2]) * (M.jovem ? 0.75 : 1) : (R.cima === 'regata' ? 0.12 : 0.02) * q * q; };
    // o pano solto cai reto do alto da barriga; por dentro da calça, junta no cinto
    const cai = 0.7, frCai = M.fr(cai), solta = R.cima !== 'vestido' && !R.dentro && M.sobe.y < -0.85, junta = (v) => (R.dentro ? 0.03 * Math.pow(lim((v - 0.84) / 0.11), 2) - 0.022 * Math.exp(-(((v - 0.84) / 0.07) ** 2)) : 0);
    const largura = (v) => (R.cima === 'regata' && v < 0.34 ? mix(Math.max(golaA + 0.05, M.aj - C.bracoEsp * 0.44), M.A(0.34), Math.pow(lim((v - 0.12) / 0.22), 2)) : M.A(v));
    const med = (v) => [largura(v) - junta(v), (solta && v > cai ? Math.max(M.fr(v), frCai - (v - cai) * (0.1 + 0.95 * Math.min(C.barriga, 0.5)) - 1.5 * Math.pow(Math.max(0, v - cai - 0.08), 2) * Math.min(C.barriga * 3, 1)) : M.fr(v)) - junta(v), M.tr(v) - junta(v)];
    const pecas = { de: 0.03, ate: R.dentro ? 0.95 : fimV, folga, medidas: med, gola: { v: alto * (R.cima === 'regata' ? 0.3 : R.cima === 'vestido' ? 0.45 : 0.8), a: golaA, f: golaA * (R.cima === 'regata' || R.cima === 'vestido' ? 0.74 : 0.86), desce: golaDesce }, barra: R.cima === 'vestido' ? 0.03 : R.dentro ? 0.02 : 0.055, aberta: R.cima === 'vestido', ombros: R.cima === 'regata' || R.tManga !== R.tCima ? null : ombros };
    if (e1) pecas.estampa = () => {
      const g = malhaTronco(M, pecas); if (corrida) { estampar(c, g, corrida); return; }
      if (e1.tipo === 'desenho') figura(c, M, pecas, e1, F.semente || 1);
      if (e1.tipo === 'faixa') for (const [a, b, q] of [[0.26, 0.31, 0.9], [0.335, 0.52, 1], [0.545, 0.595, 0.9]]) { const l1 = g.linha((a + 0.05) * M.Lt), l2 = g.linha((b + 0.05) * M.Lt); c.fillStyle = css(e1.t.base, q); tracado(c, [...l1.fis.map(l1.em), ...l2.fis.map(l2.em).reverse()], true); c.fill(); }
    };
    if (deBaixo && R.cima !== 'vestido') sombraEm(c, deBaixo, macia(contornoTronco(M, pecas)).p, R.tBaixo);
    const f = pecaTronco(c, M, R.tCima, pecas, (forma) => detalhes(c, M, R, pecas, forma, bracos));
    if (R.cima === 'vestido') cinto(c, M, R, fimV + 0.012, r0.estampa && corrida ? corrida.t : tons('#' + R.tCima.funda.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')), null);
    if (R.dentro && !colo) cinto(c, M, R, 0.965, R.baixo === 'saia' || R.detBaixo === 'moletom' ? R.tBaixo : cor(r0.corCinto, '#4a3020'), R.baixo === 'saia' ? null : R.tBaixo);
    ordem.push('tronco');
    const vest = [fPele.p, f.p]; if (deBaixo && R.cima === 'vestido') vest.push(deBaixo); // recortes separados: somados num caminho só, sentidos opostos abririam buraco
    if (ac.includes('suspensorio') && R.cima !== 'casaco') for (const s of [-1, 1]) { fita(c, M, pecas, vest, [[-0.08, s * 0.5], [0.3, s * 0.46], [0.6, s * 0.4], [0.93, s * 0.42]], 0.085 * H, R.tAcessorio); fita(c, M, pecas, vest, [[-0.08, s * 2.6], [0.4, s * 2.85], [0.93, s * 2.7]], 0.085 * H, R.tAcessorio); const p = M.pele(M.corte(0.88, pecas), s * 0.42); if (p.z > 0.2) { c.fillStyle = css(PRATA.linha); c.fillRect(p[0] - 22, p[1] - 17, 44, 34); c.fillStyle = css(PRATA.luz); c.fillRect(p[0] - 17, p[1] - 12, 34, 24); } }
    if (ac.includes('gravata') && R.cima === 'camisa') gravata(c, M, pecas, R.tAcessorio);
    if (ac.includes('colar') && R.cima === 'camisa') colar(c, M, R, pecas, an, alto, F.semente || 1);
    gola(c, M, R, pecas);
    if (ac.includes('colar') && R.cima !== 'camisa') colar(c, M, R, pecas, an, alto, F.semente || 1);
    if (ac.includes('babador')) babador(c, M, pecas, R.tAcessorio);
    if (ac.includes('mochila')) { for (const s of [-1, 1]) fita(c, M, pecas, vest, ALCAS(s), 0.13 * H, R.tAcessorio); if (costas) mochila(c, M, R.tAcessorio); }
    if (ac.includes('bolsa')) { for (const l of TIRACOLO) fita(c, M, pecas, vest, l, 0.055 * H, R.tAcessorio, false); if (!bolsaAntes) bolsa(c, M, pecas, R.tAcessorio); }
    if (colo) grupoPernas();

    // 4. braços da frente e cabeça
    const sombraBraco = (b) => { c.save(); c.clip(f.p); brilho(c, cadeia(b.pts.slice(10), 6), css(R.tCima.funda, 0.5), 0.09 * H, 7, 10); c.restore(); };
    const bracoFrente = (b) => { sombraBraco(b); braco(c, b, R, M, { mao: mao(b), solto: true, longe: 0, tronco: f.p }); ordem.push('braco' + nome(b.l)); };
    for (const b of bracos) if (!b.atras && !b.rosto) bracoFrente(b);
    cabeca(c, F, k, D, 'frente'); ordem.push('cabeca');
    for (const b of bracos) if (b.rosto) bracoFrente(b);
    return { ordem };
  }

  /** pescoço e colo: clavícula, tendões, pomo de adão, dobras (a roupa cobre o que tiver de cobrir) */
  function relevoColo(c, M, t, an, fPele, fPesc, queixo, m) {
    const C = M.C, F = M.F, em = (v, fi) => M.pele(M.corte(v, { folga: -0.012 }), fi), adulto = !M.jovem, magro = C.tipo === 'magro' || F.idosa, ve = (l) => l.every((p) => p.z > 0.04), w = 6, fr = M.pele(M.corte(0.02, { medidas: () => [an, an, an] }), 0);
    c.save(); c.clip(fPele.p);
    if (!M.bebe) for (const s of [-1, 1]) { const l = [em(0.075, s * 0.16), em(0.045, s * 0.5), em(0.04, s * 0.95)]; if (ve(l)) prega(c, ...l, C.tipo === 'gordo' ? 4 : magro ? 9 : 7, t, C.tipo === 'gordo' ? 0.5 : magro ? 1 : 0.85); }
    if (C.tipo === 'forte' || (adulto && F.sexo === 'm')) { const l = [em(0.1, 0), em(0.2, 0.02), em(0.34, 0)]; if (ve(l)) prega(c, ...l, 7, t, C.tipo === 'forte' ? 0.8 : 0.4); }
    if (C.pelos > 0.45 && F.sexo === 'm') { const r = sorte(17), cor = mis(rgb(F.cabelo || '#33211a'), [30, 20, 16], 0.35); c.strokeStyle = css(cor, 0.5); c.lineWidth = 2.2; c.lineCap = 'round'; for (let i = 0; i < 34 * C.pelos; i++) { const v = 0.1 + r() * 0.2, fi = (r() - 0.5) * 0.9, a = em(v, fi), b = em(v + 0.018, fi * 0.8); if (a.z > 0.1) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } } }
    c.restore();
    if (M.bebe || fr.z < -0.2) return;
    const x = (k) => mix(fr[0], queixo[0], k), y = (k) => mix(fr[1], queixo[1], k), n = m.pesc; c.save(); c.clip(fPesc);
    for (const s of [-1, 1]) prega(c, [x(0.75) + s * n * 0.72, y(0.75)], [x(0.35) + s * n * 0.42, y(0.35)], [x(-0.1) + s * n * 0.13, y(-0.1)], F.idosa ? 7 : 5, t, F.idosa ? 0.95 : 0.5); // tendões
    if (adulto && F.sexo === 'm' && C.tipo !== 'gordo') { const p = [x(0.45), y(0.45)]; mancha(c, p[0] - 2, p[1] - 3, n * 0.2, n * 0.24, t.alta, 0.6); risco(c, [p[0] - n * 0.13, p[1] + 5], [p[0], p[1] + n * 0.16], [p[0] + n * 0.14, p[1] + 4], 4, css(t.funda, 0.5)); } // pomo de adão
    if (F.idosa || C.tipo === 'gordo') for (const h of F.idosa ? [0.62, 0.34] : [0.5]) prega(c, [x(h) - n * 0.8, y(h) - 4], [x(h), y(h) + 9], [x(h) + n * 0.8, y(h) - 4], 5.5, t, 0.7);
    c.restore();
  }

  /** o que vai por cima do tecido, recortado pelo tronco: dobras, costuras, botões, bolso, abertura do casaco */
  function detalhes(c, M, R, o, f, bracos) {
    const C = M.C, t = R.tCima, em = (v, fi, d) => M.pele(M.corte(v, o), fi, d), ve = (p) => p.z > 0.12, W = lim(0.022 * H * (0.7 + 0.3 * C.cintura), 6, 11);
    const linha = (pts, w, cor, ponto) => { const q = pts.filter(ve); fio(c, q, w, cor, ponto); };
    const col = (fi, a, b, n = 14) => Array.from({ length: n }, (_, i) => em(mix(a, b, i / (n - 1)), fi)), volta = (v, d = 0.05) => { const u = M.corte(v, o); return M.volta(u, 14).map((fi) => { const p = M.pele(u, fi), h = d * H * Math.max(0, p.z); return Object.assign([p[0] + u.t[0] * h, p[1] + u.t[1] * h], { z: p.z }); }); };
    const dobra3 = (a, m, b, k = 1, w = W) => { const p = em(...a), q = em(...m), z = em(...b); if (q.z > 0.05 && (p.z > -0.3 || z.z > -0.3)) prega(c, p, q, z, w, t, k); };
    const bg = Math.min(C.barriga, 0.31 * C.cintura), kl = o.estampa ? 0.3 : 1; // luz por cima do tecido liso; a estampa não pode desbotar
    if (bg > 0.1) { const p = em(0.62, -0.3), q = em(1, 0); if (p.z > -0.4) mancha(c, p[0] - 6, p[1] - 10, C.cintura * 0.36 * H, C.cintura * 0.34 * H, t.luz, 0.85 * kl); mancha(c, q[0], q[1] + 0.03 * H, C.cintura * 0.55 * H, 0.16 * H, t.funda, 0.55); }
    if (M.fem && !M.jovem) for (const s of [-1, 1]) { dobra3([0.35, s * 0.16], [0.41, s * 0.55], [0.34, s * 1.05], 0.75); const p = em(0.29, s * 0.5); if (p.z > 0.1) mancha(c, p[0] - 6, p[1] - 6, 0.19 * H, 0.17 * H, t.luz, 0.5 * kl); dobra3([0.39, s * 0.6], [0.48, s * 0.66], [0.56, s * 0.6], 0.5); }
    if (C.tipo === 'forte') for (const s of [-1, 1]) { dobra3([0.31, s * 0.08], [0.385, s * 0.55], [0.27, s * 1.05], 1, W * 1.1); const p = em(0.23, s * 0.5); if (p.z > 0.1) mancha(c, p[0] - 5, p[1] - 5, 0.24 * H, 0.18 * H, t.luz, 0.6 * kl); }
    if (C.tipo === 'gordo') for (const s of [-1, 1]) { dobra3([0.46, s * 1.5], [0.5, s * 1.1], [0.475, s * 0.6], 0.95); dobra3([0.34, s * 0.15], [0.39, s * 0.55], [0.33, s * 1], 0.7); }
    for (const s of [-1, 1]) { // tecido puxado da axila, cintura e costas
      dobra3([0.2, s * 1.35], [0.3, s * 0.95], [0.34, s * 0.55], 0.8); dobra3([0.26, s * 1.45], [0.39, s * 1.1], [0.45, s * 0.8], 0.95); 
      dobra3([0.62, s * 2.1], [0.67, s * 2.6], [0.66, s * 3.1], 0.85); dobra3([0.74, s * 2], [0.78, s * 2.6], [0.755, s * 3.1], 0.8);
      if (R.cima !== 'casaco' && bg < 0.25) dobra3([0.66, s * 1.55], [0.71, s * 1.05], [0.68, s * 0.55], 0.95);
      if (R.cima !== 'vestido' && !R.dentro) { dobra3([0.82, s * 1.45], [0.9, s * 1.05], [0.87, s * 0.5], 1); dobra3([0.93, s * 1.4], [0.97, s * 1.1], [0.95, s * 0.75], 0.7); }
      if (R.cima !== 'regata') { fio(c, [em(-0.02, s * 1.25), em(0.03, s * 1.35)], 3, css(t.linha, 0.4)); }
      linha(col(s * 1.62, 0.34, o.ate), 2.8, css(t.linha, 0.45)); // costura do lado
    }
    if (R.dentro) for (const [fi, h] of [[-1.15, 0.8], [-0.72, 0.76], [-0.3, 0.83], [0.24, 0.79], [0.6, 0.84], [1.05, 0.77], [1.9, 0.8], [2.5, 0.78], [-1.9, 0.79], [-2.5, 0.8]]) dobra3([0.95, fi], [(h + 0.95) / 2, fi * 1.03 + 0.03], [h, fi * 0.95], 0.9, W * 0.9);
    if (['camiseta', 'regata', 'camisa'].includes(R.cima) && !R.dentro) { fio(c, volta(o.ate - 0.05), 2.8, css(t.linha, 0.6), PONTO); fio(c, volta(o.ate - 0.036), 2.4, css(t.linha, 0.45), PONTO); }
    const bolso = (s) => { const q = [[0.255, s * 0.36], [0.255, s * 0.88], [0.42, s * 0.84], [0.445, s * 0.62], [0.42, s * 0.4]].map((v) => em(...v)); if (!q.every((p) => p.z > 0.12)) return; c.lineJoin = 'round'; c.fillStyle = css(t.base, 0.35); tracado(c, q, true); c.fill(); c.strokeStyle = css(t.linha, 0.8); c.lineWidth = 3.8; c.stroke(); fio(c, [em(0.283, s * 0.36), em(0.283, s * 0.88)], 3, css(t.linha, 0.6)); fio(c, [em(0.29, s * 0.4), em(0.415, s * 0.435), em(0.435, s * 0.62), em(0.415, s * 0.8), em(0.29, s * 0.84)], 2, css(t.linha, 0.45), PONTO); };
    if (R.cima === 'camiseta' && (!R.eCima || R.eCima.tipo === 'raglan') && (M.F.semente || 1) % 2) bolso(1);
    if (R.cima === 'camisa') {
      linha(col(-0.1, 0, o.ate), 3.4, css(t.linha, 0.7)); linha(col(0.1, 0, o.ate), 2.4, css(t.linha, 0.5), PONTO);
      for (let i = 0; i < 7; i++) { const p = em(0.11 + (i * (o.ate - 0.2)) / 6, 0); if (p.z > 0.25) { botao(c, p, 0.022 * H, t); if (i && bg > 0.2) for (const s of [-1, 1]) prega(c, [p[0] + s * 0.03 * H, p[1]], [p[0] + s * 0.1 * H, p[1] + 3], [p[0] + s * 0.2 * H * p.z, p[1] - 3], 5, t, 0.7); } }
      bolso(1); if ((M.F.semente || 1) % 3 === 0) bolso(-1);
      for (const s of [-1, 1]) linha([0.35, 0.6, 0.9, 1.2, 1.5].map((fi) => em(0.105 - fi * 0.018, s * fi)), 2.8, css(t.linha, 0.5)); linha([1.7, 2.2, 2.8, 3.4, 4, 4.5].map((fi) => em(0.16, fi)), 3, css(t.linha, 0.6)); // pala
    }
    if (R.cima === 'vestido') { for (const s of [-1, 1]) { linha(col(s * 0.55, 0.42, o.ate), 3, css(t.linha, 0.5)); dobra3([0.74, s * 0.8], [0.66, s * 0.78], [0.58, s * 0.7], 0.8); } dobra3([0.74, 0.15], [0.67, 0.17], [0.62, 0.12], 0.7); }
    if (R.cima === 'casaco' && R.fecho === 'ziper') {
      canelado(c, { comp: 1, linha: (s) => { const u = M.corte(o.ate - 0.085 + 0.11 * s, o); return { fis: M.volta(u, 14), em: (fi) => M.pele(u, fi, 0.05 * H * Math.max(0, M.pele(u, fi).z)) }; } }, 0, 1, t, 26);
      const z = col(0, -0.1, o.ate + 0.05, 20).filter((p) => p.z > 0); fio(c, z, 17, css(t.linha)); fio(c, z, 11, css(mis(t.funda, t.base, 0.4))); fio(c, z, 8, css(PRATA.luz), [5, 5]); const p = em(0.13, 0); if (p.z > 0.1) { c.fillStyle = css(PRATA.linha); c.fillRect(p[0] - 9, p[1] - 6, 18, 42); c.fillStyle = css(PRATA.luz); c.fillRect(p[0] - 5, p[1] - 2, 10, 34); }
      for (const s of [-1, 1]) { const a = [em(0.76, s * 0.5), em(0.87, s * 0.68), em(1, s * 0.8)]; if (a.every(ve)) { fio(c, a, 11, css(t.linha, 0.9)); fio(c, a, 5, css(PRATA.base), [5, 4]); } dobra3([1.06, s * 1.3], [1.0, s * 1.0], [0.99, s * 0.4], 0.9); dobra3([1.1, s * 0.9], [1.05, s * 0.5], [1.04, s * 0.15], 0.8); dobra3([0.6, s * 1.4], [0.68, s * 0.9], [0.66, s * 0.4], 0.7); }
      const l = [em(0.27, 0.4), em(0.27, 0.85)]; if (l.every(ve)) { fio(c, l, 9, css(t.linha, 0.85)); fio(c, l, 4.5, css(PRATA.base), [5, 4]); }
    } else if (R.cima === 'casaco') { // aberto na frente: camisa clara por baixo
      const abre = curva([[-0.1, 0.75], [0.2, 0.42], [0.6, 0.26], [1.4, 0.36]]), vs = Array.from({ length: 13 }, (_, i) => mix(-0.08, o.ate + 0.06, i / 12));
      const borda1 = (s) => vs.map((v) => { const u = M.corte(v, o); let fi = s * abre(v); for (let i = 0; i < 12 && M.pele(u, fi).z < 0; i++) fi -= s * 0.2 * abre(v); return M.pele(u, fi); });
      const a = borda1(-1), b = borda1(1);
      if (a.some(ve) || b.some(ve)) {
        const ti = tons(t.base[0] + t.base[1] + t.base[2] > 480 ? '#5c6f80' : '#d8d0c0'), p = new Path2D(); [...a, ...b.slice().reverse()].forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath();
        c.fillStyle = css(ti.base); c.fill(p); c.save(); c.clip(p);
        const q = em(0.3, 0); mancha(c, q[0], q[1] - 0.2 * H, 0.4 * H, 0.5 * H, ti.luz, 0.7);
        { const g = malhaTronco(M, o); if ((M.F.semente || 1) % 2) estampar(c, g, { tipo: 'listras', tam: 0.75, t: tons(ti.base[0] > 150 ? '#4a6078' : '#e8dcc4') }); const gl = Array.from({ length: 21 }, (_, i) => em(-0.05 + 0.1 * Math.cos((i / 10 - 1) * 1.5), (i / 10 - 1) * 0.75)); fio(c, gl, 16, css(mis(ti.base, ti.sombra, 0.6))); fio(c, gl.map((x) => [x[0], x[1] + 10]), 3, css(ti.linha, 0.75)); }
        const z = em(o.ate, 0); mancha(c, z[0], z[1], 0.4 * H, 0.5 * H, ti.sombra, 0.7); for (const [v, s] of [[0.5, 1], [0.66, -1], [0.82, 1], [0.95, -1]]) prega(c, em(v, s * 0.3), em(v + 0.035, s * 0.08), em(v + 0.02, -s * 0.14), 7, ti, 0.8);
        if (R.baixo !== null) { const u = [1.08, 1.6].map((v) => [M.pele(M.corte(v, o), -1), M.pele(M.corte(v, o), 1)]); c.fillStyle = css(mis(R.tBaixo.base, R.tBaixo.sombra, 0.35)); tracado(c, [u[0][0], u[0][1], u[1][1], u[1][0]], true); c.fill(); fio(c, [u[0][0], u[0][1]], 6, css(R.tBaixo.linha)); fio(c, [em(1.08, 0), em(1.3, 0)], 4, css(R.tBaixo.linha, 0.8)); fio(c, [u[0][0], u[0][1]].map((p) => [p[0], p[1] - 0.045 * H]), 2.6, css(ti.linha, 0.6), PONTO); }
        c.restore(); c.strokeStyle = css(t.funda, 0.5); c.lineWidth = 16; c.save(); c.clip(p); c.stroke(p); c.restore(); for (const l of [a, b]) { fio(c, l, LINHA, css(t.linha)); fio(c, l.map((q2, i) => { const m = l === a ? -1 : 1; return [q2[0] + m * 0.035 * H, q2[1]]; }), 2.4, css(t.alta, 0.7), PONTO); }
        for (const s of [-1, 1]) { const p1 = em(-0.02, s * 0.9), p2 = em(0.17, s * 0.95), p3 = em(0.22, s * 0.72), p4 = em(0.46, s * 0.3), p5 = em(0.2, s * 0.42); if ([p2, p3, p4].every(ve)) { const l = macia([p1, p2, p3, p4, p5].map(xy), 0.12); c.fillStyle = css(t.luz); c.fill(l.p); c.strokeStyle = css(t.linha, 0.9); c.lineWidth = 5; c.stroke(l.p); fio(c, [em(0.03, s * 0.86), em(0.155, s * 0.88), em(0.21, s * 0.66), em(0.41, s * 0.33)], 2.2, css(t.linha, 0.45), PONTO); } }
        for (const v of [0.58, 0.72, 0.86]) { const q3 = em(v, 0.42); if (q3.z > 0.2) botao(c, q3, 0.028 * H, t, t.funda); }
      }
      for (const s of [-1, 1]) { const g = [[0.88, s * 0.62], [0.88, s * 1.25], [0.94, s * 1.25], [0.94, s * 0.62]].map((v) => em(...v)); if (g.every((p) => p.z > 0.05)) { c.fillStyle = css(t.luz); tracado(c, g, true); c.fill(); c.strokeStyle = css(t.linha, 0.9); c.lineWidth = 4.2; c.lineJoin = 'round'; c.stroke(); } dobra3([0.6, s * 1.5], [0.67, s * 1.15], [0.65, s * 0.7], 0.8); }
      fio(c, volta(o.ate - 0.035), 2.6, css(t.linha, 0.5), PONTO);
    }
  }
  /** gola por cima da pele do pescoço */
  function gola(c, M, R, o) {
    const g = aro(M, o.gola, o.folga), t = R.tManga !== R.tCima ? R.tManga : R.tCima, em = g.em;
    if (R.cima === 'casaco' && R.fecho !== 'ziper') return;
    if (R.cima === 'casaco') { // gola alta de malha
      const fis = g.volta(16), a = fis.map((fi) => em(fi, -0.1)), b = fis.map((fi) => em(fi, 0.045)); c.lineJoin = 'round'; tracado(c, [...a, ...b.slice().reverse()], true); c.strokeStyle = css(t.linha); c.lineWidth = LINHA * 1.7; c.stroke(); c.fillStyle = css(t.base); c.fill();
      for (let i = 1; i < 16; i++) fio(c, [a[i], b[i]], 2.8, css(t.funda, 0.65)); const p = em(0, -0.1), q = em(0, 0.05); if (p.z > 0.1) fio(c, [p, q], 8, css(PRATA.luz), [5, 5]); return;
    }
    if (R.cima === 'camisa') {
      for (const s of [-1, 1]) {
        const p = [em(s * 1.75, -0.05), em(s * 0.95, -0.02), em(s * 0.08, 0.03), em(s * 0.42, 0.21), em(s * 1.1, 0.13)];
        if (p[2].z < 0.1 || p[1].z < -0.25) continue;
        const f = macia(p.map(xy), 0.15); c.save(); c.shadowColor = 'rgba(20,14,20,0.45)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = css(t.luz); c.fill(f.p); c.restore(); c.strokeStyle = css(t.linha); c.lineWidth = 5.5; c.lineJoin = 'round'; c.stroke(f.p);
        fio(c, [em(s * 0.2, 0.05), em(s * 0.44, 0.175), em(s * 1.0, 0.105)], 2.4, css(t.linha, 0.5), PONTO);
      }
      return;
    }
    c.lineCap = 'round'; c.lineJoin = 'round'; // debrum
    const fis = g.volta(20), pele = R.cima === 'regata' || R.cima === 'vestido';
    fio(c, fis.map((fi) => em(fi, 0.028)), 0.038 * H, css(mis(t.base, t.sombra, 0.65)));
    if (!pele) for (let i = 1; i < 20; i++) fio(c, [em(fis[i], 0.012), em(fis[i], 0.05)], 2.4, css(t.funda, 0.6));
    fio(c, fis.map((fi) => em(fi, 0.056)), 3, css(t.linha, 0.7)); fio(c, fis.map((fi) => em(fi, 0.075)), 2.2, css(t.linha, 0.45), PONTO);
  }

  const Corpo = { parado, curvar, desenhar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Corpo;
  if (raiz) raiz.Corpo = Corpo;
})(typeof window !== 'undefined' ? window : null);
