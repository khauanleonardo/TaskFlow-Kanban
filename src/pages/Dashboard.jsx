// src/pages/Dashboard.jsx
// Visão Geral: números das tarefas, gráfico por coluna, equipe (com quem está
// online) e progresso real de cada projeto. Tudo calculado a partir da API.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../contexts/AuthContext';
import { 
  ListTodo, 
  Clock, 
  CheckCircle2, 
  Flame, 
  ArrowRight, 
  Kanban, 
  FolderKanban, 
  TrendingUp, 
  Sparkles,
  Users,
  Calendar,
  Layers,
  ArrowUpRight
} from 'lucide-react';
import Avatar from '../componentes/Avatar';
import { useEquipe } from '../contexts/EquipeContext';
import { cargoPadrao } from '../utils/funcionarios';

export default function Dashboard() {
  const { usuario } = useAuth();
  const { usuarios, estaOnline, cargoDe } = useEquipe();
  const navigate = useNavigate();

  const [tarefas, setTarefas] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    async function carregarDados() {
      try {
        setCarregando(true);
        const [respTarefas, respProjetos] = await Promise.allSettled([
          api.get('/tarefas'),
          api.get('/projetos')
        ]);

        if (respTarefas.status === 'fulfilled') {
          setTarefas(Array.isArray(respTarefas.value.data) ? respTarefas.value.data : []);
        }
        if (respProjetos.status === 'fulfilled') {
          setProjetos(Array.isArray(respProjetos.value.data) ? respProjetos.value.data : []);
        }
      } catch (e) {
        console.error('Erro ao carregar dados do dashboard:', e);
      } finally {
        setCarregando(false);
      }
    }
    carregarDados();
  }, []);

  // Métricas calculadas
  const totalTarefas = tarefas.length;
  const afazerCount = tarefas.filter(t => t.coluna === 'afazer' || t.coluna === 'todo').length;
  const andamentoCount = tarefas.filter(t => t.coluna === 'andamento' || t.coluna === 'doing').length;
  const concluidoCount = tarefas.filter(t => t.coluna === 'concluido' || t.coluna === 'done').length;
  // Urgentes ou de prioridade alta que ainda não foram concluídas
  const urgentesCount = tarefas.filter(t =>
    t.coluna !== 'concluido' && (
      ['urgente', 'alta'].includes(String(t.prioridade || '').toLowerCase()) ||
      t.idprioridade === 4 ||
      t.idprioridade === 3
    )
  ).length;

  const taxaConclusao = totalTarefas > 0 ? Math.round((concluidoCount / totalTarefas) * 100) : 0;

  // Equipe: quem está online primeiro, com quantas tarefas abertas cada um tem
  const equipe = usuarios
    .map((u) => ({
      ...u,
      online: estaOnline(u.id),
      abertas: tarefas.filter((t) => Number(t.usuario_id) === Number(u.id) && t.coluna !== 'concluido').length,
    }))
    .sort((a, b) => Number(b.online) - Number(a.online) || b.abertas - a.abertas || a.nome.localeCompare(b.nome));
  const onlineAgora = equipe.filter((m) => m.online).length;

  // Progresso real de cada projeto (concluídas / total de tarefas do projeto)
  const resumoProjetos = projetos
    .map((p) => {
      const doProjeto = tarefas.filter((t) => Number(t.projeto_id) === Number(p.id));
      const feitas = doProjeto.filter((t) => t.coluna === 'concluido').length;
      const idsMembros = [...new Set(doProjeto.map((t) => Number(t.usuario_id)).filter(Boolean))];
      return {
        ...p,
        total: doProjeto.length,
        progresso: doProjeto.length ? Math.round((feitas / doProjeto.length) * 100) : 0,
        membros: idsMembros.map((id) => usuarios.find((u) => Number(u.id) === id) || { id, nome: doProjeto.find((t) => Number(t.usuario_id) === id)?.usuario_nome || 'Membro' }),
      };
    })
    .sort((a, b) => b.total - a.total);

  function statusProjeto(p) {
    if (p.total === 0) return { classe: 'vazio', texto: 'Sem tarefas' };
    if (p.progresso === 100) return { classe: 'concluido', texto: 'Concluído' };
    if (p.progresso === 0) return { classe: 'ativo', texto: 'Não iniciado' };
    return { classe: 'progresso', texto: 'Em andamento' };
  }

  return (
    <div className="dashboard-container">
      {/* Cabeçalho do Dashboard */}
      <div className="dashboard-cabecalho">
        <div className="saudacao-bloco">
          <span className="badge-sprint-topo">
            <Sparkles size={13} /> VISÃO GERAL
          </span>
          <h1>Visão Geral da Plataforma</h1>
          <p>
            Olá, <strong>{usuario?.nome || 'Admin'}</strong>! Acompanhe as tarefas, o progresso dos projetos e quem está online agora.
          </p>
        </div>

        <div className="acoes-cabecalho-dash">
          <button
            type="button"
            className="btn-ir-kanban"
            onClick={() => navigate('/kanban')}
          >
            <Kanban size={17} />
            <span>Abrir Quadro Kanban</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Grid de KPIs Superiores */}
      <div className="kpis-grid">
        {/* KPI 1: Total */}
        <div className="card-kpi kpi-total">
          <div className="kpi-topo">
            <span className="rotulo-kpi">Total de Tarefas</span>
            <div className="icone-kpi-circulo total">
              <ListTodo size={20} />
            </div>
          </div>
          <div className="valor-kpi-bloco">
            <span className="numero-kpi">{carregando ? '...' : totalTarefas}</span>
            <span className="tag-kpi-sucesso">
              <TrendingUp size={12} /> Ativas
            </span>
          </div>
          <span className="subtexto-kpi">Distribuídas em 3 colunas de execução</span>
        </div>

        {/* KPI 2: Em Andamento */}
        <div className="card-kpi kpi-andamento">
          <div className="kpi-topo">
            <span className="rotulo-kpi">Em Andamento</span>
            <div className="icone-kpi-circulo andamento">
              <Clock size={20} />
            </div>
          </div>
          <div className="valor-kpi-bloco">
            <span className="numero-kpi">{carregando ? '...' : andamentoCount}</span>
            <span className="tag-kpi-alerta">Foco do Time</span>
          </div>
          <span className="subtexto-kpi">Sendo trabalhadas pela equipe agora</span>
        </div>

        {/* KPI 3: Concluídas */}
        <div className="card-kpi kpi-concluido">
          <div className="kpi-topo">
            <span className="rotulo-kpi">Concluídas</span>
            <div className="icone-kpi-circulo concluido">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="valor-kpi-bloco">
            <span className="numero-kpi">{carregando ? '...' : concluidoCount}</span>
            <span className="tag-kpi-progresso">{taxaConclusao}% do total</span>
          </div>
          <span className="subtexto-kpi">Entregas aprovadas e validadas</span>
        </div>

        {/* KPI 4: Urgentes / Atenção */}
        <div className="card-kpi kpi-urgente">
          <div className="kpi-topo">
            <span className="rotulo-kpi">Urgentes / Alta</span>
            <div className="icone-kpi-circulo urgente">
              <Flame size={20} />
            </div>
          </div>
          <div className="valor-kpi-bloco">
            <span className="numero-kpi">{carregando ? '...' : urgentesCount}</span>
            <span className="tag-kpi-urgente">Prioridade Máxima</span>
          </div>
          <span className="subtexto-kpi">Abertas com prioridade alta ou urgente</span>
        </div>
      </div>

      {/* Linha Intermediária: Gráfico de Produtividade e Atividades Recentes */}
      <div className="linha-grafico-atividades">
        {/* Gráfico de Distribuição / Produtividade */}
        <div className="card-painel card-grafico-produtividade">
          <div className="cabecalho-painel">
            <div>
              <h3>Produtividade do Fluxo de Trabalho</h3>
              <p>Distribuição volumétrica das tarefas por estágio da sprint</p>
            </div>
            <span className="chip-taxa">Taxa de Conclusão: {taxaConclusao}%</span>
          </div>

          <div className="grafico-barras-interativo">
            {/* Barra A Fazer */}
            <div className="coluna-grafico-item">
              <div className="trilho-barra-vertical">
                <div 
                  className="preenchimento-barra afazer"
                  style={{ height: `${totalTarefas > 0 ? (afazerCount / totalTarefas) * 100 : 20}%` }}
                >
                  <span className="valor-sobre-barra">{afazerCount}</span>
                </div>
              </div>
              <span className="rotulo-barra-status">A Fazer</span>
              <span className="porcentagem-barra">{totalTarefas > 0 ? Math.round((afazerCount / totalTarefas) * 100) : 0}%</span>
            </div>

            {/* Barra Em Andamento */}
            <div className="coluna-grafico-item">
              <div className="trilho-barra-vertical">
                <div 
                  className="preenchimento-barra andamento"
                  style={{ height: `${totalTarefas > 0 ? (andamentoCount / totalTarefas) * 100 : 35}%` }}
                >
                  <span className="valor-sobre-barra">{andamentoCount}</span>
                </div>
              </div>
              <span className="rotulo-barra-status">Em Andamento</span>
              <span className="porcentagem-barra">{totalTarefas > 0 ? Math.round((andamentoCount / totalTarefas) * 100) : 0}%</span>
            </div>

            {/* Barra Concluído */}
            <div className="coluna-grafico-item">
              <div className="trilho-barra-vertical">
                <div 
                  className="preenchimento-barra concluido"
                  style={{ height: `${totalTarefas > 0 ? (concluidoCount / totalTarefas) * 100 : 50}%` }}
                >
                  <span className="valor-sobre-barra">{concluidoCount}</span>
                </div>
              </div>
              <span className="rotulo-barra-status">Concluído</span>
              <span className="porcentagem-barra">{totalTarefas > 0 ? Math.round((concluidoCount / totalTarefas) * 100) : 0}%</span>
            </div>
          </div>

          <div className="legenda-grafico-fluxo">
            <div className="item-legenda"><span className="ponto-legenda afazer"></span> Backlog Planejado</div>
            <div className="item-legenda"><span className="ponto-legenda andamento"></span> Execução em Foco</div>
            <div className="item-legenda"><span className="ponto-legenda concluido"></span> Entregas Concluídas</div>
          </div>
        </div>

        {/* Equipe com status online */}
        <div className="card-painel card-atividades-recentes">
          <div className="cabecalho-painel">
            <div>
              <h3>Equipe</h3>
              <p>{onlineAgora === 1 ? '1 pessoa online agora' : `${onlineAgora} pessoas online agora`}</p>
            </div>
          </div>

          <ul className="lista-equipe">
            {equipe.length === 0 && <li className="texto-vazio-comentarios">Carregando equipe...</li>}
            {equipe.map((m) => (
              <li key={m.id} className="item-equipe">
                <Avatar usuario={m} tamanho="sm" />
                <div className="dados-membro-equipe">
                  <strong>{m.nome}{Number(m.id) === Number(usuario?.id) ? ' (você)' : ''}</strong>
                  <span>{cargoDe(m.id) || cargoPadrao(m)}</span>
                </div>
                <div className="meta-membro-equipe">
                  <span className={m.online ? 'status-online' : 'status-offline'}>{m.online ? 'Online' : 'Offline'}</span>
                  <span>{m.abertas === 1 ? '1 tarefa aberta' : `${m.abertas} tarefas abertas`}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="rodape-atividades-painel">
            <button
              type="button"
              onClick={() => navigate('/kanban')}
              className="btn-ver-quadro-completo"
            >
              <span>Ver todas as tarefas no quadro</span>
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Linha Inferior: Tabela de Projetos & Card de Foco */}
      <div className="linha-projetos-foco">
        {/* Tabela de Projetos Ativos */}
        <div className="card-painel card-tabela-projetos">
          <div className="cabecalho-painel">
            <div>
              <h3>Projetos</h3>
              <p>Progresso calculado pelas tarefas concluídas de cada projeto</p>
            </div>
          </div>

          <div className="tabela-projetos-wrapper">
            <table className="tabela-projetos-estilizada">
              <thead>
                <tr>
                  <th>Projeto</th>
                  <th>Status</th>
                  <th>Progresso</th>
                  <th>Membros Envolvidos</th>
                </tr>
              </thead>
              <tbody>
                {resumoProjetos.length === 0 && (
                  <tr>
                    <td colSpan={4} className="celula-vazia">{carregando ? 'Carregando projetos...' : 'Nenhum projeto cadastrado.'}</td>
                  </tr>
                )}
                {resumoProjetos.map((p) => {
                  const status = statusProjeto(p);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="info-projeto-celula">
                          <FolderKanban size={16} className="icone-projeto-tabela" />
                          <div>
                            <strong>{p.nome}</strong>
                            <span>{p.total === 1 ? '1 tarefa' : `${p.total} tarefas`}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge-status-tabela ${status.classe}`}>{status.texto}</span>
                      </td>
                      <td>
                        <div className="barra-progresso-real" aria-label={`${p.progresso}% concluído`}>
                          <span className="trilho-progresso-real">
                            <span style={{ width: `${p.progresso}%` }} />
                          </span>
                          <span className="porcentagem-texto">{p.progresso}%</span>
                        </div>
                      </td>
                      <td>
                        <div className="avatares-sobrepostos">
                          {p.membros.slice(0, 4).map((m) => (
                            <Avatar key={m.id} usuario={m} tamanho="xs" online={false} />
                          ))}
                          {p.membros.length > 4 && <span className="mais-membros">+{p.membros.length - 4}</span>}
                          {p.membros.length === 0 && <span className="porcentagem-texto">Ninguém ainda</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Card Motivacional / Foco do Dia */}
        <div className="card-painel card-banner-foco">
          <div className="icone-foco-destaque">
            <Sparkles size={28} />
          </div>
          <h3>Excelência no Fluxo Ágil</h3>
          <p>
            "Qualidade não é um ato, é um hábito. Mantenha os limites de trabalho em progresso (WIP) equilibrados para entregas contínuas de alto valor."
          </p>
          <div className="rodape-card-foco">
            <span className="chip-foco-dia">Foco da Semana</span>
            <button
              type="button"
              onClick={() => navigate('/kanban')}
              className="btn-foco-acao"
            >
              <span>Gerenciar Tarefas</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
