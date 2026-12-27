// node --test testes/rostos.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const S = path.resolve(__dirname, '..');

// canvas de mentira: guarda cada chamada (3 casas) para comparar desenhos e achar NaN
const falso = () => {
  const log = [];
  const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? (Math.round(v * 1000) / 1000 + 0).toFixed(3) : 'NaN') : v && v.id ? 'P' : Array.isArray(v) ? '[' + v.map(num) + ']' : String(v));
  const grava = (n, a) => log.push(n + '(' + a.map(num).join(',') + ')');
  const cria = (pre) => new Proxy({}, { get: (o, n) => (n in o ? o[n] : n === 'id' ? 'x' : (...a) => { grava(pre + n, a); return n.startsWith('create') ? cria('g.') : n === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : undefined; }), set: (o, n, v) => { o[n] = v; grava('=' + String(n), [typeof v === 'object' ? 'g' : v]); return true; } });
  global.Path2D = function () { return cria('p.'); };
  return { c: cria('c.'), log };
};
const Rosto = require(path.join(S, 'rosto.js')), Kit = require(path.join(S, 'kit.js'));
const E = require(path.join(S, 'expressoes.json'));
const canais = (id) => (id === 'neutro' ? {} : E.find((e) => e.id === id).canais);
const desenha = (R, k, f) => { const { c, log } = falso(); R.desenhar(c, k, f); return log; };
// carrega um arquivo como o navegador faz (window, sem require)
const navegador = (arq, win) => { new Function('window', fs.readFileSync(path.join(S, arq), 'utf8'))(win); return win; };

test('elenco de 8 adultos: todo par bem diferente', () => {
  const l = Kit.elenco(Array.from({ length: 8 }, (_, i) => ({ idade: 'adulto', sexo: i % 2 ? 'm' : 'f' })));
  assert.equal(l.length, 8);
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) assert.ok(Kit.diferenca(l[i], l[j]) >= 1.2, `${i} x ${j}: ${Kit.diferenca(l[i], l[j])}`);
  const dentes = new Set(l.map((f) => JSON.stringify(f.dentes)));
  assert.equal(dentes.size, 8, 'dentes repetidos');
});
test('diferenca só olha a geometria', () => {
  const a = Kit.criar({ semente: 3 }), b = Object.assign({}, a, { cabelo: '#ffffff', pele: '#000000', iris: '#00ff00', roupa: '#123456', penteado: 'careca', barba: 'cheia' });
  assert.equal(Kit.diferenca(a, a), 0); assert.equal(Kit.diferenca(a, b), 0);
  assert.ok(Kit.diferenca(a, Object.assign({}, a, { larg: a.larg + 15 })) > 0);
});
test('mesma semente, mesmo personagem', () => {
  assert.deepStrictEqual(Kit.criar({ semente: 5 }), Kit.criar({ semente: 5 }));
  const o = [{ semente: 5 }, { semente: 5 }]; assert.deepStrictEqual(Kit.elenco(o), Kit.elenco(o));
});
test('peça pedida pelo nome é respeitada e a geometria fica na faixa', () => {
  const pecas = { rosto: 'ROSTOS', olhos: 'OLHOS', nariz: 'NARIZES', boca: 'BOCAS', queixo: 'QUEIXOS', orelhas: 'ORELHAS', testa: 'TESTAS', dentes: 'DENTES' };
  for (const p in pecas) for (const n in Kit[pecas[p]]) assert.equal(Kit.criar({ [p]: n, semente: 9 }).escolha[p], n);
  for (const idade in Kit.IDADES) for (let s = 1; s <= 100; s++) {
    const f = Kit.criar({ idade, sexo: s % 2 ? 'm' : 'f', semente: s });
    assert.ok(['redondo', 'pontudo', 'quadrado', 'furo', 'recuado', 'duplo', 'saliente'].includes(f.queixoTipo));
    for (const n in f) if (typeof f[n] === 'number') assert.ok(Number.isFinite(f[n]), n);
    const boca = 62 + f.bocaDy + (f.bigode ? 9 : 0);
    assert.ok(f.queixo - boca >= 16, `${f.id}: boca colada no queixo`);
    assert.ok(boca - (35 + f.narizDy) >= 14, `${f.id}: boca colada no nariz`);
    assert.ok(39 * f.olhoDist + 24 * f.olhoW <= f.larg, `${f.id}: olho fora do rosto`);
    assert.ok(39 * f.olhoDist - 24 * f.olhoW >= 4, `${f.id}: olhos encostados`);
  }
});
test('os 4 personagens fixos continuam com o mesmo desenho', () => {
  assert.deepStrictEqual(Rosto.personagens, ['crianca', 'mulher', 'homem', 'velha']);
  const h = crypto.createHash('sha1');
  for (const p of Rosto.personagens) for (const e of ['neutro', 'raiva', 'medo', 'gargalhada']) h.update(desenha(Rosto, canais(e), p).join('\n'));
  assert.equal(h.digest('hex'), '09e3ad6e14f38b32b6435e983d470949eb188218');
});
test('94 expressões sem NaN em rostos variados', () => {
  const idades = Object.keys(Kit.IDADES), barbas = Kit.BARBAS;
  for (let s = 1; s <= 24; s++) {
    const f = Kit.criar({ idade: idades[s % idades.length], sexo: s % 2 ? 'm' : 'f', semente: s, barba: s % 2 ? barbas[s % barbas.length] : undefined });
    for (const e of E) { const ruim = desenha(Rosto, e.canais, f).find((l) => /NaN|undefined/.test(l) && !l.startsWith('=')); assert.ok(!ruim, `${f.id} ${e.id}: ${ruim}`); }
  }
});
test('pincel e semTronco', () => {
  for (const n of ['macia', 'volume', 'tons', 'elipse', 'risco', 'mancha']) assert.equal(typeof Rosto.pincel[n], 'function', n);
  const f = Kit.criar({ semente: 2 }), inteiro = desenha(Rosto, {}, f), sem = desenha(Rosto, {}, Object.assign({}, f, { semTronco: true }));
  assert.ok(sem.length < inteiro.length);
});
test('ganchos: Acessorios e CorpoKit são usados quando existem', () => {
  const visto = [], w = { Acessorios: { oculos: (c, F, g) => visto.push(['oculos', g]), chapeu: (c, F, g) => visto.push(['chapeu', g]), escolher: (o, idade, semente) => ({ oculos: 'redondo', chapeu: 'bone' }) }, CorpoKit: { criar: (o, idade, sexo, semente) => ({ idade, sexo, semente }) } };
  navegador('rosto.js', w); navegador('kit.js', w);
  const f = w.Kit.criar({ idade: 'maduro', sexo: 'm', semente: 4 });
  assert.equal(f.oculos, 'redondo'); assert.equal(f.chapeu, 'bone');
  assert.deepStrictEqual(f.corpo, { idade: 'maduro', sexo: 'm', semente: 4 });
  const { c } = falso(); w.Rosto.desenhar(c, {}, f);
  assert.deepStrictEqual(visto.map((v) => v[0]).sort(), ['chapeu', 'oculos']);
  for (const [, g] of visto) for (const n of ['fx', 'olhoY', 'u', 'W']) assert.ok(Number.isFinite(g[n]), n);
  const so = {}; navegador('rosto.js', so); navegador('kit.js', so); // sem os outros arquivos também funciona
  so.Rosto.desenhar(falso().c, {}, so.Kit.criar({ semente: 4 }));
});

