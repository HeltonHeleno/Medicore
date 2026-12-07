/** Fase 35 — A falha do diagnóstico vira o erro de campo que as telas já mostram (E-01). */
import { ErroValidacao } from '../erros';
import { tcid } from '../i18n/pt-BR/cid10';
import { ErroDiagnostico } from './cid10';

export function erroDoDiagnostico(erro: unknown): unknown {
  if (!(erro instanceof ErroDiagnostico)) return erro;
  const mensagem = {
    cid_obrigatorio: tcid.erros.obrigatorio,
    cid_nao_encontrado: tcid.erros.naoEncontrado,
    cid_nao_escolhivel: tcid.erros.naoEscolhivel,
    cid_asterisco: tcid.erros.asterisco,
    cid_sexo: tcid.erros.sexo(erro.sexo ?? 'F'),
  }[erro.falha];
  return new ErroValidacao({ [erro.campo]: mensagem });
}
