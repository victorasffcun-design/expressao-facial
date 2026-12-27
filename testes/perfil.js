// node --test testes/perfil.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('path'), crypto = require('crypto');
const S = path.resolve(__dirname, '..');
const Rosto = require(path.join(S, 'rosto.js')), Kit = require(path.join(S, 'kit.js'));
const E = require(path.join(S, 'expressoes.json'));

// canvas de mentira: guarda cada chamada (3 casas) para comparar desenhos e achar NaN
const falso = () => {
  const log = [];
  const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? (Math.round(v * 1000) / 1000 + 0).toFixed(3) : 'NaN') : v && v.id ? 'P' : Array.isArray(v) ? '[' + v.map(num) + ']' : String(v));
  const grava = (n, a) => log.push(n + '(' + a.map(num).join(',') + ')');
  const cria = (pre) => new Proxy({}, { get: (o, n) => (n in o ? o[n] : n === 'id' ? 'x' : (...a) => { grava(pre + n, a); return n.startsWith('create') ? cria('g.') : n === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : undefined; }), set: (o, n, v) => { o[n] = v; grava('=' + String(n), [typeof v === 'object' ? 'g' : v]); return true; } });
  global.Path2D = function () { return cria('p.'); };
  return { c: cria('c.'), log };
};
const desenha = (...a) => { const { c, log } = falso(); Rosto.desenhar(c, ...a); return log; };

// canvas rápido: não guarda o desenho, só o primeiro número quebrado (NaN, infinito, undefined) em argumento ou propriedade
const METODOS = 'save restore translate scale rotate transform setTransform clip fill stroke fillRect strokeRect clearRect beginPath closePath moveTo lineTo bezierCurveTo quadraticCurveTo arc arcTo ellipse rect addPath addColorStop fillText drawImage setLineDash'.split(' ');
const PROPS = 'fillStyle strokeStyle lineWidth lineCap lineJoin miterLimit globalAlpha globalCompositeOperation shadowColor shadowBlur shadowOffsetX shadowOffsetY font filter'.split(' ');
let ruim = null;
const ve = (n, v) => { if (ruim === null && (v === undefined || (typeof v === 'number' && !Number.isFinite(v)) || (typeof v === 'string' && /NaN|undefined|Infinity/.test(v)))) ruim = `${n}: ${v}`; };
const RAPIDO = { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) };
for (const n of METODOS) RAPIDO[n] = (...x) => { for (let i = 0; i < x.length; i++) ve(n, x[i]); };
for (const n of ['createLinearGradient', 'createRadialGradient']) RAPIDO[n] = (...x) => { for (const v of x) ve(n, v); return RAPIDO; };
for (const n of PROPS) Object.defineProperty(RAPIDO, n, { set: (v) => ve(n, v), get: () => undefined });
const quebrado = (...a) => { ruim = null; global.Path2D = function () { return RAPIDO; }; Rosto.desenhar(RAPIDO, ...a); return ruim; };

// fichas variadas: penteados, barbas, óculos, chapéus, queixos, narizes e marcas
const lista = (n, l) => l[n % l.length];
const VARIADAS = Array.from({ length: 20 }, (_, i) => Kit.criar({ idade: lista(i, Object.keys(Kit.IDADES)), sexo: i % 3 ? 'm' : 'f', semente: 40 + i, penteado: lista(i, Kit.PENTEADOS), barba: lista(i, Kit.BARBAS), bigode: i % 4 === 1, queixo: lista(i, Object.keys(Kit.QUEIXOS)), nariz: lista(i, Object.keys(Kit.NARIZES)), oculos: lista(i, ['redondo', 'nenhum', 'quadrado', 'gatinho', 'meialua']), chapeu: lista(i, ['nenhum', 'nenhum', 'bone', 'palha', 'gorro', 'lenco', 'social']), marcas: [lista(i, Kit.MARCAS), lista(i + 4, Kit.MARCAS)] }));
const FICHAS = [...Rosto.personagens, ...VARIADAS];
const resumo = () => { const h = crypto.createHash('sha1'); for (const f of FICHAS) for (const e of E) h.update(desenha(e.canais, f).join('\n')); return h.digest('hex'); };
if (process.argv.includes('--gravar')) { console.log(resumo()); process.exit(); }

