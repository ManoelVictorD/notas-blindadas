import { describe, expect, it } from 'vitest';
import {
  MAX_BODY_BYTES, MAX_TAGS, normalizeForSearch, parseTags,
  validateNoteClient, validatePasswordClient,
} from '../src/lib/utils';

// ESP-14 de 29/12/2026. Ator: a pessoa guardando segredo em nota.
// Objetivo: senha mestra forte e nota dentro dos tetos, sem o conteudo
// sair do computador. A validacao do cliente e a primeira barreira e o
// nucleo Rust revalida, como o proprio codigo declara.
describe('caso de uso: criar o cofre e a primeira nota', () => {
  it('fluxo principal: senha longa e nota comum passam', () => {
    expect(validatePasswordClient('cavalo-bateria-grampo-2026')).toBeNull();
    expect(validateNoteClient('Banco', 'agencia e conta', ['financas'])).toBeNull();
    expect(parseTags('financas, pessoal; financas')).toEqual(['financas', 'pessoal']);
  });

  it('fluxo alternativo: busca sem acento acha a nota', () => {
    expect(normalizeForSearch('Reunião com Ação')).toBe('reuniao com acao');
  });

  it('fluxo de excecao: senha comum e nota gigante sao recusadas', () => {
    expect(validatePasswordClient('senha123456')).not.toBeNull();
    expect(validatePasswordClient('curta')).not.toBeNull();
    expect(validateNoteClient('', 'corpo', [])).not.toBeNull();
    expect(validateNoteClient('Titulo', 'x'.repeat(MAX_BODY_BYTES + 1), [])).not.toBeNull();
  });
});

describe('adivinhacao de erro: fronteiras de senha, tag e titulo', () => {
  it('senha repetida e senha no teto de caracteres', () => {
    expect(validatePasswordClient('aaaaaaaaaaaa')).not.toBeNull();
    expect(validatePasswordClient('a'.repeat(257))).not.toBeNull();
  });

  it('tag vazia, tag longa e tags demais', () => {
    expect(validateNoteClient('Titulo', 'corpo', [''])).not.toBeNull();
    expect(validateNoteClient('Titulo', 'corpo', ['x'.repeat(41)])).not.toBeNull();
    const muitas = Array.from({ length: MAX_TAGS + 1 }, (_, i) => `tag${i}`);
    expect(validateNoteClient('Titulo', 'corpo', muitas)).not.toBeNull();
  });
});
