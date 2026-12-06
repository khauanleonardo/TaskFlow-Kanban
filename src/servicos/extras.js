// src/servicos/extras.js
// Chamadas para as rotas novas da API (perfil, presença, comentários e checklist).
//
// Se a API publicada ainda não tiver essas rotas (404) ou estiver fora do ar,
// cada função cai num "plano B" que guarda os dados no navegador (localStorage).
// Assim o front funciona antes e depois de a API nova ser publicada.

import api from '../api';

// ---------- utilidades do plano B ----------

function lerLocal(chave, padrao) {
  try {
    const valor = localStorage.getItem(chave);
    return valor ? JSON.parse(valor) : padrao;
  } catch {
    return padrao;
  }
}

function gravarLocal(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // cota do navegador cheia: ignoramos
  }
}

// A rota não existe na API (ainda não publicada) ou a rede falhou
function deveUsarPlanoB(erro) {
  const status = erro?.response?.status;
  return !erro?.response || status === 404 || status === 405;
}

// ---------- Perfil e preferências ----------

export async function buscarPerfisDaEquipe() {
  const resposta = await api.get('/usuarios/perfis');
  return Array.isArray(resposta?.data) ? resposta.data : [];
}

export async function buscarMeuPerfil() {
  const resposta = await api.get('/usuarios/me/perfil');
  return resposta?.data || null;
}

// Salva foto, cargo e/ou preferências. Devolve true se salvou na API.
export async function salvarMeuPerfil(dados) {
  try {
    await api.put('/usuarios/me/perfil', dados);
    return true;
  } catch (erro) {
    if (deveUsarPlanoB(erro)) return false;
    throw erro;
  }
}

// ---------- Presença online ----------

export async function avisarOnline() {
  await api.post('/usuarios/me/presenca', {});
}

// Recebe o token porque, ao sair, ele é apagado do navegador logo em seguida
export async function avisarOffline(token) {
  try {
    await api.delete('/usuarios/me/presenca', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    // ao sair, não importa se falhar
  }
}

// ---------- Comentários ----------

export async function listarComentarios(tarefaId) {
  try {
    const resposta = await api.get(`/tarefas/${tarefaId}/comentarios`);
    return { itens: Array.isArray(resposta?.data) ? resposta.data : [], local: false };
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    return { itens: lerLocal(`taskflow_comentarios_v2_${tarefaId}`, []), local: true };
  }
}

export async function adicionarComentario(tarefaId, texto, autor) {
  try {
    const resposta = await api.post(`/tarefas/${tarefaId}/comentarios`, { texto });
    return resposta.data;
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    const novo = {
      id: Date.now(),
      tarefa_id: tarefaId,
      usuario_id: autor?.id,
      autor_nome: autor?.nome,
      autor_email: autor?.email,
      texto,
      criado_em: new Date().toISOString(),
    };
    const chave = `taskflow_comentarios_v2_${tarefaId}`;
    gravarLocal(chave, [...lerLocal(chave, []), novo]);
    return novo;
  }
}

export async function removerComentario(tarefaId, comentarioId) {
  try {
    await api.delete(`/tarefas/${tarefaId}/comentarios/${comentarioId}`);
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    const chave = `taskflow_comentarios_v2_${tarefaId}`;
    gravarLocal(chave, lerLocal(chave, []).filter((c) => c.id !== comentarioId));
  }
}

// ---------- Checklist ----------

export async function listarChecklist(tarefaId) {
  try {
    const resposta = await api.get(`/tarefas/${tarefaId}/checklist`);
    return Array.isArray(resposta?.data) ? resposta.data : [];
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    return lerLocal(`taskflow_checklist_v2_${tarefaId}`, []);
  }
}

export async function adicionarItemChecklist(tarefaId, texto) {
  try {
    const resposta = await api.post(`/tarefas/${tarefaId}/checklist`, { texto });
    return resposta.data;
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    const novo = { id: Date.now(), tarefa_id: tarefaId, texto, concluido: false };
    const chave = `taskflow_checklist_v2_${tarefaId}`;
    gravarLocal(chave, [...lerLocal(chave, []), novo]);
    return novo;
  }
}

export async function atualizarItemChecklist(tarefaId, itemId, dados) {
  try {
    const resposta = await api.put(`/tarefas/${tarefaId}/checklist/${itemId}`, dados);
    return resposta.data;
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    const chave = `taskflow_checklist_v2_${tarefaId}`;
    const lista = lerLocal(chave, []).map((i) => (i.id === itemId ? { ...i, ...dados } : i));
    gravarLocal(chave, lista);
    return lista.find((i) => i.id === itemId);
  }
}

export async function removerItemChecklist(tarefaId, itemId) {
  try {
    await api.delete(`/tarefas/${tarefaId}/checklist/${itemId}`);
  } catch (erro) {
    if (!deveUsarPlanoB(erro)) throw erro;
    const chave = `taskflow_checklist_v2_${tarefaId}`;
    gravarLocal(chave, lerLocal(chave, []).filter((i) => i.id !== itemId));
  }
}

// "agora mesmo", "há 5 min", "ontem às 14:30", "12/10/2026"
export function tempoRelativo(data) {
  if (!data) return '';
  const momento = new Date(data);
  if (Number.isNaN(momento.getTime())) return '';
  const segundos = Math.round((Date.now() - momento.getTime()) / 1000);
  if (segundos < 60) return 'agora mesmo';
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  const hora = momento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (horas < 24 && new Date().getDate() === momento.getDate()) return `hoje às ${hora}`;
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  if (ontem.toDateString() === momento.toDateString()) return `ontem às ${hora}`;
  return momento.toLocaleDateString('pt-BR');
}