const VISTAS = ['frente', 'tres_quartos', 'perfil'];
test('sem o 4º argumento, a mesma sequência de chamadas de antes das vistas', () => {
  // gravado com `node testes/perfil.js --gravar` antes de rosto.js mudar: 24 fichas x 94 expressões
  assert.equal(resumo(), 'ae194e65305935fb9a4b66856d3e6ff65e173dc7');
});
test("vista 'frente' é igual a não passar nada, com qualquer lado", () => {
  for (const f of FICHAS) for (const o of [{}, { vista: 'frente' }, { vista: 'frente', lado: -1 }]) assert.deepStrictEqual(desenha({}, f, o), desenha({}, f));
});
test('94 expressões nas 3 vistas, dos 2 lados, sem NaN', () => {
  assert.equal(E.length, 94);
  FICHAS.forEach((f, i) => { for (const e of E) for (const vista of VISTAS) for (const lado of [1, -1]) {
    const r = quebrado(e.canais, f, { vista, lado }); assert.equal(r, null, `ficha ${i} ${e.id} ${vista} ${lado}: ${r}`);
  } });
});
test('o canvas rápido enxerga número quebrado', () => {
  assert.match(quebrado({}, Object.assign({}, Rosto.fichas.homem, { olho: NaN }), { vista: 'perfil' }), /NaN/);
  assert.match(quebrado({}, Object.assign({}, Rosto.fichas.homem, { olho: NaN })), /NaN/);
});
test('todo penteado, barba, bigode, chapéu, óculos, nariz, queixo e canal no limite, sem NaN', () => {
  const eixos = { penteado: Kit.PENTEADOS, barba: Kit.BARBAS, tipoBigode: Kit.BIGODES, chapeu: ['bone', 'palha', 'gorro', 'lenco', 'social'], oculos: ['redondo', 'quadrado', 'gatinho', 'meialua'], nariz: Object.keys(Kit.NARIZES), queixo: Object.keys(Kit.QUEIXOS), dentes: Object.keys(Kit.DENTES), marcas: Kit.MARCAS.map((m) => [m]) };
  const extremos = [{}, ...Rosto.canais.flatMap((n) => [{ [n]: 1 }, { [n]: -1 }]), Object.fromEntries(Rosto.canais.map((n) => [n, 1])), Object.fromEntries(Rosto.canais.map((n) => [n, -1]))];
  const confere = (k, f, nome) => { for (const vista of ['tres_quartos', 'perfil']) for (const lado of [1, -1]) { const r = quebrado(k, f, { vista, lado }); assert.equal(r, null, `${nome} ${vista} ${lado}: ${r}`); } };
  for (const e in eixos) for (const v of eixos[e]) confere({ mand_abre: 1 }, Kit.criar({ idade: 'adulto', sexo: 'm', semente: 6, bigode: e === 'tipoBigode', [e]: v }), `${e} ${v}`);
  extremos.forEach((k) => { for (const f of [Rosto.fichas.homem, VARIADAS[7]]) confere(k, f, JSON.stringify(k).slice(0, 60)); });
});
test('save e restore em par, semTronco tira pescoço e gola, vista errada avisa', () => {
  for (const f of FICHAS) for (const vista of VISTAS) for (const lado of [1, -1]) {
    const log = desenha(E[4].canais, f, { vista, lado }), n = (t) => log.filter((l) => l.startsWith(t)).length; assert.equal(n('c.save('), n('c.restore('), `${vista} ${lado}`);
    if (typeof f === 'object') assert.ok(desenha({}, Object.assign({}, f, { semTronco: true }), { vista, lado }).length < desenha({}, f, { vista, lado }).length);
  }
  assert.throws(() => desenha({}, 'homem', { vista: 'costas' }), /vista desconhecida/);
});
test('os canais mudam o perfil, e cada lado usa os canais do lado que aparece', () => {
  const P = (k, lado) => desenha(k, 'homem', { vista: 'perfil', lado }).join('\n');
  for (const n of ['sobr_int', 'sobr_ext', 'palp_sup', 'palp_inf', 'boca_canto']) { // lado 1 mostra D; lado -1 mostra E
    assert.notEqual(P({ [n + '_D']: 0.8 }, 1), P({}, 1), n); assert.notEqual(P({ [n + '_E']: 0.8 }, -1), P({}, -1), n);
    if (n !== 'boca_canto') assert.equal(P({ [n + '_E']: 0.8 }, 1), P({}, 1), n);
  }
  for (const n of Rosto.canais) if (!/_(E|D)$/.test(n)) assert.notEqual(P({ [n]: 0.8, ...(n === 'lingua' ? { mand_abre: 0.5 } : {}) }, 1), P(n === 'lingua' ? { mand_abre: 0.5 } : {}, 1), n);
});
test('a ficha de quem chamou não muda; no navegador funciona com e sem perfil.js', () => {
  const congela = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && congela(v)); return Object.freeze(o); }, f = congela(Kit.criar({ semente: 3, barba: 'longa', oculos: 'redondo', chapeu: 'bone' }));
  for (const vista of VISTAS) desenha({}, f, { vista });
  const fs = require('fs'), carrega = (...arqs) => { const w = {}; for (const a of arqs) new Function('window', fs.readFileSync(path.join(S, a), 'utf8'))(w); return w; };
  for (const w of [carrega('perfil.js', 'rosto.js'), carrega('rosto.js', 'perfil.js'), carrega('rosto.js')]) for (const vista of VISTAS) for (const lado of [1, -1]) { const { c, log } = falso(); w.Rosto.desenhar(c, {}, f, { vista, lado }); assert.ok(log.length > 100 && !log.some((l) => l.includes('NaN'))); }
});
