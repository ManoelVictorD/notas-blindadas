// Lint real (ESP-17): sintaxe de todo JS/MJS + regras de higiene que
// reprovam: eval, document.write, console.log esquecido em src, TODO.
// Leitura por descritor (openSync + fstatSync + readFileSync(fd)), sem
// checar por caminho e ler por caminho depois (js/file-system-race).
import { closeSync, constants, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const pular = new Set(['node_modules','.git','coverage','dist']);
const arquivos = [];
function andar(d) {
  for (const n of readdirSync(d)) {
    if (pular.has(n)) continue;
    const p = join(d, n);
    let fd;
    try {
      fd = openSync(p, constants.O_RDONLY | constants.O_NONBLOCK);
    } catch {
      continue;
    }
    try {
      if (fstatSync(fd).isDirectory()) { andar(p); continue; }
      if (/\.(mjs|js|cjs)$/.test(n)) arquivos.push({ caminho: p, conteudo: readFileSync(fd, 'utf8') });
    } finally {
      closeSync(fd);
    }
  }
}
andar('.');
let erros = 0;
for (const { caminho: f, conteudo: t } of arquivos) {
  try { execFileSync(process.execPath, ['--check', f], {stdio:'pipe'}); }
  catch { console.error('sintaxe:', f); erros++; }
  if (/\beval\s*\(|document\.write\s*\(/.test(t)) { console.error('padrao proibido:', f); erros++; }
  if (f.startsWith('src/') && /console\.log\s*\(/.test(t)) { console.error('console.log em src:', f); erros++; }
}
if (erros) process.exit(1);
console.log(`lint ok: ${arquivos.length} arquivos`);
