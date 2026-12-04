/**
 * Fase 32 (BL-13.4) — A falha da união (`ErroUniao`) vira o erro que as telas e a API já tratam.
 * Os dois modos usam esta conversão; o código de cada conflito segue o das regras de origem
 * (E-14 para a internação ativa).
 */
import { ErroConcorrencia, ErroConflito, ErroNaoEncontrado, type CodigoConflito } from '../erros';
import { t } from '../i18n/pt-BR';
import { tdoc } from '../i18n/pt-BR/documentos';
import { ErroUniao, type ConflitoUniao } from './uniao';

const CODIGO: Record<ConflitoUniao['tipo'], CodigoConflito> = {
  internacao_ativa: 'paciente_internado',
  atendimento_aberto: 'paciente_em_atendimento',
  solicitacao_aberta: 'transicao_invalida',
  consultas_sobrepostas: 'paciente_ocupado',
};

/** Converte; qualquer outro erro passa como veio. */
export function erroDaUniao(erro: unknown): unknown {
  if (!(erro instanceof ErroUniao)) return erro;
  const f = erro.falha;
  switch (f.tipo) {
    case 'nao_encontrado':
      return new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
    case 'versao':
      return new ErroConcorrencia();
    case 'mesmo_cadastro':
      return new ErroConflito('transicao_invalida', tdoc.uniao.erros.mesmo);
    case 'ja_unido':
      return new ErroConflito('paciente_inativo', tdoc.uniao.erros.jaUnido);
    case 'conflitos': {
      const primeiro = f.conflitos[0]!;
      return new ErroConflito(CODIGO[primeiro.tipo], tdoc.uniao.conflito[primeiro.tipo], {
        detalhes: { conflitos: f.conflitos },
      });
    }
  }
}
