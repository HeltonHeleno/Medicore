/**
 * Fase 40 (BL-17, D44) — Campos de data, hora e data e hora e o calendário: máscara, valor
 * entregue, faixa, teclado do calendário (WAI-ARIA) e o calendário dentro de um diálogo.
 */
import { definirDeslocamentoDoRelogio } from '@medicore/dominio/utils/relogio';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { EntradaData, EntradaDataHora, EntradaHora } from '../components/ui/form/CampoTemporal';
import { Campo } from '../components/ui/form/Campo';
import { ControleData } from '../components/ui/form/ControlesTemporais';
import { Modal } from '../components/ui/feedback/Modal';

beforeAll(() => {
  // "Hoje" fixo: segunda-feira, 09/11/2026.
  definirDeslocamentoDoRelogio(Date.parse('2026-11-09T12:00:00-03:00') - Date.now());
});
afterAll(() => definirDeslocamentoDoRelogio(0));

function Controlado({
  inicial = '',
  tipo = 'data',
  parcial,
  min,
  max,
}: {
  inicial?: string;
  tipo?: 'data' | 'hora' | 'dataHora';
  parcial?: boolean;
  min?: string;
  max?: string;
}) {
  const [valor, setValor] = useState(inicial);
  const Comp = tipo === 'data' ? EntradaData : tipo === 'hora' ? EntradaHora : EntradaDataHora;
  return (
    <>
      <Campo rotulo="Quando" nome="quando">
        <Comp valor={valor} aoMudar={setValor} parcial={parcial} min={min} max={max} />
      </Campo>
      <output data-testid="valor">{valor}</output>
      <button type="button" onClick={() => setValor('2027-01-15')}>
        trocar
      </button>
    </>
  );
}

const campo = () => screen.getByRole('textbox', { name: /Quando/ });
const valor = () => screen.getByTestId('valor').textContent;

describe('digitar', () => {
  it('data: barras sozinhas; valor só quando a data existe; colar no formato interno', async () => {
    const user = userEvent.setup();
    render(<Controlado />);
    expect(campo()).toHaveAttribute('placeholder', 'dd/mm/aaaa');
    expect(campo()).toHaveAccessibleDescription(/Formato dd\/mm\/aaaa/);
    await user.type(campo(), '3102202');
    expect(campo()).toHaveValue('31/02/202');
    await user.type(campo(), '6');
    expect(campo()).toHaveValue('31/02/2026');
    expect(valor()).toBe(''); // 31/02 não existe
    await user.clear(campo());
    await user.type(campo(), '23/11/2026');
    expect(valor()).toBe('2026-11-23');
    await user.clear(campo());
    expect(valor()).toBe('');
    await user.click(campo());
    await user.paste('2026-12-25');
    expect(campo()).toHaveValue('25/12/2026');
    expect(valor()).toBe('2026-12-25');
    // O valor mudou de fora: o texto acompanha.
    await user.click(screen.getByRole('button', { name: 'trocar' }));
    expect(campo()).toHaveValue('15/01/2027');
  });

  it('parcial (formulários): o texto incompleto vai como está', async () => {
    const user = userEvent.setup();
    render(<Controlado parcial />);
    await user.type(campo(), '2311');
    expect(valor()).toBe('23/11');
    await user.type(campo(), '2026');
    expect(valor()).toBe('2026-11-23');
  });

  it('hora 24 h e data e hora', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Controlado tipo="hora" />);
    expect(screen.queryByRole('button', { name: /calendário/ })).not.toBeInTheDocument();
    await user.type(campo(), '2530');
    expect(valor()).toBe('');
    await user.clear(campo());
    await user.type(campo(), '1430');
    expect(campo()).toHaveValue('14:30');
    expect(valor()).toBe('14:30');
    unmount();

    render(<Controlado tipo="dataHora" inicial="2026-11-09T08:05" />);
    expect(campo()).toHaveValue('09/11/2026 08:05');
    await user.clear(campo());
    await user.type(campo(), '101120261745');
    expect(campo()).toHaveValue('10/11/2026 17:45');
    expect(valor()).toBe('2026-11-10T17:45');
  });

  it('no react-hook-form, o erro do esquema chega ao campo incompleto', async () => {
    const user = userEvent.setup();
    const enviado = vi.fn();
    function Form() {
      const { control, handleSubmit } = useForm({ defaultValues: { data: '2026-11-20' } });
      return (
        <form onSubmit={handleSubmit(enviado)}>
          <Campo rotulo="Quando" nome="data">
            <ControleData control={control} name="data" />
          </Campo>
          <button type="submit">ok</button>
        </form>
      );
    }
    render(<Form />);
    expect(campo()).toHaveValue('20/11/2026');
    await user.clear(campo());
    await user.type(campo(), '0112');
    await user.click(screen.getByRole('button', { name: 'ok' }));
    expect(enviado.mock.calls[0]![0]).toEqual({ data: '01/12' });
  });
});

