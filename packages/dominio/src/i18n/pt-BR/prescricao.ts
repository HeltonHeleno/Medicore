/** Fase 48 (BL-21, D51) — Textos da prescrição, do aprazamento e da checagem. */
import type {
  MotivoEncerramento,
  MotivoNaoAdministrado,
  SituacaoDose,
  UnidadeDose,
  Via,
} from '../../types/prescricao';

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export const tpr = {
  titulo: 'Prescrição',
  cartao: 'Prescrição médica',
  semPrescricao: 'Nenhuma prescrição ativa para esta internação.',
  prescrever: 'Prescrever',
  renovar: 'Renovar por 24 h',
  assumir: 'Assumir a prescrição',
  assumirTitulo: 'Assumir a prescrição?',
  assumirTexto: (anterior: string) =>
    `Você passa a ser o médico responsável por esta prescrição neste plantão (antes: ${anterior}). A assinatura continua a de quem prescreveu.`,
  assumida: 'Você é o médico responsável por esta prescrição.',
  historico: 'Prescrições anteriores',
  historicoN: (n: number) => `Prescrições anteriores (${n})`,
  nItens: (n: number) => `${n} ${plural(n, 'item', 'itens')}`,
  porDias: (n: number) => `por ${n} ${plural(n, 'dia', 'dias')}`,
  verPaciente: 'Ver o paciente',
  mudou: 'A prescrição mudou enquanto você olhava. A tela foi atualizada; confira e tente de novo.',
  medicoQueAssume: 'Médico que assume',
  alertaVisto: {
    alergia: (termo: string, justificativa: string) =>
      `Alergia (${termo}) — justificativa: ${justificativa}`,
    doseMaxima: (maxima: string, justificativa: string) =>
      `Acima da dose máxima (${maxima}) — justificativa: ${justificativa}`,
    controlado: (lista: string) => `Controlado (lista ${lista})`,
  },
  verItens: 'Ver os itens',

  situacoes: {
    ativa: 'Ativa',
    vencida: 'Vencida',
    encerrada: 'Encerrada',
    substituida: 'Renovada',
  },
  validaAte: (quando: string) => `Válida até ${quando}`,
  vencidaEm: (quando: string) => `Venceu em ${quando} — renove para continuar`,
  assinadaPor: (nome: string, quando: string) => `Assinada por ${nome} em ${quando}`,
  responsavel: (nome: string) => `Médico do plantão: ${nome}`,
  encerradaPor: {
    alta: 'Encerrada na alta',
    obito: 'Encerrada no óbito',
    transferencia_externa: 'Encerrada na transferência',
    renovada: 'Substituída pela renovação',
  } satisfies Record<MotivoEncerramento | 'renovada', string>,

  // ─────────── itens ───────────
  item: (n: number) => `Item ${n}`,
  adicionarItem: 'Adicionar item',
  removerItem: (n: number) => `Remover o item ${n}`,
  campos: {
    medicamento: 'Medicamento',
    dose: 'Dose',
    unidade: 'Unidade',
    via: 'Via',
    frequencia: 'Frequência',
    condicao: 'Condição ("se necessário")',
    duracao: 'Duração (dias)',
    observacao: 'Observação',
  },
  frequencias: {
    unica: 'Dose única',
    se_necessario: 'Se necessário',
    intervalo: (h: number) => `A cada ${h} h`,
  },
  frequenciaCurta: (f: { tipo: string; horas?: number }) =>
    f.tipo === 'intervalo'
      ? `${f.horas}/${f.horas} h`
      : f.tipo === 'unica'
        ? 'dose única'
        : 'se necessário',
  vias: {
    oral: 'Oral',
    sublingual: 'Sublingual',
    intravenosa: 'Intravenosa',
    intramuscular: 'Intramuscular',
    subcutanea: 'Subcutânea',
    inalatoria: 'Inalatória',
    topica: 'Tópica',
    retal: 'Retal',
    sonda: 'Por sonda',
  } satisfies Record<Via, string>,
  unidades: {
    mg: 'mg',
    g: 'g',
    mcg: 'mcg',
    mL: 'mL',
    UI: 'UI',
    gota: 'gota(s)',
    comprimido: 'comprimido(s)',
    capsula: 'cápsula(s)',
    ampola: 'ampola(s)',
    frasco: 'frasco(s)',
    aplicacao: 'aplicação(ões)',
  } satisfies Record<UnidadeDose, string>,
  /** "500 mg · oral · 8/8 h" */
  posologia: (dose: string, unidade: UnidadeDose, via: Via, freq: string) =>
    `${dose} ${tpr.unidades[unidade]} · ${tpr.vias[via].toLowerCase()} · ${freq}`,
  suspenso: (motivo: string) => `Suspenso: ${motivo}`,
  suspender: 'Suspender',
  suspenderTitulo: (medicamento: string) => `Suspender ${medicamento}?`,
  suspenderMotivo: 'Motivo da suspensão',
  itemSuspenso: (medicamento: string) => `${medicamento} suspenso.`,

  // ─────────── dose máxima no cadastro do medicamento (farmácia) ───────────
  doseMaxima: {
    valor: 'Dose máxima por administração',
    unidade: 'Unidade da dose máxima',
    dica: 'Opcional. Acima dela, a prescrição pede justificativa. A farmácia confere na bula.',
  },

  // ─────────── alertas ao prescrever ───────────
  alertaAlergia: (termo: string) => `Alergia registrada: ${termo}. Justifique para prescrever.`,
  alertaDoseMaxima: (maxima: string) =>
    `Dose acima da máxima cadastrada (${maxima}). Justifique para prescrever.`,
  alertaControlado: (lista: string) =>
    `Medicamento controlado (lista ${lista}): a dispensação segue as regras de controlado.`,
  justificativa: 'Justificativa',

  // ─────────── assinar (D51) ───────────
  assinarTitulo: 'Assinar a prescrição',
  assinarTexto: (n: number) =>
    `${n} ${plural(n, 'item', 'itens')}. Depois de assinada, a prescrição não muda: só a suspensão de um item ou a renovação. Vale por 24 h.`,
  senha: 'Sua senha',
  codigoMfa: 'Código do aplicativo autenticador',
  codigoDica: 'Se você usa o segundo fator (MFA).',
  assinandoComo: (nome: string) => `Assinando como ${nome}.`,
  medicoQueAssina: 'Médico que assina',
  confirmarSemLogin:
    'Confirmo que sou o médico responsável (modo de demonstração, sem login: não há senha para conferir).',
  confirmarDemonstracao:
    'Confirmo que sou o médico responsável (conta de demonstração: não há senha para conferir).',
  assinar: 'Assinar',
  assinada: (n: number) =>
    `Prescrição assinada: ${n} ${plural(n, 'item', 'itens')}, válida por 24 h.`,
  renovada: 'Prescrição renovada por mais 24 h.',

  // ─────────── aprazamento (BL-21.2, A21) ───────────
  aprazar: 'Aprazar',
  aprazarTitulo: (medicamento: string) => `Aprazar ${medicamento}`,
  inicio: 'Primeiro horário',
  inicioDica: 'Os seguintes seguem a frequência até o fim da validade.',
  aprazado: (n: number) => `Aprazado: ${n} ${plural(n, 'horário', 'horários')}.`,
  horarios: 'Horários',
  aAprazar: 'A aprazar',
  ajustar: 'Ajustar horário',
  ajustarTitulo: 'Ajustar o horário',
  novoHorario: 'Novo horário',
  motivoAjuste: 'Motivo do ajuste',
  ajustado: 'Horário ajustado.',

  // ─────────── checagem (BL-21.3) ───────────
  planoTitulo: 'Plano de cuidados',
  planoDescricao:
    'As doses do plantão por leito. Cada dose é checada como administrada, não administrada ou adiada.',
  plantoes: { diurno: 'Plantão diurno', noturno: 'Plantão noturno' },
  plantao: (nome: string, inicio: string, fim: string) => `${nome} · ${inicio} às ${fim}`,
  setor: 'Setor',
  todosSetores: 'Todos os setores',
  semDoses: 'Nenhuma dose neste plantão.',
  dosesDoPlantao: 'Doses do plantão',
  /** Rótulo acessível do botão: a ação, o medicamento e o leito. */
  rotuloAcao: (acao: string, medicamento: string, leito: string) =>
    `${acao}: ${medicamento}, leito ${leito}`,
  colunas: {
    horario: 'Horário',
    leito: 'Leito',
    paciente: 'Paciente',
    medicamento: 'Medicamento',
    situacao: 'Situação',
  },
  situacoesDose: {
    pendente: 'Pendente',
    administrado: 'Administrado',
    nao_administrado: 'Não administrado',
    adiado: 'Adiado',
  } satisfies Record<'pendente' | SituacaoDose, string>,
  atrasada: (min: number) => `Atrasada ${min} min`,
  adiadaPara: (hora: string) => `Adiada para ${hora}`,
  administrar: 'Administrado',
  naoAdministrar: 'Não administrado',
  adiar: 'Adiar',
  checarTitulo: (medicamento: string, horario: string) => `${medicamento} — ${horario}`,
  horaReal: 'Hora da administração',
  motivo: 'Motivo',
  detalhe: 'Detalhe',
  motivos: {
    recusa: 'Recusa do paciente',
    jejum: 'Jejum',
    ausencia: 'Paciente ausente do leito',
    outro: 'Outro',
  } satisfies Record<MotivoNaoAdministrado, string>,
  adiarPara: 'Adiar para',
  adiarDica: (quando: string) => `Depois de ${quando} e dentro da validade da prescrição.`,
  registrar: 'Registrar',
  registrado: (situacao: string) => `Dose registrada: ${situacao.toLowerCase()}.`,
  seNecessarioTitulo: 'Se necessário',
  registrarAgora: 'Registrar administração',
  ultimaVez: (hora: string) => `Última: ${hora}`,
  condicao: (c: string) => `Quando: ${c}`,

  // ─────────── dispensar (BL-21.4) ───────────
  dispensar: 'Dispensar pela prescrição',
  dispensandoPela: (medico: string, validaAte: string) =>
    `Pela prescrição de ${medico}, válida até ${validaAte}.`,
  sugestao24h: 'Quantidade sugerida para as próximas 24 h (confira com a dose de cada unidade).',
  foraDaPrescricao: 'Fora da prescrição: justifique.',
  justificativaFora: 'Justificativa (fora da prescrição)',

  // ─────────── atraso (A12) ───────────
  notificacaoAtraso: (leito: string, min: number) => `Dose atrasada (${min} min) — leito ${leito}`,

  // ─────────── regras (erros) ───────────
  regras: {
    jaTemAtiva: 'Esta internação já tem uma prescrição ativa. Renove ou suspenda os itens.',
    internacaoInativa: 'A prescrição é só para internação ativa.',
    naoAtiva: 'A prescrição não está ativa (vencida, encerrada ou renovada).',
    naoRenovavel: 'Só a última prescrição da internação pode ser renovada.',
    itemSuspenso: 'Este item está suspenso.',
    itemNaoEncontrado: 'Item não encontrado na prescrição.',
    jaAprazado: 'Este item já foi aprazado. Ajuste um horário, se precisar.',
    semAprazamento: 'Este item ainda não foi aprazado.',
    seNecessarioSemHorario: 'Item "se necessário" não tem horários.',
    horarioInexistente: 'Este horário não está no aprazamento.',
    doseJaRegistrada: 'Esta dose já foi registrada.',
    inicioForaDaValidade: 'O primeiro horário precisa ficar dentro da validade da prescrição.',
    adiarAntes: 'Adie para depois do horário aprazado e dentro da validade.',
    medicamentoInativo: 'Medicamento inativo ou fora do catálogo.',
    itemRepetido: 'O mesmo medicamento já está na prescrição.',
    alergiaSemJustificativa: 'Alergia registrada: justifique o item.',
    doseMaximaSemJustificativa: 'Dose acima da máxima: justifique o item.',
    naoEncontrada: 'Prescrição não encontrada.',
    jaResponsavel: 'Você já é o médico responsável.',
    horarioRepetido: 'Já existe uma dose neste horário.',
    foraDaPrescricaoSemJustificativa: 'Medicamento fora da prescrição: justifique.',
    prescricaoDeOutroPaciente: 'A prescrição é de outro paciente.',
    soMedicoVinculado: 'Só um usuário com o cadastro de médico vinculado pode prescrever.',
    senhaIncorreta: 'Senha incorreta.',
    codigoIncorreto: 'Código do autenticador incorreto.',
  },

  // ─────────── atividades ───────────
  atividades: {
    prescrita: (paciente: string, n: number) =>
      `Prescrição assinada para ${paciente} (${n} ${plural(n, 'item', 'itens')})`,
    renovada: (paciente: string) => `Prescrição de ${paciente} renovada`,
  },
} as const;
