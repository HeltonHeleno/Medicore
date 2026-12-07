/**
 * Fase 35 (BL-23, D40, R-CID1) — CID-10 nos serviços (modo navegador): a busca, o CID na alta,
 * no pedido de leito (que segue para a internação), na edição, no desfecho da emergência e as
 * recusas (obrigatório, não encontrado, categoria, asterisco, sexo).
 */
import { ErroValidacao } from '@medicore/dominio/erros';
import { buscarCid, versaoCid } from '../services/cid10';
import {
  repoAtendimentos,
  repoInternacoes,
  repoSolicitacoes,
} from '../services/colecoes-operacoes';
import { repoPacientes } from '../services/colecoes';
import { chamar, encerrar, registrarChegada, solicitarLeito, triar } from '../services/emergencia';
import { darAlta, editarInternacao, internar, obterInternacao } from '../services/leitos';
import {
  agoraIso,
  leitoLivre,
  MEDICO_EMERGENCIA,
  medicoClinico,
  pacienteLivre,
  prepararOperacoes,
} from './utils/operacoes';
import { erroDe } from './utils/servicos';

prepararOperacoes('2026-12-07T10:30:00-03:00');

const campos = (e: unknown) => (e as ErroValidacao).campos;

/** Chegada → triagem → chamado, com paciente cadastrado. */
async function emAtendimentoComCadastro() {
  const a = await registrarChegada({
    pacienteId: pacienteLivre().id,
    modoChegada: 'meios_proprios',
    queixa: 'Dor abdominal',
    chegadaEm: agoraIso(),
  });
  await triar(
    a.id,
    {
      risco: 'amarelo',
      profissional: 'Enf. Teste',
      sinais: { pas: 130, pad: 85, fc: 90, spo2: 97 },
    },
    a.versao,
  );
  return chamar(a.id, MEDICO_EMERGENCIA, repoAtendimentos.obter(a.id)!.versao);
}
const ativa = () => repoInternacoes.todos().find((i) => i.status === 'ativa')!;

