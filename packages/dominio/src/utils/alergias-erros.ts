/**
 * Fase 33 — A falha das operações de alergia vira o erro que as telas e a API já tratam.
 */
import { ErroConflito, ErroNaoEncontrado } from '../erros';
import { tal } from '../i18n/pt-BR/alergias';
import { ErroAlergia } from './alergias';

export function erroDaAlergia(erro: unknown): unknown {
  if (!(erro instanceof ErroAlergia)) return erro;
  switch (erro.falha) {
    case 'alergia_repetida':
      return new ErroConflito('alergia_repetida', tal.erros.repetida, {
        campo: 'substancia.nome',
        ...(erro.existente ? { detalhes: { id: erro.existente } } : {}),
      });
    case 'alergia_nao_encontrada':
      return new ErroNaoEncontrado(tal.erros.naoEncontrada);
    case 'alergia_ja_inativa':
      return new ErroConflito('transicao_invalida', tal.erros.jaInativa);
    case 'com_alergias':
      return new ErroConflito('transicao_invalida', tal.erros.comAlergias);
    case 'nada_a_revisar':
      return new ErroConflito('transicao_invalida', tal.erros.nadaARevisar);
  }
}
