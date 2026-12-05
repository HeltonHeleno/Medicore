/**
 * Fase 34 — A falha das operações da estrutura vira o erro que as telas e a API já tratam.
 */
import { ErroConflito } from '../erros';
import { tes } from '../i18n/pt-BR/estrutura';
import { ErroEstrutura } from './estrutura';

export function erroDaEstrutura(erro: unknown): unknown {
  if (!(erro instanceof ErroEstrutura)) return erro;
  const campo = erro.campo ? { campo: erro.campo } : {};
  switch (erro.falha) {
    case 'nome_repetido':
      return new ErroConflito('setor_duplicado', tes.erros.nomeRepetido, campo);
    case 'codigo_repetido':
      return new ErroConflito('leito_duplicado', tes.erros.codigoRepetido, campo);
    case 'codigo_em_uso':
      return new ErroConflito('transicao_invalida', tes.erros.codigoEmUso, campo);
    case 'leito_em_uso':
      return new ErroConflito('leito_em_uso', tes.erros.leitoEmUso);
    case 'setor_com_leitos':
      return new ErroConflito('transicao_invalida', tes.erros.setorComLeitos(erro.quantidade ?? 0));
    case 'setor_desativado':
      return new ErroConflito('transicao_invalida', tes.erros.setorDesativado);
    case 'tipo_com_leitos':
      return new ErroConflito('transicao_invalida', tes.erros.tipoComLeitos, { campo: 'tipo' });
    case 'ja_desativado':
      return new ErroConflito('transicao_invalida', tes.erros.jaDesativado);
    case 'nao_desativado':
      return new ErroConflito('transicao_invalida', tes.erros.naoDesativado);
  }
}
