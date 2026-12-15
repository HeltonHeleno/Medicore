import { z } from 'zod';
import { tlb } from '../i18n/pt-BR/lembretes';
import { CANAIS_LEMBRETE } from '../types/lembrete';
import { t } from '../i18n/pt-BR';
import {
  MOTIVOS_SEM_DOCUMENTO,
  TIPOS_DOCUMENTO,
  TIPOS_IDENTIFICACAO,
  type TipoIdentificacao,
  type DocumentoPaciente,
  type SemDocumento,
} from '../types/paciente';
import { dataValida, hojeNoFuso, idade } from '../utils/datas';
import { normalizarNumeroDocumento, numeroDocumentoValido } from '../utils/documentos';
import { CAMPOS_UNIAO } from '../utils/uniao';
import { somenteDigitos } from '../utils/validacao';
import {
  cep,
  cpf,
  dataIso,
  emailOpcional,
  opcional,
  telefone,
  textoObrigatorio,
  textoOpcional,
  uf,
} from './comuns';

const v = t.validacao;

export const SEXOS = ['feminino', 'masculino', 'outro', 'nao_informado'] as const;
export const TIPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const endereco = z.object({
  cep,
  logradouro: textoObrigatorio(2, 120),
  numero: textoObrigatorio(1, 10),
  complemento: textoOpcional(60),
  bairro: textoObrigatorio(2, 80),
  cidade: textoObrigatorio(2, 80),
  uf,
});

const convenio = z.discriminatedUnion(
  'tipo',
  [
    z.object({ tipo: z.literal('particular') }),
    z.object({
      tipo: z.literal('convenio'),
      nome: textoObrigatorio(2, 80),
      carteirinha: textoObrigatorio(3, 30),
      validade: opcional(dataIso),
      /** Fase 45 (BL-14.2): operadora e plano cadastrados (o serviço confere, R-CV3). */
      operadoraId: z
        .string()
        .optional()
        .transform((x) => x || undefined),
      planoId: z
        .string()
        .optional()
        .transform((x) => x || undefined),
    }),
  ],
  { error: v.selecione },
);

const responsavel = z.object({
  nome: textoObrigatorio(3, 120),
  // Fase 32: a mãe de um recém-nascido pode não ter CPF.
  cpf: opcional(cpf),
  parentesco: textoObrigatorio(2, 40),
  telefone,
});

const contatoEmergencia = z.object({
  nome: textoObrigatorio(3, 120),
  telefone,
  parentesco: textoObrigatorio(2, 40),
});

/**
 * O tipo escolhido. Sem o campo, vale o que os dados já trazem: os dados validados (sem
 * `identificacao`, com `documento.tipo` ou `semDocumento`) passam de novo pelo esquema no
 * serviço e na API e precisam dar o mesmo resultado; sem nada disso, é o CPF.
 */
function tipoDe(d: {
  identificacao?: TipoIdentificacao;
  documento?: { tipo?: (typeof TIPOS_DOCUMENTO)[number] };
  semDocumento?: { motivo?: string };
}): TipoIdentificacao {
  if (d.identificacao) return d.identificacao;
  if (d.documento?.tipo) return d.documento.tipo;
  if (d.semDocumento?.motivo) return 'sem_documento';
  return 'cpf';
}

/** Texto livre que chega do formulário (validado no `superRefine`, conforme o tipo). */
const textoCru = z.string().optional();
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Esquema do formulário de paciente (cadastro e edição).
 * Regras condicionais: responsável se menor de 18 (R-P5); CPF do responsável ≠ do paciente.
 * Fase 32 (D37): `identificacao` escolhe o documento principal (CPF é o padrão, e quem
 * não envia o campo continua no CPF). Só o documento do tipo escolhido é validado e
 * gravado; o que sobrou de outro tipo no formulário é descartado.
 */
