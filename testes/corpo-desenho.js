// node --test testes/corpo-desenho.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const S = path.resolve(__dirname, '..');

// canvas de mentira: registra cada chamada e guarda a primeira que tiver número inválido
const falso = () => {
  const reg = { n: 0, ruim: null };
  const mal = (v) => (typeof v === 'number' ? !Number.isFinite(v) : Array.isArray(v) ? v.some(mal) : typeof v === 'string' ? /NaN|undefined|Infinity/.test(v) : v === undefined);
  const anota = (n, a) => { reg.n++; if (!reg.ruim && a.some(mal)) reg.ruim = n + '(' + a.map(String).join(',') + ')'; };
  const cria = (pre) => new Proxy({}, {
    get: (o, n) => (n in o ? o[n] : (...a) => { anota(pre + String(n), a); return String(n).startsWith('create') ? cria('g.') : n === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : undefined; }),
    set: (o, n, v) => { anota(pre + String(n) + '=', [v && typeof v === 'object' ? 0 : v]); o[n] = v; return true; }
  });
  global.Path2D = function () { return cria('p.'); };
  return { c: cria('c.'), reg };
};
const Corpo = require(path.join(S, 'corpo.js')), Kit = require(path.join(S, 'kit.js')), CorpoKit = require(path.join(S, 'corpo-kit.js')), Pose = require(path.join(S, 'pose.js'));
const VISTAS = ['frente', 'tres_quartos', 'perfil'], TIPOS = Object.keys(CorpoKit.TIPOS), IDADES = Object.keys(CorpoKit.IDADES);
const desenha = (F, J, vista, o, nome) => { const { c, reg } = falso(), r = Corpo.desenhar(c, F, J, Object.assign({ vista }, o)); assert.equal(reg.ruim, null, `${nome} ${vista}`); assert.ok(reg.n > 300, 'quase nada desenhado: ' + nome); return r; };
const todas = (F, J, nome) => { for (const v of VISTAS) desenha(F, J, v, {}, nome); };

test('todo tipo x idade x sexo x vista sem NaN', () => {
  let s = 1;
  for (const idade of IDADES) for (const corpo of TIPOS) for (const sexo of ['f', 'm']) { const F = Kit.criar({ idade, sexo, corpo, semente: s++ }); for (const v of VISTAS) desenha(F, Corpo.parado(F, v), v, { maoE: 'aberta', maoD: 'segura' }, `${idade} ${corpo} ${sexo}`); }
});
test('toda roupa x calçado x vista sem NaN', () => {
  for (const cima of CorpoKit.CIMAS) for (const baixo of CorpoKit.BAIXOS) for (const calcado of CorpoKit.CALCADOS) { const F = Kit.criar({ semente: 4, roupa: { cima, baixo, calcado } }); for (const v of VISTAS) desenha(F, Corpo.parado(F, v), v, {}, `${cima} ${baixo} ${calcado}`); }
});
test('juntas coincidentes, em par ou todas no mesmo ponto', () => {
  const F = Kit.criar({ semente: 5, idade: 'idoso', corpo: 'curvado' }), G = Kit.criar({ semente: 6, sexo: 'f', roupa: { cima: 'vestido' } }), base = Corpo.parado(F, 'frente'), nomes = Object.keys(base);
  for (const a of nomes) for (const b of nomes) if (a < b) desenha(F, Object.assign({}, base, { [a]: base[b] }), VISTAS[(a.length + b.length) % 3], {}, a + '=' + b);
  for (const f of [F, G]) { todas(f, Object.fromEntries(nomes.map((n) => [n, { x: 0, y: 0, z: 0 }])), 'todas em 0'); todas(f, Object.fromEntries(nomes.map((n, i) => [n, { x: 0, y: 0, z: i * 50 }])), 'apontando para quem vê'); }
});
test('junta faltando ou inválida cai na posição de parado', () => {
  const F = Kit.criar({ semente: 7 }), J = Corpo.parado(F, 'perfil'); delete J.Head; J.LeftHand = { x: NaN, y: 0, z: 0 }; delete J.fim_Head;
  todas(F, J, 'faltando'); todas(F, {}, 'vazio'); todas('mulher', undefined, 'nome fixo');
});
test('sentado, deitado e em movimento (mocap) sem NaN', () => {
  global.window = global.window || {}; const w = {}; new Function('window', fs.readFileSync(path.resolve(S, '../movimento-humano/dados.js'), 'utf8'))(w); delete global.window;
  const M = w.MOVIMENTOS, F = Kit.criar({ semente: 8, roupa: { cima: 'camisa', baixo: 'saia' } }), G = Kit.criar({ semente: 9, sexo: 'm', corpo: 'gordo', roupa: { cima: 'casaco', baixo: 'calca' } });
  M.clipes.forEach((cl, i) => { const t = (cl.quadros.length / M.fps) * 0.6, v = VISTAS[i % 3]; desenha(i % 2 ? F : G, Pose.juntas(M, cl.id, t, v, i % 2 ? F : G), v, {}, cl.id); });
});
test('parado: pé no chão, altura da ficha, cabeça de 400', () => {
  for (const idade of IDADES) { const F = Kit.criar({ idade, corpo: 'medio', semente: 3 }); F.corpo.curvatura = 0; for (const v of VISTAS) { const J = Corpo.parado(F, v), ys = Object.values(J).map((p) => p.y); assert.ok(Math.abs(Math.max(...ys)) < 1e-6, 'chão'); assert.ok(Math.abs(-J.fim_Head.y - F.corpo.altura * 400) < 1, 'altura'); assert.ok(Math.abs(Math.hypot(J.fim_Head.x - J.Head.x, J.fim_Head.y - J.Head.y, J.fim_Head.z - J.Head.z) - 400) < 2, 'cabeça'); } }
});
test('ordem: de lado, o que está longe vem antes do tronco; de frente, os braços vêm depois', () => {
  for (const semente of [1, 2, 3]) {
    const F = Kit.criar({ semente }), p = desenha(F, Corpo.parado(F, 'perfil'), 'perfil', {}, 'perfil').ordem, i = (n) => p.indexOf(n);
    for (const n of ['bracoE', 'bracoD', 'pernaE', 'pernaD', 'tronco', 'pescoco', 'cabeca', 'quadril']) assert.equal(p.filter((q) => q === n).length, 1, n);
    assert.ok(i('bracoE') < i('tronco') && i('tronco') < i('bracoD') && i('pernaE') < i('pernaD') && i('pescoco') < i('cabeca'), p.join());
    const f = desenha(F, Corpo.parado(F, 'frente'), 'frente', {}, 'frente').ordem; assert.ok(f.indexOf('tronco') < f.indexOf('bracoE') && f.indexOf('tronco') < f.indexOf('bracoD'), f.join());
  }
});
test('não muda a ficha nem as juntas', () => {
  const F = Kit.criar({ semente: 11, idade: 'idoso' }), J = Corpo.parado(F, 'frente'), a = JSON.stringify([F, J]); desenha(F, J, 'frente', { canais: { palidez: 0.5 } }, 'cópia'); assert.equal(JSON.stringify([F, J]), a);
});

