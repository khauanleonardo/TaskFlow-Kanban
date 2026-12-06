// src/utils/funcionarios.js
// Fotos e cores de cada pessoa da equipe.
//
// REGRA PRINCIPAL: a foto de uma pessoa é sempre a MESMA.
//   1. Se a pessoa enviou uma foto no "Meu Perfil", usamos essa (vem da API).
//   2. Senão, usamos a foto padrão ligada ao E-MAIL dela (lista abaixo).
//   3. Senão, mostramos as iniciais numa cor fixa calculada pelo nome.
//
// Antes, a busca também comparava o ID do usuário com o ID desta lista.
// Como os IDs do banco não batem com os IDs da lista, o "Carlos" recebia
// a foto da "Ana", e a foto mudava quando a lista de usuários carregava.
// Agora a ligação é só por e-mail ou nome completo exato.

// Fotos padrão, ligadas pelo e-mail de cada usuário cadastrado no banco
export const MEMBROS_EQUIPE_PADRAO = [
  { id: 1, nome: 'Ana Lima', email: 'ana@taskflow.com', cargo: 'Frontend', foto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#ec4899' },
  { id: 2, nome: 'Carlos Souza', email: 'carlos@taskflow.com', cargo: 'Backend', foto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#3b82f6' },
  { id: 3, nome: 'Beatriz Costa', email: 'beatriz@taskflow.com', cargo: 'QA', foto: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#f59e0b' },
  { id: 4, nome: 'Lucas Mendes', email: 'lucas@taskflow.com', cargo: 'Full Stack', foto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#8b5cf6' },
  { id: 5, nome: 'Juliana Rocha', email: 'juliana@taskflow.com', cargo: 'Product Designer', foto: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#10b981' },
  { id: 6, nome: 'Admin', email: 'admin@taskflow.com', cargo: 'Administrador', foto: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&auto=format&fit=crop&q=80', corFallback: '#06b6d4' },
];

// Fotos enviadas pelos usuários (vindas da API em /usuarios/perfis).
// Fica fora do React para qualquer Avatar conseguir ler.
const fotosEnviadas = new Map();

// Chamado pelo EquipeContext quando a lista de perfis chega da API
export function registrarFotosDaEquipe(perfis = []) {
  let mudou = false;
  perfis.forEach((p) => {
    const id = Number(p.usuario_id);
    const atual = fotosEnviadas.get(id) || null;
    const nova = p.foto || null;
    if (atual !== nova) {
      mudou = true;
      if (nova) fotosEnviadas.set(id, nova);
      else fotosEnviadas.delete(id);
    }
  });
  if (mudou && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('taskflow-avatar-atualizado'));
  }
}

// Cor fixa calculada pelo nome (o mesmo nome sempre dá a mesma cor)
export function gerarCorPorNome(nome = 'Usuario') {
  const cores = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#6366f1'];
  let hash = 0;
  for (let i = 0; i < nome.length; i++) {
    hash = nome.charCodeAt(i) + ((hash << 5) - hash);
  }
  return cores[Math.abs(hash) % cores.length];
}

// "Ana Lima" -> "AL"; "Admin" -> "AD"
export function extrairIniciais(nome = 'Usuario') {
  if (!nome || typeof nome !== 'string') return 'TF';
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'TF';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

// Chave antiga do localStorage (foto salva só neste navegador)
function chaveFotoLocal(usuario) {
  return `taskflow_avatar_${usuario?.id || usuario?.email || 'atual'}`;
}

// Acha a foto padrão SÓ por e-mail ou nome completo exato
function acharMembroPadrao(usuario) {
  const email = String(usuario?.email || '').toLowerCase().trim();
  const nome = String(usuario?.nome || '').toLowerCase().trim();
  return (
    MEMBROS_EQUIPE_PADRAO.find((m) => email && m.email === email) ||
    MEMBROS_EQUIPE_PADRAO.find((m) => nome && m.nome.toLowerCase() === nome) ||
    null
  );
}

// Devolve { url, iniciais, cor, nome } para desenhar o avatar de qualquer pessoa
export function obterFotoUsuario(usuario) {
  if (!usuario) {
    return { url: null, iniciais: 'TF', cor: '#8b5cf6', nome: 'Usuário' };
  }

  const nome = usuario.nome || usuario.email || 'Usuário';
  const base = { iniciais: extrairIniciais(nome), cor: gerarCorPorNome(nome), nome };

  // 1. Foto enviada pela própria pessoa (salva na API)
  const id = Number(usuario.id);
  if (id && fotosEnviadas.has(id)) {
    return { ...base, url: fotosEnviadas.get(id) };
  }

  // 1b. Foto enviada antes desta versão (salva só no navegador)
  const fotoLocal = typeof window !== 'undefined' ? localStorage.getItem(chaveFotoLocal(usuario)) : null;
  if (fotoLocal) {
    return { ...base, url: fotoLocal };
  }

  // 2. Foto padrão ligada ao e-mail
  const membro = acharMembroPadrao(usuario);
  if (membro) {
    return { ...base, url: membro.foto, cor: membro.corFallback };
  }

  // 3. Só as iniciais
  return { ...base, url: null };
}

// Cargo padrão de uma pessoa (quando ela ainda não definiu o seu no perfil)
export function cargoPadrao(usuario) {
  return acharMembroPadrao(usuario)?.cargo || 'Membro da equipe';
}

// Reduz a imagem escolhida para 256 x 256 px (JPEG), para salvar rápido na API
export function reduzirImagem(arquivo, tamanho = 256) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    leitor.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        // Recorta um quadrado no centro e redimensiona
        const lado = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = tamanho;
        canvas.height = tamanho;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tamanho, tamanho);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });
}

// Guarda a foto no navegador (usado quando a API ainda não tem a rota de perfil)
export function salvarFotoLocal(usuario, fotoBase64) {
  if (!usuario || typeof window === 'undefined') return;
  localStorage.setItem(chaveFotoLocal(usuario), fotoBase64);
  window.dispatchEvent(new CustomEvent('taskflow-avatar-atualizado'));
}

export function removerFotoLocal(usuario) {
  if (!usuario || typeof window === 'undefined') return;
  localStorage.removeItem(chaveFotoLocal(usuario));
  window.dispatchEvent(new CustomEvent('taskflow-avatar-atualizado'));
}
