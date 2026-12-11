/**
 * Fase 34 (BL-30) — Tela da estrutura hospitalar: novo setor, novo quarto com códigos sugeridos
 * e editáveis (erro no código certo), desativar e reativar leito, o leito ocupado (E-16), o código
 * travado depois do uso (R-ES1), o setor com leitos ativos, e o setor novo no mapa.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoLeitos } from '../services/colecoes-operacoes';
import { prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-12-05T10:30:00-03:00');

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);
const regiao = (nome: string) => screen.getByRole('region', { name: nome });

describe('Estrutura hospitalar (BL-30)', { timeout: 40_000 }, () => {
  it('do mapa à estrutura: novo setor, novo quarto (erro no código), desativar e reativar', async () => {
    const user = userEvent.setup();
    const { router } = renderizarComRotas('/leitos');
    await user.click(await screen.findByRole('link', { name: 'Estrutura' }));
    // Encerramento 2: a 1ª abertura carrega a página sob demanda; com a cobertura na CI passou
    // dos 4 s padrão (main vermelha depois das Fases 38 e 39).
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Estrutura hospitalar', level: 1 },
        { timeout: 15_000 },
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/leitos/estrutura');
    expect(await screen.findByRole('region', { name: 'UTI' })).toBeInTheDocument();
    expect(within(regiao('Enfermaria')).getByText(/70 leitos ativos/)).toBeInTheDocument();

    // BL-30.1: novo setor
    await user.click(screen.getByRole('button', { name: 'Novo setor' }));
    let d = await screen.findByRole('dialog', { name: 'Novo setor' });
    await user.type(within(d).getByRole('textbox', { name: /^Nome/ }), 'enfermaria');
    expect(within(d).getByRole('spinbutton', { name: /^Ordem no mapa/ })).toHaveValue(5);
    await user.click(within(d).getByRole('button', { name: 'Criar setor' }));
    expect(await within(d).findByText('Já existe um setor com este nome.')).toBeInTheDocument();
    await user.clear(within(d).getByRole('textbox', { name: /^Nome/ }));
    await user.type(within(d).getByRole('textbox', { name: /^Nome/ }), 'Unidade Coronária');
    await user.selectOptions(
      within(d).getByRole('combobox', { name: /^Departamento/ }),
      'cardiologia',
    );
    await user.click(within(d).getByRole('button', { name: 'Criar setor' }));
    expect(await toast('Setor Unidade Coronária criado.')).toBeInTheDocument();
    const uco = await screen.findByRole('region', { name: 'Unidade Coronária' });
    expect(within(uco).getByText(/0 leitos ativos · 5º no mapa · Cardiologia/)).toBeInTheDocument();
    expect(within(uco).getByText('Nenhum leito neste setor.')).toBeInTheDocument();

    // BL-30.2: novo quarto com 2 leitos; códigos sugeridos e editáveis
    await user.click(within(uco).getByRole('button', { name: 'Novo quarto em Unidade Coronária' }));
    d = await screen.findByRole('dialog', { name: 'Novo quarto em Unidade Coronária' });
    await user.type(within(d).getByRole('textbox', { name: /^Quarto/ }), '501');
    expect(within(d).getByRole('textbox', { name: 'Código do leito 1' })).toHaveValue('UNI-501A');
    const prefixo = within(d).getByRole('textbox', { name: /^Prefixo/ });
    await user.clear(prefixo);
    await user.type(prefixo, 'uco');
    expect(within(d).getByRole('textbox', { name: 'Código do leito 2' })).toHaveValue('UCO-501B');
    const segundo = within(d).getByRole('textbox', { name: 'Código do leito 2' });
    await user.clear(segundo);
    await user.type(segundo, 'uti-01');
    await user.click(within(d).getByRole('button', { name: 'Criar 2 leitos' }));
    expect(await within(d).findByText('Já existe um leito com este código.')).toBeInTheDocument();
    expect(within(d).getByRole('textbox', { name: 'Código do leito 2' })).toHaveFocus();
    await user.clear(segundo);
    await user.type(segundo, 'UCO-501B');
    await user.click(within(d).getByRole('button', { name: 'Criar 2 leitos' }));
    expect(await toast('2 leitos criados em Unidade Coronária.')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(regiao('Unidade Coronária')).getAllByText('UCO-501B').length).toBeGreaterThan(
        0,
      ),
    );

    // BL-30.3: desativar com motivo; some da lista até "Mostrar desativados"
    await user.click(
      within(regiao('Unidade Coronária')).getAllByRole('button', {
        name: 'Desativar leito UCO-501A',
      })[0]!,
    );
    d = await screen.findByRole('dialog', { name: 'Desativar o leito UCO-501A?' });
    await user.type(within(d).getByRole('textbox', { name: /^Motivo/ }), 'Monitor com defeito');
    await user.click(within(d).getByRole('button', { name: 'Desativar' }));
    expect(await toast('Leito UCO-501A desativado.')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(regiao('Unidade Coronária')).queryAllByText('UCO-501A')).toEqual([]),
    );
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar desativados' }));
    const u = regiao('Unidade Coronária');
    expect(within(u).getAllByText(/Desativado em .*: Monitor com defeito/).length).toBeGreaterThan(
      0,
    );

    // BL-30.4: reativar volta como livre
    await user.click(within(u).getAllByRole('button', { name: 'Reativar leito UCO-501A' })[0]!);
    const c = await screen.findByRole('alertdialog', { name: 'Reativar o leito UCO-501A?' });
    await user.click(within(c).getByRole('button', { name: 'Reativar' }));
    expect(await toast('Leito UCO-501A reativado.')).toBeInTheDocument();
    expect(repoLeitos.todos().find((l) => l.codigo === 'UCO-501A')!.status).toBe('livre');

    // O setor novo aparece no mapa, na ordem cadastrada.
    await router.navigate(
      '/leitos?setor=' + repoLeitos.todos().find((l) => l.codigo === 'UCO-501A')!.setorId,
    );
    expect(await screen.findByRole('heading', { name: /^Unidade Coronária/ })).toBeInTheDocument();
  });

  it('E-16, R-ES1 e o setor com leitos ativos: os erros aparecem e nada muda', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/leitos/estrutura');
    const uti = await screen.findByRole('region', { name: 'UTI' });
    const ocupado = repoLeitos
      .todos()
      .filter((l) => l.setorId === 'uti' && l.status === 'ocupado')
      .sort((a, b) => a.codigo.localeCompare(b.codigo))[0]!;
    await user.click(
      within(uti).getAllByRole('button', { name: `Desativar leito ${ocupado.codigo}` })[0]!,
    );
    let d = await screen.findByRole('dialog', { name: `Desativar o leito ${ocupado.codigo}?` });
    await user.type(within(d).getByRole('textbox', { name: /^Motivo/ }), 'Reforma do box');
    await user.click(within(d).getByRole('button', { name: 'Desativar' }));
    expect(await toast(/Só é possível desativar um leito livre ou bloqueado/)).toBeInTheDocument();
    expect(repoLeitos.obter(ocupado.id)!.status).toBe('ocupado');
    await user.click(within(d).getByRole('button', { name: 'Cancelar' }));

    // R-ES1: o código do leito usado fica travado.
    await user.click(
      within(uti).getAllByRole('button', { name: `Editar leito ${ocupado.codigo}` })[0]!,
    );
    d = await screen.findByRole('dialog', { name: `Editar leito ${ocupado.codigo}` });
    const codigo = within(d).getByRole('textbox', { name: /^Código/ });
    expect(codigo).toHaveAttribute('readonly');
    expect(within(d).getByText(/não muda depois que o leito foi usado/)).toBeInTheDocument();
    await user.click(within(d).getByRole('checkbox', { name: 'Leito com isolamento' }));
    await user.click(within(d).getByRole('button', { name: 'Salvar' }));
    expect(await toast(`Leito ${ocupado.codigo} salvo.`)).toBeInTheDocument();
    expect(repoLeitos.obter(ocupado.id)!.isolamento).toBe(!ocupado.isolamento);

    // Setor com leitos ativos não desativa.
    await user.click(within(uti).getByRole('button', { name: 'Desativar setor UTI' }));
    d = await screen.findByRole('dialog', { name: 'Desativar o setor UTI?' });
    await user.type(within(d).getByRole('textbox', { name: /^Motivo/ }), 'Reforma geral');
    await user.click(within(d).getByRole('button', { name: 'Desativar' }));
    expect(await toast(/O setor tem 30 leitos ativos/)).toBeInTheDocument();
  });
});