// ---------------------------------------------------------------- detalhes: estampas, costuras, acessórios, poses paradas
const conta = (F, J, vista, o) => { // save/restore equilibrado e nunca mais restore que save
  const { c, reg } = falso(), p = { n: 0, min: 0, tot: 0 }; c.save = () => { p.n++; p.tot++; reg.n++; }; c.restore = () => { p.n--; p.min = Math.min(p.min, p.n); reg.n++; };
  Corpo.desenhar(c, F, J, Object.assign({ vista }, o)); return Object.assign(p, { ruim: reg.ruim, chamadas: reg.n });
};
const confere = (o, nome) => { const F = Kit.criar(o); for (const v of VISTAS) { const r = conta(F, Corpo.parado(F, v), v); assert.equal(r.ruim, null, `${nome} ${v}`); assert.equal(r.n, 0, `save/restore: ${nome} ${v}`); assert.equal(r.min, 0, `restore a mais: ${nome} ${v}`); } return F; };

test('estampas x peças x vistas: sem NaN, save/restore equilibrado', () => {
  for (const tipo of CorpoKit.ESTAMPAS) for (const cima of CorpoKit.CIMAS) { const F = confere({ semente: 6, sexo: 'f', corpo: 'gordo', roupa: { cima, baixo: 'calca', estampa: tipo, estampaBaixo: tipo } }, `${tipo} ${cima}`); assert.equal(F.corpo.roupa.estampa.tipo, tipo); }
  for (const tipo of CorpoKit.ESTAMPAS) for (const baixo of CorpoKit.BAIXOS) confere({ semente: 7, roupa: { cima: 'camiseta', baixo, estampaBaixo: tipo } }, `${tipo} ${baixo}`);
  for (const figura of CorpoKit.FIGURAS) assert.equal(confere({ semente: 8, roupa: { cima: 'camiseta', estampa: { tipo: 'desenho', figura } } }, figura).corpo.roupa.estampa.figura, figura);
});
test('acessórios x idades x vistas, um a um e todos juntos', () => {
  for (const idade of IDADES) for (const lista of [[], ...CorpoKit.ACESSORIOS.map((a) => [a]), CorpoKit.ACESSORIOS]) { const F = confere({ idade, sexo: 'm', semente: 12, roupa: { cima: 'camisa', baixo: 'calca' }, acessorios: lista }, `${idade} ${lista}`); assert.deepEqual(F.corpo.acessorios, lista); }
});
test('costuras, fechos, por dentro da calça e calçados', () => {
  for (const peca in CorpoKit.DETALHES) for (const detalheBaixo of CorpoKit.DETALHES[peca]) for (const porDentro of [false, true]) { const roupa = Object.assign(peca === 'vestido' ? { cima: peca } : { cima: 'camisa', baixo: peca }, { detalheBaixo, porDentro }); assert.equal(confere({ semente: 9, sexo: 'f', roupa }, `${peca} ${detalheBaixo}`).corpo.roupa.detalheBaixo, detalheBaixo); }
  for (const calcado in CorpoKit.DET_CALCADO) for (const detalheCalcado of CorpoKit.DET_CALCADO[calcado]) for (const baixo of ['calca', 'short']) confere({ semente: 10, roupa: { cima: 'camiseta', baixo, calcado, detalheCalcado } }, `${calcado} ${detalheCalcado}`);
  for (const fecho of ['aberto', 'ziper']) confere({ semente: 11, roupa: { cima: 'casaco', fecho } }, fecho);
});
test('poses paradas: braço e perna do tamanho certo, sem atravessar o corpo de frente', () => {
  for (const idade of IDADES) for (const corpo of ['magro', 'gordo']) for (const nome of CorpoKit.POSES) for (const lado of [-1, 1]) {
    const F = Kit.criar({ idade, corpo, semente: 5, pose: { nome, lado, braco: lado } }), C = F.corpo, J = Corpo.parado(F, 'frente'), d = (a, b) => Math.hypot(J[a].x - J[b].x, J[a].y - J[b].y, J[a].z - J[b].z); assert.equal(C.pose.nome, nome);
    for (const [l, s] of [['Left', 1], ['Right', -1]]) {
      const b = (d(l + 'Arm', l + 'ForeArm') + d(l + 'ForeArm', l + 'Hand')) / 400; assert.ok(Math.abs(b - C.braco) < 0.06 * C.braco, `braço ${idade} ${nome} ${b} ${C.braco}`);
      assert.ok(s * (J[l + 'Hand'].x - J.Hips.x) > 0.36 * C.cintura * 400, `mão dentro do corpo: ${idade} ${corpo} ${nome} ${l}`);
      assert.ok(s * J[l + 'Foot'].x > 0, 'pernas cruzadas');
    }
    for (const v of VISTAS) desenha(F, Corpo.parado(F, v), v, {}, `${idade} ${nome}`);
  }
});
test('mesma semente, mesmo desenho; sementes variam os detalhes', () => {
  const traco = (F) => VISTAS.map((v) => { const l = [], cria = () => new Proxy({}, { get: (o, n) => (n in o ? o[n] : (...a) => { l.push(String(n) + a.map((x) => (typeof x === 'number' ? x.toFixed(3) : typeof x === 'string' ? x : '')).join()); return String(n).startsWith('create') ? cria() : n === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : undefined; }), set: (o, n, x) => { l.push(String(n) + x); o[n] = x; return true; } }); global.Path2D = function () { return cria(); }; Corpo.desenhar(cria(), F, Corpo.parado(F, v), { vista: v }); return l.join('|'); }).join();
  for (const semente of [1, 2, 3, 4]) assert.ok(traco(Kit.criar({ semente })) === traco(Kit.criar({ semente })), 'semente ' + semente);
  const val = (f) => new Set(Array.from({ length: 60 }, (_, s) => JSON.stringify(f(Kit.criar({ semente: s, sexo: s % 2 ? 'm' : 'f' }).corpo)))).size; assert.ok(val((c) => c.roupa.estampa.tipo) >= 6); assert.ok(val((c) => c.acessorios) >= 8); assert.ok(val((c) => c.pose.nome) === 5);
});
test('curvar: soma pouco em quem já está inclinado e nada em quem está deitado', () => {
  const F = Kit.criar({ semente: 9, idade: 'idoso', corpo: 'curvado' }), G = Kit.criar({ semente: 9, idade: 'idoso', corpo: 'curvado' }); G.corpo.curvatura = 0; const J = Corpo.parado(G, 'perfil'), H0 = J.Hips;
  const inclina = (a) => Object.fromEntries(Object.entries(J).map(([n, p]) => { const x = p.x - H0.x, y = p.y - H0.y; return [n, { x: H0.x + x * Math.cos(a) - y * Math.sin(a), y: H0.y + x * Math.sin(a) + y * Math.cos(a), z: p.z }]; })), anda = (K) => { const N = Corpo.curvar(K, F, 'perfil'); return Math.hypot(N.Head.x - K.Head.x, N.Head.y - K.Head.y); };
  assert.ok(anda(J) > 60, 'reto curva'); assert.ok(anda(inclina(0.3)) < anda(J) * 0.6, 'inclinado curva menos'); assert.ok(anda(inclina(1.5)) < 1, 'deitado não curva');
});