export const esquemaPaciente = z
  .object({
    nome: textoObrigatorio(3, 120).refine((n) => n.split(' ').length >= 2, v.nomeCompleto),
    nomeSocial: textoOpcional(120),
    identificacao: z.enum(TIPOS_IDENTIFICACAO, { error: v.selecione }).optional(),
    cpf: textoCru,
    // `tipo` só vem quando os dados já validados passam de novo pelo esquema (serviço, API).
    documento: z
      .object({ tipo: z.enum(TIPOS_DOCUMENTO).optional(), numero: textoCru, paisEmissor: textoCru })
      .optional(),
    semDocumento: z
      .object({
        motivo: z.union([z.enum(MOTIVOS_SEM_DOCUMENTO), z.literal('')]).optional(),
        descricao: textoCru,
        idadeEstimada: z.boolean().optional(),
        horaNascimento: textoCru,
      })
      .optional(),
    dataNascimento: dataIso,
    sexo: z.enum(SEXOS, { error: v.selecione }),
    // Fase 32: obrigatório, exceto para quem está sem documento (não identificado, RN).
    telefone: opcional(telefone),
    email: emailOpcional,
    endereco: opcional(endereco),
    convenio,
    responsavel: opcional(responsavel),
    tipoSanguineo: opcional(z.enum(TIPOS_SANGUINEOS)),
    contatoEmergencia: opcional(contatoEmergencia),
    observacoes: textoOpcional(1000),
    consentimentoLgpd: z.literal(true, { error: v.consentimento }),
    /** Fase 46 (BL-15.1, R-LB1): canais aceitos para os lembretes (vazio = não aceita). */
    contatoLembretes: z.array(z.enum(CANAIS_LEMBRETE)).optional(),
  })
  .superRefine(
    (d, ctx) => {
      // Roda mesmo com outros campos inválidos (`when`), para o aviso do responsável
      // aparecer já na primeira tentativa de salvar; por isso confere a data antes.
      if (typeof d.dataNascimento === 'string' && dataValida(d.dataNascimento)) {
        const hoje = hojeNoFuso();
        if (d.dataNascimento > hoje) {
          ctx.addIssue({ code: 'custom', message: v.dataFutura, path: ['dataNascimento'] });
          return;
        }
        if (idade(d.dataNascimento, hoje) > 130) {
          ctx.addIssue({ code: 'custom', message: v.idadeMaxima, path: ['dataNascimento'] });
        }
        if (idade(d.dataNascimento, hoje) < 18 && !d.responsavel) {
          ctx.addIssue({
            code: 'custom',
            message: v.responsavelObrigatorio,
            path: ['responsavel'],
          });
        }
      }
      const tipo = tipoDe(d);
      const erro = (message: string, ...path: string[]) =>
        ctx.addIssue({ code: 'custom', message, path });
      if (tipo === 'cpf') {
        const n = somenteDigitos(d.cpf ?? '');
        if (!n) erro(v.obrigatorio, 'cpf');
        else if (!numeroDocumentoValido('cpf', n)) erro(v.cpfInvalido, 'cpf');
      } else if (tipo === 'sem_documento') {
        const s = d.semDocumento;
        if (!s?.motivo) erro(v.selecione, 'semDocumento', 'motivo');
        else if (s.motivo === 'outro' && !s.descricao?.trim()) {
          erro(v.obrigatorio, 'semDocumento', 'descricao');
        }
        if ((s?.descricao?.trim().length ?? 0) > 500) {
          erro(v.maximo(500), 'semDocumento', 'descricao');
        }
        if (s?.horaNascimento && !HORA.test(s.horaNascimento)) {
          erro(v.horaInvalida, 'semDocumento', 'horaNascimento');
        }
      } else {
        const numero = d.documento?.numero?.trim() ?? '';
        if (!numero) erro(v.obrigatorio, 'documento', 'numero');
        else if (!numeroDocumentoValido(tipo, numero)) {
          erro(v.documentoInvalido[tipo], 'documento', 'numero');
        }
        if (tipo === 'passaporte' && !d.documento?.paisEmissor?.trim()) {
          erro(v.obrigatorio, 'documento', 'paisEmissor');
        }
      }
      if (tipo !== 'sem_documento' && typeof d.telefone !== 'string') {
        erro(v.obrigatorio, 'telefone');
      }
      // R-LB1: só o canal com destino (e-mail para o e-mail; telefone para WhatsApp e SMS).
      const canais = d.contatoLembretes ?? [];
      if (canais.includes('email') && !d.email) erro(tlb.semEmail, 'contatoLembretes');
      if (canais.some((c) => c !== 'email') && typeof d.telefone !== 'string') {
        erro(tlb.semTelefone, 'contatoLembretes');
      }
      const cpfPaciente = tipo === 'cpf' ? somenteDigitos(d.cpf ?? '') : '';
      if (d.responsavel?.cpf && cpfPaciente && d.responsavel.cpf === cpfPaciente) {
        erro(v.responsavelCpfIgual, 'responsavel', 'cpf');
      }
    },
    { when: () => true },
  )
  .transform(({ identificacao, cpf: cpfCru, documento, semDocumento, telefone: tel, ...resto }) => {
    const tipo = tipoDe({ identificacao, documento, semDocumento });
    const limpo = <T extends object>(o: T): T =>
      Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined && x !== '')) as T;
    return {
      ...resto,
      telefone: tel ?? '',
      cpf: tipo === 'cpf' ? somenteDigitos(cpfCru ?? '') : undefined,
      documento:
        tipo !== 'cpf' && tipo !== 'sem_documento'
          ? limpo<DocumentoPaciente>({
              tipo,
              numero: normalizarNumeroDocumento(tipo, documento?.numero ?? ''),
              paisEmissor:
                tipo === 'passaporte'
                  ? documento?.paisEmissor?.trim().replace(/\s+/g, ' ')
                  : undefined,
            })
          : undefined,
      semDocumento:
        tipo === 'sem_documento' && semDocumento?.motivo
          ? limpo<SemDocumento>({
              motivo: semDocumento.motivo,
              descricao: semDocumento.descricao?.trim().replace(/\s+/g, ' ') || undefined,
              idadeEstimada: semDocumento.idadeEstimada || undefined,
              horaNascimento: semDocumento.horaNascimento || undefined,
            })
          : undefined,
    };
  });

