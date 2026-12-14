import type { CanalLembrete } from '@medicore/dominio/types';
import type {
  MotivoSemDocumento,
  Paciente,
  Sexo,
  TipoIdentificacao,
} from '@medicore/dominio/types';
import { identificacaoDe } from '@medicore/dominio/utils/documentos';

/** Forma dos valores no formulário (tudo texto, para os campos serem controlados). */
export interface ValoresPaciente {
  nome: string;
  nomeSocial: string;
  /** Fase 32 (D37): o documento principal. */
  identificacao: TipoIdentificacao;
  cpf: string;
  documento: { numero: string; paisEmissor: string };
  semDocumento: {
    motivo: MotivoSemDocumento | '';
    descricao: string;
    idadeEstimada: boolean;
    horaNascimento: string;
  };
  dataNascimento: string;
  sexo: Sexo | '';
  telefone: string;
  email: string;
  endereco: {
    cep: string;
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    uf: string;
  };
  convenio: {
    tipo: 'particular' | 'convenio';
    nome: string;
    carteirinha: string;
    validade: string;
    /** Fase 45 (BL-14.2): vazio é "Outra (não cadastrada)". */
    operadoraId: string;
    planoId: string;
  };
  responsavel: { nome: string; cpf: string; parentesco: string; telefone: string };
  tipoSanguineo: string;
  contatoEmergencia: { nome: string; telefone: string; parentesco: string };
  observacoes: string;
  consentimentoLgpd: boolean;
  /** Fase 46 (BL-15.1): canais aceitos para os lembretes. */
  contatoLembretes: CanalLembrete[];
}

/** Converte um paciente gravado (ou nada, no cadastro) nos valores do formulário. */
export function valoresDoPaciente(pac?: Paciente): ValoresPaciente {
  const conv = pac?.convenio;
  return {
    nome: pac?.nome ?? '',
    nomeSocial: pac?.nomeSocial ?? '',
    identificacao: pac ? identificacaoDe(pac) : 'cpf',
    cpf: pac?.cpf ?? '',
    documento: {
      numero: pac?.documento?.numero ?? '',
      paisEmissor: pac?.documento?.paisEmissor ?? '',
    },
    semDocumento: {
      motivo: pac?.semDocumento?.motivo ?? '',
      descricao: pac?.semDocumento?.descricao ?? '',
      idadeEstimada: Boolean(pac?.semDocumento?.idadeEstimada),
      horaNascimento: pac?.semDocumento?.horaNascimento ?? '',
    },
    dataNascimento: pac?.dataNascimento ?? '',
    sexo: pac?.sexo ?? '',
    telefone: pac?.telefone ?? '',
    email: pac?.email ?? '',
    endereco: {
      cep: pac?.endereco?.cep ?? '',
      logradouro: pac?.endereco?.logradouro ?? '',
      numero: pac?.endereco?.numero ?? '',
      complemento: pac?.endereco?.complemento ?? '',
      bairro: pac?.endereco?.bairro ?? '',
      cidade: pac?.endereco?.cidade ?? '',
      uf: pac?.endereco?.uf ?? '',
    },
    convenio:
      conv?.tipo === 'convenio'
        ? {
            tipo: 'convenio',
            nome: conv.nome,
            carteirinha: conv.carteirinha,
            validade: conv.validade ?? '',
            operadoraId: conv.operadoraId ?? '',
            planoId: conv.planoId ?? '',
          }
        : {
            tipo: 'particular',
            nome: '',
            carteirinha: '',
            validade: '',
            operadoraId: '',
            planoId: '',
          },
    responsavel: {
      nome: pac?.responsavel?.nome ?? '',
      cpf: pac?.responsavel?.cpf ?? '',
      parentesco: pac?.responsavel?.parentesco ?? '',
      telefone: pac?.responsavel?.telefone ?? '',
    },
    tipoSanguineo: pac?.tipoSanguineo ?? '',
    contatoEmergencia: {
      nome: pac?.contatoEmergencia?.nome ?? '',
      telefone: pac?.contatoEmergencia?.telefone ?? '',
      parentesco: pac?.contatoEmergencia?.parentesco ?? '',
    },
    observacoes: pac?.observacoes ?? '',
    // Fase 32: o não identificado chega sem consentimento; o formulário pede o aceite.
    consentimentoLgpd: Boolean(pac?.consentimentoLgpd),
    contatoLembretes: pac?.consentimentoContato?.canais ?? [],
  };
}
