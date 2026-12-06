// src/componentes/ModalTarefa.jsx
// Modal de CRIAR / EDITAR tarefa.
//
// Layout (de cima para baixo):
//   1. Cabeçalho com título e botão fechar
//   2. Campo "Tarefa" (texto)
//   3. Responsável e Projeto lado a lado (com a foto de quem foi escolhido)
//   4. Prioridade em botões, cada um com a BOLINHA da cor da prioridade
//   5. Erros da API (se houver) e botões Cancelar / Salvar

import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';
import { X, ClipboardList } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { mensagensDeErro } from '../api';
import Avatar from './Avatar';

// Usadas só se a API não mandar a lista de prioridades (mesmas cores do banco)
const PRIORIDADES_PADRAO = [
  { id: 1, nome: 'Baixa', cor: '#41D686' },
  { id: 2, nome: 'Média', cor: '#F6C330' },
  { id: 3, nome: 'Alta', cor: '#FF5065' },
  { id: 4, nome: 'Urgente', cor: '#A855F7' },
];

// Cor de reserva pelo nome, para prioridades sem o campo "cor"
function corPorNome(nome = '') {
  const n = nome.toLowerCase();
  if (n.includes('urg')) return '#A855F7';
  if (n.includes('alt')) return '#FF5065';
  if (n.includes('baix')) return '#41D686';
  return '#F6C330';
}

function paraNumero(valor) {
  return valor !== '' && valor !== null && valor !== undefined ? Number(valor) : null;
}

