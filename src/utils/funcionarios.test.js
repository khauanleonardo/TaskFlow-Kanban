// Testa a regra principal das fotos: a mesma pessoa sempre tem a mesma foto.
import { describe, test, expect, beforeEach } from 'vitest';
import { obterFotoUsuario, registrarFotosDaEquipe, MEMBROS_EQUIPE_PADRAO } from './funcionarios';

const fotoDe = (nome) => MEMBROS_EQUIPE_PADRAO.find((m) => m.nome === nome).foto;

beforeEach(() => {
  localStorage.clear();
  registrarFotosDaEquipe([{ usuario_id: 2, foto: null }, { usuario_id: 3, foto: null }]);
});

describe('obterFotoUsuario', () => {
  test('a foto vem do e-mail, não do id (Carlos não recebe a foto da Ana)', () => {
    // Antes, o id 1 da lista de exemplo dava a foto errada
    expect(obterFotoUsuario({ id: 1, nome: 'Carlos Souza', email: 'carlos@taskflow.com' }).url).toBe(fotoDe('Carlos Souza'));
  });

  test('a mesma pessoa tem a mesma foto com ou sem o e-mail', () => {
    const comEmail = obterFotoUsuario({ id: 3, nome: 'Beatriz Costa', email: 'beatriz@taskflow.com' }).url;
    const soNome = obterFotoUsuario({ id: 3, nome: 'Beatriz Costa' }).url;
    expect(comEmail).toBe(soNome);
  });

  test('nome parecido não pega foto de outra pessoa', () => {
    expect(obterFotoUsuario({ nome: 'Ana' }).url).toBeNull();
    expect(obterFotoUsuario({ nome: 'Ana' }).iniciais).toBe('AN');
  });

  test('a foto enviada pela pessoa tem prioridade sobre a padrão', () => {
    registrarFotosDaEquipe([{ usuario_id: 2, foto: 'data:image/jpeg;base64,abc' }]);
    expect(obterFotoUsuario({ id: 2, nome: 'Carlos Souza', email: 'carlos@taskflow.com' }).url).toBe('data:image/jpeg;base64,abc');
  });
});
