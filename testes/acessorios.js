const { test } = require('node:test');
const assert = require('node:assert');
const A = require('../acessorios.js');

const IDADES = ['bebe', 'crianca', 'adolescente', 'adulto', 'maduro', 'idoso'];
// contexto falso: conta as chamadas
function falso() {
  const n = { total: 0 };
  const c = new Proxy({}, { get: (_, p) => p === 'getTransform' ? () => ({ a: 1, b: 0 }) : () => { n.total++; return { addColorStop() {} }; }, set: () => true });
  return { c, n };
}
global.Path2D = class { constructor() { return new Proxy({}, { get: () => () => {} }); } };
const geo = { fx: 0, olhoY: 0, u: 0, W: 90 };

test('sem tipo (ou tipo desconhecido) não desenha', () => {
  const { c, n } = falso();
  for (const F of [{}, { oculos: null, chapeu: null }, { oculos: 'x', chapeu: 'x' }]) { A.oculos(c, F, geo); A.chapeu(c, F, geo); }
  assert.strictEqual(n.total, 0);
});

test('todos os tipos desenham, de frente e virado', () => {
  for (const u of [-0.62, 0, 0.62]) {
    for (const oculos of A.OCULOS) { const { c, n } = falso(); A.oculos(c, { oculos }, { ...geo, u }); assert.ok(n.total > 0, oculos); }
    for (const chapeu of A.CHAPEUS) { const { c, n } = falso(); A.chapeu(c, { chapeu, penteado: 'topete' }, { ...geo, u }); assert.ok(n.total > 0, chapeu); }
  }
});

test('escolher é determinístico e respeita o pedido', () => {
  for (const idade of IDADES) for (let s = 0; s < 50; s++) assert.deepStrictEqual(A.escolher({}, idade, s), A.escolher({}, idade, s));
  for (let s = 0; s < 50; s++) {
    assert.deepStrictEqual(A.escolher({ oculos: 'gatinho', chapeu: 'lenco' }, 'adulto', s), { oculos: 'gatinho', chapeu: 'lenco' });
    assert.deepStrictEqual(A.escolher({ oculos: 'nenhum', chapeu: null }, 'idoso', s), { oculos: null, chapeu: null });
    assert.strictEqual(A.escolher({ oculos: 'redondo' }, 'adulto', s).chapeu, A.escolher({}, 'adulto', s).chapeu);
  }
});

test('sem pedido a maioria sai null; bebê nunca tem óculos', () => {
  for (const idade of IDADES) {
    let o = 0, c = 0;
    for (let s = 1; s <= 2000; s++) { const r = A.escolher(undefined, idade, s); if (r.oculos) o++; if (r.chapeu) c++; }
    assert.ok(o < 1000 && c < 1000, `${idade} ${o} ${c}`);
    assert.ok(c > 0 && (idade === 'bebe' ? o === 0 : o > 0), `${idade} ${o} ${c}`);
  }
  for (let s = 0; s < 500; s++) assert.strictEqual(A.escolher({ oculos: 'quadrado' }, 'bebe', s).oculos, null);
});
