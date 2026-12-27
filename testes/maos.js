'use strict';
const test = require('node:test');
const assert = require('node:assert');

// contexto falso: todo número que chega ao canvas ou ao Path2D precisa ser finito
const ver = (nome, args) => args.forEach((v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${nome}: ${v}`); if (typeof v === 'string') assert.ok(!/NaN|Infinity|undefined/.test(v), `${nome}: ${v}`); });
const vigia = (alvo) => new Proxy(alvo, {
  get: (o, k) => (k in o ? o[k] : (...args) => ver(String(k), args)),
  set: (o, k, v) => { ver(String(k), [v]); o[k] = v; return true; },
});
global.Path2D = function () { return vigia({}); };

const Maos = require('../maos.js');
const Rosto = require('../rosto.js');
const { tonsPele, rgb } = Rosto.pincel;
const tons = tonsPele(rgb('#c99670'));

function contexto() {
  const s = { nivel: 0, desenhos: 0, pontos: [] };
  const gr = () => ({ addColorStop: (...a) => ver('addColorStop', a) });
  s.c = vigia({
    save: () => { s.nivel++; },
    restore: () => { s.nivel--; assert.ok(s.nivel >= 0, 'restore sem save'); },
    getTransform: () => ({ a: 1, b: 0 }),
    createLinearGradient: (...a) => { ver('linear', a); return gr(); },
    createRadialGradient: (...a) => { ver('radial', a); return gr(); },
    fill: () => { s.desenhos++; },
    moveTo: (...a) => { ver('moveTo', a); s.pontos.push(a); },
  });
  return s;
}

test('poses', () => assert.deepStrictEqual([...Maos.poses].sort(), ['aberta', 'aponta', 'fechada', 'relaxada', 'segura']));

test('todas as poses, lados e ângulos: sem NaN e save/restore equilibrados', () => {
  for (const pose of [...Maos.poses, 'inventada', undefined, 'toString']) for (const lado of ['E', 'D']) for (let i = -8; i <= 8; i++) for (const escala of [1, 40, 400]) {
    const s = contexto();
    Maos.desenhar(s.c, pose, 100, 200, i * Math.PI / 4, escala, tons, lado);
    assert.strictEqual(s.nivel, 0);
    assert.ok(s.desenhos > 0);
  }
});

test('pose desconhecida = relaxada; lados são espelhados', () => {
  const p = (pose, lado) => { const s = contexto(); Maos.desenhar(s.c, pose, 0, 0, 0, 100, tons, lado); return s.pontos; };
  assert.deepStrictEqual(p('xyz', 'E'), p('relaxada', 'E'));
  assert.notDeepStrictEqual(p('relaxada', 'E'), p('relaxada', 'D'));
});
