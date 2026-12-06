// src/App.jsx
// Estrutura do app: menu lateral, barra superior e as rotas (páginas).
// Também liga a busca da barra superior ao Quadro Kanban.

import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { usePreferencias } from './contexts/ThemeContext';
import { EquipeProvider } from './contexts/EquipeContext';
import { NotificacoesProvider } from './contexts/NotificacoesContext';
import Sidebar from './componentes/Sidebar';
import Topbar from './componentes/Topbar';
import RotaPrivada from './componentes/RotaPrivada';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Kanban from './pages/kanban';
import Sobre from './pages/Sobre';
import './styles.css';

// "/" leva para a tela que a pessoa escolheu em Personalização.
// Lê direto do navegador também, porque logo após o login as preferências
// do novo usuário ainda podem estar carregando.
function TelaInicial() {
  const { usuario } = useAuth();
  const prefsContexto = usePreferencias();
  let telaInicial = prefsContexto.telaInicial;
  try {
    const salvas = JSON.parse(localStorage.getItem(`taskflow_prefs_${usuario?.id || usuario?.email}`) || 'null');
    if (salvas?.telaInicial) telaInicial = salvas.telaInicial;
  } catch {
    // usa a do contexto
  }
  return <Navigate to={telaInicial === '/dashboard' ? '/dashboard' : '/kanban'} replace />;
}

export default function App() {
  const { token } = useAuth();
  const [sidebarAberta, setSidebarAberta] = useState(true);
  // Texto da lupa da barra superior. O Kanban usa o mesmo valor no filtro dele.
  const [buscaGlobal, setBuscaGlobal] = useState('');

  const kanban = <RotaPrivada><Kanban buscaGlobal={buscaGlobal} setBuscaGlobal={setBuscaGlobal} /></RotaPrivada>;

  return (
    <EquipeProvider>
      <NotificacoesProvider>
        <div className="app-container">
          {token && <Sidebar aberta={sidebarAberta} setAberta={setSidebarAberta} />}
          <div
            className={token ? 'layout-conteudo-wrapper' : 'layout-login-wrapper'}
            style={{
              marginLeft: token ? (sidebarAberta ? '260px' : '72px') : '0',
              transition: 'margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              minWidth: 0,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              minHeight: '100vh',
            }}
          >
            {token && <Topbar buscaGlobal={buscaGlobal} setBuscaGlobal={setBuscaGlobal} />}
            <main className="conteudo-principal-pagina">
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/" element={<RotaPrivada><TelaInicial /></RotaPrivada>} />
                <Route path="/dashboard" element={<RotaPrivada><Dashboard /></RotaPrivada>} />
                <Route path="/kanban" element={kanban} />
                <Route path="/sobre" element={<RotaPrivada><Sobre /></RotaPrivada>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </div>
      </NotificacoesProvider>
    </EquipeProvider>
  );
}