describe('CID-10 nos serviços (BL-23)', () => {
  it('BL-23.2: busca por descrição sem acento e por código, em menos de 200 ms', async () => {
    await buscarCid('aquecer'); // carrega a tabela
    const inicio = performance.now();
    const r = await buscarCid('pneumo');
    expect(performance.now() - inicio).toBeLessThan(200);
    expect(r.map((c) => c.codigo)).toContain('J18.9');
    expect((await buscarCid('j189'))[0]).toEqual({
      codigo: 'J18.9',
      descricao: 'Pneumonia não especificada',
      escolhivel: true,
    });
    expect((await buscarCid('tetano obstetrico'))[0]).toMatchObject({ codigo: 'A34', sexo: 'F' });
    expect(await versaoCid()).toEqual({ versao: 'DATASUS CID-10 2008', codigos: 14233 });
  });

  it('R-CID1: a alta exige o CID principal; grava a descrição e o evento "CID alterado"', async () => {
    const int = ativa();
    let e = await erroDe(darAlta(int.id, { tipo: 'melhorada', em: agoraIso() }, int.versao));
    expect(campos(e)).toHaveProperty('diagnostico.principal', 'Informe o CID principal.');
    e = await erroDe(
      darAlta(
        int.id,
        { tipo: 'melhorada', em: agoraIso(), diagnostico: { principal: 'J18' } },
        int.versao,
      ),
    );
    expect(campos(e)['diagnostico.principal']).toMatch(/subcategorias/);
    e = await erroDe(
      darAlta(
        int.id,
        { tipo: 'melhorada', em: agoraIso(), diagnostico: { principal: 'A00.5' } },
        int.versao,
      ),
    );
    expect(campos(e)['diagnostico.principal']).toMatch(/não encontrado/);
    e = await erroDe(
      darAlta(
        int.id,
        { tipo: 'melhorada', em: agoraIso(), diagnostico: { principal: 'D63.0' } },
        int.versao,
      ),
    );
    expect(campos(e)['diagnostico.principal']).toMatch(/asterisco/);

    const r = await darAlta(
      int.id,
      {
        tipo: 'melhorada',
        em: agoraIso(),
        diagnostico: { principal: 'j189', secundarios: ['E11.9', 'D63.0'] },
      },
      int.versao,
    );
    expect(r.internacao.diagnostico).toEqual({
      principal: { codigo: 'J18.9', descricao: 'Pneumonia não especificada' },
      secundarios: [
        {
          codigo: 'E11.9',
          descricao: 'Diabetes mellitus não-insulino-dependente - sem complicações',
        },
        { codigo: 'D63.0', descricao: 'Anemia em neoplasias' },
      ],
    });
    const ev = r.internacao.eventos.find((x) => x.tipo === 'diagnostico_alterado')!;
    expect(ev.para).toBe('J18.9 — Pneumonia não especificada; + E11.9; + D63.0');
    expect((await obterInternacao(int.id)).diagnostico!.principal.codigo).toBe('J18.9');
  });

  it('a restrição de sexo do DATASUS confere o sexo do paciente', async () => {
    const int = repoInternacoes
      .todos()
      .find(
        (i) => i.status === 'ativa' && repoPacientes.obter(i.pacienteId)!.sexo === 'masculino',
      )!;
    const e = await erroDe(
      darAlta(
        int.id,
        {
          tipo: 'melhorada',
          em: agoraIso(),
          diagnostico: { principal: 'J18.9', secundarios: ['A34'] },
        },
        int.versao,
      ),
    );
    expect(campos(e)['diagnostico.secundarios.0']).toBe('Este CID é só para o sexo feminino.');
  });

  it('pedido de leito da emergência exige o CID; ele segue para a internação; a edição muda e registra', async () => {
    const a = await emAtendimentoComCadastro();
    let e = await erroDe(
      solicitarLeito(
        a.id,
        { setorDesejado: 'enfermaria', precaucao: 'padrao', motivo: 'Dor abdominal' },
        a.versao,
      ),
    );
    expect(campos(e)).toHaveProperty('diagnostico.principal');
    const pedido = await solicitarLeito(
      a.id,
      {
        setorDesejado: 'enfermaria',
        precaucao: 'padrao',
        motivo: 'Dor abdominal',
        diagnostico: { principal: 'R10.4' },
      },
      a.versao,
    );
    expect(pedido.diagnostico!.principal.codigo).toBe('R10.4');
    expect(pedido.eventos.at(-1)).toMatchObject({
      tipo: 'leito_solicitado',
      detalhe: 'R10.4 — Outras dores abdominais e as não especificadas',
    });
    const sol = repoSolicitacoes.obter(pedido.solicitacaoId!)!;
    expect(sol.diagnostico!.principal.codigo).toBe('R10.4');

    const int = await internar({
      pacienteId: a.pacienteId!,
      origem: 'emergencia',
      solicitacaoId: sol.id,
      precaucao: 'padrao',
      leitoId: leitoLivre('enfermaria').id,
      medicoResponsavelId: medicoClinico().id,
      motivo: 'Dor abdominal',
      inicio: agoraIso(),
    });
    expect(int.diagnostico!.principal.codigo).toBe('R10.4');

    // L7: sem CID, continua o que estava; com CID, troca e registra.
    const mesma = await editarInternacao(
      int.id,
      { medicoResponsavelId: int.medicoResponsavelId, precaucao: 'padrao', motivo: int.motivo },
      int.versao,
    );
    expect(mesma.diagnostico!.principal.codigo).toBe('R10.4');
    const trocada = await editarInternacao(
      int.id,
      {
        medicoResponsavelId: int.medicoResponsavelId,
        precaucao: 'padrao',
        motivo: int.motivo,
        diagnostico: { principal: 'K35.9' },
      },
      mesma.versao,
    );
    expect(trocada.diagnostico!.principal.codigo).toBe('K35.9');
    expect(trocada.eventos.at(-1)).toMatchObject({
      tipo: 'diagnostico_alterado',
      de: 'R10.4 — Outras dores abdominais e as não especificadas',
      para: 'K35.9 — Apendicite aguda sem outra especificação',
    });
  });

  it('desfecho: transferência exige o CID; alta aceita sem; evasão ignora', async () => {
    const a = await emAtendimentoComCadastro();
    const e = await erroDe(
      encerrar(
        a.id,
        { tipo: 'transferencia', em: agoraIso(), hospitalDestino: 'Hospital das Clínicas' },
        a.versao,
      ),
    );
    expect(campos(e)).toHaveProperty('diagnostico.principal');
    const r = await encerrar(
      a.id,
      {
        tipo: 'transferencia',
        em: agoraIso(),
        hospitalDestino: 'Hospital das Clínicas',
        diagnostico: { principal: 'I21.9' },
      },
      a.versao,
    );
    expect(r.atendimento.diagnostico!.principal).toEqual({
      codigo: 'I21.9',
      descricao: 'Infarto agudo do miocárdio não especificado',
    });
    expect(r.atendimento.eventos.at(-1)).toMatchObject({
      tipo: 'desfecho',
      detalhe: expect.stringMatching(/^I21\.9 — /),
    });

    const b = await emAtendimentoComCadastro();
    const alta = await encerrar(b.id, { tipo: 'alta', em: agoraIso() }, b.versao);
    expect(alta.atendimento.diagnostico).toBeUndefined();
    expect(repoAtendimentos.obter(b.id)!.status).toBe('encerrado');
  });
});