// canvas que mede: contorno da cabeça (73 comandos, linha 3.8), lábio de baixo (cor única) e olhos (recorte de 3 comandos)
const mede = (k, ficha) => {
  const o = { olhos: [] }, pilha = [], g = { addColorStop() {} }; let v = [0, 0], sub = [];
  global.Path2D = function () { const s = (this.s = []); for (const n of ['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo']) this[n] = (...a) => s.push(a); for (const n of ['closePath', 'ellipse', 'arc', 'rect', 'addPath']) this[n] = () => {}; };
  const faz = (t, n, a) => {
    if (n === 'save') pilha.push(v.slice()); else if (n === 'restore') v = pilha.pop(); else if (n === 'translate') v = [v[0] + a[0], v[1] + a[1]];
    else if (n === 'beginPath') sub = []; else if (n === 'moveTo' || n === 'lineTo') sub.push(a);
    else if (n === 'stroke' && a[0] && a[0].s.length === 73 && t.lineWidth === 3.8) { o.cabeca = a[0].s.slice(1).map((q) => q.slice(-2)); v = [0, 0]; }
    else if (n === 'clip' && o.cabeca && a[0] && a[0].s.length === 3) o.olhos.push({ x: v[0], y: v[1], w: -a[0].s[0][0] });
    else if (n === 'fill' && !a.length && t.fillStyle === 'rgba(1,2,3,1)') o.labio = sub.slice(25);
    return n === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : n.startsWith('create') ? g : undefined;
  };
  const c = new Proxy({}, { get: (t, n) => (n in t ? t[n] : (...a) => faz(t, n, a)), set: (t, n, x) => { t[n] = x; return true; } });
  Rosto.desenhar(c, Object.assign({}, k, { palidez: 0 }), Object.assign({}, ficha, { labio: '#010203', semTronco: true, oculos: null, chapeu: null }));
  return o;
};
// onde o contorno cruza a reta x = v (i = 0) ou y = v (i = 1)
const cruza = (p, i, v) => { const r = []; p.forEach((a, n) => { const b = p[(n + 1) % p.length]; if ((a[i] <= v) !== (b[i] <= v)) r.push(a[1 - i] + ((b[1 - i] - a[1 - i]) * (v - a[i])) / (b[i] - a[i])); }); return r; };
const variados = (f) => { for (const idade in Kit.IDADES) for (const sexo of ['f', 'm']) for (let s = 7; s <= 168; s += 7) f(Kit.criar({ idade, sexo, semente: s })); };

