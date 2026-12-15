/** Fase 50 (BL-31, D53) — Textos do painel de chamada da emergência (a TV da sala de espera). */
export const tpc = {
  titulo: 'Painel de chamada',
  tituloTv: 'Emergência — chamadas',
  chamadaAtual: 'Chamando agora',
  semChamadas: 'Nenhuma chamada ainda. Aguarde ser chamado pelo número da sua senha.',
  anteriores: 'Chamadas anteriores',
  numero: 'Senha',
  sala: 'Dirija-se a',
  hora: 'Hora',
  esperaTitulo: 'Tempo médio de espera',
  esperaDica:
    'Da chegada ao atendimento, nas últimas 24 horas. Os casos mais graves são atendidos primeiro.',
  esperaMin: (n: number) =>
    n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')} min`,
  semEspera: 'Sem dados',
  aguardando: (n: number) => (n === 1 ? '1 aguardando' : `${n} aguardando`),
  anuncio: (numero: string, sala: string) => `Senha ${numero}, dirija-se a ${sala}.`,
  atualizadoEm: (hora: string) => `Atualizado às ${hora}`,
  semConexao: 'Sem conexão com o servidor. Tentando de novo…',
  telaCheia: 'Tela cheia',
  ativarSom: 'Ativar o som das chamadas',
  somAtivo: 'Som ligado',
  ativarSomDica: 'O navegador só toca som depois de um clique na tela.',

  // ─────────── acesso da TV (token de dispositivo) ───────────
  semToken:
    'Esta TV ainda não foi ligada a um painel. Em Configurações › Painéis de chamada, crie um painel e abra o link dele nesta TV.',
  tokenInvalido:
    'O link deste painel não vale mais (foi revogado ou está errado). Peça um novo ao administrador.',
  ligando: 'Ligando o painel…',

  // ─────────── chamar (E3) ───────────
  salaCampo: 'Sala ou consultório',
  salaDica: 'Aparece na TV da sala de espera, com o número do atendimento (sem o nome).',
  chamadoNaSala: (numero: string, sala: string) => `${numero} chamado para ${sala}.`,

  // ─────────── Configurações › Painéis de chamada ───────────
  aba: 'Painéis de chamada',
  descricao:
    'Cada TV da sala de espera usa um link próprio, sem login de pessoa. A TV mostra só o número do atendimento e a sala, nunca o nome.',
  novo: 'Novo painel',
  nomeCampo: 'Nome do painel',
  nomeDica: 'Ex.: TV da recepção da emergência.',
  criar: 'Criar painel',
  criado: (nome: string) => `Painel "${nome}" criado.`,
  linkTitulo: 'Link do painel',
  linkTexto:
    'Abra este link no navegador da TV. Ele só aparece agora: guarde-o com cuidado (quem tiver o link vê o painel).',
  copiar: 'Copiar o link',
  copiado: 'Link copiado.',
  colunas: { nome: 'Nome', criado: 'Criado', ativado: 'Ligado na TV', situacao: 'Situação' },
  ativo: 'Ativo',
  revogado: 'Revogado',
  nunca: 'Ainda não',
  revogar: 'Revogar',
  revogarTitulo: (nome: string) => `Revogar o painel "${nome}"?`,
  revogarTexto: 'A TV deixa de mostrar as chamadas na hora. Para ligar de novo, crie outro painel.',
  revogadoAviso: (nome: string) => `Painel "${nome}" revogado.`,
  vazio: 'Nenhum painel ainda.',
  naoEncontrado: 'Painel não encontrado.',
  soModoApi:
    'No modo de demonstração no navegador, o painel abre direto em /painel-chamada, sem link.',
  abrir: 'Abrir o painel',
} as const;
