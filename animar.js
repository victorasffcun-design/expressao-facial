// animar.js — liga o corpo (corpo.js) aos movimentos reais (pose.js + movimento-humano/dados.js).
// Animar.juntas(MOVIMENTOS, clipId, t, ficha, {vista, noLugar}) -> juntas prontas para Corpo.desenhar
// Animar.desenhar(c, ficha, MOVIMENTOS, clipId, t, {vista, noLugar, canais, maoE, maoD}) -> {ordem}
//   origem (0,0) = chão, no ponto de partida; 400 = altura da cabeça. noLugar: o quadril fica em x=0 (esteira).
(function (raiz) {
  'use strict';
  const pega = (nome, arq) => (raiz && raiz[nome]) || (typeof require === 'function' ? require(arq) : null);
  const GIRO = { frente: 0, tres_quartos: Math.PI / 4, perfil: Math.PI / 2 };
  /** em quem abaixa muito (senta, agacha), a referência é o ponto mais baixo; no resto, o começo */
  const guardado = new WeakMap();
  function referencia(M, clipId, ficha) {
    let m = guardado.get(M); if (!m) guardado.set(M, m = {});
    if (m[clipId] === undefined) {
      const clipe = M.clipes.find((c) => c.id === clipId); let alto = -Infinity, baixo = Infinity, q = 0;
      if (clipe) clipe.quadros.forEach((f, i) => { if (f[1] > alto) alto = f[1]; if (f[1] < baixo) { baixo = f[1]; q = i; } });
      m[clipId] = baixo < alto * 0.75 ? q / M.fps : 0;
    }
    return m[clipId];
  }
  function juntas(M, clipId, t, ficha, op) {
    const o = op || {}, vista = o.vista || 'frente', Pose = pega('Pose', './pose.js');
    if (!(vista in GIRO)) throw new Error('vista desconhecida: ' + vista);
    // cada captura começa virada para um lado: o quadro de referência passa a olhar para a frente
    const z = Pose.juntas(M, clipId, referencia(M, clipId, ficha), 'frente', ficha), rumo = Math.atan2(-(z.LeftUpLeg.z - z.RightUpLeg.z), z.LeftUpLeg.x - z.RightUpLeg.x);
    const g = GIRO[vista] - rumo, cs = Math.cos(g), sn = Math.sin(g), P = Pose.juntas(M, clipId, t, 'frente', ficha), J = {};
    for (const n in P) J[n] = { x: P[n].x * cs + P[n].z * sn, y: P[n].y, z: P[n].z * cs - P[n].x * sn };
    // a captura tomba a cabeça mais do que o desenho aguenta: ela volta metade do caminho para o prumo
    if (J.Head && J.fim_Head) { const h = J.Head, f = J.fim_Head, d = { x: f.x - h.x, y: f.y - h.y, z: f.z - h.z }, l = Math.hypot(d.x, d.y, d.z); // só com o tronco em pé: rolando ou deitado a cabeça acompanha o corpo
      const tx = J.Spine1.x - J.Hips.x, ty = J.Spine1.y - J.Hips.y, tz = J.Spine1.z - J.Hips.z, pe = Math.max(0, Math.min(1, (-ty / (Math.hypot(tx, ty, tz) || 1) - 0.6) / 0.3)), k0 = 0.7 * pe;
      if (d.y < 0 && k0 > 0) { const v = { x: d.x * (1 - k0), y: d.y * (1 - k0) - l * k0, z: d.z * (1 - k0) }, k = l / (Math.hypot(v.x, v.y, v.z) || 1); J.fim_Head = { x: h.x + v.x * k, y: h.y + v.y * k, z: h.z + v.z * k }; } }
    const K = pega('Corpo', './corpo.js').curvar(J, ficha, vista);
    // o chão da captura sai só dos pés: rolando ou deitado, costas e cabeça passam dele. Sobe o corpo pelo ponto mais baixo
    if (K.Hips && K.Spine1) {
      const t = { x: K.Spine1.x - K.Hips.x, y: K.Spine1.y - K.Hips.y, z: K.Spine1.z - K.Hips.z }, deitado = 1 - Math.max(0, Math.min(1, (-t.y / (Math.hypot(t.x, t.y, t.z) || 1) - 0.3) / 0.5));
      const C = ficha && ficha.corpo, grosso = C ? 200 * Math.max(C.cintura, C.quadril) + 120 * (C.barriga || 0) : 180;
      let fundo = -Infinity; for (const n in K) fundo = Math.max(fundo, K[n].y);
      const sobe = fundo + grosso * deitado; if (sobe > 0) for (const n in K) K[n] = { x: K[n].x, y: K[n].y - sobe, z: K[n].z };
    }
    if (o.noLugar && K.Hips) { const x = K.Hips.x; for (const n in K) K[n] = { x: K[n].x - x, y: K[n].y, z: K[n].z }; }
    return K;
  }
  function desenhar(c, ficha, M, clipId, t, op) { return pega('Corpo', './corpo.js').desenhar(c, ficha, juntas(M, clipId, t, ficha, op), op || {}); }
  const Animar = { juntas, desenhar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Animar;
  if (raiz) raiz.Animar = Animar;
})(typeof window !== 'undefined' ? window : null);
