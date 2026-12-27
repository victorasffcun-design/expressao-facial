const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Pose = require('../pose.js');

const contexto = { window: {} };
vm.createContext(contexto);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../movimento-humano/dados.js'), 'utf8'), contexto);
const M = contexto.window.MOVIMENTOS;

const VISTAS = ['frente', 'tres_quartos', 'perfil'];
const PES = ['LeftFoot', 'LeftToeBase', 'fim_LeftToeBase', 'RightFoot', 'RightToeBase', 'fim_RightToeBase'];
const CorpoKit = require('../corpo-kit.js');
const CORPO = { corpo: { altura: 3, pescoco: 0.05, tronco: 0.85, perna: 1.1, braco: 0.8, mao: 0.24, ombro: 1.2, bracoEsp: 0.3, quadril: 0.9, pernaEsp: 0.4 } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const finitas = (j) => Object.values(j).every((p) => [p.x, p.y, p.z].every(Number.isFinite));

test('andar-normal: pés nunca abaixo do chão', () => {
  for (let t = 0; t <= 2; t += 1 / 60) {
    const j = Pose.juntas(M, 'andar-normal', t, 'frente');
    for (const n of PES) assert.ok(j[n].y <= 8, `${n} t=${t} y=${j[n].y}`);
  }
});

test('altura em pé perto de 5,6 cabeças e pé encostando no chão', () => {
  const j = Pose.juntas(M, 'andar-normal', 0, 'perfil');
  assert.ok(-j.fim_Head.y > 1900 && -j.fim_Head.y < 2300, String(-j.fim_Head.y));
  assert.ok(Math.max(...PES.map((n) => j[n].y)) > -120);
});

test('laço sem salto para trás', () => {
  const dur = M.clipes.find((c) => c.id === 'andar-normal').quadros.length / M.fps;
  let antes = Pose.juntas(M, 'andar-normal', 0, 'perfil').Hips.x;
  const passos = [];
  for (let t = 1 / 30; t <= dur * 3; t += 1 / 30) {
    const x = Pose.juntas(M, 'andar-normal', t, 'perfil').Hips.x;
    passos.push(x - antes);
    antes = x;
  }
  assert.ok(Math.min(...passos) > -2, 'voltou ' + Math.min(...passos));
  assert.ok(Math.max(...passos) < 150, 'saltou ' + Math.max(...passos));
  assert.ok(antes > 3000);
});

test('todos os clipes nas 3 vistas sem NaN, com e sem ficha.corpo', () => {
  for (const c of M.clipes) {
    const dur = c.quadros.length / M.fps;
    for (const t of [0, dur / 3 + 0.01, dur - 0.5 / M.fps, dur * 2.5]) {
      for (const v of VISTAS) {
        assert.ok(finitas(Pose.juntas(M, c.id, t, v)), `${c.id} ${v} ${t}`);
        assert.ok(finitas(Pose.juntas(M, c.id, t, v, CORPO)), `${c.id} ${v} ${t} corpo`);
      }
    }
  }
});

test('mesma entrada, mesmas juntas', () => {
  const a = Pose.juntas(M, 'pular', 0.7, 'tres_quartos', CORPO);
  Pose.juntas(M, 'pular', 0.2, 'frente');
  assert.deepStrictEqual(Pose.juntas(M, 'pular', 0.7, 'tres_quartos', CORPO), a);
  assert.strictEqual(Object.keys(a).length, M.ossos.length);
});

test('ficha.corpo reescala os ossos (em cabeças de 400)', () => {
  const j = Pose.juntas(M, 'andar-normal', 0.3, 'frente', CORPO);
  const perto = (v, alvo) => assert.ok(Math.abs(v - alvo) < alvo * 0.03, `${v} != ${alvo}`);
  perto(dist(j.LeftArm, j.LeftForeArm) + dist(j.LeftForeArm, j.LeftHand), 320);
  perto(dist(j.LeftHand, j.fim_LeftHand), 96);
  perto(dist(j.LeftArm, j.RightArm), 360);
  perto(dist(j.LeftUpLeg, j.RightUpLeg), 200);
  assert.ok(-j.fim_Head.y > 1050 && -j.fim_Head.y < 1300, String(-j.fim_Head.y));
});

test('corpos do corpo-kit em todas as idades: sem NaN, altura certa parado', () => {
  for (const idade of Object.keys(CorpoKit.IDADES)) {
    for (const tipo of Object.keys(CorpoKit.TIPOS)) {
      const corpo = CorpoKit.criar({ corpo: tipo }, idade, 'f', 3);
      const j = Pose.juntas(M, 'parado-em-pe', 0, 'frente', { corpo });
      assert.ok(finitas(j));
      const alto = -j.fim_Head.y / 400;
      assert.ok(Math.abs(alto - corpo.altura) < corpo.altura * 0.1, `${idade} ${tipo} ${alto} != ${corpo.altura}`);
    }
  }
});

test('pulo sai do chão', () => {
  let alto = 0;
  for (let t = 0; t < 4; t += 1 / 30) {
    const j = Pose.juntas(M, 'pular', t, 'frente');
    alto = Math.max(alto, -Math.max(...PES.map((n) => j[n].y)));
  }
  assert.ok(alto > 200, String(alto));
});
