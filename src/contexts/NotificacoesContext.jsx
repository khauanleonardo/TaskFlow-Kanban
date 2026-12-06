// src/contexts/NotificacoesContext.jsx
// Notificações REAIS do sininho, geradas a partir das tarefas da API.
//
// Como funciona:
//   1. A cada 45 segundos (e ao voltar para a aba) buscamos GET /tarefas.
//   2. Comparamos com a última "foto" das tarefas guardada no navegador.
//   3. O que mudou vira notificação: tarefa nova, atribuída a você,
//      movida de coluna, concluída ou excluída.
//   4. O que VOCÊ mesmo fez não gera notificação (veja registrarAlteracaoPropria).
//
// As notificações (e o que já foi lido) ficam salvas por usuário,
// então continuam lá quando você sai e entra de novo.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api';
import { useAuth } from './AuthContext';
import { usePreferencias } from './ThemeContext';

const INTERVALO_MS = 45_000;
const MAXIMO_NOTIFICACOES = 40;

const NOME_COLUNA = { afazer: 'A Fazer', andamento: 'Em Andamento', concluido: 'Concluído' };

// ---------- armazenamento por usuário ----------

const chaveFoto = (id) => `taskflow_notif_foto_${id}`;
const chaveLista = (id) => `taskflow_notif_lista_${id}`;

function ler(chave, padrao) {
  try {
    const v = localStorage.getItem(chave);
    return v ? JSON.parse(v) : padrao;
  } catch {
    return padrao;
  }
}
function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // cota cheia
  }
}

// Guarda só o que importa de cada tarefa para comparar depois
function resumir(tarefa) {
  return {
    texto: tarefa.texto || tarefa.titulo || 'Tarefa',
    coluna: tarefa.coluna,
    usuario_id: Number(tarefa.usuario_id) || null,
  };
}

function idUsuarioLogado() {
  try {
    return JSON.parse(localStorage.getItem('usuario') || 'null')?.id || null;
  } catch {
    return null;
  }
}

// Chamado pelo Kanban depois que VOCÊ cria, edita, move ou exclui uma tarefa.
// Atualiza a "foto" sem gerar notificação para você mesmo.
export function registrarAlteracaoPropria(tarefa, { removida = false } = {}) {
  const id = idUsuarioLogado();
  if (!id || !tarefa?.id) return;
  const foto = ler(chaveFoto(id), null);
  if (!foto) return;
  if (removida) delete foto[tarefa.id];
  else foto[tarefa.id] = { ...(foto[tarefa.id] || {}), ...resumir({ ...foto[tarefa.id], ...tarefa }) };
  gravar(chaveFoto(id), foto);
}

// Compara a foto antiga com as tarefas atuais e devolve as notificações novas
function compararTarefas(fotoAntiga, tarefas, meuId, nomes) {
  const novas = [];
  const agora = new Date().toISOString();
  const atuais = {};

  tarefas.forEach((t) => {
    const atual = resumir(t);
    atuais[t.id] = atual;
    const antes = fotoAntiga[t.id];
    const minha = atual.usuario_id === Number(meuId);

    if (!antes) {
      novas.push({
        tipo: minha ? 'atribuida' : 'nova',
        titulo: minha ? 'Nova tarefa para você' : 'Nova tarefa no quadro',
        descricao: minha
          ? `"${atual.texto}" foi criada e atribuída a você.`
          : `"${atual.texto}" foi criada para ${nomes[atual.usuario_id] || 'a equipe'}.`,
        tarefaId: t.id,
      });
      return;
    }

    if (minha && antes.usuario_id !== atual.usuario_id) {
      novas.push({
        tipo: 'atribuida',
        titulo: 'Tarefa atribuída a você',
        descricao: `Agora você é responsável por "${atual.texto}".`,
        tarefaId: t.id,
      });
    }

    if (antes.coluna !== atual.coluna) {
      const concluida = atual.coluna === 'concluido';
      novas.push({
        tipo: concluida ? 'concluida' : 'movida',
        titulo: concluida ? 'Tarefa concluída' : 'Tarefa mudou de coluna',
        descricao: concluida
          ? `"${atual.texto}" foi concluída por ${nomes[atual.usuario_id] || 'alguém da equipe'}.`
          : `"${atual.texto}" foi para ${NOME_COLUNA[atual.coluna] || atual.coluna}.`,
        tarefaId: t.id,
      });
    }
  });

  // Tarefas que sumiram
  Object.keys(fotoAntiga).forEach((id) => {
    if (!atuais[id] && fotoAntiga[id].usuario_id === Number(meuId)) {
      novas.push({
        tipo: 'removida',
        titulo: 'Tarefa excluída',
        descricao: `"${fotoAntiga[id].texto}", que era sua, foi excluída do quadro.`,
        tarefaId: null,
      });
    }
  });

  return {
    novas: novas.map((n, i) => ({ ...n, id: `${Date.now()}-${i}`, criadaEm: agora, lida: false })),
    foto: atuais,
  };
}

