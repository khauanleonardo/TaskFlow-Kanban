// src/componentes/ModalPersonalizacao.jsx
// Configurações de cada usuário: aparência, leitura, navegação e notificações.
// Tudo é salvo na hora (navegador + conta) e continua igual quando a pessoa
// sai e entra de novo. Só muda se ela mesma mudar aqui.

import { createPortal } from 'react-dom';
import React from 'react';
import { useTheme, CORES_DESTAQUE, PREFERENCIAS_PADRAO } from '../contexts/ThemeContext';
import { X, Moon, Sun, Palette, Check, Cloud, HardDrive, Loader2, RotateCcw } from 'lucide-react';

// Botões de escolha (ex.: Confortável | Compacta)
function GrupoOpcoes({ rotulo, opcoes, valor, aoMudar }) {
  return (
    <div className="grupo-opcoes" role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, texto]) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={valor === v}
          className={`btn-densidade ${valor === v ? 'ativo' : ''}`}
          onClick={() => aoMudar(v)}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

// Interruptor liga/desliga com título e explicação
function Interruptor({ titulo, descricao, ligado, aoMudar }) {
  return (
    <label className="linha-interruptor">
      <span className="textos-interruptor">
        <span className="titulo-opcao">{titulo}</span>
        <span className="desc-opcao">{descricao}</span>
      </span>
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} />
      <span className="trilho-interruptor" aria-hidden="true" />
    </label>
  );
}

