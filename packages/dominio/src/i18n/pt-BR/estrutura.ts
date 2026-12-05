/**
 * Fase 34 (BL-30, D39) — Textos da estrutura hospitalar: a tela, os diálogos, os erros e as
 * atividades. Importado só pela página da estrutura e pelos serviços dela, para não entrar no
 * pacote inicial (`npm run pacote:medir`).
 */
import type { TipoSetor } from '../../types';

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export const tes = {
  titulo: 'Estrutura hospitalar',
  breadcrumb: 'Estrutura',
  descricao:
    'Setores, quartos e leitos. Nada é excluído: o que sai de uso é desativado e continua no histórico.',
  link: 'Estrutura',
  mostrarDesativados: 'Mostrar desativados',
  novoSetor: 'Novo setor',
  novoQuarto: 'Novo quarto',
  semSetores: 'Nenhum setor cadastrado.',
  semLeitos: 'Nenhum leito neste setor.',
  legendaLeitos: (setor: string) => `Leitos de ${setor}`,
  tipos: {
    internacao: 'Internação',
    observacao: 'Observação (emergência)',
  } satisfies Record<TipoSetor, string>,
  resumoSetor: (tipo: string, ativos: number, ordem: number) =>
    `${tipo} · ${plural(ativos, '1 leito ativo', `${ativos} leitos ativos`)} · ${ordem}º no mapa`,
  desativadoEm: (data: string, motivo: string) => `Desativado em ${data}: ${motivo}`,
  selo: { desativado: 'Desativado', usado: 'Código em uso' },
  colunas: {
    codigo: 'Código',
    quarto: 'Quarto',
    perfil: 'Perfil',
    isolamento: 'Isolamento',
    situacao: 'Situação',
    acoes: 'Ações',
  },
  sim: 'Sim',
  nao: 'Não',
  acoes: {
    editarSetor: (nome: string) => `Editar setor ${nome}`,
    desativarSetor: (nome: string) => `Desativar setor ${nome}`,
    reativarSetor: (nome: string) => `Reativar setor ${nome}`,
    novoQuarto: (nome: string) => `Novo quarto em ${nome}`,
    editarLeito: (codigo: string) => `Editar leito ${codigo}`,
    desativarLeito: (codigo: string) => `Desativar leito ${codigo}`,
    reativarLeito: (codigo: string) => `Reativar leito ${codigo}`,
    editar: 'Editar',
    desativar: 'Desativar',
    reativar: 'Reativar',
  },
  campos: {
    nome: 'Nome',
    tipo: 'Tipo',
    ordem: 'Ordem no mapa',
    ordemDica: '1 é o primeiro setor do mapa.',
    departamento: 'Departamento dos médicos',
    departamentoDica: 'Os médicos dele aparecem primeiro ao escolher o responsável na internação.',
    semDepartamento: 'Nenhum (Clínica geral)',
    quarto: 'Quarto',
    quartoDica: 'Deixe em branco para leitos sem quarto.',
    quantidade: 'Quantidade de leitos',
    prefixo: 'Prefixo dos códigos',
    codigos: 'Códigos dos leitos',
    codigosDica: 'Gerados pelo prefixo e pelo quarto; podem ser editados.',
    codigo: (n: number) => `Código do leito ${n}`,
    codigoLeito: 'Código',
    codigoBloqueado: 'O código não muda depois que o leito foi usado (R-ES1).',
    perfil: 'Perfil',
    isolamento: 'Leito com isolamento',
    motivo: 'Motivo',
  },
  dialogos: {
    novoSetor: 'Novo setor',
    editarSetor: (nome: string) => `Editar setor ${nome}`,
    novoQuarto: (setor: string) => `Novo quarto em ${setor}`,
    editarLeito: (codigo: string) => `Editar leito ${codigo}`,
    desativarSetor: (nome: string) => `Desativar o setor ${nome}?`,
    desativarSetorTexto:
      'O setor sai do mapa e das listas. Ele só pode ser desativado sem leitos ativos.',
    desativarLeito: (codigo: string) => `Desativar o leito ${codigo}?`,
    desativarLeitoTexto:
      'O leito sai do mapa, da escolha de leitos e da ocupação. O histórico continua.',
    reativarSetor: (nome: string) => `Reativar o setor ${nome}?`,
    reativarLeito: (codigo: string) => `Reativar o leito ${codigo}?`,
    reativarLeitoTexto: 'O leito volta ao mapa como livre.',
    reativarSetorTexto:
      'O setor volta ao mapa. Os leitos dele continuam desativados até serem reativados.',
    salvar: 'Salvar',
    criarSetor: 'Criar setor',
    criarLeitos: (n: number) => plural(n, 'Criar 1 leito', `Criar ${n} leitos`),
  },
  avisos: {
    setorCriado: (nome: string) => `Setor ${nome} criado.`,
    setorSalvo: (nome: string) => `Setor ${nome} salvo.`,
    setorDesativado: (nome: string) => `Setor ${nome} desativado.`,
    setorReativado: (nome: string) => `Setor ${nome} reativado.`,
    leitosCriados: (n: number, setor: string) =>
      plural(n, `1 leito criado em ${setor}.`, `${n} leitos criados em ${setor}.`),
    leitoSalvo: (codigo: string) => `Leito ${codigo} salvo.`,
    leitoDesativado: (codigo: string) => `Leito ${codigo} desativado.`,
    leitoReativado: (codigo: string) => `Leito ${codigo} reativado.`,
  },
  erros: {
    nomeRepetido: 'Já existe um setor com este nome.',
    codigoRepetido: 'Já existe um leito com este código.',
    codigoRepetidoNaLista: 'Este código aparece mais de uma vez.',
    codigoFormato: 'Use de 2 a 20 letras maiúsculas, números ou hífen (ex.: ENF-305A).',
    codigoEmUso: 'O código deste leito já foi usado e não pode mudar (R-ES1).',
    leitoEmUso: 'Só é possível desativar um leito livre ou bloqueado. Libere o leito antes (E-16).',
    setorComLeitos: (n: number) =>
      plural(
        n,
        'O setor tem 1 leito ativo. Desative-o antes de desativar o setor.',
        `O setor tem ${n} leitos ativos. Desative-os antes de desativar o setor.`,
      ),
    setorDesativado: 'O setor está desativado. Reative o setor primeiro.',
    jaDesativado: 'Já está desativado.',
    naoDesativado: 'Não está desativado.',
    naoEncontrado: 'Setor ou leito não encontrado.',
    tipoComLeitos: 'O tipo do setor não muda enquanto ele tiver leitos.',
  },
  atividades: {
    setorCriado: (nome: string) => `Setor ${nome} criado`,
    setorDesativado: (nome: string) => `Setor ${nome} desativado`,
    setorReativado: (nome: string) => `Setor ${nome} reativado`,
    leitosCriados: (n: number, setor: string) =>
      plural(n, `1 leito criado em ${setor}`, `${n} leitos criados em ${setor}`),
    leitoDesativado: (codigo: string, motivo: string) => `Leito ${codigo} desativado: ${motivo}`,
    leitoReativado: (codigo: string) => `Leito ${codigo} reativado`,
  },
};
