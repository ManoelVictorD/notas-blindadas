// Teclado em uso (ESP-16): ordem de tabulacao e foco visivel no HTML
// servido, sem dependencia nova. Falha (exit 1) se regredir.
// Leitura por descritor (openSync + readFileSync(fd)), sem checar
// existencia por caminho e ler por caminho depois (js/file-system-race).
import { closeSync, openSync, readFileSync } from 'node:fs';
function lerSeExistir(caminho) {
  let fd;
  try {
    fd = openSync(caminho, 'r');
  } catch {
    return null;
  }
  try {
    return readFileSync(fd, 'utf8');
  } finally {
    closeSync(fd);
  }
}
let alvo = null;
let html = null;
for (const candidato of ['index.html', 'public/index.html', 'dist/index.html']) {
  html = lerSeExistir(candidato);
  if (html !== null) { alvo = candidato; break; }
}
if (!alvo) { console.error('sem index.html'); process.exit(1); }
html += lerSeExistir(alvo.replace(/index\.html$/, 'elevacao-a11y.css')) ?? '';
const erros = [];
if (!html.includes('skip-link')) erros.push('sem skip link');
if (!html.includes(':focus-visible')) erros.push('sem foco visivel');
if (!html.includes('prefers-reduced-motion')) erros.push('sem movimento reduzido');
const focaveis = [...html.matchAll(/<(a|button|input|select|textarea)\b[^>]*>/gi)]
  .filter(m => !/tabindex\s*=\s*"-1"/.test(m[0]) && !/\bdisabled\b/.test(m[0]));
const positivos = focaveis.filter(m => /tabindex\s*=\s*"[1-9]/.test(m[0]));
if (positivos.length) erros.push('tabindex positivo quebra a ordem natural');
if (erros.length) { console.error('teclado:', erros.join('; ')); process.exit(1); }
console.log(`teclado ok: ${focaveis.length} focaveis em ordem natural, skip link e foco presentes`);