/** O que a tela envia (valores crus do formulário). */
export type EntradaPaciente = z.input<typeof esquemaPaciente>;
/** O que sai da validação (normalizado). */
export type DadosPaciente = z.output<typeof esquemaPaciente>;

/** Paciente é menor de idade na data de hoje? Usado pelo formulário para mostrar a seção. */
export const ehMenor = (dataNascimento: string) => idade(dataNascimento) < 18;

// ───────────────────────── Fase 32 (BL-13.2, BL-13.4) ─────────────────────────

/**
 * Recém-nascido cadastrado a partir da mãe: o resto (responsável, telefone, convênio, endereço)
 * vem do cadastro dela. O nome em branco vira "RN de {mãe}".
 */
export const esquemaRecemNascido = z
  .object({
    nome: textoOpcional(120),
    dataNascimento: dataIso,
    horaNascimento: opcional(z.string().regex(HORA, v.horaInvalida)),
    sexo: z.enum(SEXOS, { error: v.selecione }),
    consentimentoLgpd: z.literal(true, { error: v.consentimento }),
  })
  .superRefine(
    (d, ctx) => {
      if (typeof d.dataNascimento === 'string' && d.dataNascimento > hojeNoFuso()) {
        ctx.addIssue({ code: 'custom', message: v.dataFutura, path: ['dataNascimento'] });
      }
      if (d.nome && d.nome.split(' ').length < 2) {
        ctx.addIssue({ code: 'custom', message: v.nomeCompleto, path: ['nome'] });
      }
    },
    { when: () => true },
  );
export type EntradaRecemNascido = z.input<typeof esquemaRecemNascido>;
export type DadosRecemNascido = z.output<typeof esquemaRecemNascido>;

/** União (BL-13.4): o cadastro que sai, as escolhas campo a campo e a versão dele (R-G1). */
export const esquemaUniao = z.object({
  outroId: z.string().min(1),
  versaoOutro: z.number().int().positive(),
  escolhas: z.partialRecord(z.enum(CAMPOS_UNIAO), z.enum(['manter', 'outro'])).optional(),
});
export type EntradaUniao = z.input<typeof esquemaUniao>;
export type DadosUniao = z.output<typeof esquemaUniao>;