describe('calendário', { timeout: 20_000 }, () => {
  const abrir = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Escolher a data no calendário' }));
    return screen.findByRole('dialog', { name: / de 20\d\d$/ });
  };
  const focado = () => document.activeElement as HTMLElement;

  it('abre no dia do campo; teclado do WAI-ARIA; Enter escolhe', async () => {
    const user = userEvent.setup();
    render(<Controlado inicial="2026-11-23" />);
    const dialogo = await abrir(user);
    expect(within(dialogo).getByRole('heading', { name: 'novembro de 2026' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('grid', { name: 'novembro de 2026' })).toBeInTheDocument();
    await waitFor(() =>
      expect(focado()).toHaveAccessibleName('segunda-feira, 23 de novembro de 2026'),
    );
    expect(focado().closest('td')).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowRight}');
    expect(focado()).toHaveAccessibleName(/24 de novembro/);
    await user.keyboard('{ArrowDown}');
    expect(focado()).toHaveAccessibleName(/1 de dezembro/);
    expect(within(dialogo).getByRole('heading', { name: 'dezembro de 2026' })).toBeInTheDocument();
    await user.keyboard('{ArrowUp}{ArrowLeft}');
    expect(focado()).toHaveAccessibleName(/23 de novembro/);
    await user.keyboard('{Home}');
    expect(focado()).toHaveAccessibleName(/domingo, 22 de novembro/);
    await user.keyboard('{End}');
    expect(focado()).toHaveAccessibleName(/sábado, 28 de novembro/);
    await user.keyboard('{PageDown}');
    expect(focado()).toHaveAccessibleName(/28 de dezembro de 2026/);
    await user.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(focado()).toHaveAccessibleName(/28 de dezembro de 2025/);
    await user.keyboard('{PageUp}');
    expect(focado()).toHaveAccessibleName(/28 de novembro de 2025/);
    await user.keyboard('{Enter}');
    expect(valor()).toBe('2025-11-28');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(campo()).toHaveValue('28/11/2025');
    expect(campo()).toHaveFocus();
  });

  it('botões do cabeçalho, hoje, faixa permitida e Esc devolve o foco', async () => {
    const user = userEvent.setup();
    render(<Controlado min="2026-11-09" max="2026-12-20" />);
    let dialogo = await abrir(user);
    // Sem data no campo: abre em hoje.
    await waitFor(() => expect(focado()).toHaveAccessibleName(/, 9 de novembro de 2026/));
    expect(focado()).toHaveAttribute('aria-current', 'date');
    const ontem = within(dialogo).getByRole('button', { name: /, 8 de novembro de 2026/ });
    expect(ontem).toHaveAttribute('aria-disabled', 'true');
    await user.click(ontem);
    expect(valor()).toBe('');
    // A seta não sai da faixa.
    await user.keyboard('{ArrowLeft}');
    expect(focado()).toHaveAccessibleName(/9 de novembro/);
    await user.click(within(dialogo).getByRole('button', { name: 'Próximo mês' }));
    expect(within(dialogo).getByRole('heading', { name: 'dezembro de 2026' })).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Próximo ano' }));
    expect(within(dialogo).getByRole('heading', { name: 'dezembro de 2026' })).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Ano anterior' }));
    expect(within(dialogo).getByRole('heading', { name: 'novembro de 2026' })).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Mês anterior' }));
    expect(within(dialogo).getByRole('heading', { name: 'novembro de 2026' })).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Hoje' }));
    expect(valor()).toBe('2026-11-09');

    dialogo = await abrir(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escolher a data no calendário' })).toHaveFocus();

    // Tab fica dentro do calendário; o clique fora fecha.
    dialogo = await abrir(user);
    await waitFor(() => expect(dialogo).toContainElement(focado()));
    for (let i = 0; i < 8; i++) {
      await user.tab();
      expect(dialogo).toContainElement(focado());
    }
    await user.tab({ shift: true });
    expect(dialogo).toContainElement(focado());
    await user.click(screen.getByTestId('valor'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('data e hora: escolher o dia mantém a hora; dentro de um diálogo, Esc fecha só o calendário', async () => {
    const user = userEvent.setup();
    const fechar = vi.fn();
    function NoModal() {
      const [v, setV] = useState('2026-11-09T07:30');
      return (
        <Modal aberto aoFechar={fechar} titulo="Alta">
          <Campo rotulo="Quando" nome="em">
            <EntradaDataHora valor={v} aoMudar={setV} parcial />
          </Campo>
          <output data-testid="valor">{v}</output>
        </Modal>
      );
    }
    render(<NoModal />);
    const dialogo = await abrir(user);
    await waitFor(() => expect(focado()).toHaveAccessibleName(/9 de novembro/));
    await user.keyboard('{ArrowRight}{Enter}');
    expect(valor()).toBe('2026-11-10T07:30');
    expect(dialogo).not.toBeInTheDocument();

    await abrir(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /novembro/ })).not.toBeInTheDocument();
    expect(fechar).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Alta' })).toBeInTheDocument();
  });

  it('dia escolhido sem hora: fica esperando a hora', async () => {
    const user = userEvent.setup();
    render(<Controlado tipo="dataHora" parcial />);
    await abrir(user);
    await waitFor(() => expect(focado()).toHaveAccessibleName(/9 de novembro/));
    await user.keyboard('{Enter}');
    expect(campo()).toHaveValue('09/11/2026 ');
    expect(valor()).toBe('09/11/2026');
    await user.type(campo(), '0815');
    expect(valor()).toBe('2026-11-09T08:15');
    act(() => campo().blur());
  });
});
