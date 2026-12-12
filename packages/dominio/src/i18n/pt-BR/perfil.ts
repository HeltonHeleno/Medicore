/**
 * Fase 39 (BL-51) — Textos de "Meu perfil": dados, senha, segundo fator, sessões e preferências.
 * Fora do pacote inicial (a página é carregada sob demanda), exceto o que a sessão usa.
 */
import type { Densidade, PaginaInicial, TemaPreferido } from '../../config/preferencias';

export const tpf = {
  titulo: 'Meu perfil',
  descricao: 'Seus dados, a segurança da conta e as preferências de uso.',
  semLogin:
    'Sem login (modo navegador), só as preferências deste navegador ficam aqui. Dados, senha, segundo fator e sessões existem com a conta de cada pessoa.',
  carregando: 'Carregando o perfil…',
  falha: 'Não foi possível carregar o perfil.',
  demonstracao:
    'Conta de demonstração: não tem senha nem segundo fator para trocar. As preferências e os dados valem para todos que usam esta conta.',

  dados: {
    titulo: 'Dados',
    nome: 'Nome no cadastro',
    nomeAjuda: 'Só o Administrador muda.',
    nomeExibicao: 'Nome de exibição',
    nomeExibicaoAjuda:
      'Como você aparece no cabeçalho e nos registros novos. Em branco, vale o nome do cadastro.',
    email: 'E-mail',
    emailAjuda: 'É o seu login: só o Administrador muda.',
    telefone: 'Telefone',
    perfis: 'Perfis',
    salvar: 'Salvar dados',
    salvo: 'Dados salvos.',
  },

  foto: {
    titulo: 'Foto',
    escolher: 'Escolher foto',
    trocar: 'Trocar foto',
    remover: 'Remover foto',
    ajuda: 'JPG, PNG ou WebP, até 1 MB. A foto é recortada em quadrado.',
    semFoto: 'Sem foto: o cabeçalho mostra as iniciais.',
    alt: (nome: string) => `Foto de ${nome}`,
    salva: 'Foto atualizada.',
    removida: 'Foto removida.',
    grande: 'A foto passa de 1 MB. Escolha uma menor.',
    tipo: 'Use uma imagem JPG, PNG ou WebP.',
    ilegivel: 'Não foi possível ler esta imagem.',
    invalida: 'Foto inválida.',
  },

  senha: {
    titulo: 'Trocar a senha',
    descricao: 'Ao trocar, as suas outras sessões são encerradas; esta continua aberta.',
    atual: 'Senha atual',
    salvar: 'Trocar a senha',
    salva: (n: number) =>
      n === 0
        ? 'Senha trocada.'
        : n === 1
          ? 'Senha trocada. 1 outra sessão foi encerrada.'
          : `Senha trocada. ${n} outras sessões foram encerradas.`,
    incorreta: 'A senha atual não confere.',
    igual: 'A senha nova precisa ser diferente da atual.',
  },

  mfa: {
    titulo: 'Segundo fator (MFA)',
    ativo: 'Ativo: além da senha, a entrada pede o código do aplicativo autenticador.',
    inativo: 'Desligado: a entrada pede só a senha.',
    exigido: 'O seu perfil exige o segundo fator (Administrador e Gestão).',
    codigosRestantes: (n: number) =>
      n === 1
        ? '1 código de recuperação ainda não usado.'
        : `${n} códigos de recuperação ainda não usados.`,
    ativar: 'Ativar o segundo fator',
    trocar: 'Trocar o aplicativo',
    novosCodigos: 'Gerar novos códigos',
    desligar: 'Desligar o segundo fator',
    senhaParaContinuar: 'Confirme a sua senha para continuar.',
    continuar: 'Continuar',
    passo1:
      'Leia o QR code no aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password…).',
    chaveManual: 'Ou digite a chave:',
    codigo: 'Código de 6 dígitos do aplicativo',
    confirmar: 'Confirmar',
    cancelar: 'Cancelar',
    ligado: 'Segundo fator ativo.',
    trocado: 'Aplicativo trocado: o anterior deixou de valer.',
    desligado: 'Segundo fator desligado.',
    incorreto: 'Código incorreto. Confira o relógio do celular e tente de novo.',
    semPendente: 'Comece de novo: a configuração expirou.',
    naoPodeDesligar: 'O seu perfil exige o segundo fator.',
    confirmarDesligarTitulo: 'Desligar o segundo fator?',
    confirmarDesligarTexto:
      'A entrada vai pedir só a senha, e os códigos de recuperação deixam de valer.',
    codigosTitulo: 'Guarde os códigos de recuperação',
    codigosTexto:
      'Cada código vale uma vez, se você perder o celular. Eles não aparecem de novo; os anteriores deixaram de valer.',
    copiar: 'Copiar os códigos',
    copiados: 'Códigos copiados.',
    guardei: 'Já guardei',
  },

  sessoes: {
    titulo: 'Sessões abertas',
    descricao: 'Onde a sua conta está aberta. Encerre a que você não reconhecer e troque a senha.',
    colunas: { dispositivo: 'Dispositivo', criada: 'Entrada', uso: 'Último uso' },
    atual: 'Este navegador',
    encerrar: 'Encerrar',
    encerrarDe: (d: string) => `Encerrar a sessão de ${d}`,
    encerrarOutras: 'Encerrar as outras',
    encerrada: 'Sessão encerrada.',
    encerradas: (n: number) => (n === 1 ? '1 sessão encerrada.' : `${n} sessões encerradas.`),
    nenhumaOutra: 'Nenhuma outra sessão aberta.',
    naoEncontrada: 'Esta sessão já não está aberta.',
  },

  dispositivo: {
    navegador: 'Navegador',
    sistemaDesconhecido: 'sistema desconhecido',
    em: (navegador: string, sistema: string) => `${navegador} no ${sistema}`,
  },

  preferencias: {
    titulo: 'Preferências de uso',
    descricao: 'Valem em qualquer navegador em que você entrar.',
    descricaoLocal: 'Valem neste navegador.',
    tema: 'Tema',
    temas: { sistema: 'Igual ao do sistema', claro: 'Claro', escuro: 'Escuro' } satisfies Record<
      TemaPreferido,
      string
    >,
    paginaInicial: 'Página inicial',
    paginaInicialAjuda: 'A página que abre depois de entrar.',
    paginas: {
      '/': 'Painel',
      '/pacientes': 'Pacientes',
      '/medicos': 'Médicos',
      '/consultas': 'Consultas',
      '/leitos': 'Gestão de leitos',
      '/emergencia': 'Emergência',
      '/farmacia': 'Farmácia',
      '/relatorios': 'Relatórios',
      '/notificacoes': 'Notificações',
    } satisfies Record<PaginaInicial, string>,
    densidade: 'Densidade das tabelas',
    densidades: { confortavel: 'Confortável', compacta: 'Compacta' } satisfies Record<
      Densidade,
      string
    >,
    idioma: 'Idioma',
    idiomaAjuda: 'Outros idiomas chegam numa próxima versão.',
    idiomas: { 'pt-BR': 'Português (Brasil)' },
    somAlertas: 'Tocar um aviso sonoro com paciente vermelho na fila e pedido de leito novo',
    somAlertasAjuda: 'Toca onde o MediCore estiver aberto. O sino continua anunciando por escrito.',
    salvar: 'Salvar preferências de uso',
    salvas: 'Preferências salvas.',
  },
};
