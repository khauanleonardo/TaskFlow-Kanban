// src/componentes/ModalDetalhesTarefa.jsx
// Modal de DETALHES de uma tarefa (abre ao clicar num card do Kanban).
//
// Mostra: coluna e prioridade, título, descrição, responsável (com status online),
// projeto, checklist de entrega e comentários da equipe.
// Checklist e comentários são salvos na API (cada tarefa tem os seus);
// se a API publicada ainda não tiver essas rotas, ficam salvos no navegador.

import { createPortal } from 'react-dom';
import React, { useEffect, useState } from 'react';
import {
  X,
  CheckSquare,
  MessageSquare,
  FolderKanban,
  Plus,
  Trash2,
  Send,
  Pencil,
  Loader2,
} from 'lucide-react';
import Avatar from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import { useEquipe } from '../contexts/EquipeContext';
import { cargoPadrao } from '../utils/funcionarios';
import { mensagensDeErro } from '../api';
import {
  listarChecklist,
  adicionarItemChecklist,
  atualizarItemChecklist,
  removerItemChecklist,
  listarComentarios,
  adicionarComentario,
  removerComentario,
  tempoRelativo,
} from '../servicos/extras';

const NOME_COLUNA = { afazer: 'A Fazer', andamento: 'Em Andamento', concluido: 'Concluído' };

// Mesmas cores do banco, usadas se a tarefa não trouxer a cor da prioridade
const COR_PRIORIDADE = { baixa: '#41D686', media: '#F6C330', alta: '#FF5065', urgente: '#A855F7' };
const NOME_PRIORIDADE = { baixa: 'Baixa', media: 'Média', alta: 'Alta', urgente: 'Urgente' };

