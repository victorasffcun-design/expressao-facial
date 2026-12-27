// perfil.js — cabeça de lado e de três quartos, no traço de rosto.js. Canvas 2D puro. Opcional: rosto.js usa se estiver carregado.
// Use por Rosto.desenhar(ctx, canais, ficha, { vista: 'perfil' | 'tres_quartos', lado: 1 | -1 }).
// Aqui tudo é desenhado olhando para +x; lado -1 espelha o canvas, mas mostra o outro lado da pessoa (canais e marcas de E, não de D).
// O cabelo é um só para as duas vistas: pontos no crânio (azimute, altura) girados pelo ângulo da vista.
(function (raiz) {
  'use strict';
  const TAU = Math.PI * 2, GRAU = Math.PI / 180;
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const rosto = () => (raiz ? raiz.Rosto : require('./rosto.js'));
  const ANGULO = { tres_quartos: 42, perfil: 90 };

  // ------------------------------------------------------------ geometria do crânio
  // linha do cabelo de um lado: [azimute (0 = testa, 90 = orelha, 180 = nuca), altura]
  const LINHA = [[0, -70], [28, -71], [47, -61], [59, -38], [69, -10], [75, 9], [81, 9], [84, -12], [95, -27], [106, -15], [112, 10], [120, 34], [138, 48], [180, 48]];
  const tabela = (l, x) => { for (let i = 1; i < l.length; i++) if (x <= l[i][0]) return mix(l[i - 1][1], l[i][1], lim((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); return l[l.length - 1][1]; };
  function geo(F, vista) {
    const R = rosto().pincel, novo = !!F.queixoTipo, a = ANGULO[vista], sn = Math.sin(a * GRAU), cs = vista === 'perfil' ? 0 : Math.cos(a * GRAU);
    const W = F.larg * (novo ? Math.pow(F.testa || 1, 0.6) : 1), P = (W + 88) / 2, cr = R.alturaCranio(F, !!F.infantil), kc = novo ? (cr - 20) / 80 : 1;
    const H = (y) => (y < -20 ? -20 + (y + 20) * kc : y); // alturas do cabelo foram pensadas para crânio de 100
    const raio = (y) => (y < -20 ? Math.sqrt(Math.max(0, 1 - Math.pow((-20 - y) / 80, 3))) : 1 - 0.24 * Math.pow((y + 20) / 86, 2.2));
    const or = F.orelha || 1, oy = F.orelhaDy || 0, cx = -0.12 * P * sn, half = Math.hypot(W * cs, 0.98 * P * sn);
    const X = (f, y, inf = 0) => { const g = f * GRAU, r = raio(y) * (1 - 0.27 * Math.pow(lim(y / 48), 1.6) * lim((Math.abs(f) - 112) / 50)); /* a nuca entra para o pescoço */ return -(W * r + inf) * Math.sin(g) * cs + (-0.12 * P + (0.98 * P * r + inf) * Math.cos(g)) * sn; };
    const Pt = (f, y, inf) => [X(f, y, inf), H(y)];
    const linha = (f) => { const g = Math.abs(f), y = tabela(LINHA, g); return g > 83 && g < 114 ? y * or + oy : y; };
    return { F, vista, R, novo, a, sn, cs, W, P, cr, kc, H, raio, X, Pt, linha, cx, half, or, oy, fMin: a - 90, fMax: a + 90, perfil: vista === 'perfil', orelhaX: X(95, 0) };
  }
  /** borda de dentro do cabelo, da nuca para a testa; sobe = quanto a linha sobe (cabelo ralo do lado) */
  function borda(G, de = G.fMax, ate = G.fMin) {
    const f = [de]; for (let i = LINHA.length - 1; i >= 0; i--) if (LINHA[i][0] < de - 3 && LINHA[i][0] > Math.max(ate, 0) + 3) f.push(LINHA[i][0]);
    if (ate < 0) f.push(0, ate * 0.5); f.push(ate); return f.map((g) => G.Pt(g, G.linha(g)));
  }
  /** contorno de fora do cabelo, da testa para a nuca */
  function volta(G, vol, topo, yFim, y0 = -76) {
    const p = [], ry = -topo - 20, e = 0.84;
    for (let g = 14; g <= 180; g += 15.1) { const co = Math.cos(g * GRAU), y = -20 - ry * Math.pow(Math.sin(g * GRAU), e); if (g < 90 && y > y0) continue; p.push([G.cx + (G.half + vol * lim(0.2 + g / 80)) * Math.sign(co) * Math.pow(Math.abs(co), e), G.H(y)]); }
    for (const y of [-2, 18, 38]) if (y < yFim - 8) p.push([G.X(G.fMax, y) - vol * 0.9, y]);
    return p;
  }
  const capuz = (G, vol = 8, topo = -118) => { const n = G.linha(G.fMax); return G.R.macia([...volta(G, vol, topo, n), [G.X(G.fMax, n) - vol * 0.5, n + 2], [G.X(G.fMax - 6, n) + 2, n + 5], ...borda(G).slice(1)], 0.5); };

  // ------------------------------------------------------------ cabelo
  function trancas(c, G, x, t) {
    const { volume, elipse, mecha, css, rgb } = G.R;
    for (let i = 0; i < 8; i++) { const y = 26 + i * 18, xx = x + Math.sin(i * 0.8) * 3; volume(c, elipse(xx, y, 14.5 - i * 0.7, 13.5, i % 2 ? 0.45 : -0.45), t, { linha: 2.6 }); if (i === 7) { mecha(c, [xx, y + 9], [xx + 3, y + 22], [xx + 1, y + 34], 10, t); c.fillStyle = css(rgb(G.F.laco || '#c8433c')); c.beginPath(); c.ellipse(xx, y + 10, 9, 4.5, 0, 0, TAU); c.fill(); } }
  }
  function cabeloTras(c, G, t) {
    const { F, cx, half, H, W } = G, { macia, volume, fios, mancha, css, cachos, elipse } = G.R, pt = F.penteado;
    if (pt === 'longo' || pt === 'chanel') {
      const yb = pt === 'longo' ? 150 : 74, xt = cx - half - 8, xf = G.perfil ? G.X(80, 0) : cx + half * 0.86;
      volume(c, macia([[cx, H(-100)], [xf - 6, -30], [xf, yb * 0.5], [xf + (G.perfil ? -4 : 6), yb - 6], [mix(xf, xt, 0.5), yb], [xt - 4, yb - 6], [xt - 4, yb * 0.5], [xt, 0], [xt + 6, H(-60)]], 0.6), t, { linha: 3.4 }, () => mancha(c, cx, yb - 30, 90, 50, t.funda, 0.85));
    }
    if (pt === 'blackpower' || pt === 'cacheado') {
      const e = pt === 'blackpower' ? 26 : 8, ry = pt === 'blackpower' ? 104 : 90, x0 = cx - 6 * G.sn, a0 = G.perfil ? 1.48 : 1.36, n = 20, p = [];
      c.fillStyle = css(t.sombra); c.beginPath(); c.ellipse(x0 - 4 * G.sn, -44, half + 2, 88, 0, 0, TAU); c.fill();
      for (let i = 0; i < n; i++) { const g = Math.PI * mix(a0 + 0.36, 0.78, i / (n - 1)); p.push([x0 + Math.cos(g) * (half + e), H(-46) + Math.sin(g) * ry]); }
      if (pt === 'cacheado') { p.push([cx - half - 6, 30], [cx - half * 0.98, 62], [cx - half * 0.8, 90], [cx - half * 0.5, 84]); if (!G.perfil) p.push([cx + half * 0.92, 36], [cx + half * 0.9, 66], [cx + half * 0.74, 90]); }
      cachos(c, p, pt === 'blackpower' ? 27 : 24, t);
    }
    if (pt === 'rabo') {
      const x = G.X(180 - (90 - G.a) * 0.55, -52) + 8; // preso atrás, no alto
      volume(c, macia([[x + 14, H(-92)], [x - 26, H(-104)], [x - 54, H(-72)], [x - 58, -10], [x - 40, 74], [x - 34, 14], [x - 18, -30], [x + 10, H(-54)]], 0.7), t, { linha: 3.2 }, () => fios(c, [[x + 6, H(-88)], [x - 40, H(-100)], [x - 58, -30], [x - 40, 66]], [[x + 6, H(-58)], [x - 26, H(-62)], [x - 34, -10], [x - 38, 66]], 26, t, 31, 1.5));
    }
    if (pt === 'trancas' && !G.perfil) trancas(c, G, cx + half * 0.8, t);
    if (pt === 'coque' && !F.chapeu) { const x = cx - half * 0.42 * (G.perfil ? 1.15 : 0.9), y = H(-116) - 8; volume(c, elipse(x, y, 38, 33), t, { linha: 3.4 }, () => fios(c, [[x - 32, y + 6], [x - 20, y - 34], [x + 20, y - 34], [x + 32, y + 4]], [[x - 20, y + 22], [x - 10, y + 2], [x + 10, y + 2], [x + 22, y + 22]], 18, t, 6, 1.4)); }
  }
  /** a orelha some debaixo destes penteados */
  const cobreOrelha = (F) => ['longo', 'chanel', 'cacheado', 'blackpower'].includes(F.penteado);

  function cabeloFrente(c, G, t, cabeca, q) {
    const { F, cx, half, H, Pt, X, R } = G, { macia, volume, fios, mancha, risco, mecha, curva, css, pontos, cachos, elipse } = R, pt = F.penteado;
    const f0 = Math.max(G.fMin, -48), topoX = cx + 4, tb = G.fMax, xf = X(0, -70); // xf = meio da testa, na linha do cabelo
    const pele = [255, 244, 228], casco = (cor) => { c.save(); c.clip(cabeca.p); const f = capuz(G, 6, -112); c.save(); c.clip(f.p); c.fillStyle = css(t.base, cor); c.fill(f.p); c.restore(); pontos(c, f, css(t.funda, 0.7), 900, 23); c.restore(); };
    // fios penteados da testa para a nuca, acompanhando o crânio
    const paraTras = (n, seed, w = 1.6, topo = -116) => { fios(c, [[xf - 2, H(-74)], [xf - 14, H(topo)], [cx - half * 0.7, H(topo + 6)], [cx - half - 4, -14]], [Pt(56, -46), Pt(76, -52), Pt(112, -40), Pt(Math.min(tb, 150), 40)], n, t, seed, w, 1.1); mancha(c, cx + half * 0.1, H(-98), 46, 13, t.alta, 0.42); };
    // costeleta caindo na frente da orelha
    const atrasOrelha = () => fios(c, [Pt(104, -26), Pt(118, -10), Pt(124, 14), Pt(Math.min(tb, 140), 44)], [Pt(120, -40), Pt(140, -20), Pt(150, 10), Pt(Math.min(tb, 172), 50)], 22, t, 12, 1.3);
    if (pt === 'careca') return mancha(c, cx + half * 0.1, H(-82), 36, 16, pele, 0.55);
    if (pt === 'bebe') { mancha(c, cx + half * 0.1, H(-82), 34, 16, pele, 0.4); for (let i = 0; i < 4; i++) mecha(c, [topoX - 6 + i * 4, H(-99)], [topoX - 6 + i * 9, H(-122)], [topoX + 10 + i * 8, H(-114) + i * 3], 4.5, t); return; }
    if (pt === 'calvo') {
      mancha(c, cx + half * 0.1, H(-84), 38, 18, pele, 0.5);
      const n = G.linha(tb), alto = [[Math.min(tb, 172), -46], [130, -56], [108, -58], [88, -50], [76, -30]].filter((p) => p[0] <= tb), b = borda(G, tb, 70);
      const fora = [[X(tb, n) - 2, n + 3], [X(tb, 18) - 5, 18], [cx - half - 7, -14], [cx - half * G.raio(-44) - 3, H(-44)]];
      volume(c, macia([...alto.map((p) => Pt(...p)), ...b.slice().reverse(), ...fora], 0.45), t, { linha: 2.6 }, () => { fios(c, [Pt(78, -34), Pt(100, -52), Pt(130, -50), Pt(tb, -20)], [Pt(84, -14), Pt(104, -28), Pt(118, 0), Pt(tb, 50)], 34, t, 51, 1.3); });
      for (let i = 0; i < 3; i++) curva(c, [topoX - 30 + i * 9, H(-98)], [topoX - 18 + i * 10, H(-108)], [topoX + 8 + i * 9, H(-108)], [topoX + 26 + i * 9, H(-96)], 1.3, css(t.sombra, 0.7));
      return;
    }
    if (pt === 'raspado') return casco(0.55);
    if (pt === 'degrade') {
      casco(0.3);
      volume(c, macia([[xf + 2, H(-74)], [xf + 4, H(-104)], [cx + half * 0.42, H(-126)], [cx - half * 0.1, H(-131)], [cx - half * 0.62, H(-118)], [cx - half * 0.98, H(-84)], [cx - half * 1.0, H(-58)], Pt(130, -66), Pt(100, -72), Pt(70, -72), Pt(45, -74), ...(G.perfil ? [] : [Pt(-24, -74), Pt(-46, -66)])], 0.5), t, { linha: 0 }, () => { fios(c, [[xf, H(-78)], [xf - 6, H(-112)], [cx, H(-130)], [cx - half * 0.9, H(-84)]], [Pt(62, -72), Pt(74, -92), Pt(100, -94), Pt(130, -70)], 90, t, 24, 1.3); mancha(c, cx, H(-114), 42, 10, t.alta, 0.45); });
      return;
    }
    if (pt === 'moicano') {
      casco(0.2);
      const m = (a, e) => { const g = a * GRAU; return [cx + (0.94 * G.P * Math.cos(g)) * G.sn * (1 + e / 120), H(-20 - 84 * Math.sin(g) - e * Math.sin(g))]; }, l = 24 * G.cs, p = [];
      for (let i = 0; i <= 14; i++) { const a = mix(34, 158, i / 14); p.push(m(a, i % 2 ? 44 - Math.abs(i - 6) * 1.5 : 24)); }
      for (let i = 10; i >= 0; i--) { const v = m(mix(34, 158, i / 10), -5); p.push([v[0] - l, v[1] + l * 0.2]); }
      if (l) p.push([p[0][0] + l * 0.4, p[0][1] + 16]);
      volume(c, macia(p, 0.25), t, { linha: 3 }, () => { for (let i = 0; i < 16; i++) { const a = mix(38, 154, i / 15); risco(c, m(a, 0), m(a - 2, 16), m(a - 1, 32), 1.6, css(i % 2 ? t.funda : t.alta, 0.45)); } });
      return;
    }
    if (pt === 'blackpower' || pt === 'cacheado') {
      const p = [], bp = pt === 'blackpower', far = G.perfil ? [] : [[cx + half * 0.98, H(-34)], [cx + half * 0.96, H(-58)], [cx + half * 0.78, H(-82)]];
      c.fillStyle = css(t.sombra); c.fill(capuz(G, 2, -108).p); // sem buraco entre os caracóis
      // lado: cobre têmpora, orelha e nuca
      const lado = [Pt(78, -44), Pt(92, -48), Pt(110, -44), Pt(130, -40), Pt(88, -18), Pt(108, -14), Pt(130, -10), Pt(94, 10), Pt(116, 14), Pt(132, 18)]; if (!bp) lado.push(Pt(98, 34), Pt(118, 40), Pt(132, 44));
      if (tb > 140) lado.push(Pt(158, -40), Pt(158, -8), Pt(154, 20), Pt(180, -20), ...(bp ? [] : [Pt(150, 44)]));
      cachos(c, lado, bp ? 21 : 20, t);
      for (const g of [34, 50, 64]) p.push(Pt(g, g === 34 ? -82 : g === 50 ? -70 : -56)); p.unshift(Pt(14, -88)); if (!G.perfil) p.unshift(Pt(-24, -88)); else p.unshift([xf - 1, H(-84)]);
      cachos(c, [...far, ...p, Pt(72, -34)], bp ? 19 : 18, t);
      cachos(c, [[cx + half * 0.5, H(-106)], [cx + half * 0.14, H(-116)], [cx - half * 0.24, H(-116)], [cx - half * 0.6, H(-102)], [cx - half * 0.1, H(-88)], [cx - half * 0.5, H(-76)], [cx - half * 0.84, H(-66)]], 22, t);
      return;
    }
    if (pt === 'dreads') {
      const rolo = (a, m, b, w) => { curva(c, a, m, m, b, w + 4.5, css(t.linha)); curva(c, a, m, m, b, w, css(t.base)); curva(c, [a[0] - 2, a[1]], [m[0] - 3, m[1]], [m[0] - 3, m[1]], [b[0] - 2, b[1]], w * 0.25, css(t.luz, 0.55)); for (let j = 1; j < 9; j++) { const s = j / 9, v = 1 - s, x = v * v * v * a[0] + 3 * v * s * m[0] + s * s * s * b[0], y = v * v * v * a[1] + 3 * v * s * m[1] + s * s * s * b[1]; curva(c, [x - w * 0.36, y - 1], [x - w * 0.1, y + 3], [x + w * 0.1, y + 3], [x + w * 0.36, y - 1], 1.5, css(t.funda, 0.8)); } };
      volume(c, capuz(G, 6, -122), t, { linha: 2.8 });
      if (!G.perfil) for (let i = 0; i < 2; i++) rolo([cx + half * 0.5, H(-108)], [cx + half * (1.02 + i * 0.06), H(-92)], [cx + half * (1.0 + i * 0.09), -26 + i * 26], 13);
      for (let i = 0; i < 7; i++) { const g = tb - 4 - i * 14, x = X(g, -10, 8 - i); if (g < 74) break; rolo([mix(topoX, x, 0.35), H(-112)], [mix(topoX, x, 1.02), H(-88)], [x + 2, 62 - i * 5 - (i % 2) * 8], 14); }
      const n = G.perfil ? 4 : 7; for (let i = 0; i < n; i++) { const x = mix(X(62, -60), G.perfil ? xf + 4 : cx + half * 0.72, i / (n - 1)); rolo([mix(topoX, x, 0.3), H(-120)], [mix(topoX, x, 0.98), H(G.perfil ? -106 : -114)], [x + 2, H(G.perfil ? -66 : -74) + (i % 2) * 5], 12); }
      return;
    }
    if (pt === 'longo' || pt === 'chanel') {
      const yb = pt === 'longo' ? 160 : 78, fr = 66;
      if (!G.perfil && pt === 'longo') { const x = cx + half; volume(c, macia([[x - 6, H(-44)], [x + 8, -20], [x + 13, 24], [x + 8, 74], [x + 12, 118], [x, 148], [x - 14, 140], [x - 15, 100], [x - 8, 60], [x - 5, 20]], 0.6), t, { linha: 3 }, () => fios(c, [[x - 4, -30], [x - 2, 30], [x - 10, 90], [x - 8, 140]], [[x + 6, -30], [x + 12, 30], [x + 6, 90], [x + 2, 140]], 18, t, 22, 1.5)); }
      const xt = cx - half - 10, x0 = X(fr, 0), alto = pt === 'longo' ? 6 : 8;
      // capa de cima e pano de lado numa peça só
      const testa = G.perfil ? [Pt(0, -72), Pt(24, -66)] : [Pt(-46, -40), Pt(-34, -56), Pt(-10, -72), Pt(20, -68)];
      const fora = volta(G, 12, -126, -30, G.perfil ? -80 : -46);
      volume(c, macia([...fora, [xt - 3, 6], [xt - alto * 0.5, yb * 0.5], [xt + 2, yb - 14], [xt + 12, yb], [mix(xt, x0, 0.5), yb + 4], [x0 - 12, yb], [x0 - 1, yb - 14], [x0 - 4, yb * 0.55], [x0 + 3, 6], Pt(54, -34), Pt(42, -52), ...testa.slice().reverse()], 0.5), t, { linha: 3.2 }, () => {
        const risca = G.perfil ? [xf - 10, H(-118)] : [X(-6, -90), H(-112)];
        fios(c, [[risca[0], risca[1]], [mix(risca[0], xt, 0.7), H(-118)], [xt + 2, -30], [xt - 4, yb - 6]], [[risca[0] + 4, H(-84)], Pt(56, -56), [x0 - 8, 10], [x0 - 8, yb - 8]], 80, t, 9, 1.7);
        if (!G.perfil) { fios(c, [[risca[0] + 2, risca[1]], [cx + half * 0.6, H(-116)], [cx + half * 1.0, H(-80)], [cx + half + 8, H(-46)]], [[risca[0] + 4, H(-80)], [cx + half * 0.5, H(-78)], [cx + half * 0.8, H(-60)], [cx + half * 0.96, H(-44)]], 26, t, 10, 1.6); risco(c, [X(-4, -74), H(-74)], [risca[0] + 2, H(-96)], [risca[0] - 12, H(-120)], 3, css(t.funda, 0.8)); }
        mancha(c, cx - half * 0.2, H(-88), 44, 14, t.alta, 0.42); mancha(c, mix(xt, x0, 0.55), yb * 0.4, 16, 40, t.alta, 0.25);
      });
      return;
    }
    // ---- cabelo preso ou curto: a orelha fica de fora
    const [vol, topo] = { curtinho: [9, -128], curto: [6, -115], espetado: [6, -113], social: [6, -122], topete: [5, -118], coque: [7, -119], rabo: [8, -124], trancas: [8, -124] }[pt] || [8, -122];
    if (pt === 'espetado') for (let i = 0; i < 10; i++) { const k = i / 9, x = mix(xf + 2, cx - half * 0.94, k), y = -88 + Math.pow(Math.abs(k - 0.4), 2) * 74, d = mix(14, -26, k); mecha(c, [x, H(y)], [x + d * 0.4, H(y - 30)], [x + d, H(y - 56 - (i % 2) * 12 + Math.abs(k - 0.4) * 34)], 16, t); }
    volume(c, capuz(G, vol, topo), t, { linha: 3 }, () => { paraTras(pt === 'coque' || pt === 'rabo' || pt === 'trancas' ? 80 : 64, 27, 1.6, topo + 4); atrasOrelha(); if (pt === 'curto') mancha(c, X(78, 0), -10, 16, 26, [190, 184, 176], 0.5); if (!G.perfil && ['coque', 'rabo', 'trancas'].includes(pt)) risco(c, [X(-4, -74), H(-74)], [X(-8, -84), H(-100)], [X(-30, -60), H(-118)], 3, css(t.funda, 0.75)); });
    if (pt === 'trancas') trancas(c, G, X(Math.min(tb - 8, 124), 30) + 4, t);
    if (pt === 'rabo') { const x = X(180 - (90 - G.a) * 0.55, -52) + 6; volume(c, elipse(x, H(-74), 9, 15, 0.5), F.laco ? G.R.tons(F.laco) : t, { linha: 2.4 }); }
    if (pt === 'topete' && !G.perfil) volume(c, macia([Pt(-46, -44), [cx + half * 1.02, H(-84)], [cx + half * 0.94, H(-122)], [cx + half * 0.98, H(-140)], [cx + half * 0.5, H(-162)], [cx - half * 0.1, H(-146)], [cx - half * 0.62, H(-108)], Pt(62, -62), Pt(38, -74), Pt(8, -80), Pt(-24, -74)], 0.55), t, { linha: 3 }, () => { fios(c, [Pt(30, -78), [cx - half * 0.4, H(-120)], [cx + half * 0.1, H(-150)], [cx + half * 0.8, H(-146)]], [Pt(-30, -76), [cx + half * 0.3, H(-104)], [cx + half * 0.6, H(-128)], [cx + half * 0.9, H(-134)]], 60, t, 26, 1.7); mancha(c, cx + half * 0.3, H(-140), 36, 12, t.alta, 0.5); });
    else if (pt === 'topete') volume(c, macia([[xf - 6, H(-68)], [xf + 12, H(-86)], [xf + 18, H(-118)], [xf + 4, H(-150)], [xf - 26, H(-162)], [cx + half * 0.1, H(-146)], [cx - half * 0.5, H(-120)], [cx - half * 0.3, H(-104)], Pt(62, -72), Pt(38, -78)], 0.55), t, { linha: 3 }, () => { fios(c, [[xf - 2, H(-74)], [xf + 16, H(-110)], [xf, H(-150)], [cx - half * 0.4, H(-124)]], [Pt(48, -76), [xf - 34, H(-104)], [cx + 10, H(-116)], [cx - half * 0.4, H(-108)]], 60, t, 26, 1.7); mancha(c, xf - 22, H(-138), 34, 12, t.alta, 0.5); });
    if (pt === 'curtinho' || pt === 'curto') {
      const longo = pt === 'curtinho', n = longo ? 9 : 6, de = longo ? 64 : 44, ate = G.perfil ? 0 : -44;
      for (let i = 0; i < n; i++) { const k = i / (n - 1), g = mix(de, ate, k), y = -74, d = longo ? 10 + k * 6 : 5, h = longo ? 26 - Math.abs(k - 0.5) * 12 + (i % 2) * 7 : 10 + (i % 2) * 4, x = X(g, y) - 2; mecha(c, [x - d - (longo ? 8 : 2), H(y - (longo ? 26 : 16))], [x - d * 0.2, H(y - 12)], [x + (G.perfil && k > 0.9 ? 1 : d * 0.5), H(y) + h], longo ? 14 : 7, t, longo && i % 3 === 0); }
      if (longo) for (let i = 0; i < 4; i++) { const x = topoX - 26 + i * 15; mecha(c, [x, H(-114)], [x + 2 + i * 2, H(-132)], [x + 14 + i * 4, H(-137) + i * 4], 8, t); }
    }
    if (pt === 'social' && !G.perfil) risco(c, [X(30, -72), H(-72)], [X(34, -84), H(-98)], [X(50, -60), H(-119)], 3, css(t.funda, 0.85));
  }

  // ------------------------------------------------------------ orelha
  function orelha(c, G, T, k, dy = 0) {
    const { F, or } = G, { macia, volume, risco, mancha, css } = G.R, x = G.orelhaX, y0 = G.oy + dy, l = (G.perfil ? 1 : 0.84) * or * Math.min(1.16, 0.6 + 0.4 * (F.orelhaAba || 1)), A = (dx, dy2) => [x + dx * l, y0 + dy2 * or];
    volume(c, macia([A(9, -13), A(3, -23), A(-9, -24), A(-17, -13), A(-15, 3), A(-7, 14), A(-2, 25), A(6, 23), A(8, 10)], 0.55), T, { linha: 3 }, () => {
      mancha(c, x, y0, 15, 20, [200, 60, 45], 0.22 + 0.5 * k.rubor); mancha(c, A(1, 2)[0], A(1, 2)[1], 9 * or, 12 * or, T.funda, 0.6);
      risco(c, A(5, -15), A(-14, -24), A(-8, 6), 2.6, css(T.funda, 0.7)); risco(c, A(-6, -9), A(-4, 6), A(3, 8), 2.4, css(T.funda, 0.6)); risco(c, A(8, -2), A(4, 1), A(6, 8), 3, css(T.funda, 0.6));
    });
    if (F.brinco) { c.fillStyle = F.brinco; c.beginPath(); c.arc(x + 2, y0 + 27 * or, 5, 0, TAU); c.fill(); c.strokeStyle = 'rgba(60,40,10,0.8)'; c.lineWidth = 1.5; c.stroke(); }
  }

  // ------------------------------------------------------------ três quartos
  /** contorno da cabeça a três quartos: lado de lá com osso da sobrancelha, maçã e queixo; lado de cá com maxilar e nuca */
  function contorno34(G, u, q, k, olhoY) {
    const { F, cx, half, cr } = G, v = Math.abs(u), cri = !!F.infantil, w = (y) => G.R.larguraEm(F, q, y, cri), Q = (G.R.QUEIXOS[F.queixoTipo] || G.R.QUEIXOS.redondo), bo = F.bochY || 0;
    const c = (y) => mix(6, 35, lim((y - 4) / (q - 8))) * v, gordo = Math.pow(Math.max(1, F.boch || 1), -0.8), longe = [[-60, 0.95], [20, 0.89 * gordo], [46, 0.81 * gordo], [q * 0.76, 0.71], [q, 0.78]], L = (y, d = 0) => [c(y) + w(y) * tabela(longe, y) + d, y], C = (y, d = 0) => [c(y) - w(y) + d, y];
    const p = [[cx + 4, -cr], [cx + half * 0.52, -cr * 0.93], [cx + half * 0.92, -cr * 0.62], L(olhoY - 32, 2), L(olhoY - 4, -4), L(30 + bo, 1), L(Math.min(48 + bo, q * 0.62)), L(q * 0.78), [c(q) + W0(F) * Q.bx(F.mand) * 0.78, q * Q.by], [c(q) + 1, q + Q.meio],
      [c(q) - W0(F) * Q.bx(F.mand), q * Q.by - 1], C(q * 0.78, 2), [Math.min(C(q * 0.55)[0], cx - half * 0.72), q * 0.55], [cx - half * 0.9, 34], [cx - half * 0.99, 8], [cx - half, -22], [cx - half * 0.93, -cr * 0.62], [cx - half * 0.55, -cr * 0.92]];
    return p;
  }
  const W0 = (F) => F.larg;

  // ------------------------------------------------------------ barba (as duas vistas)
  /** pedaço do contorno pronto entre dois pontos, passando pelo queixo, afastado para fora */
  function arco(pts, a, b, folga, centro) {
    const perto = (p) => pts.reduce((m, v, i) => { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); return d < m[0] ? [d, i] : m; }, [1e9, 0])[1], n = pts.length, i0 = perto(a), i1 = perto(b), r = [];
    const total = (i1 - i0 + n) % n || 1; for (let i = i0; ; i = (i + 1) % n) { const [x, y] = pts[i], j = ((i - i0 + n) % n) / total, fo = folga * lim(Math.min(j, 1 - j) * 7), d = Math.hypot(x - centro[0], y - centro[1]) || 1; r.push([x + ((x - centro[0]) / d) * fo, y + ((y - centro[1]) / d) * fo]); if (i === i1) break; }
    return r.filter((_, i) => i % 3 === 0 || i === r.length - 1);
  }
  /** g: mx (meio da boca), my, q, xc (canto da boca, lado de cá), frente (x do contorno na altura da boca), queixoX */
  function barba(c, G, k, g, cabeca) {
    const { F } = G, { tons, macia, volume, fios, pontos, css } = G.R, t = tons(F.corBarba || F.cabelo), tipo = F.barba, { my, q, xc, queixoX } = g, pts = cabeca.pts, C = [xc, 10];
    const corpo = (f, n, seed) => volume(c, f, t, { linha: 2.4 }, () => pontos(c, f, css(t.alta, 0.34), n, seed));
    const xs = G.X(76, 0), xo = G.X(86, 14), y0 = my - 18, meioB = (F.bocaW || 1) * 6 + 8;
    const ponta = [g.frente, y0 + 2], pe = [xo - 6, G.perfil ? 34 : 50], costa = [[xo - 3, 24], [xo + 2, -12], [xs + 6, -13]];
    const cheia = (folga, longa) => {
      const a = arco(pts, ponta, pe, folga, C); if (longa) a.forEach((p) => { const e = Math.exp(-(((p[0] - queixoX) / 34) ** 2)); if (p[1] > q - 26) { p[1] += longa * e; p[0] -= 4 * e; } });
      const dentro = [[xs + 12, 14], [mix(xs, xc, 0.42), Math.min(36, y0 - 4)], [xc - meioB, y0], ...(G.perfil ? [[mix(xc, g.frente, 0.5), y0 - 1]] : [[g.mx - 18, y0 - 1], [g.mx, y0 + 2], [mix(g.mx, g.frente, 0.6), y0 - 1]])];
      return macia([...costa, ...dentro, ...a], 0.5);
    };
    if (tipo === 'porfazer') { const f = cheia(0); c.save(); c.clip(cabeca.p); c.clip(f.p); c.fillStyle = css(t.base, 0.2); c.fill(f.p); c.restore(); c.save(); c.clip(cabeca.p); pontos(c, f, css(t.funda, 0.5), 800, 17); c.restore(); return; }
    if (tipo === 'cheia') return corpo(cheia(5), 500, 43);
    if (tipo === 'longa') { const f = cheia(8, 60); volume(c, f, t, { linha: 2.8 }, () => fios(c, [[xo, 10], [xo + 8, 60], [queixoX - 34, q + 6], [queixoX - 6, q + 62]], [[g.frente, my - 8], [g.frente + 4, my + 30], [queixoX + 16, q + 14], [queixoX, q + 62]], 90, t, 47, 1.6)); return; }
    if (tipo === 'costeletas') { const y = q * 0.66, a = xo - 4; return corpo(macia([[xs + 5, -14], [xs + 7, 12], [xs + 17, 34], [xs + 19, y - 8], [xs + 6, y + 1], [a + 4, y - 14], [a + 2, 28], [xo + 3, -10]], 0.45), 90, 46); }
    const frente = (de, folga, tras) => arco(pts, [g.frente, de], [queixoX - tras, q], folga, C);
    if (tipo === 'cavanhaque' && !G.perfil) { const x = g.mx, e = Math.min(1.25, Math.max(0.85, F.bocaW || 1)); return corpo(macia([[x - 29 * e, my + 1], [x - 19 * e, my - 3], [x - 15 * e, my + 17], [x, my + 14], [x + 12 * e, my + 17], [x + 15 * e, my - 3], [x + 23 * e, my + 1], [x + 19 * e, q - 5], [queixoX, q + 8], [x - 24 * e, q - 4]], 0.45), 110, 41); }
    if (tipo === 'cavanhaque') { const a = frente(my + 6, 4, 22); return corpo(macia([...a, [xc - 6, mix(my, q, 0.62)], [xc - 7, my + 1], [xc + 4, my - 3], [xc + 9, my + 14], [g.frente - 10, my + 15]], 0.45), 110, 41); }
    if (tipo === 'queixo') { const b = G.perfil ? [[g.frente - 6, my + 21]] : [[g.mx - 15, my + 21], [g.mx, my + 18], [g.mx + 13, my + 21]], a = G.perfil ? frente(my + 22, 5, 16) : [[queixoX + 15, q - 3], [queixoX, q + 9], [queixoX - 15, q - 2]]; corpo(macia([...b, ...a, ...(G.perfil ? [[queixoX - 14, q - 12]] : [])], 0.55), 70, 39); }
  }

  // ------------------------------------------------------------ perfil: contorno
  // pontos do nariz em unidades de F.nariz: x para a frente do rosto, y a partir da base; fim = onde encontra o lábio; asa = tamanho da narina
  const NARIZ = {
    botao:      { p: [[3, -13], [9, -9], [13, -3], [10, 3]], fim: 6, asa: 0.72 },
    bola:       { p: [[5, -21], [13, -15], [20, -6], [18, 4], [10, 9]], fim: 10, asa: 0.95 },
    batata:     { p: [[6, -22], [14, -14], [22, -4], [20, 5], [11, 8]], fim: 9, asa: 1.12 },
    largo:      { p: [[5, -18], [12, -11], [18, -3], [15, 4], [8, 6]], fim: 7, asa: 1.15 },
    reto:       { p: [[4, -26], [11, -14], [19, -3], [16, 4], [8, 7]], fim: 8, asa: 0.92 },
    fino:       { p: [[5, -25], [13, -12], [21, 0], [15, 6], [7, 8]], fim: 9, asa: 0.74 },
    gancho:     { p: [[9, -29], [16, -18], [19, -6], [19, 5], [13, 10], [6, 9]], fim: 11, asa: 0.9 },
    triangular: { p: [[5, -22], [12, -9], [21, 3], [13, 7], [6, 7]], fim: 8, asa: 0.95 },
    arrebitado: { p: [[3, -19], [7, -12], [16, -8], [17, -2], [9, 3]], fim: 4, asa: 0.85 }
  };
  const QX = { redondo: [0, 0], pontudo: [3, 1], quadrado: [2, 1], furo: [1, 1], recuado: [-11, -2], duplo: [-3, 0], saliente: [8, 0] }; // [avanço do queixo, descida]
  function contornoPerfil(G, k, m) {
    const { F, P, cr } = G, N = NARIZ[F.narizTipo] || NARIZ.reto, { fr, olhoY, ny, nn, my, q, yC, yB, gC, gB } = m, [qx, qy] = QX[F.queixoTipo] || QX.redondo, j = F.mand, ja = k.mand_abre, ab = lim((yB - yC) / 14);
    const testa = F.infantil ? 3 : F.sexo === 'm' ? -1 : 1, osso = F.infantil ? 0 : F.sexo === 'm' || F.bigode ? 3 : 1, xq = fr - 4 + qx - ja * 7, cheio = lim(((F.boch || 1) - 0.96) / 0.16) * 0.6 + (F.infantil ? 0.4 : 0), yn = q * (0.63 + 0.08 * j + 0.1 * cheio);
    const nariz = N.p.map(([x, y]) => [fr - 2 + x * nn, ny + y * nn]).filter((p) => p[1] > olhoY + 3);
    const p = [[-0.14 * P, -cr], [0.36 * P, -cr * 0.93], [0.7 * P, -cr * 0.7], [fr + testa, Math.min(olhoY - 46, -cr * 0.36)], [fr + osso, olhoY - 27], [fr - 5, olhoY - 5], ...nariz, [fr + 1, ny + N.fim * nn], [fr + 2, yC - 7.6 * gC - 1], [fr + 1 - ab * 5, (yC + yB) / 2], [fr - 1 - ja * 5, yB + 9 * gB],
      [fr - 6 - ja * 6 + qx * 0.4, Math.min(q - 15, yB + 10.5 * gB + 4)], [xq, q - 10 + qy], [xq - 7, q + 1 + qy], [xq - 24, q + 2 + qy + (F.queixoTipo === 'duplo' ? 3 : 0)], [0.3 * P, q * (0.95 + 0.04 * cheio) + (F.queixoTipo === 'duplo' ? 9 : 0)], [0.06 * P, yn + 13], [-0.12 * P, yn], [-0.36 * P, Math.min(yn - 10, 58)], [-0.66 * P, 48], [-0.93 * P, 26], [-1.08 * P, -8], [-1.09 * P, -36], [-0.95 * P, -cr * 0.68], [-0.58 * P, -cr * 0.93]];
    return { p, xq, yq: q + qy, yn };
  }

  // ------------------------------------------------------------ perfil: olho, nariz, boca
  function olhoPerfil(c, F, k, S, s, x, y, w, T, R) {
    const { mancha, curva, css, rgb, mis, mul, risco } = R, O = F.olho * 1.13, OA = O * (F.olhoAlt || 1), sup = k['palp_sup_' + S], inf = k['palp_inf_' + S], boch = k.bochecha, riso = Math.max(0, k['boca_canto_' + S]);
    const ap = 1 + sup - (F.palpebra || 0) * (sup > -0.9 ? 1 : 0), fechY = 5 - inf * 12 - boch * 4;
    const baixoAberto = 10 * OA - inf * 11 * OA - boch * 3.5 - riso * inf * 2 + Math.max(0, sup) * 2.5, cima = ap <= 1 ? mix(fechY, -14 * OA, ap) : -14 * OA - (ap - 1) * 8 * OA, baixo = Math.max(cima, mix(fechY, baixoAberto, lim(ap * 1.6)));
    const cy = 1 + Math.max(0, k['sobr_int_' + S]) * 2 - k['sobr_ext_' + S] * 2 - (F.olhoIncl || 0) * 0.8, xt = -w; // canto de trás; a frente do olho fica em x = 0
    c.save(); c.translate(x, y); mancha(c, -w * 0.45, -3, w * 0.95, 21 * O, T.sombra, 0.34);
    const cimaF = [-1, mix(cima, 0, 0.22)], baixoF = [-3.5, mix(baixo, 0, 0.12)], sC1 = [xt * 0.62, mix(cy, cima, 1.12)], sC2 = [xt * 0.24, cima * 1.08 - 0.5], iC1 = [xt * 0.24, baixo * 1.06 + 0.5], iC2 = [xt * 0.66, mix(cy, baixo, 0.95)];
    if (baixo - cima > 0.8) {
      const f = new Path2D(); f.moveTo(xt, cy); f.bezierCurveTo(...sC1, ...sC2, ...cimaF); f.quadraticCurveTo(3.4, mix(cima, baixo, 0.45), ...baixoF); f.bezierCurveTo(...iC1, ...iC2, xt, cy);
      c.save(); c.clip(f);
      const g = c.createRadialGradient(-w * 0.3, 0, 3, -w * 0.3, 0, w); g.addColorStop(0, '#fffdf8'); g.addColorStop(0.7, '#f8f0e6'); g.addColorStop(1, '#cdb2a4'); c.fillStyle = g; c.fillRect(xt - 4, -46, w + 12, 92);
      const r = 12.4 * O * (F.irisTam || 1), o = k.olhar_x * s, paraCa = Math.max(0, -o), ix = -r * 0.3 - paraCa * w * 0.34 + Math.max(0, o) * 1.5, iy = -1.5 - k.olhar_y * 8.5 - Math.max(0, k.olhar_y - 0.8) * 50, rx = r * (0.52 + 0.3 * paraCa), I = rgb(F.iris);
      c.save(); c.translate(ix, iy); c.scale(rx / r, 1);
      const gi = c.createRadialGradient(0, r * 0.45, 1, 0, 0, r); gi.addColorStop(0, css(mis(I, [240, 170, 90], 0.55))); gi.addColorStop(0.6, css(mis(I, [160, 96, 44], 0.2))); gi.addColorStop(1, css(mul(I, 0.35, 0.3, 0.3))); c.fillStyle = gi; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      for (let i = 0; i < 14; i++) { const a = i * 0.449, z = (d) => [Math.cos(a) * r * d, Math.sin(a) * r * d]; risco(c, z(0.5), z(0.7), z(0.92), 0.7, css(mis(I, [255, 200, 130], 0.4), 0.5)); }
      c.strokeStyle = css(mul(I, 0.25, 0.2, 0.2)); c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
      c.fillStyle = '#0c0606'; c.beginPath(); c.arc(r * 0.16, 0, r * (0.5 + 0.27 * k.pupila), 0, TAU); c.fill(); c.restore();
      const gs = c.createLinearGradient(0, cima, 0, cima + 12); gs.addColorStop(0, 'rgba(40,14,20,0.55)'); gs.addColorStop(1, 'rgba(40,14,20,0)'); c.fillStyle = gs; c.fillRect(xt - 4, -46, w + 12, 92);
      c.fillStyle = 'rgba(255,255,255,0.97)'; c.beginPath(); c.ellipse(ix - rx * 0.3, iy - r * 0.34, r * 0.2, r * 0.3, -0.2, 0, TAU); c.fill();
      if (k.lagrima > 0) { c.fillStyle = `rgba(205,235,255,${0.75 * lim(k.lagrima * 2.5)})`; c.beginPath(); c.ellipse(-w * 0.4, baixo - 1, w * 0.4, 2 + 3 * k.lagrima, 0, 0, TAU); c.fill(); mancha(c, -w * 0.4, 0, w * 0.9, 20, [220, 80, 70], 0.22 * k.lagrima); }
      c.restore();
      curva(c, cimaF, [2, mix(cima, baixo, 0.3)], [2, mix(cima, baixo, 0.6)], baixoF, 1.7, css(T.linha, 0.55)); // frente do globo
    }
    // pálpebra de cima, dobra, cílios
    const dobra = Math.min(-17.5 * OA, cima - 6), fecha = lim(1 - ap), d1 = [xt * 0.66, mix(cy, dobra, 1.02)], d2 = [xt * 0.2, dobra * 1.04], dF = [1, mix(dobra, 0, 0.16)];
    const pa = new Path2D(); pa.moveTo(xt - 2, cy); pa.bezierCurveTo(...d1, ...d2, ...dF); pa.quadraticCurveTo(4, mix(dobra, cima, 0.6), ...cimaF); pa.bezierCurveTo(...sC2, ...sC1, xt - 2, cy);
    const gp = c.createLinearGradient(0, dobra, 0, Math.max(cima, dobra + 4)); gp.addColorStop(0, css(T.base)); gp.addColorStop(0.75, css(mis(T.base, T.luz, fecha))); gp.addColorStop(1, css(mis(T.base, T.sombra, 0.7))); c.fillStyle = gp; c.fill(pa);
    curva(c, [xt * 0.94, cy - 5], [d1[0], d1[1] - 1], [d2[0], d2[1] - 1], [0, dF[1]], 2, css(T.funda, 0.55));
    const cilio = css(mul(T.linha, 0.5, 0.45, 0.45)); curva(c, [xt - 1, cy], sC1, sC2, [cimaF[0] + 1.5, cimaF[1]], F.cilios ? 6 : 5, cilio);
    if (F.cilios) for (let i = 0; i < 3; i++) { const a = [cimaF[0] + 1 - i * 5, cimaF[1] - i * 1.4]; risco(c, a, [a[0] + 5, a[1] + 1 + fecha * 3], [a[0] + 9 - i, a[1] - 5 + fecha * 11], 2, cilio); }
    curva(c, [xt * 0.92, cy + 1], iC2, iC1, baixoF, 2.2, css(T.linha, 0.7 * lim(ap * 2)));
    const bolsa = lim(inf * 0.8 + boch * 0.6 + (F.idosa ? 0.4 : 0) + (F.bolsa || 0)), yb = baixo + 8 - boch * 1.5;
    if (bolsa > 0.02) { mancha(c, -w * 0.45, baixo + 4, w * 0.6, 6, T.alta, 0.55 * Math.max(inf, boch)); curva(c, [xt * 0.92, yb - 3], [xt * 0.6, yb + 4], [xt * 0.3, yb + 4], [-3, yb - 2], 2.2, css(T.funda, 0.6 * bolsa)); }
    mancha(c, -w * 0.45, baixo + 9, w * 0.8, 11, [92, 58, 96], 0.75 * k.palidez * inf);
    const pg = lim((inf * 0.55 + boch * 0.6) * (0.35 + riso) + (F.idosa ? 0.3 : 0)); if (pg > 0.03) for (let i = -1; i <= 1; i++) risco(c, [xt - 5, cy + i * 4], [xt - 11, cy + i * 8 - 1], [xt - 18 - pg * 4, cy + i * 12 - 1], 1.7 * (0.5 + pg * 0.6), css(T.funda, 0.8 * pg));
    c.restore(); return { baixo, cima };
  }

  /** medidas da boca, as mesmas contas de boca() em rosto.js, vistas de lado */
  function medeBoca(F, k, S, my, fr) {
    const v = k['boca_canto_' + S], riso = Math.max(0, v), med = (k.boca_canto_E + k.boca_canto_D) / 2, bico = k.boca_bico, aperta = k.labio_aperta, jaw = k.mand_abre * 31, furo = bico * (1 - lim(aperta * 1.6)), l = S === 'E' ? 1 : -1;
    const w = 27 * (1 + 0.46 * k.boca_larga + 0.12 * riso) * (1 - 0.45 * bico) * (1 - 0.1 * aperta) * (F.infantil ? 0.94 : 1) * (F.bocaW || 1);
    const sobe = k.labio_sup * 8 + k.dentes * 4 + furo * 3 + Math.min(2.5, jaw * 0.2), desce = k.labio_inf * 9 + k.dentes * 4 + jaw + k.lingua * 3 + Math.max(0, k.lingua - 0.35) * 16 + furo * 8;
    const yC = my - sobe + med * 2.5 - jaw * 0.06, yB = Math.max(yC, my + desce + med * 2.5), gr = F.fina * (1 - 0.72 * aperta * (1 - bico)) * (1 + 0.15 * bico) * (1 - 0.2 * riso), gC = gr * (F.labioCima || 1), gB = gr * (F.labioBaixo || 1);
    return { v, w, bico, aperta, jaw, yC, yB, gC, gB, xm: fr + 1, xc: fr + 1 - Math.min(36, w * 0.7) + bico * 4, yc: my - v * 14 - ((F.bocaIncl || 0) + l * (F.bocaTorta || 0)) * 14 * (1 - 0.8 * Math.abs(v)) + jaw * (0.46 - 0.34 * riso), aberta: lim((sobe + desce) / 10) };
  }
  function bocaPerfil(c, F, k, b, my, T, R, cabeca) {
    const { css, mis, mul, rgb, mancha, risco } = R, { xm, xc, yc, yC, yB, gC, gB, bico, aperta, jaw, aberta, v } = b;
    const L = mis(rgb(F.labio), [176, 162, 160], 0.55 * k.palidez), linha = css(mul(L, 0.36, 0.2, 0.22)), xl = xm + 2.5 + 2.6 * gC + bico * 8, xb = xm - 0.5 + 2.4 * gB - k.mand_abre * 5 + bico * 7, xx = mix(xc, xm, 0.55);
    const larga = lim((yB - yC - 8) / 22), xxB = mix(xc, xm, 0.55 - 0.22 * larga), hC = 7.6 * gC, hB = Math.max(10.5 * gB, 7 * larga), mC = mix(yc, yC, 0.86), mB = mix(yc, yB, 0.94), garganta = [Math.min(xl, xb) - 5 * lim((yB - yC) / 12) - 1, (yC + yB) / 2];
    if (yB - yC > 0.6) {
      c.save(); c.beginPath(); c.moveTo(xc, yc); c.quadraticCurveTo(xx, mC, xl, yC); c.quadraticCurveTo(...garganta, xb, yB); c.quadraticCurveTo(xxB, mB, xc, yc); c.closePath(); c.clip();
      const g = c.createLinearGradient(0, yC - 4, 0, yB); g.addColorStop(0, '#2a0a0f'); g.addColorStop(1, '#5c1f26'); c.fillStyle = g; c.fillRect(xc - 6, yC - 40, xl - xc + 20, yB - yC + 80);
      const alt = yB - yC, D = F.dentes || R.DENTES.mulher; if (alt > 8) { c.fillStyle = '#b8565a'; c.beginPath(); c.ellipse(mix(xc, xb, 0.55), yB + 3, (xb - xc) * 0.46, Math.min(15, 3 + alt * 0.34), 0, 0, TAU); c.fill(); }
      if (k.lingua > 0.45 && k.lingua <= 0.75 && alt > 5) { c.fillStyle = '#c4605f'; c.beginPath(); c.ellipse(xl - 9, my + 6, 7, 4.5, 0, 0, TAU); c.fill(); }
      // arcada: a borda da frente acompanha o lábio, o fundo escurece
      const arcada = (y0, y1, x1, cor, larg) => { const gd = c.createLinearGradient(x1 - larg, 0, x1, 0); gd.addColorStop(0, css(mul(cor, 0.62, 0.5, 0.5))); gd.addColorStop(0.45, css(cor)); gd.addColorStop(1, css(cor)); c.fillStyle = gd; c.beginPath(); c.moveTo(x1 - larg, y0); c.lineTo(x1 - 1, y0); c.quadraticCurveTo(x1 + 1, (y0 + y1) / 2, x1 - 0.5, y1); c.lineTo(x1 - larg * 0.55, y1 - 0.6); c.lineTo(x1 - larg, mix(y0, y1, 0.5)); c.closePath(); c.fill(); };
      const larg = Math.max(8, (xl - xc) * 0.72), yInf = my + 6 + jaw * 0.95 - 2 * k.dentes;
      if (!D.sem) arcada(yInf + 14, yInf, xb - 3, mul(D.cor, 0.84, 0.81, 0.78), larg * (D.bebe ? 0.4 : 0.8));
      if (bico < 0.75) {
        if (D.sem || D.bebe) { c.fillStyle = '#b4636a'; c.fillRect(xl - larg, my - 40, larg - 2, 40); }
        else {
          const y1 = my + 4.5 + 1.5 * k.dentes + D.alt + D.centrais * 0.6; c.fillStyle = '#9a4a50'; c.fillRect(xl - larg, my - 40, larg - 3, 31); arcada(my - 9.5, y1, xl - 3, mul(D.cor, 1 - 0.25 * bico, 1 - 0.3 * bico, 1 - 0.3 * bico), larg);
          for (const f of [0.3, 0.56]) risco(c, [xl - 3 - larg * f, my - 6], [xl - 3 - larg * f, my], [xl - 3 - larg * f, y1 - 0.5], 0.7, 'rgba(120,90,80,0.35)');
          if (D.falta) { c.fillStyle = '#2a0a0f'; c.fillRect(xl - 3 - larg * 0.56, my - 7, larg * 0.24, 20); }
          if (D.ouro !== undefined) { c.fillStyle = '#e2b13c'; c.fillRect(xl - 3 - larg * 0.54, my - 8, larg * 0.22, y1 - my + 7); }
          if (D.aparelho) { c.strokeStyle = 'rgba(110,124,140,0.95)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(xl - larg, y1 - 5); c.lineTo(xl - 3, y1 - 4); c.stroke(); for (let i = 0; i < 4; i++) { c.fillStyle = '#c9d4de'; c.fillRect(xl - 7 - i * larg * 0.24, y1 - 6, 3.6, 4); c.fillStyle = D.aparelho; c.fillRect(xl - 6 - i * larg * 0.24, y1 - 5, 1.8, 1.8); } }
        }
      }
      const gs = c.createLinearGradient(0, yC - 3, 0, yC + 6); gs.addColorStop(0, 'rgba(30,4,8,0.55)'); gs.addColorStop(1, 'rgba(30,4,8,0)'); c.fillStyle = gs; c.fillRect(xc - 6, yC - 40, xl - xc + 20, 52);
      c.restore(); c.strokeStyle = css(T.linha, 0.8); c.lineWidth = 1.6; c.beginPath(); c.moveTo(xl - 1, yC); c.quadraticCurveTo(...garganta, xb - 1, yB); c.stroke();
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    const cima = () => { c.beginPath(); c.moveTo(xc, yc); c.quadraticCurveTo(xx, mC, xl - 1, yC); c.bezierCurveTo(xl + 2.4, yC - 0.4, xl + 1, yC - hC * 0.6, xm + 1.5 + bico * 5, yC - hC - 0.5); c.quadraticCurveTo(xx, mC - hC * 0.72, xc, yc); }, baixo = () => { c.beginPath(); c.moveTo(xc, yc); c.quadraticCurveTo(xxB, mB, xb - 1, yB); c.bezierCurveTo(xb + 3, yB + hB * 0.15, xb + 2, yB + hB * 0.85, xb - 3.5 - gB * 1.5, yB + hB); c.quadraticCurveTo(xxB - 5 * larga, mB + hB * 0.8, xc, yc); };
    const cw = [[[xl - 1, yC], [xl + 2.4, yC - 0.4], [xl + 1, yC - hC * 0.6], [xm + 1.5 + bico * 5, yC - hC - 0.5]], [[xb - 1, yB], [xb + 3, yB + hB * 0.15], [xb + 2, yB + hB * 0.85], [xb - 3.5 - gB * 1.5, yB + hB]]]; for (const p of cw) R.curva(c, ...p, 3.4, css(T.linha, 0.85)); // contorno só na frente
    c.fillStyle = css(mis(L, T.base, 0.2)); cima(); c.fill(); c.fillStyle = css(L); baixo(); c.fill(); c.save(); baixo(); c.clip(); mancha(c, xb - 5, yB + hB * 0.42, 7, 2.8 * gB, [255, 214, 196], 0.6); c.restore();
    c.strokeStyle = linha; c.lineWidth = mix(3, 1.8, aberta) + 1.2 * aperta * (1 - aberta); c.beginPath(); c.moveTo(xc, yc); c.quadraticCurveTo(xx, mC, xl, yC); c.stroke();
    if (aberta > 0.05) { c.lineWidth = 1.1; c.strokeStyle = css(mul(L, 0.6, 0.45, 0.45), 0.8); c.beginPath(); c.moveTo(xc, yc); c.quadraticCurveTo(xxB, mB, xb, yB); c.stroke(); }
    if (k.lingua > 0.42) { const e = (k.lingua - 0.35) / 0.65, sai = lim(e * 2.5), y0 = yB - 4, len = 30 * e; c.beginPath(); c.moveTo(xb - 12, y0 + 2); c.quadraticCurveTo(xb - 2, y0 - 3, xb - 1 + 12 * sai, y0 + 2 + len * 0.2); c.bezierCurveTo(xb - 1 + 17 * sai, y0 + len * 0.6, xb - 1 + 13 * sai, y0 + len * 1.1, xb - 1 + 6 * sai, y0 + len * 1.08); c.bezierCurveTo(xb - 2, y0 + len, xb + 1, y0 + len * 0.5, xb - 4, y0 + 7); c.closePath(); c.fillStyle = '#df6a68'; c.fill(); c.strokeStyle = 'rgba(110,30,36,0.85)'; c.lineWidth = 2; c.stroke(); }
    c.save(); c.clip(cabeca.p);
    if (v > 0.08) risco(c, [xc - 1, yc - 8], [xc - 8, yc - 1], [xc - 2, yc + 7], 2.8, css(T.funda, lim(v) * 0.75));
    if (v < -0.08) risco(c, [xc - 1, yc + 1], [xc - 7, yc + 7], [xc - 7, yc + 19], 3, css(T.funda, -v * (0.5 + 0.3 * F.ruga)));
    c.restore();
  }

  // ------------------------------------------------------------ perfil: óculos e chapéu
  function oculosPerfil(c, G, x, y) {
    const { F, R } = G, { macia, elipse, tons, css, curva } = R, tipo = F.oculos, meia = tipo === 'meialua'; if (!['redondo', 'quadrado', 'gatinho', 'meialua'].includes(tipo)) return;
    const t = tons(F.corOculos || { redondo: '#4a3426', quadrado: '#26262c', gatinho: '#a8283c', meialua: '#8a6a34' }[tipo]), hh = 24 * lim((F.olho || 1) * (F.olhoAlt || 1), 0.9, 1.25), hw = 9, y0 = y + (meia ? 13 : 0), Pp = (a, b) => [x + a * hw, y0 + b * hh];
    const f = tipo === 'redondo' ? elipse(x, y0, hw, hh * 1.06) : tipo === 'quadrado' ? macia([Pp(-1, -0.88), Pp(0, -0.95), Pp(1, -0.9), Pp(1.05, 0), Pp(0.9, 0.9), Pp(-0.1, 0.92), Pp(-0.95, 0.84), Pp(-1.05, 0)], 0.3) : tipo === 'gatinho' ? macia([Pp(-1.5, -1.12), Pp(0.1, -0.84), Pp(1, -0.6), Pp(0.9, 0.3), Pp(0.2, 0.86), Pp(-0.7, 0.72), Pp(-1.1, 0)], 0.5) : macia([Pp(-1, -0.18), Pp(0, -0.2), Pp(1, -0.18), Pp(0.7, 0.5), Pp(0, 0.76), Pp(-0.76, 0.46)], 0.42);
    const esp = { quadrado: 5.5, gatinho: 5, redondo: 3.8, meialua: 2.8 }[tipo], a = tipo === 'gatinho' ? Pp(-1.4, -0.98) : Pp(-1, meia ? -0.14 : -0.3), b = [G.orelhaX + 4, y - 12 + G.oy * 0.5];
    c.save(); c.lineJoin = 'round'; for (const [w, cor] of [[5.5, css(t.linha)], [2.6, css(t.base)]]) { curva(c, a, a, b, b, w, cor); curva(c, b, [b[0] - 8, b[1] + 1], [b[0] - 15, b[1] + 6], [b[0] - 17, b[1] + 16], w, cor); }
    c.fillStyle = 'rgba(200,230,255,0.16)'; c.fill(f.p); c.save(); c.clip(f.p); curva(c, Pp(-0.5, 0.3), Pp(-0.2, 0), Pp(0, -0.3), Pp(0.3, -0.6), 3, 'rgba(255,255,255,0.45)'); c.restore();
    c.strokeStyle = css(t.linha); c.lineWidth = esp + 2; c.stroke(f.p); c.strokeStyle = css(t.base); c.lineWidth = esp - 0.6; c.stroke(f.p); c.restore();
  }
  const TOPO = { blackpower: -172, cacheado: -156, moicano: -164, topete: -172, espetado: -162, coque: -164, dreads: -148, curtinho: -148 };
  function chapeuPerfil(c, G, olhoY) {
    const { F, R, cx, H } = G, { macia, volume, elipse, tons, curva, css, mancha } = R, tipo = F.chapeu, CORES = { bone: '#2f5f9e', palha: '#d8b45c', gorro: '#b23a36', lenco: '#c4486a', social: '#5a4434' }; if (!CORES[tipo]) return;
    const t = tons(F.corChapeu || CORES[tipo]), base = Math.min(H((olhoY + 20) / G.kc - 20 - 70), olhoY - 50), topo = H(TOPO[F.penteado] || -140), vol = F.penteado === 'blackpower' || F.penteado === 'cacheado', Rr = G.half + (vol ? 20 : 11), f = cx + Rr, b = cx - Rr, nuca = base + 15;
    // de lado o chapéu desce um pouco para a nuca
    const copa = (alt, folga = 0) => macia([[f - 4 + folga, base], [f - 3, mix(base, alt, 0.45)], [cx + Rr * 0.66, mix(base, alt, 0.88)], [cx, alt], [cx - Rr * 0.7, mix(base, alt, 0.86)], [b + 1, mix(base, alt, 0.4)], [b - folga, nuca], [cx - Rr * 0.4, mix(base, nuca, 0.75) - 1], [cx + Rr * 0.4, mix(base, nuca, 0.3) - 3]], 0.5);
    const faixa = (alt, cor, e = 0) => { const p = macia([[f + e, base - alt], [cx, mix(base, nuca, 0.45) - alt - 1], [b - e, nuca - alt], [b - e - 1, nuca], [cx, mix(base, nuca, 0.45) + 2], [f + e + 1, base]], 0.4); volume(c, p, cor, { linha: 2.6 }); };
    c.save(); c.lineCap = 'round'; mancha(c, f - 34, base + 5, 46, 10, [50, 20, 20], 0.4);
    if (tipo === 'bone') {
      volume(c, copa(topo), t, { linha: 3.6 }, () => { curva(c, [cx, topo], [cx + 34, topo + 6], [cx + Rr * 0.5, base - 40], [cx + Rr * 0.44, base], 2, css(t.funda, 0.8)); curva(c, [cx, topo], [cx - 34, topo + 6], [cx - Rr * 0.55, base - 36], [cx - Rr * 0.5, nuca], 2, css(t.funda, 0.8)); });
      volume(c, elipse(cx, topo + 1, 8, 5), t, { linha: 2.4 });
      volume(c, macia([[f - 34, base - 11], [f - 2, base - 17], [f + 30, base - 9], [f + 52, base + 5], [f + 48, base + 11], [f + 20, base + 4], [f - 30, base + 4]], 0.5), tons(F.corChapeu || '#24497a'), { linha: 3.4 });
    } else if (tipo === 'palha') {
      const y = mix(base, nuca, 0.4) - 12, trama = () => { for (let i = -15; i <= 15; i++) for (const [d, cor] of [[34, css(t.funda, 0.35)], [-34, css(t.alta, 0.4)]]) curva(c, [cx + i * 12, topo], [cx + i * 12 + d * 0.3, mix(topo, y, 0.3)], [cx + i * 12 + d * 0.6, mix(topo, y, 0.6)], [cx + i * 12 + d, y + 26], 1.3, cor); };
      volume(c, elipse(cx, y, Rr + 44, 21, -0.07), t, { linha: 3.6 }, trama);
      const alt = Math.min(topo, H(-148)); volume(c, macia([[f - 6, base - 13], [f - 9, mix(base, alt, 0.6)], [cx + Rr * 0.58, alt + 5], [cx, alt], [cx - Rr * 0.6, alt + 6], [b + 9, mix(base, alt, 0.55)], [b + 5, nuca - 17], [cx, y + 3]], 0.5), t, { linha: 3.6 }, trama);
      volume(c, macia([[f - 6, base - 31], [cx, y - 12], [b + 5, nuca - 34], [b + 4, nuca - 17], [cx, y + 5], [f - 5, base - 14]], 0.4), tons('#a8342c'), { linha: 2.6 });
    } else if (tipo === 'gorro') {
      const alto = topo - 6; volume(c, copa(alto, 1), t, { linha: 3.6 }, () => { for (let i = -4; i <= 4; i++) curva(c, [cx + i * Rr * 0.23, mix(base, nuca, 0.5)], [cx + i * Rr * 0.24, mix(base, alto, 0.6)], [cx + i * Rr * 0.13, alto + 10], [cx, alto], 2.2, css(t.funda, 0.5)); });
      faixa(23, t, 3); for (let i = -7; i <= 7; i++) { const x = cx + i * (Rr / 7.4), y = mix(base, nuca, (f - x) / (2 * Rr)) - 2; curva(c, [x, y - 1], [x, y - 6], [x, y - 12], [x, y - 17], 2.2, css(t.funda, 0.65)); }
      const pom = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, r = i % 2 ? 15 : 19; pom.push([cx + Math.cos(a) * r, alto - 8 + Math.sin(a) * r]); } volume(c, macia(pom, 0.6), tons('#ece2d0'), { linha: 2.8 });
    } else if (tipo === 'lenco') {
      const alt = Math.min(topo + 8, H(-134)), no = [b - 2, base + 40];
      for (const [px, py] of [[-34, 62], [-8, 76]]) volume(c, macia([[no[0] + 4, no[1]], [no[0] + px * 0.8 - 6, no[1] + py * 0.5], [no[0] + px, no[1] + py], [no[0] + px + 22, no[1] + py * 0.62]], 0.4), t, { linha: 3 });
      volume(c, macia([[f - 2, base + 2], [f - 1, mix(base, alt, 0.4)], [cx + Rr * 0.66, mix(base, alt, 0.88)], [cx, alt], [cx - Rr * 0.7, mix(base, alt, 0.86)], [b - 2, mix(base, alt, 0.36)], [b - 3, base + 38], [b + 12, base + 46], [cx - Rr * 0.3, base + 30], [cx + Rr * 0.25, base + 12]], 0.5), t, { linha: 3.4 }, () => { for (let j = 0; j < 10; j++) for (let i = -8; i <= 8; i++) { c.fillStyle = 'rgba(255,244,230,0.8)'; c.beginPath(); c.arc(cx + i * 22 + (j % 2) * 11, alt + j * 22, 3.2, 0, TAU); c.fill(); } for (const v of [-1, 1]) curva(c, [b + 4, base + 36], [cx - Rr * 0.5, base - 4 + v * 14], [cx, mix(base, alt, 0.4) + v * 16], [cx + Rr * 0.6, mix(base, alt, 0.5) + v * 16], 2.2, css(t.funda, 0.55)); });
      volume(c, elipse(...no, 13, 13), t, { linha: 3 });
    } else {
      const y = mix(base, nuca, 0.4) - 9, alt = Math.min(topo, H(-150)); volume(c, macia([[f + 34, base - 1], [f + 6, base - 14], [cx, y - 9], [b - 6, nuca - 18], [b - 30, nuca - 16], [b - 14, nuca - 2], [cx, y + 9], [f + 8, base + 5]], 0.5), t, { linha: 3.6 });
      volume(c, macia([[f - 9, base - 11], [f - 16, mix(base, alt, 0.6)], [f - 34, alt + 5], [f - 56, alt - 3], [cx, alt + 11], [cx - Rr * 0.5, alt + 3], [b + 18, mix(base, alt, 0.66)], [b + 9, nuca - 16], [cx, y - 1]], 0.48), t, { linha: 3.6 }, () => curva(c, [f - 30, alt + 14], [f - 44, alt + 26], [cx + 26, alt + 32], [cx + 6, alt + 30], 2.6, css(t.funda, 0.7)));
      volume(c, macia([[f - 11, base - 30], [cx, y - 21], [b + 11, nuca - 36], [b + 8, nuca - 16], [cx, y], [f - 8, base - 12]], 0.4), tons('#2a2024'), { linha: 2.6 });
    }
    c.restore();
  }

  // ------------------------------------------------------------ perfil inteiro
  /** k = canais já lidos por rosto.js; lado -1 espelha o canvas e avisa o pincel, para a luz continuar vindo da esquerda */
  function desenhar(c, k, F, lado) { rosto().pincel.espelhado(lado < 0, () => pinta(c, k, F, lado)); }
  function pinta(c, k, F, lado) {
    const G = geo(F, 'perfil'), R = G.R, { macia, volume, risco, mancha, curva, css, mis, mul, rgb, tons, tonsPele, gota, pontos, mecha } = R, s = lado, S = s > 0 ? 'D' : 'E', { P, W, novo } = G;
    let pele = mis(rgb(F.pele), [226, 221, 214], 0.62 * k.palidez); pele = mis(pele, [214, 84, 66], 0.14 * k.rubor);
    const T = tonsPele(pele), cab = tons(F.cabelo), roupa = tons(F.roupa), n = F.pesc, inc = k.cab_incl, ey = F.olhoDy || 0, franz = k.sobr_franzir;
    const i1 = k['sobr_int_' + S], i2 = k['sobr_ext_' + S], riso = Math.max(0, k['boca_canto_' + S]), vira = -k.cab_giro * s * 4; // giro: o rosto vem um pouco para quem olha, ou foge
    const fr = 0.86 * P, na = k.nariz, nn = F.nariz * (1 + 0.16 * na), my = 62 + (F.bocaDy || 0) + (F.bigode ? 9 : 0) - k.nariz * 2, ny = 35 + (F.narizDy || 0) - na * 4.5 - k.labio_sup * 1.5, olhoY = ey, b = medeBoca(F, k, S, my, fr);
    const q = Math.max(F.queixo + k.mand_abre * 22, b.yB + 10.5 * b.gB + 12), m = Object.assign({ fr, olhoY, ny, nn, my, q }, b), con = contornoPerfil(G, k, m), pts = R.suave(con.p, 3.2, 170), cabeca = Object.assign(macia(pts, 0.5), { pts });
    const sobe = novo ? -Math.max(0, F.queixo - 108) * 0.7 + Math.max(0, 100 - F.queixo) * 0.85 : 0, gira = () => { c.translate(-0.1 * P, 92); c.rotate(-inc * 0.27 + k.cab_tomba * s * 0.05); c.translate(0.1 * P, -92 + sobe + Math.abs(k.cab_tomba) * 3); };
    c.save(); c.scale(1.2, 1.2); c.translate(0, -6); c.scale(s, 1);
    c.save(); gira(); cabeloTras(c, G, cab); c.restore();
    if (!F.semTronco) {
      const z = n * 0.92, x0 = -0.2 * P;
      volume(c, macia([[x0 - z + 2, 30], [x0 + z + 6, 30], [x0 + z + 2, 84], [x0 + z - 2, 128], [x0 - 4, 144], [x0 - z - 10, 128], [x0 - z - 2, 84]], 0.4), T, { linha: 3.4 }, () => { mancha(c, x0 + 14, con.yn + 16, n * 1.6, 34, T.sombra, 0.85); mancha(c, x0 + 22, con.yn + 14, n * 1.1, 24, T.funda, 0.5); mancha(c, x0 - z * 0.5, 54, z * 1.2, 20, T.sombra, 0.7); });
      volume(c, macia([[x0 - z - 14, 120], [x0 - 4, 125], [x0 + z + 2, 122], [x0 + z + 26, 142], [x0 + z + 34, 172], [x0, 174], [x0 - z - 44, 172], [x0 - z - 36, 138]], 0.45), roupa, { linha: 4 });
    }
    gira();
    const xo = fr - 9 + vira * 0.5; // frente do olho
    volume(c, cabeca, T, { linha: 0 }, () => {
      const sb = Math.max(k.bochecha, riso * 0.35), xb = fr - 40 + vira;
      mancha(c, 0.3 * P, -62, 58, 34, T.alta, 0.42); mancha(c, xo - 16, -2, 32, 24, T.sombra, 0.4);
      mancha(c, xb, 42 - sb * 12, 28, 20, [214, 92, 74], F.corado === undefined ? 0.22 : F.corado); mancha(c, xb + 3, 31 - sb * 12, 24 + sb * 5, 13 + sb * 3, T.alta, 0.3 + 0.5 * k.bochecha); mancha(c, xb, 52 - sb * 8, 24, 9, T.funda, 0.34 * k.bochecha);
      mancha(c, xb - 4, 30, 46, 28, [216, 46, 40], 0.65 * k.rubor); mancha(c, fr + 4, ny - 4, 26, 18, [216, 60, 40], 0.12 + 0.4 * Math.max(k.rubor * 0.8, k.lagrima)); mancha(c, 0.3 * P, -50, 74, 30, [216, 60, 46], 0.18 * k.rubor);
      mancha(c, 0.2 * P, -46, 96, 50, [128, 150, 176], 0.36 * k.palidez); mancha(c, xb, 60, 60, 40, [128, 150, 160], 0.2 * k.palidez);
      mancha(c, con.xq - 8, q - 8, 18, 11, T.alta, 0.4); mancha(c, 0.12 * P, con.yn + 6, 46, 15, T.sombra, 0.75); mancha(c, -0.5 * P, 48, 50, 22, T.sombra, 0.6);
      if (!(novo && ['careca', 'bebe', 'calvo'].includes(F.penteado))) mancha(c, 0.1 * P, G.H(-76), 96, 30, T.funda, 0.4);
      if (F.encovado) { mancha(c, 0.24 * P, 56, 22, 26, T.funda, 0.55 * F.encovado * (1 - 0.6 * k.bochecha)); mancha(c, 0.4 * P, 22, 24, 8, T.alta, 0.6 * F.encovado); }
      if (F.boch > 1.05) { const y = 42 + (F.bochY || 0) - k.bochecha * 8; mancha(c, xb - 2, y, 28, 22, T.alta, 0.4); risco(c, [xb - 22, y + 16], [xb - 6, y + 32], [xb + 12, y + 22], 2.4, css(T.funda, 0.32)); }
      if (F.idosa || F.vinco > 0.1) risco(c, [0.34 * P, q * 0.84], [0.2 * P, q * 0.9], [0.06 * P, con.yn + 4], 2.6, css(T.funda, 0.28));
    });
    { // contorno: some onde a cabeça encontra o pescoço
      const x = -0.42 * P, y = 54, g = c.createRadialGradient(x, y, n * 0.6, x, y, n * 1.2); g.addColorStop(0, css(T.linha, F.semTronco ? 0.12 : 0)); g.addColorStop(1, css(T.linha)); c.strokeStyle = g; c.lineWidth = novo ? 3.8 : 4.4; c.lineJoin = 'round'; c.stroke(cabeca.p);
      if (F.queixoTipo === 'furo') risco(c, [con.xq + 1, q - 13], [con.xq - 7, q - 9], [con.xq - 5, q - 4], 3, css(T.funda, 0.55));
      if (F.queixoTipo === 'duplo') curva(c, [con.xq - 14, q - 3], [con.xq - 28, q + 1], [0.34 * P, q - 2], [0.18 * P, q * 0.84], 2.4, css(T.funda, 0.6));
      if (F.queixoTipo === 'saliente') risco(c, [con.xq - 16, q - 16], [con.xq - 21, q - 7], [con.xq - 13, q], 2.6, css(T.funda, 0.4));
    }
    // rugas da testa e glabela
    const alta = lim((Math.max(0, i1) + Math.max(0, i2)) * 0.575) * (0.35 + 0.65 * F.ruga), triste = lim(i1 - Math.max(0, i2)) * (0.5 + 0.5 * F.ruga), vin = F.vinco || 0;
    c.save(); c.clip(cabeca.p);
    for (let i = 0; i < 3; i++) { const y = -47 - i * 9 * G.kc + ey - (F.sobrDy || 0) - (G.kc - 1) * 14, a = lim(vin + Math.max(alta, triste * 0.8) * (1 - i * 0.22)); if (a > 0.03) risco(c, [fr + 2, y - 2], [fr - 22, y - 5 - alta * 5], [fr - 46 + i * 5, y + 3], 2.3, css(T.funda, 0.72 * a * (0.4 + 0.6 * lim(alta + vin + triste)))); }
    if (franz > 0.03) { risco(c, [fr - 1, olhoY - 38], [fr - 8, olhoY - 28], [fr - 5, olhoY - 15], 2.2 + franz * 1.4, css(T.funda, 0.9 * franz)); mancha(c, fr - 2, olhoY - 26, 12, 16, T.funda, 0.4 * franz); }
    if (na > 0.05) for (let i = 0; i < 3; i++) { const y = olhoY - 4 + i * 8; risco(c, [fr - 2 + i * 2, y + 1], [fr - 8, y], [fr - 14, y - 5 - i], 2, css(T.funda, na * (0.85 - i * 0.15))); }
    c.restore();
    // olho
    const w = Math.min(24 * (F.infantil ? 1.06 : 1) * (F.olhoW || 1) * 1.16, 32), O = olhoPerfil(c, F, k, S, s, xo, olhoY, w, T, R);
    // nariz: asa e narina
    { const N = NARIZ[F.narizTipo] || NARIZ.reto, a = N.asa * nn, x = fr + 1, y = ny + (N.fim - 8) * nn * 0.5;
      mancha(c, x + 3, y - 2, 11 * a, 9 * a, T.alta, 0.4); mancha(c, x - 4 * a, y + 5 * a, 12 * a, 6, T.sombra, 0.5);
      c.fillStyle = css(T.linha, 0.8); c.beginPath(); c.ellipse(x + 5.5 * a, y + 4 * a, 4 * a, Math.max(1.4, (1.9 + na * 0.7) * a), -0.25, 0, TAU); c.fill();
      curva(c, [x + 1.5 * a, y + 6 * a], [x - (8 + na * 2) * a, y + 6.5 * a], [x - (8.5 + na * 2) * a, y - (6 + na * 3) * a], [x + 1 * a, y - (7.5 + na * 2) * a], 2.4, css(T.linha, 0.62)); }
    // marcas do lado que aparece (pinta e nascença ficam do lado E; cicatriz, do lado D)
    c.save(); c.clip(cabeca.p); marcas(c, G, T, { fr, ny, my, olhoY, xc: b.xc, yc: b.yc, S, vira }); c.restore();
    if (F.barba) barba(c, G, k, { mx: b.xm, my, q, xc: b.xc, frente: fr + 1, queixoX: con.xq - 10 }, cabeca);
    { const a = lim(Math.max(riso * 0.85, na, k.labio_sup * 0.75, k.bochecha * 0.8) + vin * 1.15) * (0.55 + 0.45 * F.ruga); if (a > 0.04) risco(c, [fr - 9 * nn, ny - 5], [b.xc - 8 - riso * 4, ny + 8 - riso * 4], [b.xc - 8, my - riso * 12 + 14], 2.2 + a * 1.4, css(T.funda, 0.75 * a)); }
    bocaPerfil(c, F, k, b, my, T, R, cabeca);
    { const y = Math.min(q - 11, b.yB + 10.5 * b.gB + 7), a = lim(k.labio_aperta * 0.8 + Math.max(0, -k['boca_canto_' + S]) * 0.6); c.save(); c.clip(cabeca.p); mancha(c, con.xq - 8, y, 12, 5, T.funda, 0.36 * (1 - k.mand_abre)); if (a > 0.05) risco(c, [con.xq - 2, y - 1], [con.xq - 13, y - 1], [con.xq - 19, y + 7], 2.8, css(T.funda, 0.7 * a)); c.restore(); }
    if (F.bigode) bigode(c, G, k, S, { fr, x: fr + 3, y: Math.max(ny + (NARIZ[F.narizTipo] || NARIZ.reto).fim * nn + 4, Math.min(my - 11, b.yC - 7.6 * b.gC - 3)), xc: b.xc });
    // orelha e cabelo
    const cobre = cobreOrelha(F); if (cobre) orelha(c, G, T, k);
    cabeloFrente(c, G, cab, cabeca, q); if (!cobre) orelha(c, G, T, k);
    chapeuPerfil(c, G, olhoY);
    // sobrancelha: da testa para trás, com as contas de rosto.js
    { const sc = tons(F.corSobr || F.cabelo), by = olhoY - 35 - (F.sobrDy || 0), sl = F.sobrLarg || 1, si0 = F.sobrIncl || 0, arreg = Math.max(0, k['palp_sup_' + S]) * 2, g = 6.2 * (0.55 + 0.45 * F.sobr);
      const a = [fr - 1 + (F.sobrJunta ? 2 : 0) + vira * 0.4, by + 4 + si0 - i1 * (15 + 3 * Math.max(0, i1)) + franz * 9 * (1 - 0.85 * Math.max(0, i1)) - arreg], e = [fr - 40 * sl + vira, by + 6 - si0 - i2 * 13 - franz * 1.5 - arreg], arco2 = 7 * (F.sobrReta ? 0.25 : 1) * (F.sobrArco || 1) + Math.max(0, i2 + i1) * 2.5 - franz * 6 - Math.max(0, -(i1 + i2) / 2) * 5, mm = [(a[0] + e[0]) / 2 - 3, (a[1] + e[1]) / 2 - arco2];
      const em = (t) => { const v = 1 - t; return [v * v * a[0] + 2 * v * t * mm[0] + t * t * e[0], v * v * a[1] + 2 * v * t * mm[1] + t * t * e[1]]; }, up = [], dn = []; for (let i = 0; i <= 8; i++) { const t = i / 8, p = em(t), h = g * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) - Math.max(0, t - 0.4) * 0.35); up.push([p[0], p[1] - h]); dn.push([p[0], p[1] + h * 0.8]); }
      const f = macia([...up, ...dn.reverse()]); c.fillStyle = css(sc.sombra); c.fill(f.p); c.strokeStyle = css(sc.linha, 0.8); c.lineWidth = 1.6; c.stroke(f.p); c.save(); c.clip(f.p); for (let i = 0; i < 12; i++) { const p = em(i / 12); risco(c, [p[0] + 2, p[1] + g], [p[0] - 3, p[1]], [p[0] - 8, p[1] - g], 1.1, css(i % 2 ? sc.funda : sc.alta, 0.3)); } c.restore();
      if (F.sobrFalha && F.sobrFalha === -s) { const p = em(0.68); curva(c, [p[0] + 2, p[1] - 10], [p[0], p[1] - 3], [p[0], p[1] + 2], [p[0] - 3, p[1] + 9], 3.4, css(T.base)); } }
    oculosPerfil(c, G, xo + 11, olhoY);
    if (k.lagrima > 0.12) { const e = lim((k.lagrima - 0.12) / 0.88), x0 = xo - w * 0.62, y0 = olhoY + O.baixo + 1, len = e * 64, x1 = x0 - 4 - e * 5, y1 = y0 + len; if (e > 0.03) { curva(c, [x0, y0], [x0 - 8, y0 + len * 0.3], [x1 - 5, y0 + len * 0.65], [x1, y1], 2 + e * 2.2, 'rgba(176,220,252,0.45)'); curva(c, [x0 - 1.5, y0 + 2], [x0 - 9.5, y0 + len * 0.3], [x1 - 6.5, y0 + len * 0.65], [x1 - 1.5, y1 - 2], 0.9, 'rgba(255,255,255,0.75)'); } gota(c, x1, y1 + 1, 2 + e * 4); }
    if (k.suor > 0.02) { const l = [[fr - 16, -40, 6], [0.28 * P, -52, 5], [0.24 * P, 6, 4.5], [fr - 34, -64, 4], [fr - 46, 34, 4.5], [0.5 * P, -66, 3.6]], qt = k.suor * l.length; l.forEach(([x, y, r], i) => { const a = lim(qt - i); if (a > 0) { c.save(); c.globalAlpha = a; gota(c, x, y + k.suor * 5, r * (0.6 + 0.6 * k.suor)); c.restore(); } }); mancha(c, fr - 30, -56, 30, 12, [255, 255, 255], 0.35 * k.suor); }
    c.restore();
  }
  function marcas(c, G, T, g) {
    const { F, R } = G, { css, mis, mul, mancha, risco, curva, sorte } = R, tem = (n) => (F.marcas || []).includes(n), { fr, ny, my, olhoY, xc, S } = g;
    if (tem('sardas')) { const r = sorte(F.semente || 3); c.fillStyle = css(T.funda, 0.5); for (let i = 0; i < 28; i++) { const nariz = i > 22, x = nariz ? fr - 4 + r() * 12 : fr - 12 - r() * 38, y = nariz ? ny - 12 + r() * 9 : 24 + (r() - 0.5) * 22; c.beginPath(); c.arc(x, y, 0.9 + r() * 1.3, 0, TAU); c.fill(); } }
    if (tem('pinta') && S === 'E') { c.fillStyle = css(mul(T.linha, 1.1, 1, 1)); c.beginPath(); c.arc(fr - 34, 50, 3.4, 0, TAU); c.fill(); }
    if (tem('manchas')) { const r = sorte((F.semente || 3) + 9); for (let i = 0; i < 11; i++) mancha(c, fr - 8 - r() * 78, -62 + r() * 116, 3 + r() * 5, 2.5 + r() * 4, T.funda, 0.55); }
    if (tem('cicatriz') && S === 'D') { const x = fr - 46, y = 12; curva(c, [x, y], [x + 6, y + 14], [x + 13, y + 24], [x + 22, y + 33], 3.4, css(mis(T.alta, [225, 120, 120], 0.45), 0.95)); for (let i = 1; i < 4; i++) { const cx = x + i * 5.6, cy = y + i * 8.4; curva(c, [cx - 5, cy + 3], [cx - 2, cy + 1], [cx + 2, cy - 1], [cx + 5, cy - 3], 1.6, css(T.funda, 0.6)); } }
    if (tem('nascenca') && S === 'E') mancha(c, fr - 48, -30, 17, 22, [150, 60, 60], 0.6);
    if (tem('olheiras')) mancha(c, fr - 24, olhoY + 17, 22, 9, [92, 54, 100], 0.55);
    if (tem('rosadas')) mancha(c, fr - 42, 34, 24, 18, [224, 80, 80], 0.5);
    if (tem('covinhas')) risco(c, [xc - 12, my - 9], [xc - 17, my], [xc - 12, my + 9], 2.2, css(T.funda, 0.6));
    if (tem('rugas')) { risco(c, [fr - 12, olhoY + 24], [fr - 30, olhoY + 30], [fr - 46, olhoY + 20], 1.8, css(T.funda, 0.55)); risco(c, [xc - 4, my + 14], [xc - 9, my + 24], [xc - 6, my + 34], 2, css(T.funda, 0.5)); }
  }
  function bigode(c, G, k, S, g) {
    const { F, R } = G, { tons, macia, volume, pontos, css, mecha } = R, t = tons(F.corBarba || F.cabelo), tipo = F.bigodeTipo || 'padrao', e = 1 - 0.4 * k.boca_bico, s = k['boca_canto_' + S] * 9 + k.labio_sup * 2, y = g.y, x = (d) => g.x - d * e;
    if (tipo === 'padrao') { for (let i = 0; i < 6; i++) mecha(c, [x(i * 1.6 - 1), y - 4 + i * 0.3], [x(9 + i * 2.8), y - 4 + i * 0.6 - s * 0.3], [x(13 + i * 3.4), y + 3 + (5 - i) * 0.3 - s], 4.6, t, i === 5); return; }
    const p = tipo === 'fino' ? [[x(-2), y - 1], [x(10), y - 4], [x(25), y + 4 - s], [x(10), y + 1.5]] : tipo === 'grosso' ? [[x(-1), y - 8], [x(-4), y - 1], [x(-2), y + 4], [x(12), y + 5], [x(26), y + 12 - s], [x(29), y + 5 - s], [x(14), y - 9]] : [[x(-1), y - 6], [x(-3), y], [x(0), y + 3], [x(12), y + 5], [x(27), y + 10 - s], [x(38), y + 3 - s], [x(37), y - 10 - s], [x(28), y + 2 - s], [x(14), y - 6]];
    const f = macia(p, 0.6); volume(c, f, t, { linha: 1.8 }, () => pontos(c, f, css(t.alta, 0.4), 40, 61));
  }

  const Perfil = { desenhar, geo, cabeloTras, cabeloFrente, cobreOrelha, orelha, contorno34, barba };
  if (typeof module !== 'undefined' && module.exports) module.exports = Perfil;
  if (raiz) raiz.Perfil = Perfil;
})(typeof window !== 'undefined' ? window : null);
