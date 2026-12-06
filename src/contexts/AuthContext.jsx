// src/contexts/AuthContext.jsx
// Guarda quem está logado (usuário + token) e oferece login/logout para o app todo.

import React, { createContext, useContext, useState } from 'react';
import { avisarOffline } from '../servicos/extras';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [usuario, setUsuario] = useState(() => {
    const salvo = localStorage.getItem('usuario');
    try {
      return salvo ? JSON.parse(salvo) : null;
    } catch {
      return null;
    }
  });

  // Salva usuário e token depois de um login bem-sucedido
  function login(dadosUsuario, tokenRecebido) {
    setUsuario(dadosUsuario);
    setToken(tokenRecebido);
    localStorage.setItem('token', tokenRecebido);
    if (dadosUsuario) {
      localStorage.setItem('usuario', JSON.stringify(dadosUsuario));
    }
  }

  // Sai da conta: avisa a API que ficou offline e limpa a sessão.
  // As preferências e notificações ficam guardadas para o próximo login.
  function logout() {
    const tokenAtual = localStorage.getItem('token');
    if (tokenAtual) {
      avisarOffline(tokenAtual);
    }
    setUsuario(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
  }

  return (
    <AuthContext.Provider value={{ token, usuario, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
