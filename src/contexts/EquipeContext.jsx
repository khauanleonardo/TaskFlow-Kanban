// src/contexts/EquipeContext.jsx
// Dados da EQUIPE compartilhados por todas as telas:
//   - lista de usuários (para nomes, e-mails e avatares)
//   - quem está ONLINE agora (bolinha verde nos avatares)
//   - fotos de perfil enviadas por cada pessoa
//
// Presença online: enquanto a pessoa está logada, o front avisa a API
// a cada 45 segundos ("estou aqui"). Quem não avisa há mais de 2 minutos
// aparece como offline.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api';
import { useAuth } from './AuthContext';
import { avisarOnline, buscarPerfisDaEquipe } from '../servicos/extras';
import { registrarFotosDaEquipe } from '../utils/funcionarios';

const INTERVALO_PRESENCA_MS = 45_000;

const EquipeContext = createContext(null);

export function EquipeProvider({ children }) {
  const { token, usuario } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  // Mapa: id do usuário -> { foto, cargo, online }
  const [perfis, setPerfis] = useState({});
  // false enquanto a API publicada ainda não tem a rota de presença
  const [presencaDisponivel, setPresencaDisponivel] = useState(true);

  // Busca fotos, cargos e quem está online
  const atualizarPerfis = useCallback(async () => {
    try {
      const lista = await buscarPerfisDaEquipe();
      registrarFotosDaEquipe(lista);
      const mapa = {};
      lista.forEach((p) => {
        mapa[Number(p.usuario_id)] = { foto: p.foto, cargo: p.cargo, online: Boolean(p.online) };
      });
      setPerfis(mapa);
      setPresencaDisponivel(true);
    } catch {
      setPresencaDisponivel(false);
    }
  }, []);

  // Carrega a lista de usuários uma vez por login
  useEffect(() => {
    if (!token) {
      setUsuarios([]);
      setPerfis({});
      return;
    }
    api
      .get('/usuarios')
      .then((resposta) => setUsuarios(Array.isArray(resposta?.data) ? resposta.data : []))
      .catch(() => setUsuarios([]));
  }, [token]);

  // Avisa "estou online" e atualiza a presença da equipe periodicamente
  useEffect(() => {
    if (!token) return undefined;

    let ativo = true;
    async function pulsar() {
      if (!ativo) return;
      try {
        await avisarOnline();
      } catch {
        // API sem a rota nova: seguimos mostrando só você como online
      }
      if (ativo) await atualizarPerfis();
    }

    pulsar();
    const timer = setInterval(pulsar, INTERVALO_PRESENCA_MS);
    // Ao voltar para a aba, atualiza na hora
    const aoVoltar = () => document.visibilityState === 'visible' && pulsar();
    document.addEventListener('visibilitychange', aoVoltar);

    return () => {
      ativo = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [token, atualizarPerfis]);

  // true se a pessoa está online agora. Você mesmo está sempre online.
  const estaOnline = useCallback(
    (id) => {
      const numero = Number(id);
      if (!numero) return false;
      if (usuario && Number(usuario.id) === numero) return true;
      return Boolean(perfis[numero]?.online);
    },
    [perfis, usuario]
  );

  // Cargo definido pela pessoa no perfil (ou null)
  const cargoDe = useCallback((id) => perfis[Number(id)]?.cargo || null, [perfis]);

  const valor = useMemo(
    () => ({ usuarios, perfis, estaOnline, cargoDe, atualizarPerfis, presencaDisponivel }),
    [usuarios, perfis, estaOnline, cargoDe, atualizarPerfis, presencaDisponivel]
  );

  return <EquipeContext.Provider value={valor}>{children}</EquipeContext.Provider>;
}

// Valor padrão para componentes usados fora do provider (ex.: nos testes)
const SEM_EQUIPE = {
  usuarios: [],
  perfis: {},
  estaOnline: () => false,
  cargoDe: () => null,
  atualizarPerfis: async () => {},
  presencaDisponivel: false,
};

export function useEquipe() {
  return useContext(EquipeContext) || SEM_EQUIPE;
}
