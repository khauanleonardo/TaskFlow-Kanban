// src/contexts/ThemeContext.jsx
// Preferências de cada usuário: tema, cor de destaque, densidade, tamanho da letra,
// tela inicial, animações e notificações.
//
// ONDE FICAM SALVAS:
//   1. No navegador (localStorage), para abrir já do jeito certo.
//   2. Na API (PUT /usuarios/me/perfil), para valer em qualquer computador.
// Ao entrar na conta, as preferências da API substituem as do navegador.
// Só mudam quando a própria pessoa muda na Personalização.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { buscarMeuPerfil, salvarMeuPerfil } from '../servicos/extras';

export const CORES_DESTAQUE = [
  { id: 'roxo', nome: 'Roxo Neônio', hex: '#8b5cf6', hover: '#7c3aed', glow: 'rgba(139, 92, 246, 0.35)' },
  { id: 'azul', nome: 'Azul Elétrico', hex: '#3b82f6', hover: '#2563eb', glow: 'rgba(59, 130, 246, 0.35)' },
  { id: 'verde', nome: 'Esmeralda', hex: '#10b981', hover: '#059669', glow: 'rgba(16, 185, 129, 0.35)' },
  { id: 'laranja', nome: 'Laranja Sunset', hex: '#f59e0b', hover: '#d97706', glow: 'rgba(245, 158, 11, 0.35)' },
  { id: 'rosa', nome: 'Rosa Cyber', hex: '#ec4899', hover: '#db2777', glow: 'rgba(236, 72, 153, 0.35)' },
  { id: 'ciano', nome: 'Ciano Espacial', hex: '#06b6d4', hover: '#0891b2', glow: 'rgba(6, 182, 212, 0.35)' },
];

// Como o app abre para quem nunca mudou nada
export const PREFERENCIAS_PADRAO = {
  tema: 'dark',
  corId: 'roxo',
  densidade: 'confortavel', // 'confortavel' | 'compacto'
  fonte: 'normal', // 'normal' | 'grande'
  telaInicial: '/kanban', // '/kanban' | '/dashboard'
  animacoes: true,
  notificacoes: true, // sininho da barra superior
  notificacoesNavegador: false, // aviso do sistema operacional
};

const CAMPOS = Object.keys(PREFERENCIAS_PADRAO);

// Mantém só os campos conhecidos (ignora lixo vindo do storage ou da API)
function limpar(prefs) {
  const resultado = {};
  CAMPOS.forEach((campo) => {
    if (prefs && prefs[campo] !== undefined) resultado[campo] = prefs[campo];
  });
  return resultado;
}

function chaveLocal(idChave) {
  return `taskflow_prefs_${idChave}`;
}

function lerDoNavegador(idChave) {
  try {
    const salvas = localStorage.getItem(chaveLocal(idChave));
    return salvas ? limpar(JSON.parse(salvas)) : null;
  } catch {
    return null;
  }
}

function gravarNoNavegador(idChave, prefs) {
  try {
    localStorage.setItem(chaveLocal(idChave), JSON.stringify({ ...prefs, atualizadoEm: new Date().toISOString() }));
  } catch {
    // cota cheia: ignora
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { usuario, token } = useAuth();
  const idChave = usuario?.id || usuario?.email || 'padrao';

  const [prefs, setPrefs] = useState(() => ({ ...PREFERENCIAS_PADRAO, ...(lerDoNavegador(idChave) || {}) }));
  // 'nuvem' = salvo na conta | 'local' = só neste navegador | 'salvando'
  const [estadoSalvamento, setEstadoSalvamento] = useState('local');
  const timerSalvar = useRef(null);

  // 1) Ao trocar de usuário: aplica o que está no navegador e depois busca na API
  useEffect(() => {
    const locais = lerDoNavegador(idChave);
    setPrefs({ ...PREFERENCIAS_PADRAO, ...(locais || {}) });

    if (!token || !usuario) return undefined;

    let cancelado = false;
    buscarMeuPerfil()
      .then((perfil) => {
        if (cancelado) return;
        const daNuvem = limpar(perfil?.preferencias);
        if (Object.keys(daNuvem).length > 0) {
          // A conta manda: aplica e guarda no navegador
          const completas = { ...PREFERENCIAS_PADRAO, ...daNuvem };
          setPrefs(completas);
          gravarNoNavegador(idChave, completas);
          setEstadoSalvamento('nuvem');
        } else if (locais) {
          // Primeira vez com a API nova: envia o que já estava no navegador
          salvarMeuPerfil({ preferencias: { ...PREFERENCIAS_PADRAO, ...locais } })
            .then((ok) => !cancelado && setEstadoSalvamento(ok ? 'nuvem' : 'local'))
            .catch(() => !cancelado && setEstadoSalvamento('local'));
        } else {
          setEstadoSalvamento('nuvem');
        }
      })
      .catch(() => {
        if (!cancelado) setEstadoSalvamento('local');
      });

    return () => {
      cancelado = true;
    };
  }, [idChave, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2) Aplica as preferências na página (atributos no <html> e variáveis CSS)
  useEffect(() => {
    const configCor = CORES_DESTAQUE.find((c) => c.id === prefs.corId) || CORES_DESTAQUE[0];
    const root = document.documentElement;

    root.setAttribute('data-theme', prefs.tema);
    root.setAttribute('data-densidade', prefs.densidade);
    root.setAttribute('data-fonte', prefs.fonte);
    root.setAttribute('data-animacoes', prefs.animacoes ? 'sim' : 'nao');

    root.style.setProperty('--cor-primaria', configCor.hex);
    root.style.setProperty('--cor-primaria-hover', configCor.hover);
    root.style.setProperty('--cor-primaria-glow', configCor.glow);
  }, [prefs]);

  // 3) Salva: navegador na hora, API depois de 600 ms sem novas mudanças
  const atualizarPreferencias = useCallback(
    (novas) => {
      setPrefs((atuais) => {
        const resultado = { ...atuais, ...limpar(novas) };
        gravarNoNavegador(idChave, resultado);

        if (token) {
          setEstadoSalvamento('salvando');
          clearTimeout(timerSalvar.current);
          timerSalvar.current = setTimeout(() => {
            salvarMeuPerfil({ preferencias: resultado })
              .then((ok) => setEstadoSalvamento(ok ? 'nuvem' : 'local'))
              .catch(() => setEstadoSalvamento('local'));
          }, 600);
        }
        return resultado;
      });
    },
    [idChave, token]
  );

  useEffect(() => () => clearTimeout(timerSalvar.current), []);

  const alternarTema = useCallback(() => {
    atualizarPreferencias({ tema: prefs.tema === 'dark' ? 'light' : 'dark' });
  }, [atualizarPreferencias, prefs.tema]);

  const corAtual = CORES_DESTAQUE.find((c) => c.id === prefs.corId) || CORES_DESTAQUE[0];

  return (
    <ThemeContext.Provider
      value={{
        ...prefs,
        prefs,
        corAtual,
        estadoSalvamento,
        alternarTema,
        atualizarPreferencias,
        coresDisponiveis: CORES_DESTAQUE,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider');
  }
  return context;
}

// Versão que não quebra fora do provider (usada por componentes testados isolados)
export function usePreferencias() {
  return useContext(ThemeContext)?.prefs || PREFERENCIAS_PADRAO;
}
