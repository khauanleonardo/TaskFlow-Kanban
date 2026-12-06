// Testa o checklist e os comentários do modal de detalhes (com a API de mentira).
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModalDetalhesTarefa from './ModalDetalhesTarefa';
import { AuthProvider } from '../contexts/AuthContext';
import api from '../api';

vi.mock('../api', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  mensagensDeErro: vi.fn(() => ['erro']),
}));

const tarefa = { id: 7, texto: 'Revisar a API', coluna: 'andamento', idprioridade: 3, prioridade: 'alta', usuario_id: 1, projeto_id: 10 };

function abrir() {
  render(
    <AuthProvider>
      <ModalDetalhesTarefa
        aberto
        tarefa={tarefa}
        aoFechar={vi.fn()}
        listaUsuarios={[{ id: 1, nome: 'Ana Lima', email: 'ana@taskflow.com' }]}
        listaProjetos={[{ id: 10, nome: 'TaskFlow' }]}
      />
    </AuthProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  api.get.mockImplementation((url) => {
    if (url === '/tarefas/7/checklist') return Promise.resolve({ data: [{ id: 1, texto: 'Escrever testes', concluido: false }] });
    if (url === '/tarefas/7/comentarios') return Promise.resolve({ data: [] });
    return Promise.resolve({ data: [] });
  });
});

describe('ModalDetalhesTarefa', () => {
  test('carrega o checklist da API e mostra responsável e projeto', async () => {
    abrir();
    expect(await screen.findByText('Escrever testes')).toBeInTheDocument();
    expect(screen.getByText('Ana Lima')).toBeInTheDocument();
    expect(screen.getByText('TaskFlow')).toBeInTheDocument();
    expect(screen.getByText('0 de 1 · 0%')).toBeInTheDocument();
  });

  test('marcar um item salva na API e atualiza o progresso', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: { id: 1, texto: 'Escrever testes', concluido: true } });
    abrir();
    await user.click(await screen.findByRole('checkbox', { name: 'Escrever testes' }));
    expect(api.put).toHaveBeenCalledWith('/tarefas/7/checklist/1', { concluido: true });
    expect(screen.getByText('1 de 1 · 100%')).toBeInTheDocument();
  });

  test('enviar comentário chama a API e mostra o comentário', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ data: { id: 5, texto: 'Ficou ótimo', usuario_id: 1, autor_nome: 'Ana Lima', criado_em: new Date().toISOString() } });
    abrir();
    await screen.findByText('Ninguém comentou ainda. Seja o primeiro.');
    await user.type(screen.getByLabelText('Novo comentário'), 'Ficou ótimo');
    await user.click(screen.getByRole('button', { name: 'Enviar comentário' }));
    expect(api.post).toHaveBeenCalledWith('/tarefas/7/comentarios', { texto: 'Ficou ótimo' });
    expect(await screen.findByText('Ficou ótimo')).toBeInTheDocument();
  });

  test('se a API ainda não tem a rota, guarda o comentário no navegador', async () => {
    const user = userEvent.setup();
    api.get.mockRejectedValue({ response: { status: 404 } });
    api.post.mockRejectedValue({ response: { status: 404 } });
    abrir();
    await screen.findByText(/salvos só neste navegador/);
    await user.type(screen.getByLabelText('Novo comentário'), 'Teste local');
    await user.click(screen.getByRole('button', { name: 'Enviar comentário' }));
    expect(await screen.findByText('Teste local')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('taskflow_comentarios_v2_7'))).toHaveLength(1);
  });
});