function chavePrioridade(tarefa) {
  const bruto = String(tarefa?.prioridade || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (bruto.includes('urg')) return 'urgente';
  if (bruto.includes('alt')) return 'alta';
  if (bruto.includes('baix')) return 'baixa';
  if (bruto) return 'media';
  return { 1: 'baixa', 2: 'media', 3: 'alta', 4: 'urgente' }[tarefa?.idprioridade] || 'media';
}

export default function ModalDetalhesTarefa({
  tarefa,
  aberto,
  aoFechar,
  onEditar,
  listaPrioridades = [],
  listaUsuarios = [],
  listaProjetos = [],
}) {
  // Hooks SEMPRE no topo (antes de qualquer return), como manda o React
  const { usuario: usuarioLogado } = useAuth();
  const { estaOnline, cargoDe } = useEquipe();

  const [itens, setItens] = useState([]);
  const [comentarios, setComentarios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [modoLocal, setModoLocal] = useState(false);
  const [novoItem, setNovoItem] = useState('');
  const [novoComentario, setNovoComentario] = useState('');
  const [enviandoComentario, setEnviandoComentario] = useState(false);
  const [erro, setErro] = useState('');

  const idTarefa = tarefa?.id;

  // Carrega checklist e comentários desta tarefa
  useEffect(() => {
    if (!aberto || !idTarefa) return undefined;
    let ativo = true;
    setCarregando(true);
    setErro('');

    Promise.all([listarChecklist(idTarefa), listarComentarios(idTarefa)])
      .then(([listaItens, resultadoComentarios]) => {
        if (!ativo) return;
        setItens(listaItens);
        setComentarios(resultadoComentarios.itens);
        setModoLocal(resultadoComentarios.local);
      })
      .catch((e) => ativo && setErro(mensagensDeErro(e)[0]))
      .finally(() => ativo && setCarregando(false));

    return () => {
      ativo = false;
    };
  }, [aberto, idTarefa]);

  // Esc fecha
  useEffect(() => {
    if (!aberto) return undefined;
    const aoTeclar = (e) => e.key === 'Escape' && aoFechar?.();
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberto, aoFechar]);

  if (!aberto || !tarefa) return null;

  // ---------- dados exibidos ----------
  const responsavel =
    listaUsuarios.find((u) => Number(u.id) === Number(tarefa.usuario_id)) ||
    { id: tarefa.usuario_id, nome: tarefa.usuario_nome || 'Sem responsável' };
  const projeto = listaProjetos.find((p) => Number(p.id) === Number(tarefa.projeto_id));
  const nomeProjeto = tarefa.projeto_nome || projeto?.nome || 'Sem projeto';
  const chavePri = chavePrioridade(tarefa);
  const prioridadeApi = listaPrioridades.find((p) => Number(p.id) === Number(tarefa.idprioridade));
  const corPrioridade = tarefa.prioridade_cor || prioridadeApi?.cor || COR_PRIORIDADE[chavePri];
  const nomePrioridade = prioridadeApi?.nome || NOME_PRIORIDADE[chavePri];
  const responsavelOnline = estaOnline(responsavel.id);

  const concluidos = itens.filter((i) => i.concluido).length;
  const progresso = itens.length ? Math.round((concluidos / itens.length) * 100) : 0;

  // ---------- checklist ----------
  async function lidarAdicionarItem(e) {
    e.preventDefault();
    const texto = novoItem.trim();
    if (!texto) return;
    setErro('');
    try {
      const criado = await adicionarItemChecklist(idTarefa, texto);
      setItens((lista) => [...lista, criado]);
      setNovoItem('');
    } catch (err) {
      setErro(mensagensDeErro(err)[0]);
    }
  }

  async function alternarItem(item) {
    // Atualiza na tela na hora e desfaz se a API falhar
    setItens((lista) => lista.map((i) => (i.id === item.id ? { ...i, concluido: !i.concluido } : i)));
    try {
      await atualizarItemChecklist(idTarefa, item.id, { concluido: !item.concluido });
    } catch (err) {
      setItens((lista) => lista.map((i) => (i.id === item.id ? { ...i, concluido: item.concluido } : i)));
      setErro(mensagensDeErro(err)[0]);
    }
  }

  async function excluirItem(item) {
    const anterior = itens;
    setItens((lista) => lista.filter((i) => i.id !== item.id));
    try {
      await removerItemChecklist(idTarefa, item.id);
    } catch (err) {
      setItens(anterior);
      setErro(mensagensDeErro(err)[0]);
    }
  }

  // ---------- comentários ----------
  async function lidarEnviarComentario(e) {
    e.preventDefault();
    const texto = novoComentario.trim();
    if (!texto || enviandoComentario) return;
    setEnviandoComentario(true);
    setErro('');
    try {
      const criado = await adicionarComentario(idTarefa, texto, usuarioLogado);
      setComentarios((lista) => [...lista, criado]);
      setNovoComentario('');
    } catch (err) {
      setErro(mensagensDeErro(err)[0]);
    } finally {
      setEnviandoComentario(false);
    }
  }

  async function excluirComentario(comentario) {
    const anterior = comentarios;
    setComentarios((lista) => lista.filter((c) => c.id !== comentario.id));
    try {
      await removerComentario(idTarefa, comentario.id);
    } catch (err) {
      setComentarios(anterior);
      setErro(mensagensDeErro(err)[0]);
    }
  }

  return createPortal(

    <div className="modal-overlay" onClick={aoFechar}>
      <div
        className="modal-content modal-detalhes-tarefa-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-detalhe-tarefa"
      >
        {/* Topo: coluna, prioridade e ações */}
        <div className="modal-cabecalho-detalhes">
          <div className="topo-detalhes-badges">
            <span className={`badge-coluna-detalhe coluna-${tarefa.coluna}`}>
              {NOME_COLUNA[tarefa.coluna] || tarefa.coluna}
            </span>
            <span className="badge-prioridade-detalhe" style={{ '--cor-prioridade': corPrioridade }}>
              <span className="bolinha-prioridade" aria-hidden="true" />
              Prioridade {nomePrioridade}
            </span>
          </div>
          <div className="acoes-topo-detalhe">
            {onEditar && (
              <button type="button" className="btn-editar-detalhe" onClick={() => onEditar(tarefa)}>
                <Pencil size={15} /> Editar
              </button>
            )}
            <button type="button" onClick={aoFechar} className="btn-fechar-modal" aria-label="Fechar detalhes">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Título e descrição */}
        <div className="area-titulo-detalhe">
          <h2 id="titulo-detalhe-tarefa">{tarefa.texto || tarefa.titulo}</h2>
          {tarefa.descricao ? (
            <p className="descricao-detalhe">{tarefa.descricao}</p>
          ) : (
            <p className="descricao-detalhe vazia">Sem descrição.</p>
          )}
        </div>

        {/* Responsável e projeto */}
        <div className="painel-meta-tarefa">
          <div className="item-meta">
            <span className="rotulo-meta">Responsável</span>
            <div className="valor-meta-usuario">
              <Avatar usuario={responsavel} tamanho="sm" />
              <div className="textos-meta-usuario">
                <strong>{responsavel.nome}</strong>
                <span className={responsavelOnline ? 'status-online' : 'status-offline'}>
                  {responsavelOnline ? 'Online agora' : 'Offline'} · {cargoDe(responsavel.id) || cargoPadrao(responsavel)}
                </span>
              </div>
            </div>
          </div>

          <div className="item-meta">
            <span className="rotulo-meta">Projeto</span>
            <div className="valor-meta-projeto">
              <FolderKanban size={16} className="icone-meta" />
              <strong>{nomeProjeto}</strong>
            </div>
          </div>
        </div>

        {erro && <div className="alerta-erro-modal" role="alert">{erro}</div>}

        {/* Checklist de entrega */}
        <section className="secao-checklist-tarefa" aria-labelledby="titulo-checklist">
          <div className="cabecalho-checklist">
            <CheckSquare size={17} className="icone-checklist" />
            <h4 id="titulo-checklist">Checklist de entrega</h4>
            <span className="contador-checklist">
              {itens.length ? `${concluidos} de ${itens.length} · ${progresso}%` : 'Nenhum item'}
            </span>
          </div>

          {itens.length > 0 && (
            <div className="barra-progresso-trilho" aria-hidden="true">
              <div className="barra-progresso-preenchimento" style={{ width: `${progresso}%` }} />
            </div>
          )}

          {carregando ? (
            <p className="texto-carregando"><Loader2 size={15} className="girando" /> Carregando...</p>
          ) : (
            <ul className="lista-subtarefas">
              {itens.map((item) => (
                <li key={item.id} className={`item-subtarefa ${item.concluido ? 'concluida' : ''}`}>
                  <label className="checkbox-subtarefa-custom">
                    <input type="checkbox" checked={Boolean(item.concluido)} onChange={() => alternarItem(item)} />
                    <span className="marcador-check" aria-hidden="true" />
                    <span className="texto-item-subtarefa">{item.texto}</span>
                  </label>
                  <button
                    type="button"
                    className="btn-remover-subtarefa"
                    onClick={() => excluirItem(item)}
                    aria-label={`Remover item ${item.texto}`}
                    title="Remover item"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={lidarAdicionarItem} className="form-adicionar-subtarefa">
            <input
              type="text"
              value={novoItem}
              onChange={(e) => setNovoItem(e.target.value)}
              placeholder="Adicionar item ao checklist..."
              className="input-subtarefa"
              aria-label="Novo item do checklist"
              maxLength={200}
            />
            <button type="submit" className="btn-salvar-subtarefa" disabled={!novoItem.trim()}>
              <Plus size={15} /> Adicionar
            </button>
          </form>
        </section>

        {/* Comentários */}
        <section className="secao-comentarios-tarefa" aria-labelledby="titulo-comentarios">
          <div className="cabecalho-comentarios">
            <MessageSquare size={17} className="icone-comentarios" />
            <h4 id="titulo-comentarios">Comentários</h4>
            <span className="contador-checklist">{comentarios.length}</span>
          </div>

          {!carregando && comentarios.length === 0 && (
            <p className="texto-vazio-comentarios">Ninguém comentou ainda. Seja o primeiro.</p>
          )}

          <div className="lista-comentarios">
            {comentarios.map((c) => {
              const autor = { id: c.usuario_id, nome: c.autor_nome, email: c.autor_email };
              const meu = Number(c.usuario_id) === Number(usuarioLogado?.id);
              return (
                <div key={c.id} className="item-comentario">
                  <Avatar usuario={autor} tamanho="sm" />
                  <div className="balao-comentario">
                    <div className="topo-comentario">
                      <strong>{c.autor_nome || 'Usuário'}</strong>
                      <span className="tempo-comentario">{tempoRelativo(c.criado_em)}</span>
                    </div>
                    <p className="texto-comentario">{c.texto}</p>
                    {meu && (
                      <button type="button" className="btn-excluir-comentario" onClick={() => excluirComentario(c)}>
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={lidarEnviarComentario} className="form-adicionar-comentario">
            <Avatar usuario={usuarioLogado} tamanho="sm" />
            <input
              type="text"
              value={novoComentario}
              onChange={(e) => setNovoComentario(e.target.value)}
              placeholder="Escreva um comentário..."
              className="input-comentario"
              aria-label="Novo comentário"
              maxLength={1000}
            />
            <button
              type="submit"
              className="btn-enviar-comentario"
              disabled={!novoComentario.trim() || enviandoComentario}
              aria-label="Enviar comentário"
            >
              <Send size={15} />
            </button>
          </form>

          {modoLocal && (
            <p className="nota-modo-local">
              Checklist e comentários estão salvos só neste navegador até a API nova ser publicada.
            </p>
          )}
        </section>

        <div className="modal-rodape-detalhes">
          <button type="button" onClick={aoFechar} className="btn-fechar-detalhe">
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
