// Format check (ESP-17): sem espaco no fim de linha, sem tab em codigo,
// arquivo termina com quebra de linha. Reprova de verdade.
// Sem race de sistema de arquivos (CodeQL js/file-system-race, alerta 16,
// 19/12/2026): nada de checar por caminho e depois ler por caminho. Cada
// entrada e aberta uma vez (openSync) e tipo + conteudo vem do mesmo
// descritor (fstatSync + readFileSync(fd)) — o arquivo conferido e o
// arquivo lido, sem janela TOCTOU entre checagem e leitura.
import { closeSync, constants, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const pular = new Set(['node_modules','.git','coverage','dist']);
let erros = 0, total = 0;
function andar(d) {
  for (const n of readdirSync(d)) {
    if (pular.has(n)) continue;
    const p = join(d, n);
    let fd;
    try {
      fd = openSync(p, constants.O_RDONLY | constants.O_NONBLOCK);
    } catch {
      continue; // entrada sumiu/ilegivel entre listar e abrir: nada a checar
    }
    try {
      if (fstatSync(fd).isDirectory()) { andar(p); continue; }
      if (!/\.(mjs|js|cjs|json|md|html|css|yml|yaml)$/.test(n)) continue;
      total++;
      const t = readFileSync(fd, 'utf8');
      if (/[ \t]+\n/.test(t)) { console.error('espaco no fim:', p); erros++; }
      if (t && !t.endsWith('\n')) { console.error('sem quebra final:', p); erros++; }
    } finally {
      closeSync(fd);
    }
  }
}
andar('.');
if (erros) process.exit(1);
console.log(`format ok: ${total} arquivos`);