export default function ModalTarefa({
  aberto,
  tarefa = null,
  coluna = 'afazer',
  onFechar,
  onSalvar,
  prioridades = [],
  usuarios = [],
  projetos = [],
}) {
  const { usuario } = useAuth();

  const [texto, setTexto] = useState('');
  const [idPrioridade, setIdPrioridade] = useState('2');
  const [usuarioId, setUsuarioId] = useState('');
  const [projetoId, setProjetoId] = useState('');
  const [erros, setErros] = useState([]);
  const [salvando, setSalvando] = useState(false);

  // Prioridades da API (ou as padrão), já com nome e cor prontos para mostrar
  const opcoesPrioridade = (prioridades.length ? prioridades : PRIORIDADES_PADRAO)
    .filter((p) => p.ativo !== false)
    .map((p) => {
      const nome = p.nome || p.descricao || `Prioridade ${p.id}`;
      return { id: String(p.id), nome, cor: p.cor || corPorNome(nome) };
    });

  // Ao abrir: preenche com a tarefa (editar) ou com valores padrão (criar)
  useEffect(() => {
    if (!aberto) return;
    setErros([]);
    setSalvando(false);

    if (tarefa) {
      setTexto(tarefa.texto ?? tarefa.titulo ?? '');
      setIdPrioridade(String(tarefa.idprioridade ?? 2));
      setUsuarioId(String(tarefa.usuario_id ?? usuario?.id ?? usuarios[0]?.id ?? '1'));
      setProjetoId(String(tarefa.projeto_id ?? projetos[0]?.id ?? '1'));
    } else {
      setTexto('');
      setIdPrioridade('2');
      setUsuarioId(String(usuario?.id ?? usuarios[0]?.id ?? '1'));
      setProjetoId(String(projetos[0]?.id ?? '1'));
    }
  }, [aberto, tarefa]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc fecha o modal
  useEffect(() => {
    if (!aberto) return undefined;
    function lidarTecla(e) {
      if (e.key === 'Escape') onFechar?.();
    }
    document.addEventListener('keydown', lidarTecla);
    return () => document.removeEventListener('keydown', lidarTecla);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const responsavelEscolhido = usuarios.find((u) => String(u.id) === String(usuarioId));

  // Envia para o Kanban salvar na API. Se a API recusar, mostra o erro aqui.
  async function handleSalvar(e) {
    e.preventDefault();
    setErros([]);
    setSalvando(true);

    const dados = {
      ...(tarefa ? { id: tarefa.id } : {}),
      texto,
      coluna: tarefa ? tarefa.coluna : coluna,
      idprioridade: paraNumero(idPrioridade) || 2,
      usuario_id: paraNumero(usuarioId) || Number(usuario?.id) || 1,
      projeto_id: paraNumero(projetoId) || 1,
    };

    try {
      await onSalvar(dados);
      onFechar?.();
    } catch (err) {
      const msgs = mensagensDeErro(err);
      setErros(msgs && msgs.length ? msgs : ["O campo 'texto' é obrigatório"]);
    } finally {
      setSalvando(false);
    }
  }

  return createPortal(

    <div className="modal-overlay" onClick={onFechar}>
      <div
        className="modal-content modal-formulario-tarefa"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-tarefa"
      >
        {/* 1. Cabeçalho */}
        <div className="modal-cabecalho">
          <div className="modal-titulo-bloco">
            <span className="modal-icone-caixa"><ClipboardList size={20} /></span>
            <div>
              <h2 id="titulo-modal-tarefa">{tarefa ? 'Editar tarefa' : 'Nova tarefa'}</h2>
              <p>{tarefa ? 'Altere o que precisar e salve.' : 'Preencha os campos e escolha a prioridade.'}</p>
            </div>
          </div>
          <button type="button" onClick={onFechar} className="btn-fechar-modal" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSalvar} className="modal-form-conteudo">
          {/* 2. Texto da tarefa */}
          <div className="form-group">
            <label htmlFor="tarefa-texto">Tarefa</label>
            <textarea
              id="tarefa-texto"
              placeholder="Ex.: Revisar os testes da API"
              rows={3}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="textarea-estilizado"
            />
          </div>

          {/* 3. Responsável e projeto lado a lado */}
          <div className="form-linha-dupla">
            <div className="form-group">
              <label htmlFor="tarefa-responsavel">Responsável</label>
              <div className="select-com-avatar">
                <Avatar usuario={responsavelEscolhido || { nome: 'Responsável' }} tamanho="xs" online={false} />
                <select
                  id="tarefa-responsavel"
                  value={usuarioId || '1'}
                  onChange={(e) => setUsuarioId(e.target.value)}
                  className="select-estilizado"
                >
                  {usuarios && usuarios.length > 0 ? (
                    usuarios.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))
                  ) : (
                    <option value="1">Ana Lima</option>
                  )}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tarefa-projeto">Projeto</label>
              <select
                id="tarefa-projeto"
                value={projetoId || '1'}
                onChange={(e) => setProjetoId(e.target.value)}
                className="select-estilizado"
              >
                {projetos && projetos.length > 0 ? (
                  projetos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))
                ) : (
                  <option value="1">Projeto Principal</option>
                )}
              </select>
            </div>
          </div>

          {/* 4. Prioridade: botões com a bolinha da cor de cada uma */}
          <fieldset className="form-group grupo-prioridade">
            <legend>Prioridade</legend>
            <div className="opcoes-prioridade">
              {opcoesPrioridade.map((p) => (
                <label
                  key={p.id}
                  className={`opcao-prioridade ${idPrioridade === p.id ? 'selecionada' : ''}`}
                  style={{ '--cor-prioridade': p.cor }}
                >
                  <input
                    type="radio"
                    name="prioridade"
                    value={p.id}
                    checked={idPrioridade === p.id}
                    onChange={() => setIdPrioridade(p.id)}
                  />
                  <span className="bolinha-prioridade" aria-hidden="true" />
                  <span>{p.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* 5. Erros e ações */}
          {erros.length > 0 && (
            <div className="alerta-erros-lista" role="alert">
              {erros.map((msg) => (
                <p key={msg}>{msg}</p>
              ))}
            </div>
          )}

          <div className="modal-rodape-acoes">
            <button type="button" onClick={onFechar} className="btn-cancelar">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-salvar">
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
