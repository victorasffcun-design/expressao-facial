const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Kit = require('../kit.js'), Animar = require('../animar.js');
const arq = path.join(__dirname, '../../movimento-humano/dados.js');
test('juntas de todos os clipes saem finitas; noLugar prende o quadril', { skip: !fs.existsSync(arq) }, () => {
  const t = fs.readFileSync(arq, 'utf8'), M = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), F = Kit.criar({ semente: 2 });
  for (const c of M.clipes) {
    const J = Animar.juntas(M, c.id, 1.3, F, { vista: 'tres_quartos', noLugar: true });
    assert.ok(Math.abs(J.Hips.x) < 1e-6, c.id);
    for (const n in J) assert.ok(Number.isFinite(J[n].x + J[n].y + J[n].z), c.id + ' ' + n);
  }
});
