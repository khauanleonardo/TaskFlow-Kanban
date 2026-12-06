// src/componentes/ModalPerfil.jsx
// "Meu perfil": foto, cargo e dados da conta do usuário logado.
//
// A foto é reduzida para 256 x 256 e salva na conta (API). Assim ela é a
// mesma em todas as telas e para toda a equipe, e só muda quando a própria
// pessoa trocar aqui.

import { createPortal } from 'react-dom';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useEquipe } from '../contexts/EquipeContext';
import { X, Upload, Trash2, Check, Camera, User, Mail, Briefcase, Loader2 } from 'lucide-react';
import Avatar from './Avatar';
import { salvarMeuPerfil } from '../servicos/extras';
import {
  cargoPadrao,
  reduzirImagem,
  salvarFotoLocal,
  removerFotoLocal,
  registrarFotosDaEquipe,
} from '../utils/funcionarios';

export default function ModalPerfil({ aberto, aoFechar }) {
  const { usuario } = useAuth();
  const { perfis, cargoDe, atualizarPerfis } = useEquipe();

  const [previaFoto, setPreviaFoto] = useState(null); // nova foto escolhida (ainda não salva)
  const [removerFoto, setRemoverFoto] = useState(false);
  const [cargo, setCargo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  // Ao abrir, começa com os dados atuais
  useEffect(() => {
    if (!aberto) return;
    setPreviaFoto(null);
    setRemoverFoto(false);
    setCargo(cargoDe(usuario?.id) || '');
    setMensagem('');
    setErro('');
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!aberto) return null;

  // Tem foto enviada por ele (na conta ou, nas versões antigas, só no navegador)
  const fotoNoNavegador = localStorage.getItem(`taskflow_avatar_${usuario?.id || usuario?.email || 'atual'}`);
  const temFotoPropria = Boolean(perfis[Number(usuario?.id)]?.foto || fotoNoNavegador) && !removerFoto;

  async function lidarComArquivo(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    if (!arquivo.type.startsWith('image/')) {
      setErro('Escolha um arquivo de imagem (PNG, JPG ou WEBP).');
      return;
    }
    if (arquivo.size > 8 * 1024 * 1024) {
      setErro('A imagem deve ter no máximo 8 MB.');
      return;
    }
    setErro('');
    try {
      setPreviaFoto(await reduzirImagem(arquivo));
      setRemoverFoto(false);
    } catch (err) {
      setErro(err.message);
    }
  }

  async function salvarAlteracoes(e) {
    e.preventDefault();
    setSalvando(true);
    setErro('');
    try {
      const dados = { cargo: cargo.trim() || null };
      if (previaFoto) dados.foto = previaFoto;
      if (removerFoto) dados.foto = null;

      const salvouNaConta = await salvarMeuPerfil(dados);

      if (salvouNaConta) {
        // Atualiza na hora para todos os avatares desta tela
        if (dados.foto !== undefined) {
          registrarFotosDaEquipe([{ usuario_id: usuario.id, foto: dados.foto }]);
          removerFotoLocal(usuario);
        }
        await atualizarPerfis();
        setMensagem('Perfil salvo na sua conta.');
      } else {
        // API antiga: guarda a foto só neste navegador
        if (previaFoto) salvarFotoLocal(usuario, previaFoto);
        if (removerFoto) removerFotoLocal(usuario);
        setMensagem('Perfil salvo neste navegador.');
      }
      setPreviaFoto(null);
      setTimeout(() => aoFechar(), 900);
    } catch {
      setErro('Não foi possível salvar. Tente uma imagem menor ou tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return createPortal(

    <div className="modal-overlay" onClick={aoFechar}>
      <div
        className="modal-content modal-perfil-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-perfil"
      >
        <div className="modal-cabecalho">
          <div className="modal-titulo-bloco">
            <span className="modal-icone-caixa"><User size={20} /></span>
            <div>
              <h3 id="titulo-perfil">Meu perfil</h3>
              <p>Sua foto aparece para toda a equipe, em todas as telas.</p>
            </div>
          </div>
          <button type="button" onClick={aoFechar} className="btn-fechar-modal" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={salvarAlteracoes} className="modal-corpo-perfil">
          {/* Foto */}
          <div className="area-upload-avatar">
            <div className="avatar-preview-wrapper">
              <Avatar
                usuario={removerFoto ? { nome: usuario?.nome } : usuario}
                foto={previaFoto || undefined}
                tamanho="xl"
                className="avatar-perfil-destaque"
                online
              />
              <label htmlFor="input-foto-perfil" className="badge-alterar-foto" title="Escolher nova foto">
                <Camera size={16} />
              </label>
              <input id="input-foto-perfil" type="file" accept="image/*" onChange={lidarComArquivo} hidden />
            </div>

            <div className="acoes-foto-info">
              <h4>{usuario?.nome || 'Usuário'}</h4>
              <p className="status-ativo-chip">
                <span className="ponto-verde"></span> Online agora
              </p>
              <div className="grupo-botoes-foto">
                <label htmlFor="input-foto-perfil" className="btn-upload-foto">
                  <Upload size={14} />
                  <span>{temFotoPropria || previaFoto ? 'Trocar foto' : 'Enviar foto'}</span>
                </label>
                {(temFotoPropria || previaFoto) && (
                  <button
                    type="button"
                    onClick={() => { setPreviaFoto(null); setRemoverFoto(true); }}
                    className="btn-remover-foto"
                  >
                    <Trash2 size={14} />
                    <span>Remover</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Dados da conta */}
          <div className="campos-perfil-grid">
            <div className="campo-info-card">
              <span className="rotulo-info"><User size={14} /> Nome</span>
              <span className="valor-info">{usuario?.nome}</span>
            </div>
            <div className="campo-info-card">
              <span className="rotulo-info"><Mail size={14} /> E-mail</span>
              <span className="valor-info">{usuario?.email}</span>
            </div>
            <div className="campo-info-card campo-largo">
              <label className="rotulo-info" htmlFor="campo-cargo"><Briefcase size={14} /> Cargo na equipe</label>
              <input
                id="campo-cargo"
                className="input-estilizado"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder={cargoPadrao(usuario)}
                maxLength={80}
              />
            </div>
          </div>

          {erro && <div className="alerta-erro-modal" role="alert">{erro}</div>}
          {mensagem && (
            <div className="alerta-sucesso-modal" role="status">
              <Check size={16} /> {mensagem}
            </div>
          )}

          <div className="modal-acoes-perfil">
            <button type="button" onClick={aoFechar} className="btn-cancelar">
              Cancelar
            </button>
            <button type="submit" className="btn-salvar" disabled={salvando}>
              {salvando ? <Loader2 size={16} className="girando" /> : <Check size={16} />}
              <span>{salvando ? 'Salvando...' : 'Salvar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
