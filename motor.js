// Motor de expressoes: window.Motor.rostoNoTempo(roteiro, t, expressoes, opcoes) -> canais
// Funcao pura de t (ruido com semente), serve para render quadro a quadro.
// roteiro: [{id, t, dur, intensidade}]  "t"+"dur" = instante em que a SAIDA comeca (dur inclui a entrada).
// expressoes: array de expressoes.json (ou objeto por id). id desconhecido = neutro.
// opcoes (tudo opcional):
//   semente (1) | humor:{id,intensidade=0.25} | residuo (0.18) | sacadas:false | piscadas:false | respiracao:false
//   fala: canais de Boca.canais(palavras,t), ou funcao(t) que os devolve. Passe em TODOS os quadros
//         da cena falada (mesmo zerado): a presenca de "fala" muda o ritmo das piscadas
//   micro: [{id, t, intensidade=0.5, regiao:'boca'|'sobr'|'olhos'}]  (microexpressoes)
(function () {
  'use strict';
  var BI = ['sobr_int_E','sobr_int_D','sobr_ext_E','sobr_ext_D','palp_sup_E','palp_sup_D','olhar_x','olhar_y',
    'pupila','boca_canto_E','boca_canto_D','boca_larga','cab_giro','cab_incl','cab_tomba'];
  var UNI = ['sobr_franzir','palp_inf_E','palp_inf_D','bochecha','nariz','mand_abre','boca_bico','labio_sup',
    'labio_inf','labio_aperta','lingua','dentes','rubor','palidez','lagrima','suor'];
  var CANAIS = BI.concat(UNI);

  function grupo(c) {
    if (/^olhar/.test(c)) return 'olhar';
    if (/^(palp|pupila)/.test(c)) return 'olhos';
    if (/^sobr/.test(c)) return 'sobr';
    if (/^cab/.test(c)) return 'cab';
    if (/^(rubor|palidez|lagrima|suor)$/.test(c)) return 'pele';
    return 'boca';
  }
  var ATRASO = { olhar: 0, olhos: 0, sobr: 0.04, cab: 0.08, boca: 0.12, pele: 0.2 };

  function lim(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function suave(x) { x = lim(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function hash(a, b, c) {
    var h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13) ^ (b | 0), 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16) ^ (c | 0), 0x27d4eb2f);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  function ruido(x, semente, canal) { // suave, -1..1
    var i = Math.floor(x), f = x - i;
    return lerp(hash(semente, canal, i), hash(semente, canal, i + 1), f * f * (3 - 2 * f)) * 2 - 1;
  }
  function gerador(semente, fluxo) {
    var n = 0;
    return function (a, b) { var r = hash(semente, fluxo, n++); return a === undefined ? r : a + r * (b - a); };
  }

  function indexar(exps) {
    var m = {};
    if (Array.isArray(exps)) exps.forEach(function (e) { m[e.id] = e; });
    else if (exps) m = exps;
    return m;
  }

  function preparar(roteiro, idx, semente) {
    return (roteiro || []).slice().sort(function (a, b) { return a.t - b.t; }).map(function (r, i) {
      var e = idx[r.id] || {}, tp = e.tempo || {};
      var entra = Math.max(0.2, tp.entra || 0.45);
      var segura = tp.segura === undefined ? 1.2 : tp.segura;
      return {
        id: r.id, t: r.t, i: i, canais: e.canais || {}, texto: (r.id + ' ' + (e.categoria || '')).toLowerCase(),
        piscadas: e.piscadas, k: r.intensidade === undefined ? 1 : r.intensidade,
        entra: entra, sai: Math.max(tp.sai || 0, entra * 1.6, 0.35),
        dur: r.dur === undefined ? entra + segura : r.dur,
        dom: hash(semente, 7, i) < 0.5 ? 'E' : 'D', assim: 0.04 + 0.05 * hash(semente, 8, i),
        rapida: entra <= 0.25 || /surpres|susto/.test(r.id)
      };
    });
  }

  // envelope 0..1 (passa um pouco de 1 nas entradas rapidas) de um item para um grupo
  function envelope(it, g, t, atrasoLado, residuo) {
    var entra = it.entra, sai = it.sai;
    if (g === 'olhar') { entra = 0.09; sai = 0.12; }           // olho salta, nao desliza
    else if (g === 'pele') { entra = Math.max(entra, 1.2); sai = Math.max(sai, 2.5); }
    var x = t - it.t - ATRASO[g] - atrasoLado;
    if (x <= 0) return 0;
    var y = x / entra, e = suave(y);
    if (it.rapida && g !== 'olhar' && g !== 'pele') {
      var s = Math.sin(Math.PI * lim((y - 0.6) / 0.9, 0, 1)); e += 0.1 * s * s;
    }
    var z = x - it.dur;
    if (z > 0) {
      var r = g === 'olhar' ? 0 : residuo;
      e *= z < sai ? 1 - (1 - r) * suave(z / sai) : r * Math.exp(-(z - sai) / 4);
    }
    return e;
  }

  function itemEm(itens, t) {
    for (var i = itens.length - 1; i >= 0; i--) {
      var it = itens[i];
      if (it.t <= t && t < it.t + it.dur + it.sai * 0.5) return it;
    }
    return null;
  }

  function estadoPiscada(it, falando) {
    var s = it ? it.texto : '', r = { ppm: falando ? 26 : 17, lenta: 1 };
    if (/sono|sonolen|cansa|tedio|exaust/.test(s)) r = { ppm: 15, lenta: 2 };
    else if (/concentr|terror|susto|admira|foco|desconfi/.test(s)) r.ppm = 6;
    else if (/ansied|nervos|medo|panic|culpa/.test(s)) r.ppm = 36;
    if (it && it.piscadas) r.ppm = it.piscadas;
    return r;
  }

  function agendaPiscadas(itens, ate, semente, falando) {
    var rnd = gerador(semente, 101), lista = [], t = rnd(0.4, 2.2), j;
    while (t <= ate) {
      var est = estadoPiscada(itemEm(itens, t), falando);
      lista.push({ t: t, lenta: est.lenta });
      if (rnd() < 0.12) lista.push({ t: t + 0.34 * est.lenta, lenta: est.lenta });
      // media de U(0.45,1.55)=1; o 1.12 compensa as duplas
      t += Math.max(0.6 * est.lenta, 60 / est.ppm * 1.12 * rnd(0.45, 1.55));
    }
    // piscada na troca de emocao (nao no susto/surpresa/medo, que arregalam)
    for (j = 0; j < itens.length; j++) {
      var it = itens[j], q = it.t + 0.03;
      if (q > ate || it.rapida || /medo|terror/.test(it.texto)) continue;
      if (!lista.some(function (p) { return Math.abs(p.t - q) < 0.7; })) lista.push({ t: q, lenta: estadoPiscada(it).lenta });
    }
    return lista.sort(function (a, b) { return a.t - b.t; });
  }

  function formaPiscada(x, lenta) { // fecha 80ms, fica 45ms, abre 140ms
    var f = 0.08 * lenta, h = 0.045 * lenta, a = 0.14 * lenta;
    if (x <= 0 || x >= f + h + a) return 0;
    if (x < f) return (x / f) * (x / f);
    if (x < f + h) return 1;
    var u = (x - f - h) / a; return (1 - u) * (1 - u);
  }

  // sacadas: alvos novos a cada 0.6-2.6 s; a cabeca segue depois, mais devagar
  function olharVivo(t, semente) {
    var rnd = gerador(semente, 202), ini = rnd(0.3, 1.2);
    var ax = 0, ay = 0, ox = 0, oy = 0, hx = 0, hy = 0;
    while (ini <= t) {
      var centro = rnd() < 0.55, nx = centro ? rnd(-0.04, 0.04) : rnd(-0.28, 0.28),
        ny = centro ? rnd(-0.03, 0.03) : rnd(-0.14, 0.14);
      var prox = ini + rnd(0.6, 2.6);
      var d = 0.045 + 0.09 * Math.hypot(nx - ax, ny - ay);
      var k = lim((t - ini) / d, 0, 1); k = k * k * (3 - 2 * k);
      ox = lerp(ax, nx, k); oy = lerp(ay, ny, k);
      var c = suave((t - ini - 0.07) / 0.45);          // cabeca: 70 ms depois, 450 ms
      hx = lerp(ax, nx, c); hy = lerp(ay, ny, c);
      ax = nx; ay = ny; ini = prox;
    }
    // microssacadas
    var m = Math.floor(t / 0.7), jt = m * 0.7 + 0.1 + 0.45 * hash(semente, 303, m);
    var km = lim((t - jt) / 0.03, 0, 1);
    var mx = lerp(hash(semente, 304, m - 1) - 0.5, hash(semente, 304, m) - 0.5, km) * 0.03;
    var my = lerp(hash(semente, 305, m - 1) - 0.5, hash(semente, 305, m) - 0.5, km) * 0.02;
    // o olho desconta o que a cabeca ja girou (reflexo vestibulo-ocular)
    return { x: ox - 0.4 * hx + mx, y: oy - 0.4 * hy + my, cabX: 0.4 * hx, cabY: 0.3 * hy };
  }

  function somarCamada(v, itens, t, residuo, semente) {
    for (var i = 0; i < itens.length; i++) {
      var it = itens[i];
      if (t <= it.t) break;
      for (var n = 0; n < CANAIS.length; n++) {
        var c = CANAIS[n], g = grupo(c), lado = /_[ED]$/.test(c) ? c.slice(-1) : '';
        var atrasoLado = lado && lado !== it.dom && g !== 'olhos' ? 0.04 : 0;
        var e = envelope(it, g, t, atrasoLado, residuo);
        if (!e) continue;
        var alvo = (it.canais[c] || 0) * it.k;
        if (lado) alvo *= lado === it.dom ? 1 + it.assim : 1 - it.assim;
        // apice vivo: o pico oscila devagar, nunca congela
        if (alvo) alvo *= 1 + 0.05 * ruido(t * 1.1, semente, n + 11 * it.i);
        v[c] += (alvo - v[c]) * e;
      }
    }
  }

  function aplicarMicro(v, lista, idx, t) {
    (lista || []).forEach(function (m) {
      var x = t - m.t;
      if (x <= 0 || x >= 0.4) return;
      var e = x < 0.12 ? suave(x / 0.12) : x < 0.22 ? 1 : 1 - suave((x - 0.22) / 0.18);
      var alvo = (idx[m.id] || {}).canais || {}, reg = m.regiao || 'boca';
      var k = e * (m.intensidade === undefined ? 0.5 : m.intensidade);
      CANAIS.forEach(function (c) {
        var g = grupo(c);
        if (alvo[c] && (g === reg || (reg === 'boca' && c === 'nariz'))) v[c] += (alvo[c] - v[c]) * k;
      });
    });
  }

  // a fala manda na abertura/forma; a emocao continua nos cantos, olhos e sobrancelhas
  function misturarFala(v, f) {
    function q(c) { return f[c] || 0; }
    var w = f.peso !== undefined ? lim(f.peso, 0, 1) :
      lim((q('mand_abre') + q('boca_bico') + q('labio_aperta') + q('labio_inf') + q('labio_sup') +
        Math.abs(q('boca_larga')) + q('dentes') + q('lingua')) / 0.3, 0, 1);
    // 0.25 = f/v (dentes à mostra); 0.7 = p/b/m, que fecham a boca mesmo no grito ou no sorriso aberto
    var fecha = lim((q('labio_aperta') - 0.3) / 0.35, 0, 1);
    v.mand_abre = lerp(v.mand_abre, Math.max(q('mand_abre'), v.mand_abre * 0.4), w) * (1 - fecha);
    v.labio_aperta = lerp(v.labio_aperta, q('labio_aperta'), w);
    v.boca_bico = Math.max(q('boca_bico'), v.boca_bico * (1 - 0.6 * w));
    v.boca_larga = v.boca_larga * (1 - 0.4 * w) + q('boca_larga');
    ['labio_sup', 'labio_inf', 'lingua', 'dentes'].forEach(function (c) { v[c] = Math.max(v[c] * (1 - 0.35 * w), q(c)) * (1 - fecha); });
    v.boca_canto_E += 0.3 * q('boca_canto_E');
    v.boca_canto_D += 0.3 * q('boca_canto_D');
  }

  function rostoNoTempo(roteiro, t, expressoes, opcoes) {
    var o = opcoes || {}, semente = o.semente === undefined ? 1 : o.semente;
    var idx = indexar(expressoes), itens = preparar(roteiro, idx, semente);
    var v = {}, n;
    CANAIS.forEach(function (c) { v[c] = 0; });
    if (o.humor && idx[o.humor.id]) {
      var h = o.humor.intensidade === undefined ? 0.25 : o.humor.intensidade, hc = idx[o.humor.id].canais || {};
      CANAIS.forEach(function (c) { v[c] = (hc[c] || 0) * h; });
    }
    somarCamada(v, itens, t, o.residuo === undefined ? 0.18 : o.residuo, semente);
    aplicarMicro(v, o.micro, idx, t);

    // vida: tremor lento em sobrancelhas, cantos da boca e cabeca
    var vivos = ['sobr_int_E','sobr_int_D','sobr_ext_E','sobr_ext_D','boca_canto_E','boca_canto_D','cab_giro','cab_incl','cab_tomba'];
    for (n = 0; n < vivos.length; n++) v[vivos[n]] += 0.018 * ruido(t * 0.6, semente, 400 + n);

    var atual = itemEm(itens, t);
    if (o.respiracao !== false) {
      // frequencia fixa: trocar no meio do video daria salto de fase
      var r = Math.sin(2 * Math.PI * 0.25 * t + 6.28 * hash(semente, 9, 0));
      v.cab_incl += 0.018 * r;
    }
    if (o.sacadas !== false) {
      var s = olharVivo(t, semente);
      var amp = atual && /concentr|terror/.test(atual.texto) ? 0.3 : 1; // olhar preso
      v.olhar_x += s.x * amp; v.olhar_y += s.y * amp;
      v.cab_giro += s.cabX * amp; v.cab_incl += s.cabY * amp;
    }
    var fala = typeof o.fala === 'function' ? o.fala(t) : o.fala;
    if (fala) {
      misturarFala(v, fala);
      // quem fala mexe a cabeca e as sobrancelhas o tempo todo
      v.cab_giro += 0.09 * ruido(t * 0.9, semente, 501); v.cab_incl += 0.1 * ruido(t * 1.5, semente, 502); v.cab_tomba += 0.07 * ruido(t * 0.7, semente, 503);
      var sb = 0.1 * ruido(t * 1.2, semente, 504);
      v.sobr_int_E += sb; v.sobr_int_D += sb; v.sobr_ext_E += sb; v.sobr_ext_D += sb;
    }

    if (o.piscadas !== false) {
      // gera um pouco a frente de t para a agenda ser a mesma em todos os quadros
      var ps = agendaPiscadas(itens, t + 2, semente, !!o.fala), bE = 0, bD = 0;
      for (n = ps.length - 1; n >= 0 && t - ps[n].t < 1.5; n--) {
        bE = Math.max(bE, formaPiscada(t - ps[n].t, ps[n].lenta));
        bD = Math.max(bD, formaPiscada(t - ps[n].t - 0.008, ps[n].lenta));
      }
      v.palp_sup_E = lerp(v.palp_sup_E, -1, bE); v.palp_sup_D = lerp(v.palp_sup_D, -1, bD);
      v.palp_inf_E = lerp(v.palp_inf_E, Math.max(v.palp_inf_E, 0.3), bE);
      v.palp_inf_D = lerp(v.palp_inf_D, Math.max(v.palp_inf_D, 0.3), bD);
    }
    BI.forEach(function (c) { v[c] = lim(v[c] || 0, -1, 1); });
    UNI.forEach(function (c) { v[c] = lim(v[c] || 0, 0, 1); });
    return v;
  }

  var Motor = {
    rostoNoTempo: rostoNoTempo,
    CANAIS: CANAIS,
    piscadas: function (roteiro, ate, expressoes, opcoes) {
      var o = opcoes || {}, s = o.semente === undefined ? 1 : o.semente;
      return agendaPiscadas(preparar(roteiro, indexar(expressoes), s), ate, s, !!o.fala);
    }
  };
  if (typeof window !== 'undefined') window.Motor = Motor;
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
})();
