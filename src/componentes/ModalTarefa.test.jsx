import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModalTarefa from './ModalTarefa';
import { AuthProvider } from '../contexts/AuthContext';

// Listas de exemplo, no formato que a API devolve
const prioridades = [
  { id: 1, descricao: 'Alto' },
  { id: 2, descricao: 'Médio' },
  { id: 3, descricao: 'Baixo' },
];

const usuarios = [
  { id: 1, nome: 'Ana Lima' },
  { id: 2, nome: 'Bruno Melo' },
];

const projetos = [
  { id: 10, nome: 'TaskFlow' },
  { id: 20, nome: 'Site da Escola' },
];

// Desenha o modal dentro do AuthProvider. O teste troca
// só o que precisar, passando em props
function abrirModal(props = {}) {
  render(
    <AuthProvider>
      <ModalTarefa
        aberto={true}
        onFechar={vi.fn()}
        onSalvar={vi.fn()}
        prioridades={prioridades}
        usuarios={usuarios}
        projetos={projetos}
        {...props}
      />
    </AuthProvider>
  );
}

describe('ModalTarefa', () => {
  test('fechado, não mostra nada', () => {
    abrirModal({ aberto: false });
    expect(screen.queryByText('Nova tarefa')).not.toBeInTheDocument();
  });

  test('aberto para criar, mostra o título e os campos', () => {
    abrirModal();
    expect(screen.getByRole('heading', { name: 'Nova tarefa' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tarefa')).toHaveValue('');
    expect(screen.getByLabelText('Responsável')).toHaveValue('1');
    expect(screen.getByLabelText('Projeto')).toHaveValue('10');
    // A prioridade agora é um grupo de botões com bolinha de cor
    expect(screen.getByRole('radio', { name: 'Médio' })).toBeChecked();
  });

  test('aberto para editar, vem preenchido', () => {
    const tarefa = {
      id: 7,
      texto: 'Revisar a API',
      coluna: 'andamento',
      idprioridade: 1,
      usuario_id: 2,
      projeto_id: 20,
    };

    abrirModal({ tarefa });

    expect(screen.getByRole('heading', { name: 'Editar tarefa' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tarefa')).toHaveValue('Revisar a API');
    expect(screen.getByLabelText('Responsável')).toHaveValue('2');
  });

  test('o que a pessoa digita aparece no campo', async () => {
    const user = userEvent.setup();
    abrirModal();

    const campo = screen.getByLabelText('Tarefa');
    await user.type(campo, 'Estudar mocks');

    expect(campo).toHaveValue('Estudar mocks');
  });

  test('Cancelar e Esc chamam onFechar', async () => {
    const user = userEvent.setup();
    const onFechar = vi.fn();
    abrirModal({ onFechar });

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.keyboard('{Escape}');

    expect(onFechar).toHaveBeenCalledTimes(2);
  });

  test('Salvar envia os dados e fecha o modal', async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue();
    const onFechar = vi.fn();
    abrirModal({ onSalvar, onFechar, coluna: 'afazer' });

    await user.type(screen.getByLabelText('Tarefa'), 'Estudar mocks');
    await user.click(screen.getByRole('radio', { name: 'Alto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    // As opções vêm da lista da API: "Alto" é o id 1 nesta lista de exemplo
    expect(onSalvar).toHaveBeenCalledWith({
      texto: 'Estudar mocks',
      coluna: 'afazer',
      idprioridade: 1,
      usuario_id: 1,
      projeto_id: 10,
    });
    expect(onFechar).toHaveBeenCalledTimes(1);
  });

  test('a API recusa: mostra os erros e não fecha', async () => {
    const user = userEvent.setup();
    const erro400 = {
      response: { data: { erro: { detalhes: ['texto é obrigatório'] } } },
    };
    const onSalvar = vi.fn().mockRejectedValue(erro400);
    const onFechar = vi.fn();
    abrirModal({ onSalvar, onFechar });

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('texto é obrigatório')).toBeInTheDocument();
    expect(onFechar).not.toHaveBeenCalled();
  });

  // Exercício 1
  test('com um onSalvar que nunca responde, o botão vira "Salvando..." e fica desabilitado', async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn(() => new Promise(() => {}));
    abrirModal({ onSalvar });

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    const botao = await screen.findByRole('button', { name: 'Salvando...' });
    expect(botao).toBeDisabled();
  });

  // Exercício 2
  test('ao editar, o onSalvar recebe o id e a coluna da tarefa', async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue();
    const tarefa = {
      id: 7,
      texto: 'Revisar a API',
      coluna: 'andamento',
      idprioridade: 1,
      usuario_id: 2,
      projeto_id: 20,
    };
    abrirModal({ tarefa, onSalvar });

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 7,
        coluna: 'andamento',
      })
    );
  });

  // Exercício 3
  test('escolher Bruno Melo como responsável envia usuario_id 2', async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue();
    abrirModal({ onSalvar });

    await user.type(screen.getByLabelText('Tarefa'), 'Revisar testes');
    await user.selectOptions(screen.getByLabelText('Responsável'), 'Bruno Melo');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: 2,
      })
    );
  });
});
