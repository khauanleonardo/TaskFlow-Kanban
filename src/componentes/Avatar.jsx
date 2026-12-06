// src/componentes/Avatar.jsx
// Foto redonda de uma pessoa da equipe, com a bolinha verde quando ela está online.
//
// - A foto vem de obterFotoUsuario (sempre a mesma para a mesma pessoa).
// - A bolinha verde aparece sozinha quando a pessoa está online (EquipeContext).
//   Use online={false} para esconder, ou online={true} para forçar.

import React, { useEffect, useState } from 'react';
import { obterFotoUsuario } from '../utils/funcionarios';
import { useEquipe } from '../contexts/EquipeContext';

export default function Avatar({
  usuario,
  nome,
  foto,
  tamanho = 'md',
  className = '',
  online, // undefined = automático
  title,
}) {
  const { estaOnline } = useEquipe();
  const dados = usuario || { nome: nome || 'Usuário' };
  // Chave estável: só recalcula a foto quando a PESSOA muda
  const chavePessoa = `${dados.id || ''}|${dados.email || ''}|${nome || dados.nome || ''}|${foto || ''}`;

  const calcular = () => {
    const obtido = obterFotoUsuario({ ...dados, nome: nome || dados.nome });
    return { ...obtido, url: foto || obtido.url };
  };

  const [perfil, setPerfil] = useState(calcular);

  useEffect(() => {
    const atualizar = () => setPerfil(calcular());
    atualizar();
    // Quando alguém troca a foto, todos os avatares atualizam
    window.addEventListener('taskflow-avatar-atualizado', atualizar);
    return () => window.removeEventListener('taskflow-avatar-atualizado', atualizar);
  }, [chavePessoa]); // eslint-disable-line react-hooks/exhaustive-deps

  const mostrarOnline = online === undefined ? estaOnline(dados.id) : online;
  const rotulo = `${perfil.nome}${mostrarOnline ? ' (online agora)' : ''}`;

  return (
    <span
      className={`tf-avatar tf-avatar-${tamanho} ${className}`.trim()}
      style={{ '--avatar-bg': perfil.cor }}
      title={title || rotulo}
      role="img"
      aria-label={`Avatar de ${rotulo}`}
    >
      {/* Moldura redonda que recorta a foto (a bolinha fica fora dela) */}
      <span className="tf-avatar-moldura">
        {perfil.url ? (
          <img
            src={perfil.url}
            alt=""
            loading="lazy"
            onError={() => setPerfil((p) => ({ ...p, url: null }))}
          />
        ) : (
          <span className="tf-avatar-iniciais">{perfil.iniciais}</span>
        )}
      </span>
      {mostrarOnline && <i className="tf-avatar-online" aria-hidden="true" />}
    </span>
  );
}