test('a linha Kit.criar(...) do kit.html devolve a mesma ficha', () => {
  for (const idade in Kit.IDADES) for (const sexo of ['f', 'm']) for (let semente = 1; semente <= 50; semente++) {
    const f = Kit.criar({ idade, sexo, semente }), linha = JSON.stringify(Object.assign({ idade: f.idade, sexo: f.sexo, semente: f.semente }, f.escolha));
    assert.deepStrictEqual(Kit.criar(JSON.parse(linha)), f, f.id);
  }
  // com peças trocadas à mão também
  const f = Kit.criar({ idade: 'maduro', sexo: 'm', semente: 8, bigode: true, marcas: ['pinta'], barba: 'cheia', nariz: 'bola' });
  assert.deepStrictEqual(Kit.criar(Object.assign({ idade: 'maduro', sexo: 'm', semente: 8 }, f.escolha)), f);
});
test('escolher marcas, bigode ou barba não mexe no resto', () => {
  for (let semente = 1; semente <= 50; semente++) {
    const o = { idade: 'adulto', sexo: 'm', semente }, a = Kit.criar(Object.assign({ bigode: false }, o));
    for (const troca of [{ marcas: [] }, { marcas: ['sardas', 'pinta'] }, { barba: 'porfazer' }, { barba: 'longa' }]) {
      const b = Kit.criar(Object.assign({ bigode: false }, o, troca));
      assert.equal(Kit.diferenca(a, b), 0); assert.deepStrictEqual(b.dentes, a.dentes); assert.equal(b.roupa, a.roupa);
    }
    const c = Kit.criar(Object.assign({ bigode: true }, o)); assert.equal(c.larg, a.larg); assert.deepStrictEqual(c.dentes, a.dentes);
  }
});
test('lábio de baixo dentro do contorno nas 94 expressões', () => {
  variados((f) => { for (const e of E) {
    const m = mede(e.canais, f); assert.ok(m.cabeca && m.labio.length, 'não achou contorno ou lábio');
    for (const [x, y] of m.labio) { const ys = cruza(m.cabeca, 0, x); assert.ok(ys.length && y <= Math.max(...ys), `${f.id} ${e.id}: lábio fora do queixo`); }
  } });
});
test('olho dentro do contorno com a cabeça virada', () => {
  variados((f) => { for (const cab_giro of [-1, -0.7, 0, 0.7, 1]) for (const cab_incl of [-1, 0, 1]) {
    const m = mede({ cab_giro, cab_incl }, f); assert.equal(m.olhos.length, 2);
    for (const o of m.olhos) { const xs = cruza(m.cabeca, 1, o.y); assert.ok(o.x + o.w <= Math.max(...xs) && o.x - o.w >= Math.min(...xs), `${f.id} giro ${cab_giro} incl ${cab_incl}: olho fora`); assert.ok(o.w > 10, 'olho estreito demais'); }
  } });
});
test('desenhar não muda a ficha de quem chamou', () => {
  const congela = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && congela(v)); return Object.freeze(o); };
  const antes = JSON.stringify(Rosto.fichas), campos = Object.keys(Rosto.fichas.homem);
  for (const p of Rosto.personagens) { desenha(Rosto, canais('raiva'), p); desenha(Rosto, canais('raiva'), congela(JSON.parse(JSON.stringify(Rosto.fichas[p])))); }
  assert.equal(JSON.stringify(Rosto.fichas), antes); assert.deepStrictEqual(Object.keys(Rosto.fichas.homem), campos);
  for (const penteado of Kit.PENTEADOS) desenha(Rosto, {}, congela(Kit.criar({ semente: 3, penteado, oculos: 'redondo', chapeu: 'bone' })));
});
module.exports = { falso, desenha, canais };
