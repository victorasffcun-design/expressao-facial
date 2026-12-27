// Mede o volume da voz para Boca.comVolume. Precisa do ffmpeg no PATH.
// node volume.js audio.wav inicio fim saida.json   (segundos; o "inicio" gravado é 0 = começo do trecho)
const fs = require('fs'), { execFileSync } = require('child_process');
function medir(audio, ini, fim) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ini), '-t', String(fim - ini), '-i', audio, '-af', 'highpass=f=250,lowpass=f=3800', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const n = 320, r = []; // janelas de 20 ms
  for (let i = 0; i + n * 2 <= b.length; i += n * 2) { let s = 0; for (let j = 0; j < n; j++) { const x = b.readInt16LE(i + j * 2) / 32768; s += x * x; } r.push(Math.sqrt(s / n)); }
  const alto = [...r].sort((a, b) => a - b)[Math.floor(r.length * 0.92)] || 1;
  // tira o som de fundo (chuva, música): o nível das pausas vira zero. Precisa de alguma pausa no trecho.
  const fundo = Math.min(0.45 * alto, [...r].sort((a, b) => a - b)[Math.floor(r.length * 0.12)] * 1.4);
  // inicio 0.01 = centro da primeira janela
  return { inicio: 0.01, passo: 0.02, v: r.map((x) => +Math.min(1, Math.pow(Math.max(0, x - fundo) / (alto - fundo), 0.7)).toFixed(3)) };
}
module.exports = medir;
if (require.main === module) { const [a, i, f, s] = process.argv.slice(2); if (!s) { console.error('uso: node volume.js audio.wav inicio fim saida.json'); process.exit(1); } fs.writeFileSync(s, JSON.stringify(medir(a, +i, +f))); }
