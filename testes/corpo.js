'use strict';
const test = require('node:test');
const assert = require('node:assert');
const CorpoKit = require('../corpo-kit.js');

const IDADES = { bebe: 3, crianca: 3.8, adolescente: 5, adulto: 5.6, maduro: 5.5, idoso: 5.2 };
const SEXOS = ['f', 'm'];
const TIPOS = ['magro', 'medio', 'gordo', 'forte', 'barrigudo', 'curvado'];
const NUM = ['altura', 'cabecas', 'ombro', 'cintura', 'quadril', 'barriga', 'braco', 'perna', 'mao', 'pe', 'curvatura', 'pescoco', 'tronco', 'bracoEsp', 'pernaEsp'];
const cada = (f, n = 100) => { for (const idade in IDADES) for (const sexo of SEXOS) for (let s = 0; s < n; s++) f(idade, sexo, s); };

test('TIPOS', () => assert.deepStrictEqual(Object.keys(CorpoKit.TIPOS), TIPOS));

test('mesma semente, mesmo corpo; sementes variam', () => {
  cada((i, x, s) => assert.deepStrictEqual(CorpoKit.criar({}, i, x, s), CorpoKit.criar({}, i, x, s)), 10);
  assert.ok(new Set(Array.from({ length: 30 }, (_, s) => JSON.stringify(CorpoKit.criar({}, 'adulto', 'f', s)))).size > 25);
  assert.deepStrictEqual(CorpoKit.criar(undefined, 'adulto', 'f'), CorpoKit.criar({}, 'adulto', 'f', 1));
});

test('números finitos, cabeças da tabela e altura fecha a soma', () => cada((i, x, s) => {
  const c = CorpoKit.criar({}, i, x, s);
  for (const k of NUM) assert.ok(Number.isFinite(c[k]) && c[k] >= 0, k);
  assert.strictEqual(c.cabecas, IDADES[i]);
  assert.ok(Math.abs(c.altura - c.cabecas) <= c.cabecas * 0.05);
  assert.ok(Math.abs(1 + c.pescoco + c.tronco + c.perna - c.altura) < 0.01);
}));

test('tipo pedido é respeitado (menos forte/barrigudo em bebê)', () => cada((i, x, s) => {
  for (const tipo of TIPOS) {
    const c = CorpoKit.criar({ corpo: tipo }, i, x, s);
    if (i === 'bebe' && (tipo === 'forte' || tipo === 'barrigudo')) assert.ok(c.tipo !== 'forte' && c.tipo !== 'barrigudo');
    else assert.strictEqual(c.tipo, tipo);
  }
  if (i === 'bebe') assert.ok(!['forte', 'barrigudo'].includes(CorpoKit.criar({}, i, x, s).tipo));
}, 20));

test('tipos se distinguem', () => {
  const c = (t) => CorpoKit.criar({ corpo: t }, 'adulto', 'm', 3);
  assert.ok(c('gordo').cintura > c('medio').cintura && c('medio').cintura > c('magro').cintura);
  assert.ok(c('forte').ombro > c('medio').ombro);
  assert.ok(c('barrigudo').barriga > c('medio').barriga);
  assert.ok(c('curvado').curvatura > c('medio').curvatura);
});

test('roupa: listas válidas, vestido sem baixo, homem não sorteia vestido/saia', () => cada((i, x, s) => {
  const r = CorpoKit.criar({}, i, x, s).roupa;
  assert.ok(CorpoKit.CIMAS.includes(r.cima));
  assert.ok(CorpoKit.CALCADOS.includes(r.calcado));
  if (r.cima === 'vestido') assert.ok(r.baixo === null && r.corBaixo === null);
  else assert.ok(CorpoKit.BAIXOS.includes(r.baixo));
  if (x === 'm') assert.ok(r.cima !== 'vestido' && r.baixo !== 'saia');
  for (const k of ['corCima', 'corCalcado']) assert.match(r[k], /^#[0-9a-f]{6}$/);
  assert.strictEqual(CorpoKit.criar({ roupa: { cima: 'vestido', baixo: 'calca' } }, i, x, s).roupa.baixo, null);
  const b = CorpoKit.criar({ roupa: { baixo: 'calca' } }, i, x, s).roupa;
  assert.ok(b.baixo === 'calca' && b.cima !== 'vestido');
}));

test('escolher uma peça não muda o resto', () => {
  const a = CorpoKit.criar({}, 'adulto', 'f', 9), b = CorpoKit.criar({ roupa: { calcado: 'bota', corCima: '#112233' } }, 'adulto', 'f', 9);
  assert.strictEqual(b.roupa.calcado, 'bota');
  assert.strictEqual(b.roupa.corCima, '#112233');
  assert.deepStrictEqual({ ...b, roupa: 0 }, { ...a, roupa: 0 });
  assert.strictEqual(b.roupa.cima, a.roupa.cima);
});

test('detalhes: sorteio próprio, não muda medidas nem peças que já existiam', () => {
  const antes = require('../docs/antes/corpo-kit-v1.js');
  cada((i, x, s) => {
    const a = antes.criar({}, i, x, s), b = CorpoKit.criar({}, i, x, s);
    assert.strictEqual(b.tipo, a.tipo);
    for (const k in a.roupa) assert.strictEqual(b.roupa[k], a.roupa[k], k);
    if (i !== 'bebe') for (const k of NUM) assert.strictEqual(b[k], a[k], k); // as medidas do bebê mudaram de propósito
  }, 60);
});

test('detalhes pedidos valem; pedido inválido cai no sorteio', () => {
  const p = CorpoKit.criar({ acessorios: ['bolsa', 'xis'], pose: 'cintura', pelos: 0.5, unhas: '#aa3344', roupa: { cima: 'camiseta', baixo: 'calca', estampa: { tipo: 'desenho', figura: 'sol', cor: '#112233' }, detalheBaixo: 'cargo', porDentro: true } }, 'adulto', 'm', 3);
  assert.deepStrictEqual(p.acessorios, ['bolsa']); assert.strictEqual(p.pose.nome, 'cintura'); assert.strictEqual(p.pelos, 0.5); assert.strictEqual(p.unhas, '#aa3344');
  assert.deepStrictEqual(p.roupa.estampa, { tipo: 'desenho', cor: '#112233', figura: 'sol' }); assert.strictEqual(p.roupa.detalheBaixo, 'cargo'); assert.strictEqual(p.roupa.porDentro, true);
  const q = CorpoKit.criar({ pose: 'xis', roupa: { estampa: 'xis', detalheBaixo: 'xis' } }, 'adulto', 'f', 3), r = CorpoKit.criar({}, 'adulto', 'f', 3); assert.deepStrictEqual(q, r);
});

test('sorteio coerente: pelo só em homem adulto, gravata só com camisa, bebê sem mochila', () => cada((i, x, s) => {
  const c = CorpoKit.criar({}, i, x, s); if (c.pelos > 0) assert.ok(x === 'm' && ['adulto', 'maduro', 'idoso'].includes(i));
  if (c.acessorios.includes('gravata')) assert.ok(x === 'm' && c.roupa.cima === 'camisa'); if (i === 'bebe') assert.ok(!c.acessorios.includes('mochila') && c.pose.nome === 'neutra');
  assert.ok(CorpoKit.ESTAMPAS.includes(c.roupa.estampa.tipo) && c.acessorios.every((a) => CorpoKit.ACESSORIOS.includes(a)));
}));
