/* boca.js — boca sincronizada com os tempos das palavras (pt-BR).
   Boca.canais(palavras, t) -> canais da boca; palavras=[{w,s,e}] em segundos, em ordem.
   Passe o MESMO array a cada quadro (a linha do tempo fica em cache). */
(function () {
  'use strict';
  var NOMES = ['mand_abre', 'boca_bico', 'boca_larga', 'labio_aperta', 'labio_sup', 'labio_inf', 'lingua', 'dentes'];
  var AVANCO = 0.05;   // boca adiantada em relação ao som
  var PAUSA = 0.2;     // silêncio maior que isto leva ao repouso
  var VAO = 0.105;      // transição mínima entre duas formas
  var TRAVA = 0.023;   // meia duração do fecho de p/b/m e f/v (>= 1 quadro a 24 fps)

  // ordem: mand_abre, boca_bico, boca_larga, labio_aperta, labio_sup, labio_inf, lingua, dentes
  var F = {
    X:   [0, 0, 0, 0, 0, 0, 0, 0],
    MBP: [0, 0, 0, 0.7, 0, 0, 0, 0],
    FV:  [0.08, 0, 0, 0.25, 0.3, 0, 0, 0.9],
    A:   [0.85, 0, 0.1, 0, 0.2, 0.35, 0.3, 0.3],
    AN:  [0.65, 0, 0, 0, 0.1, 0.25, 0.2, 0.2],   // â ã
    EA:  [0.55, 0, 0.5, 0, 0.25, 0.3, 0.2, 0.5], // é
    E:   [0.4, 0, 0.45, 0, 0.2, 0.2, 0.2, 0.5],  // ê
    I:   [0.2, 0, 0.6, 0, 0.2, 0.15, 0, 0.7],
    OA:  [0.65, 0.55, -0.3, 0, 0.1, 0.2, 0, 0.1], // ó
    O:   [0.45, 0.7, -0.45, 0, 0.05, 0.1, 0, 0],
    U:   [0.22, 0.95, -0.65, 0, 0, 0, 0, 0],
    L:   [0.35, 0, 0.05, 0, 0.1, 0.15, 0.9, 0.3],
    C:   [0.18, 0, 0.1, 0, 0.1, 0.1, 0, 0.7],
    CH:  [0.22, 0.55, -0.25, 0, 0.25, 0.25, 0, 0.7]
  };
  var PESO = { tonica: 2, atona: 1, semi: 0.5, labial: 0.8, cons: 0.6 };
  var PRIO = { labial: 5, tonica: 4, atona: 2, semi: 1, cons: 0 };
  var VOGAL = 'aáàâãeéêiíoóôõuúü';
  var ATONAS = { a: 1, as: 1, o: 1, os: 1, e: 1, de: 1, do: 1, da: 1, dos: 1, das: 1, em: 1, no: 1, na: 1,
    que: 1, se: 1, me: 1, te: 1, lhe: 1, um: 1, com: 1, por: 1 };

  function eVogal(c) { return !!c && VOGAL.indexOf(c) >= 0; }
  function base(c) { return 'áàâã'.indexOf(c) >= 0 ? 'a' : 'éê'.indexOf(c) >= 0 ? 'e' : c === 'í' ? 'i' :
    'óôõ'.indexOf(c) >= 0 ? 'o' : 'úü'.indexOf(c) >= 0 ? 'u' : c; }

  // índice da letra que leva a sílaba tônica (-1 = palavra átona)
  function tonica(p) {
    if (ATONAS[p]) return -1;
    var i = p.search(/[áàâéêíóôú]/); if (i >= 0) return i;
    i = p.search(/[ãõ]/); if (i >= 0) return i;
    var nucleos = [];
    for (var k = 0; k < p.length; k++) {
      var c = p[k], ant = p[k - 1];
      if (!eVogal(c)) continue;
      if (c === 'u' && (ant === 'q' || ant === 'g') && eVogal(p[k + 1])) continue;
      if ((c === 'i' || c === 'u') && eVogal(ant) && ant !== c && !(ant === 'u' && p[k - 2] === 'q')) continue;
      nucleos.push(k);
    }
    var paroxitona = /([aeo]s?|em|ens|am)$/.test(p);
    var n = nucleos.length - (paroxitona && nucleos.length > 1 ? 2 : 1);
    return nucleos.length ? nucleos[n] : -1;
  }

  // grafia -> [{v: forma, c: classe}]
  function sons(palavra) {
    var p = String(palavra).toLowerCase().replace(/[^a-zçáàâãéêíóôõúü]/g, '');
    var r = [], ton = tonica(p), i = 0;
    function add(v, c) { r.push({ v: v, c: c }); }
    while (i < p.length) {
      var c = p[i], n = p[i + 1] || '', ant = p[i - 1] || '';
      if (eVogal(c)) {
        var classe = i === ton ? 'tonica' : 'atona';
        var fim = /^[s]?$/.test(p.slice(i + 1));
        if (c === 'ã' && (n === 'o' || n === 'e')) { add('AN', classe); add(n === 'o' ? 'U' : 'I', 'semi'); i += 2; continue; }
        if (c === 'õ' && n === 'e') { add('O', classe); add('I', 'semi'); i += 2; continue; }
        if (c === 'a' && n === 'm' && i + 2 === p.length) { add('AN', classe); add('U', 'semi'); break; }
        if (c === 'e' && /^(m|ns)$/.test(p.slice(i + 1))) { add('E', classe); add('I', 'semi'); break; }
        var v;
        if (c === 'é') v = 'EA';
        else if (c === 'ó') v = 'OA';
        else if (c === 'â' || c === 'ã') v = 'AN';
        else if (base(c) === 'a') v = 'A';
        else if (c === 'e') v = (fim && i !== ton) || p === 'e' ? 'I' : 'E';
        else if (c === 'ê') v = 'E';
        else if (c === 'o') v = fim && i !== ton ? 'U' : 'O';
        else if (c === 'ô' || c === 'õ') v = 'O';
        else v = base(c) === 'i' ? 'I' : 'U';
        // semivogal de ditongo (noite, pau, meu)
        if ('iu'.indexOf(c) >= 0 && i !== ton && eVogal(ant) && base(ant) !== c) classe = 'semi';
        add(v, classe); i++; continue;
      }
      if (c === 'p' && n === 'h') { add('FV', 'labial'); i += 2; continue; }
      if (c === 'p' || c === 'b') add('MBP', 'labial');
      else if (c === 'm') { if (eVogal(n)) add('MBP', 'labial'); }
      else if (c === 'f' || c === 'v') add('FV', 'labial');
      else if (c === 'l') {
        if (n === 'h') { add('L', 'cons'); add('I', 'semi'); i += 2; continue; }
        add(eVogal(n) || n === 'r' ? 'L' : (eVogal(ant) ? 'U' : 'L'), eVogal(n) ? 'cons' : 'semi');
      }
      else if (c === 'n') { if (n === 'h') { add('C', 'cons'); add('I', 'semi'); i += 2; continue; } if (eVogal(n)) add('C', 'cons'); }
      else if (c === 'c' && n === 'h') { add('CH', 'cons'); i += 2; continue; }
      else if (c === 'j' || c === 'x' || (c === 'g' && /[eéêií]/.test(n))) add('CH', 'cons');
      else if (c === 't' || c === 'd') add(n === 'i' || n === 'í' || (n === 'e' && /^es?$/.test(p.slice(i + 1))) ? 'CH' : 'C', 'cons');
      else if ((c === 'q' || c === 'g') && n === 'u' && eVogal(p[i + 2])) {
        add('C', 'cons');
        if (/[aáâãoóô]/.test(p[i + 2])) add('U', 'semi');
        i += 2; continue;
      }
      else if ('szçckgqt'.indexOf(c) >= 0) { if (c !== n) add('C', 'cons'); }
      i++; // r, h, w etc.: herdam a vogal vizinha
    }
    return r;
  }

  // coarticulação: consoantes herdam bico e largura da próxima vogal (ou da anterior)
  function coarticula(lista) {
    return lista.map(function (s, k) {
      var f = F[s.v].slice();
      if (s.c === 'atona') f = f.map(function (x, j) { return j < 3 ? x * 0.65 : x; });
      if (s.c === 'cons' || s.c === 'labial') {
        var viz = null, j;
        for (j = k + 1; j < lista.length && !viz; j++) if (lista[j].c === 'tonica' || lista[j].c === 'atona') viz = F[lista[j].v];
        for (j = k - 1; j >= 0 && !viz; j--) if (lista[j].c === 'tonica' || lista[j].c === 'atona') viz = F[lista[j].v];
        if (viz) {
          f[1] = Math.max(f[1], viz[1] * 0.7);
          f[2] = f[2] * 0.4 + viz[2] * 0.6;
          if (s.c === 'cons') f[0] = f[0] * 0.7 + viz[0] * 0.3;
        }
      }
      return { f: f, c: s.c, v: s.v };
    });
  }

  // linha do tempo: chaves {a, b (fim da trava), f, c, v}
  function linha(palavras) {
    var brutas = [{ t: -1, f: F.X, c: 'repouso', v: 'X' }], fimAnt = null;
    (palavras || []).forEach(function (pal) {
      if (!pal || !isFinite(pal.s) || !isFinite(pal.e)) return;
      var s = +pal.s, e = Math.max(+pal.e, s + 0.05);
      if (fimAnt === null) brutas.push({ t: s - 0.2, f: F.X, c: 'repouso', v: 'X' });
      else if (s - fimAnt > PAUSA) {
        var volta = fimAnt - AVANCO + 0.14, prepara = Math.max(volta, s - AVANCO - 0.14);
        brutas.push({ t: volta, f: F.X, c: 'repouso', v: 'X' }, { t: prepara, f: F.X, c: 'repouso', v: 'X' });
      }
      var lista = coarticula(sons(pal.w)), total = 0, t = s;
      lista.forEach(function (x) { total += PESO[x.c]; });
      lista.forEach(function (x) {
        var d = (e - s) * PESO[x.c] / total;
        brutas.push({ t: t + d / 2 - AVANCO, f: x.f, c: x.c, v: x.v });
        t += d;
      });
      fimAnt = e;
    });
    if (fimAnt !== null) brutas.push({ t: fimAnt - AVANCO + 0.18, f: F.X, c: 'repouso', v: 'X' });

    // espaçamento: se duas formas ficam perto demais, sai a menos importante;
    // p/b/m e f/v nunca saem (a seguinte é empurrada).
    var ch = [];
    brutas.forEach(function (k) {
      var h = k.c === 'labial' ? TRAVA : 0;
      var n = { a: k.t - h, b: k.t + h, f: k.f, c: k.c, v: k.v };
      for (;;) {
        var u = ch[ch.length - 1];
        if (!u || n.a - u.b >= VAO) break;
        if (n.c === 'repouso') { if (u.c === 'repouso') return; break; }
        var pu = u.c === 'repouso' ? 9 : PRIO[u.c], pn = PRIO[n.c];
        if (n.c === 'labial' && u.c === 'labial') break; // dois fechos seguidos: empurra, não perde
        if (u.c !== 'repouso' && pn > pu && ch.length > 1 && !(n.c === 'labial' && ch[ch.length - 2].c === 'labial')) { ch.pop(); continue; }
        if (u.c !== 'repouso' && pn < pu && u.b + VAO > n.a + 0.04) return;
        break;
      }
      var ult = ch[ch.length - 1];
      if (ult && n.a < ult.b + VAO) { var d = ult.b + VAO - n.a; n.a += d; n.b += d; }
      ch.push(n);
    });
    return ch;
  }

  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function chaves(palavras) {
    if (!cache || !palavras) return linha(palavras);
    var c = cache.get(palavras);
    if (!c) { c = linha(palavras); cache.set(palavras, c); }
    return c;
  }

  // média curta no tempo (a boca de verdade não troca de forma aos trancos); o fecho de p/b/m fica intacto
  var AMPL = [0.72, 0.8, 0.7, 1, 0.8, 0.85, 1, 0.75];
  function canais(palavras, t) {
    var cru = bruto(palavras, t), o = {}, soma = {}, peso = 0, k, i;
    for (k = -3; k <= 3; k++) {
      var g = 4 - Math.abs(k), v = bruto(palavras, t + k * 0.022); peso += g;
      for (i = 0; i < NOMES.length; i++) soma[NOMES[i]] = (soma[NOMES[i]] || 0) + g * v[NOMES[i]];
    }
    var fecho = Math.max(0, Math.min(1, (cru.labio_aperta - 0.35) / 0.3));
    for (i = 0; i < NOMES.length; i++) { var n = NOMES[i], m = soma[n] / peso; o[n] = (m + (cru[n] - m) * fecho) * AMPL[i]; }
    return o;
  }

  function bruto(palavras, t) {
    var ch = chaves(palavras), o = {}, lo = 0, hi = ch.length - 1, f = F.X, g = F.X, p = 0;
    if (isFinite(t) && t > ch[0].a) {
      while (lo < hi) { var m = (lo + hi + 1) >> 1; if (ch[m].a <= t) lo = m; else hi = m - 1; }
      var k = ch[lo], prox = ch[lo + 1];
      f = g = k.f;
      if (t > k.b && prox) { g = prox.f; p = (t - k.b) / (prox.a - k.b); p = (p + p * p * (3 - 2 * p)) / 2; } // meio suave, para não dar pico de velocidade
      else if (t > k.b) f = g = F.X;
    }
    for (var i = 0; i < NOMES.length; i++) o[NOMES[i]] = f[i] + (g[i] - f[i]) * p;
    return o;
  }

  // Boca.comVolume(palavras, t, env): igual a canais(), mas a abertura segue o volume real da voz e a boca
  // descansa no silêncio (corrige palavra com tempo esticado). env = {inicio, passo, v:[0..1]} (gerado por volume.js).
  function comVolume(palavras, t, env) {
    var o = canais(palavras, t);
    if (!env || !env.v || !env.v.length) return o;
    function vol(x) { var p = (x - (env.inicio || 0)) / env.passo, i = Math.floor(p), f = p - i, a = env.v[i] || 0, b = env.v[i + 1] || 0; return a + (b - a) * f; }
    function s(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
    var k, soma = 0, peso = 0, perto = 0, pp = 0;
    for (k = -3; k <= 3; k++) { var g = 4 - Math.abs(k); soma += g * vol(t + AVANCO + k * 0.018); peso += g; }
    for (k = -5; k <= 5; k++) { var h = 6 - Math.abs(k); perto += h * vol(t + AVANCO + k * 0.036); pp += h; }
    var local = soma / peso, voz = s((perto / pp - 0.03) / 0.17);
    var abre = voz * (0.3 + 0.75 * s(local / 0.85));
    o.mand_abre = Math.min(1, o.mand_abre * abre); o.lingua *= abre;
    ['boca_bico', 'boca_larga', 'labio_sup', 'labio_inf', 'dentes'].forEach(function (c) { o[c] *= voz * (0.7 + 0.3 * s(local / 0.6)); });
    o.labio_aperta *= voz;
    return o;
  }

  // Boca.ajustar(palavras, env): apara o silêncio nas pontas das palavras (transcrição que começa cedo ou termina tarde).
  // Chame UMA vez e guarde o resultado.
  function ajustar(palavras, env) {
    function vol(x) { return env.v[Math.round((x - (env.inicio || 0)) / env.passo)] || 0; }
    return (palavras || []).map(function (p) {
      var s = p.s, e = p.e;
      while (e - s > 0.14 && Math.max(vol(s), vol(s + 0.02), vol(s + 0.04)) < 0.12) s += 0.02;
      while (e - s > 0.14 && Math.max(vol(e), vol(e - 0.02), vol(e - 0.04)) < 0.12) e -= 0.02;
      return { w: p.w, s: s, e: e };
    });
  }

  var Boca = { canais: canais, ajustar: ajustar, comVolume: comVolume, sons: sons, chaves: chaves, NOMES: NOMES };
  if (typeof window !== 'undefined') window.Boca = Boca;
  if (typeof module !== 'undefined' && module.exports) module.exports = Boca;
})();