export default function ModalPersonalizacao({ aberto, aoFechar }) {
  const { prefs, estadoSalvamento, atualizarPreferencias } = useTheme();

  if (!aberto) return null;

  const { tema, corId, densidade, fonte, telaInicial, animacoes, notificacoes, notificacoesNavegador } = prefs;

  // Avisos do sistema operacional precisam de permissão do navegador
  async function mudarAvisoNavegador(ligar) {
    if (ligar && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const resposta = await Notification.requestPermission();
      if (resposta !== 'granted') return;
    }
    atualizarPreferencias({ notificacoesNavegador: ligar });
  }

  const suportaAvisoNavegador = typeof Notification !== 'undefined';

  return createPortal(

    <div className="modal-overlay" onClick={aoFechar}>
      <div
        className="modal-content modal-personalizacao-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-personalizacao"
      >
        <div className="modal-cabecalho">
          <div className="modal-titulo-bloco">
            <span className="modal-icone-caixa"><Palette size={20} /></span>
            <div>
              <h3 id="titulo-personalizacao">Personalização</h3>
              <p>Deixe o TaskFlow do seu jeito. Vale só para a sua conta.</p>
            </div>
          </div>
          <button type="button" onClick={aoFechar} className="btn-fechar-modal" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-corpo-personalizacao">
          {/* Aparência */}
          <section className="secao-personalizacao">
            <h4 className="subtitulo-secao">Tema</h4>
            <div className="opcoes-modo-grid">
              <button
                type="button"
                className={`card-opcao-modo ${tema === 'dark' ? 'selecionado' : ''}`}
                onClick={() => atualizarPreferencias({ tema: 'dark' })}
                aria-pressed={tema === 'dark'}
              >
                <span className="icone-modo-wrapper escuro"><Moon size={20} /></span>
                <span className="info-opcao-modo">
                  <span className="titulo-opcao">Escuro</span>
                  <span className="desc-opcao">Fundo escuro, descansa a vista.</span>
                </span>
                {tema === 'dark' && <Check size={18} className="icone-check-ativo" />}
              </button>
              <button
                type="button"
                className={`card-opcao-modo ${tema === 'light' ? 'selecionado' : ''}`}
                onClick={() => atualizarPreferencias({ tema: 'light' })}
                aria-pressed={tema === 'light'}
              >
                <span className="icone-modo-wrapper claro"><Sun size={20} /></span>
                <span className="info-opcao-modo">
                  <span className="titulo-opcao">Claro</span>
                  <span className="desc-opcao">Fundo claro, ótimo em ambientes iluminados.</span>
                </span>
                {tema === 'light' && <Check size={18} className="icone-check-ativo" />}
              </button>
            </div>
          </section>

          <section className="secao-personalizacao">
            <h4 className="subtitulo-secao">Cor de destaque</h4>
            <div className="paleta-cores-grid">
              {CORES_DESTAQUE.map((cor) => (
                <button
                  key={cor.id}
                  type="button"
                  className={`botao-cor-amostra ${corId === cor.id ? 'ativo' : ''}`}
                  onClick={() => atualizarPreferencias({ corId: cor.id })}
                  aria-pressed={corId === cor.id}
                >
                  <span className="circulo-cor" style={{ background: cor.hex }}>
                    {corId === cor.id && <Check size={12} color="#fff" />}
                  </span>
                  {cor.nome}
                </button>
              ))}
            </div>
          </section>

          {/* Leitura */}
          <div className="linha-duas-secoes">
            <section className="secao-personalizacao">
              <h4 className="subtitulo-secao">Tamanho da letra</h4>
              <GrupoOpcoes
                rotulo="Tamanho da letra"
                opcoes={[['normal', 'Normal'], ['grande', 'Grande']]}
                valor={fonte}
                aoMudar={(v) => atualizarPreferencias({ fonte: v })}
              />
            </section>
            <section className="secao-personalizacao">
              <h4 className="subtitulo-secao">Densidade</h4>
              <GrupoOpcoes
                rotulo="Densidade"
                opcoes={[['confortavel', 'Confortável'], ['compacto', 'Compacta']]}
                valor={densidade}
                aoMudar={(v) => atualizarPreferencias({ densidade: v })}
              />
            </section>
          </div>

          {/* Navegação */}
          <section className="secao-personalizacao">
            <h4 className="subtitulo-secao">Tela ao entrar</h4>
            <GrupoOpcoes
              rotulo="Tela ao entrar"
              opcoes={[['/kanban', 'Quadro Kanban'], ['/dashboard', 'Visão Geral']]}
              valor={telaInicial}
              aoMudar={(v) => atualizarPreferencias({ telaInicial: v })}
            />
          </section>

          {/* Notificações e movimento */}
          <section className="secao-personalizacao">
            <h4 className="subtitulo-secao">Notificações e movimento</h4>
            <div className="lista-interruptores">
              <Interruptor
                titulo="Notificações no sininho"
                descricao="Tarefas novas, atribuídas a você, movidas ou concluídas."
                ligado={notificacoes}
                aoMudar={(v) => atualizarPreferencias({ notificacoes: v })}
              />
              {suportaAvisoNavegador && (
                <Interruptor
                  titulo="Avisar também fora da aba"
                  descricao="Mostra um aviso do sistema quando o TaskFlow está em segundo plano."
                  ligado={notificacoesNavegador && notificacoes}
                  aoMudar={mudarAvisoNavegador}
                />
              )}
              <Interruptor
                titulo="Animações"
                descricao="Transições suaves ao abrir menus e mover cards."
                ligado={animacoes}
                aoMudar={(v) => atualizarPreferencias({ animacoes: v })}
              />
            </div>
          </section>
        </div>

        <div className="modal-rodape-personalizacao">
          <p className="nota-persistencia" role="status">
            {estadoSalvamento === 'salvando' && (<><Loader2 size={14} className="girando" /> Salvando...</>)}
            {estadoSalvamento === 'nuvem' && (<><Cloud size={14} /> Salvo na sua conta</>)}
            {estadoSalvamento === 'local' && (<><HardDrive size={14} /> Salvo neste navegador</>)}
          </p>
          <div className="acoes-rodape-personalizacao">
            <button type="button" className="btn-cancelar" onClick={() => atualizarPreferencias(PREFERENCIAS_PADRAO)}>
              <RotateCcw size={14} /> Restaurar padrão
            </button>
            <button type="button" className="btn-salvar" onClick={aoFechar}>
              Pronto
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
