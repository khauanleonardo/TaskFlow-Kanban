// src/componentes/Topbar.jsx
// Barra superior: busca global (lupa), tema, personalização,
// notificações reais e menu do perfil.

import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useEquipe } from '../contexts/EquipeContext';
import { useNotificacoes } from '../contexts/NotificacoesContext';
import { tempoRelativo } from '../servicos/extras';
import { cargoPadrao } from '../utils/funcionarios';
import {
  Search,
  Bell,
  BellOff,
  Sun,
  Moon,
  Palette,
  User,
  LogOut,
  ChevronDown,
  CheckCircle2,
  ArrowRightLeft,
  UserPlus,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';
import Avatar from './Avatar';
import ModalPerfil from './ModalPerfil';
import ModalPersonalizacao from './ModalPersonalizacao';

// Ícone de cada tipo de notificação
const ICONE_NOTIFICACAO = {
  atribuida: UserPlus,
  nova: PlusCircle,
  movida: ArrowRightLeft,
  concluida: CheckCircle2,
  removida: Trash2,
};

// Telas onde a busca filtra o quadro direto
const ROTAS_DO_QUADRO = ['/kanban'];

export default function Topbar({ buscaGlobal, setBuscaGlobal }) {
  const { usuario, logout } = useAuth();
  const { tema, alternarTema } = useTheme();
  const { cargoDe } = useEquipe();
  const { lista, naoLidas, ativas, marcarComoLida, marcarTodasComoLidas, limparTodas } = useNotificacoes();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuPerfilAberto, setMenuPerfilAberto] = useState(false);
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false);
  const [modalPerfilAberto, setModalPerfilAberto] = useState(false);
  const [modalPersonalizacaoAberto, setModalPersonalizacaoAberto] = useState(false);

  const refPerfil = useRef(null);
  const refNotif = useRef(null);
  const refBusca = useRef(null);

  const cargo = cargoDe(usuario?.id) || cargoPadrao(usuario);

  // Fecha os menus ao clicar fora deles
  useEffect(() => {
    function lidarComCliqueFora(e) {
      if (refPerfil.current && !refPerfil.current.contains(e.target)) setMenuPerfilAberto(false);
      if (refNotif.current && !refNotif.current.contains(e.target)) setNotificacoesAbertas(false);
    }
    document.addEventListener('mousedown', lidarComCliqueFora);
    return () => document.removeEventListener('mousedown', lidarComCliqueFora);
  }, []);

  // Atalho Ctrl+K (ou ⌘K) foca a busca
  useEffect(() => {
    function atalho(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        refBusca.current?.focus();
      }
    }
    document.addEventListener('keydown', atalho);
    return () => document.removeEventListener('keydown', atalho);
  }, []);

  // Digitar na lupa filtra o quadro. Fora do quadro, leva até ele.
  function lidarBusca(valor) {
    setBuscaGlobal?.(valor);
    if (valor.trim() && !ROTAS_DO_QUADRO.includes(location.pathname)) {
      navigate('/kanban');
    }
  }

  // Clicar numa notificação marca como lida e abre a tarefa
  function abrirNotificacao(n) {
    marcarComoLida(n.id);
    setNotificacoesAbertas(false);
    if (!n.tarefaId) return;
    if (location.pathname === '/kanban') {
      window.dispatchEvent(new CustomEvent('taskflow-abrir-tarefa', { detail: n.tarefaId }));
    } else {
      navigate(`/kanban?tarefa=${n.tarefaId}`);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <>
      <header className="topbar-container">
        {/* Busca global: filtra as tarefas do quadro */}
        <form className="topbar-busca" role="search" onSubmit={(e) => { e.preventDefault(); lidarBusca(buscaGlobal || ''); navigate('/kanban'); }}>
          <Search size={18} className="icone-busca" aria-hidden="true" />
          <input
            ref={refBusca}
            type="search"
            placeholder="Buscar tarefas, projetos, membros..."
            value={buscaGlobal || ''}
            onChange={(e) => lidarBusca(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && lidarBusca('')}
            className="input-busca-global"
            aria-label="Buscar tarefas, projetos e membros"
          />
          {buscaGlobal ? (
            <button type="button" className="btn-limpar-busca-topo" onClick={() => lidarBusca('')} aria-label="Limpar busca">
              <X size={15} />
            </button>
          ) : (
            <span className="atalho-busca" title="Atalho: Ctrl + K">Ctrl K</span>
          )}
        </form>

        <div className="topbar-acoes">
          {/* Alternar tema */}
          <button
            type="button"
            className="btn-icone-topbar"
            onClick={alternarTema}
            title={`Alternar para tema ${tema === 'dark' ? 'claro' : 'escuro'}`}
            aria-label={`Alternar para tema ${tema === 'dark' ? 'claro' : 'escuro'}`}
          >
            {tema === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          {/* Personalização */}
          <button
            type="button"
            className="btn-icone-topbar"
            onClick={() => setModalPersonalizacaoAberto(true)}
            title="Personalizar o TaskFlow"
            aria-label="Personalizar o TaskFlow"
          >
            <Palette size={19} />
          </button>

          {/* Notificações */}
          <div className="dropdown-wrapper" ref={refNotif}>
            <button
              type="button"
              className="btn-icone-topbar notif-btn"
              onClick={() => setNotificacoesAbertas(!notificacoesAbertas)}
              title="Notificações"
              aria-label={naoLidas ? `Notificações: ${naoLidas} não lidas` : 'Notificações'}
              aria-expanded={notificacoesAbertas}
            >
              {ativas ? <Bell size={19} /> : <BellOff size={19} />}
              {naoLidas > 0 && <span className="contador-notificacao">{naoLidas > 9 ? '9+' : naoLidas}</span>}
            </button>

            {notificacoesAbertas && (
              <div className="dropdown-menu dropdown-notificacoes">
                <div className="dropdown-header-notif">
                  <span className="titulo-notif">Notificações</span>
                  {naoLidas > 0 ? (
                    <button type="button" className="btn-link-notif" onClick={marcarTodasComoLidas}>
                      Marcar todas como lidas
                    </button>
                  ) : (
                    lista.length > 0 && (
                      <button type="button" className="btn-link-notif" onClick={limparTodas}>
                        Limpar
                      </button>
                    )
                  )}
                </div>

                <div className="lista-notificacoes">
                  {!ativas ? (
                    <p className="notif-vazia">
                      Notificações desativadas. Ative em Personalização.
                    </p>
                  ) : lista.length === 0 ? (
                    <p className="notif-vazia">
                      Nenhuma notificação por enquanto. Avisaremos quando uma tarefa for criada, atribuída a você, mudar de coluna ou for concluída.
                    </p>
                  ) : (
                    lista.map((n) => {
                      const IconeN = ICONE_NOTIFICACAO[n.tipo] || Bell;
                      return (
                        <button
                          type="button"
                          key={n.id}
                          className={`item-notif tipo-${n.tipo} ${!n.lida ? 'nao-lida' : ''}`}
                          onClick={() => abrirNotificacao(n)}
                        >
                          <span className="icone-notif-box"><IconeN size={15} /></span>
                          <span className="conteudo-notif">
                            <strong>{n.titulo}</strong>
                            <span className="desc-notif">{n.descricao}</span>
                            <span className="tempo-notif">{tempoRelativo(n.criadaEm)}</span>
                          </span>
                          {!n.lida && <span className="marcador-nao-lida" aria-label="Não lida" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Perfil do usuário */}
          <div className="dropdown-wrapper" ref={refPerfil}>
            <button
              type="button"
              className="btn-perfil-topbar"
              onClick={() => setMenuPerfilAberto(!menuPerfilAberto)}
              title="Menu do usuário"
              aria-label="Menu do usuário"
              aria-expanded={menuPerfilAberto}
            >
              <Avatar usuario={usuario} tamanho="sm" className="avatar-topo" />
              <div className="info-usuario-topbar">
                <span className="nome-topbar">{usuario?.nome || 'Usuário'}</span>
                <span className="cargo-topbar">{cargo}</span>
              </div>
              <ChevronDown size={15} className={`seta-dropdown ${menuPerfilAberto ? 'girada' : ''}`} />
            </button>

            {menuPerfilAberto && (
              <div className="dropdown-menu dropdown-perfil">
                <div className="cabecalho-dropdown-perfil">
                  <Avatar usuario={usuario} tamanho="md" />
                  <div className="dados-perfil-dropdown">
                    <strong>{usuario?.nome || 'Usuário'}</strong>
                    <span>{usuario?.email}</span>
                    <span className="status-online">Online agora</span>
                  </div>
                </div>

                <div className="divisor-dropdown"></div>

                <button
                  type="button"
                  className="item-menu-dropdown"
                  onClick={() => {
                    setMenuPerfilAberto(false);
                    setModalPerfilAberto(true);
                  }}
                >
                  <User size={16} />
                  <span>Meu perfil e foto</span>
                </button>

                <button
                  type="button"
                  className="item-menu-dropdown"
                  onClick={() => {
                    setMenuPerfilAberto(false);
                    setModalPersonalizacaoAberto(true);
                  }}
                >
                  <Palette size={16} />
                  <span>Personalização</span>
                </button>

                <div className="divisor-dropdown"></div>

                <button type="button" className="item-menu-dropdown item-logout" onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Sair da conta</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <ModalPerfil aberto={modalPerfilAberto} aoFechar={() => setModalPerfilAberto(false)} />
      <ModalPersonalizacao aberto={modalPersonalizacaoAberto} aoFechar={() => setModalPersonalizacaoAberto(false)} />
    </>
  );
}