// Na primeira vez, avisa das tarefas abertas que já são suas
function boasVindas(tarefas, meuId) {
  const agora = new Date().toISOString();
  return tarefas
    .filter((t) => Number(t.usuario_id) === Number(meuId) && t.coluna !== 'concluido')
    .slice(0, 5)
    .map((t, i) => ({
      id: `inicio-${t.id}-${i}`,
      tipo: 'atribuida',
      titulo: t.coluna === 'andamento' ? 'Tarefa sua em andamento' : 'Tarefa sua a fazer',
      descricao: `"${t.texto || t.titulo}" está com você.`,
      tarefaId: t.id,
      criadaEm: agora,
      lida: false,
    }));
}

const NotificacoesContext = createContext(null);

export function NotificacoesProvider({ children }) {
  const { token, usuario } = useAuth();
  const { notificacoes: ativas, notificacoesNavegador } = usePreferencias();
  const meuId = usuario?.id || null;
  const [lista, setLista] = useState(() => (meuId ? ler(chaveLista(meuId), []) : []));
  const nomesRef = useRef({});

  // Troca de usuário: carrega a lista dele
  useEffect(() => {
    setLista(meuId ? ler(chaveLista(meuId), []) : []);
  }, [meuId]);

  // Salva a lista sempre que muda
  const salvarLista = useCallback(
    (nova) => {
      const cortada = nova.slice(0, MAXIMO_NOTIFICACOES);
      if (meuId) gravar(chaveLista(meuId), cortada);
      setLista(cortada);
    },
    [meuId]
  );

  // Busca as tarefas e gera notificações do que mudou
  const verificar = useCallback(async () => {
    if (!token || !meuId) return;
    try {
      const [respTarefas, respUsuarios] = await Promise.all([
        api.get('/tarefas'),
        Object.keys(nomesRef.current).length ? Promise.resolve(null) : api.get('/usuarios').catch(() => null),
      ]);
      if (Array.isArray(respUsuarios?.data)) {
        respUsuarios.data.forEach((u) => {
          nomesRef.current[Number(u.id)] = u.nome;
        });
      }
      const tarefas = Array.isArray(respTarefas?.data) ? respTarefas.data : [];
      const fotoAntiga = ler(chaveFoto(meuId), null);

      let novas;
      let foto;
      if (!fotoAntiga) {
        novas = boasVindas(tarefas, meuId);
        foto = Object.fromEntries(tarefas.map((t) => [t.id, resumir(t)]));
      } else {
        ({ novas, foto } = compararTarefas(fotoAntiga, tarefas, meuId, nomesRef.current));
      }
      gravar(chaveFoto(meuId), foto);

      if (novas.length) {
        const atual = ler(chaveLista(meuId), []);
        salvarLista([...novas.reverse(), ...atual]);

        // Aviso do sistema operacional, se a pessoa ativou e permitiu
        if (notificacoesNavegador && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
          novas.slice(0, 3).forEach((n) => new Notification(`TaskFlow · ${n.titulo}`, { body: n.descricao }));
        }
      }
    } catch {
      // sem conexão: tenta de novo no próximo ciclo
    }
  }, [token, meuId, salvarLista, notificacoesNavegador]);

  // Ciclo de verificação
  useEffect(() => {
    if (!token || !meuId || !ativas) return undefined;
    verificar();
    const timer = setInterval(() => document.visibilityState === 'visible' && verificar(), INTERVALO_MS);
    const aoVoltar = () => document.visibilityState === 'visible' && verificar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [token, meuId, ativas, verificar]);

  const marcarComoLida = useCallback(
    (id) => salvarLista(lista.map((n) => (n.id === id ? { ...n, lida: true } : n))),
    [lista, salvarLista]
  );
  const marcarTodasComoLidas = useCallback(
    () => salvarLista(lista.map((n) => ({ ...n, lida: true }))),
    [lista, salvarLista]
  );
  const limparTodas = useCallback(() => salvarLista([]), [salvarLista]);

  const naoLidas = ativas ? lista.filter((n) => !n.lida).length : 0;

  const valor = useMemo(
    () => ({ lista, naoLidas, ativas, marcarComoLida, marcarTodasComoLidas, limparTodas, verificar }),
    [lista, naoLidas, ativas, marcarComoLida, marcarTodasComoLidas, limparTodas, verificar]
  );

  return <NotificacoesContext.Provider value={valor}>{children}</NotificacoesContext.Provider>;
}

export function useNotificacoes() {
  const contexto = useContext(NotificacoesContext);
  if (!contexto) throw new Error('useNotificacoes deve ser usado dentro de NotificacoesProvider');
  return contexto;
}
