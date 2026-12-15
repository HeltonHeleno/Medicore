/**
 * Fase 47 (BL-16, D50) — Modo navegador: importação (pré-visualização, gravação só das válidas, uma
 * atividade), exportação das listas com os filtros e as telas (Configurações › Importação e o botão
 * "Exportar" nas listas).
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErroValidacao } from '@medicore/dominio/erros';
import { COLUNAS_MEDICO, COLUNAS_PACIENTE } from '@medicore/dominio/importacao/colunas';
import { repoAtividades, repoMedicos, repoPacientes } from '../services/colecoes';
import { exportarLista } from '../services/exportacao';
import { importarCadastros, previaImportacao } from '../services/importacao';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { erroDe, prepararServicos } from './utils/servicos';

const salvos = vi.hoisted(() => [] as { nome: string; conteudo: Uint8Array }[]);
vi.mock('../components/relatorios/salvar-arquivo', () => ({
  salvarArquivo: (a: { nome: string; conteudo: Uint8Array }) => salvos.push(a),
}));

prepararServicos('2026-11-16T10:00:00-03:00');
beforeEach(() => {
  salvos.length = 0;
});

function cpfDe(n: number): string {
  const base = String(n).padStart(9, '0').slice(0, 9).split('').map(Number);
  const dv = (ds: number[]) => {
    const s = ds.reduce((acc, d, i) => acc + d * (ds.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  return [...base, d1, dv([...base, d1])].join('');
}

const linhaP = (extra: Record<string, string>) => {
  const v: Record<string, string> = {
    dataNascimento: '15/03/1985',
    sexo: 'Feminino',
    telefone: '(11) 91234-5678',
    consentimentoLgpd: 'Sim',
    ...extra,
  };
  return COLUNAS_PACIENTE.map((c) => v[c.chave] ?? '').join(';');
};
const arquivoP = (...linhas: string[]) =>
  [COLUNAS_PACIENTE.map((c) => c.rotulo).join(';'), ...linhas].join('\r\n');
const texto = (a: { conteudo: Uint8Array }) =>
  new TextDecoder('utf-8', { ignoreBOM: true }).decode(a.conteudo);

describe('serviço de importação (D50)', () => {
  it('a pré-visualização não grava; a importação grava só as válidas e deixa uma atividade', async () => {
    const antes = repoPacientes.todos().length;
    const conteudo = arquivoP(
      linhaP({ nome: 'Ana Importada Teste', cpf: cpfDe(11) }),
      linhaP({ nome: 'Bia Importada Teste', cpf: cpfDe(12), sexo: '?' }),
    );
    const p = await previaImportacao('pacientes', conteudo);
    expect(p).toMatchObject({ total: 2, validas: 1, invalidas: 1 });
    expect('validos' in p).toBe(false);
    expect(repoPacientes.todos()).toHaveLength(antes);

    const r = await importarCadastros('pacientes', conteudo);
    expect(r).toMatchObject({ importadas: 1, invalidas: 1 });
    expect(repoPacientes.todos()).toHaveLength(antes + 1);
    const ultima = repoAtividades.todos().at(-1)!;
    expect(ultima).toMatchObject({
      tipo: 'cadastros_importados',
      descricao: '1 cadastro de pacientes importado (CSV)',
    });
    // De novo: o CPF já está gravado.
    expect(await importarCadastros('pacientes', conteudo)).toMatchObject({ importadas: 0 });
  });

  it('médicos; o arquivo recusado inteiro é E-01', async () => {
    const cab = COLUNAS_MEDICO.map((c) => c.rotulo).join(';');
    const v: Record<string, string> = {
      nome: 'Caio Importado Teste',
      tratamento: 'Dr.',
      crm: '765432',
      ufCrm: 'BA',
      departamento: 'Neurologia',
      telefone: '(71) 3456-7890',
      email: 'caio.importado@exemplo.com.br',
      duracao: '45',
      quinta: '13:00-18:00',
    };
    const r = await importarCadastros(
      'medicos',
      `${cab}\n${COLUNAS_MEDICO.map((c) => v[c.chave] ?? '').join(';')}`,
    );
    expect(r.importadas).toBe(1);
    expect(repoMedicos.todos().some((m) => m.crm.numero === '765432')).toBe(true);
    const erro = await erroDe(importarCadastros('medicos', 'Nome\nX'));
    expect(erro).toBeInstanceOf(ErroValidacao);
    expect((erro as unknown as ErroValidacao).campos.conteudo).toMatch(/Faltam as colunas/);
  });
});

describe('exportação (BL-16.3)', () => {
  it('pacientes, médicos e consultas com os filtros da tela', async () => {
    await importarCadastros(
      'pacientes',
      arquivoP(linhaP({ nome: 'Duda Exportada Teste', cpf: cpfDe(21) })),
    );
    const p = await exportarLista('pacientes', { busca: 'Duda Exportada', status: 'todos' });
    expect(p).toMatchObject({ nome: 'pacientes-2026-11-16.csv', auditado: false });
    const linhas = texto(p).trim().split('\r\n');
    expect(linhas).toHaveLength(2);
    expect(linhas[1]).toMatch(/^Duda Exportada Teste;;\d{3}\.\d{3}\.\d{3}-\d{2};15\/03\/1985/);

    const m = await exportarLista('medicos', { departamentoId: 'cardiologia', status: 'todos' });
    const ms = texto(m).trim().split('\r\n').slice(1);
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((l) => l.includes(';Cardiologia;'))).toBe(true);

    const c = await exportarLista('consultas', { data: '2026-11-16' });
    expect(texto(c).split('\r\n')[0]).toBe(
      '\ufeffData;Início;Fim;Paciente;Médico;Departamento;Tipo;Procedimento;Situação;Encaixe;Confirmada pelo paciente',
    );
    expect(
      texto(c)
        .split('\r\n')
        .slice(1, -1)
        .every((l) => l.startsWith('16/11/2026;')),
    ).toBe(true);
  });
});

describe('telas', () => {
  it(
    'Configurações › Importação: modelo, pré-visualização, importar e relatório',
    { timeout: 30_000 },
    async () => {
      const user = userEvent.setup();
      renderizarComRotas('/configuracoes?aba=importacao');
      expect(await screen.findByRole('heading', { name: 'Importar cadastros' })).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Baixar o modelo' }));
      expect(salvos.at(-1)!.nome).toBe('modelo-pacientes.csv');

      const conteudo = arquivoP(
        linhaP({ nome: 'Eva Tela Teste', cpf: cpfDe(31) }),
        linhaP({ nome: 'Fabi Tela Teste', cpf: cpfDe(32), email: 'x@' }),
      );
      const arquivo = new File([conteudo], 'pacientes.csv', { type: 'text/csv' });
      await user.upload(screen.getByLabelText('Arquivo CSV'), arquivo);
      expect(await screen.findByText('2 linhas: 1 válida e 1 com erro.')).toBeVisible();
      const tabela = screen.getByRole('table', { name: 'Pré-visualização' });
      expect(within(tabela).getByText('Fabi Tela Teste')).toBeVisible();
      expect(within(tabela).getByText(/E-mail: /)).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Importar 1 linha válida' }));
      const dialogo = await screen.findByRole('alertdialog', { name: 'Importar os cadastros?' });
      await user.click(within(dialogo).getByRole('button', { name: 'Importar 1 linha válida' }));
      await waitFor(() =>
        expect(repoPacientes.todos().some((p) => p.nome === 'Eva Tela Teste')).toBe(true),
      );
      expect(
        await screen.findByText('1 cadastro importado.', { selector: '[role=status]' }),
      ).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Baixar o relatório' }));
      expect(salvos.at(-1)!.nome).toBe('importacao-pacientes-2026-11-16.csv');
      expect(texto(salvos.at(-1)!)).toContain('3;Fabi Tela Teste;Não importada;E-mail:');
      const resultado = screen.getByRole('table', { name: 'Resultado da importação' });
      expect(within(resultado).getByText('Não importada')).toBeVisible();

      // Trocar o tipo recomeça.
      await user.click(screen.getByRole('radio', { name: 'Médicos' }));
      expect(screen.queryByRole('heading', { name: 'Pré-visualização' })).toBeNull();
    },
  );

  it('arquivo sem as colunas: o aviso, sem botão de importar', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes?aba=importacao');
    await user.upload(
      await screen.findByLabelText('Arquivo CSV'),
      new File(['Nome;CPF\nAna;1'], 'x.csv', { type: 'text/csv' }),
    );
    expect(await screen.findByText(/Faltam as colunas/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Importar/ })).toBeNull();
  });

  it('"Exportar" na lista de pacientes baixa com a busca da tela', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/pacientes?busca=Maria&status=todos');
    await user.click(await screen.findByRole('button', { name: 'Exportar' }));
    await waitFor(() => expect(salvos).toHaveLength(1));
    const corpo = texto(salvos[0]!).trim().split('\r\n').slice(1);
    expect(corpo.length).toBeGreaterThan(0);
    expect(corpo.every((l) => /maria/i.test(l.split(';')[0]!))).toBe(true);
    expect(await screen.findByText(/Lista baixada: pacientes-2026-11-16\.csv/)).toBeVisible();
  });

  it('"Exportar" também nos médicos e na agenda', async () => {
    renderizarComRotas('/medicos');
    expect(await screen.findByRole('button', { name: 'Exportar' })).toBeVisible();
    renderizarComRotas('/consultas');
    expect((await screen.findAllByRole('button', { name: 'Exportar' })).length).toBeGreaterThan(0);
  });
});
