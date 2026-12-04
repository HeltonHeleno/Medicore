import { AlertCircle, Copy, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { DURACOES_PADRAO, MAX_JANELAS_DIA } from '@medicore/dominio/config/limites';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { JanelaAtendimento } from '@medicore/dominio/types';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Campo } from '../ui/form/Campo';
import { idDoCampo } from '../ui/form/estilos';
import { Input } from '../ui/form/Input';
import { Select } from '../ui/form/Select';
import { caminhoJanela, ORDEM_DIAS } from './dias';
import { PreviaDisponibilidade } from './PreviaDisponibilidade';
import type { ValoresMedico } from './valoresMedico';

const m = t.medicos;
const c = m.campos;
const DIAS_UTEIS_DEPOIS_DA_SEGUNDA = [2, 3, 4, 5];
const PADRAO: JanelaAtendimento = { inicio: '08:00', fim: '12:00' };

interface Props {
  form: UseFormReturn<ValoresMedico, unknown, unknown>;
  erroDe: (caminho: string) => string | undefined;
}

/** Mensagem de erro abaixo de um grupo, com o id que o `aria-describedby` usa. */
function MensagemErro({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} className="mt-1 flex items-start gap-1 text-[12.5px] font-medium text-danger">
      <AlertCircle size={14} aria-hidden className="mt-px shrink-0" />
      {texto}
    </p>
  );
}

/**
 * Fase 31 (D36, BL-10.1) — Editor da disponibilidade: cada dia da semana com até 3 horários
 * (janelas), sem sobreposição (R-AG1), "copiar para terça a sexta" e a prévia da grade (A19).
 * Mudar os horários não mexe em nenhuma consulta: ao salvar, a tela avisa as que ficarem fora.
 */
export function EditorDisponibilidade({ form, erroDe }: Props) {
  const { control, register } = form;
  const valores = useWatch({ control, name: 'disponibilidade' });
  const [aviso, setAviso] = useState('');
  const erroSemana = erroDe('disponibilidade.semana');
  const idSemana = idDoCampo('disponibilidade.semana');

  return (
    <>
      <Controller
        control={control}
        name="disponibilidade.semana"
        render={({ field }) => {
          const semana = field.value;
          const mudar = (nova: JanelaAtendimento[][]) => {
            field.onChange(nova);
            field.onBlur();
          };
          const comDia = (dia: number, janelas: JanelaAtendimento[]) =>
            semana.map((js, d) => (d === dia ? janelas : js));
          /** Ao ligar um dia, ele começa com os horários do dia anterior que atende (ou 08–12). */
          const modelo = (dia: number): JanelaAtendimento[] => {
            for (let passo = 1; passo < 7; passo++) {
              const js = semana[(dia + 7 - passo) % 7]!;
              if (js.length) return js.map((j) => ({ ...j }));
            }
            return [{ ...PADRAO }];
          };

          return (
            <fieldset
              ref={(el) => field.ref({ focus: () => el?.focus() })}
              id={idSemana}
              tabIndex={-1}
              aria-describedby={erroSemana ? `${idSemana}-erro` : undefined}
              className="min-w-0 outline-none sm:col-span-full"
            >
              <legend className="mb-2 text-[13.5px] font-medium">
                {c.horariosPorDia}
                <span aria-hidden className="ml-0.5 text-danger">
                  *
                </span>
                <span className="sr-only">{` (${t.formulario.obrigatorio})`}</span>
              </legend>
              <MensagemErro id={`${idSemana}-erro`} texto={erroSemana} />

              <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
                {ORDEM_DIAS.map((dia) => {
                  const janelas = semana[dia] ?? [];
                  const atende = janelas.length > 0;
                  const longo = t.diasSemanaLongo[dia]!;
                  const idDia = idDoCampo(`disponibilidade.semana.${dia}`);
                  const erroDia = erroDe(`disponibilidade.semana.${dia}`);
                  return (
                    <li
                      key={dia}
                      id={idDia}
                      tabIndex={-1}
                      className="flex flex-col gap-2 px-3 py-2.5 outline-none sm:flex-row sm:items-start sm:gap-3"
                    >
                      <button
                        type="button"
                        aria-pressed={atende}
                        aria-label={t.diaBotao(t.diasSemanaCurto[dia]!, longo)}
                        onClick={() => mudar(comDia(dia, atende ? [] : modelo(dia)))}
                        className={cn(
                          'inline-flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border text-[14px] font-medium transition-colors',
                          'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none',
                          atende
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-border-input bg-card text-text hover:bg-bg',
                        )}
                      >
                        {t.diasSemanaCurto[dia]}
                      </button>

                      <div className="min-w-0 flex-1">
                        {!atende && (
                          <p className="flex h-10 items-center text-[13.5px] text-text-muted">
                            {m.naoAtende}
                          </p>
                        )}
                        <div className="flex flex-col gap-2">
                          {janelas.map((j, i) => {
                            const n = i + 1;
                            const mudarJanela = (campo: 'inicio' | 'fim', valor: string) =>
                              mudar(
                                comDia(
                                  dia,
                                  janelas.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)),
                                ),
                              );
                            return (
                              <div key={i} className="flex flex-wrap items-start gap-2">
                                {(['inicio', 'fim'] as const).map((campo) => {
                                  const caminho = caminhoJanela(dia, i, campo);
                                  const id = idDoCampo(caminho);
                                  const erro = erroDe(caminho);
                                  const rotulo = campo === 'inicio' ? c.inicioJanela : c.fimJanela;
                                  return (
                                    <div key={campo} className="flex flex-col">
                                      <label htmlFor={id} className="sr-only">
                                        {c.janela(longo, n, rotulo)}
                                      </label>
                                      <div className="flex items-center gap-2">
                                        {campo === 'fim' && (
                                          <span aria-hidden className="text-text-muted">
                                            –
                                          </span>
                                        )}
                                        <Input
                                          id={id}
                                          type="time"
                                          step={300}
                                          className="w-28 sm:w-32"
                                          value={j[campo]}
                                          aria-invalid={erro ? true : undefined}
                                          aria-describedby={erro ? `${id}-erro` : undefined}
                                          onChange={(e) => mudarJanela(campo, e.target.value)}
                                          onBlur={field.onBlur}
                                        />
                                      </div>
                                      <MensagemErro id={`${id}-erro`} texto={erro} />
                                    </div>
                                  );
                                })}
                                <button
                                  type="button"
                                  aria-label={c.removerJanela(longo, n)}
                                  onClick={() =>
                                    mudar(
                                      comDia(
                                        dia,
                                        janelas.filter((_, k) => k !== i),
                                      ),
                                    )
                                  }
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-bg hover:text-danger focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                                >
                                  <X size={16} aria-hidden />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        <MensagemErro id={`${idDia}-erro`} texto={erroDia} />
                      </div>

                      <div className="flex flex-wrap gap-2 sm:justify-end">
                        {atende && janelas.length < MAX_JANELAS_DIA && (
                          <Button
                            variante="contorno"
                            tamanho="sm"
                            iconeEsquerda={<Plus size={14} />}
                            aria-label={c.adicionarJanelaEm(longo)}
                            onClick={() => {
                              const ultima = janelas[janelas.length - 1]!;
                              mudar(
                                comDia(dia, [...janelas, { inicio: ultima.fim, fim: ultima.fim }]),
                              );
                            }}
                          >
                            {c.adicionarJanela}
                          </Button>
                        )}
                        {dia === 1 && atende && (
                          <Button
                            variante="contorno"
                            tamanho="sm"
                            iconeEsquerda={<Copy size={14} />}
                            onClick={() => {
                              mudar(
                                semana.map((js, d) =>
                                  DIAS_UTEIS_DEPOIS_DA_SEGUNDA.includes(d)
                                    ? janelas.map((j) => ({ ...j }))
                                    : js,
                                ),
                              );
                              setAviso(c.copiados);
                            }}
                          >
                            {c.copiarDiasUteis}
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p aria-live="polite" className="sr-only">
                {aviso}
              </p>
            </fieldset>
          );
        }}
      />

      <Campo
        rotulo={c.duracao}
        nome="disponibilidade.duracaoPadraoMin"
        obrigatorio
        erro={erroDe('disponibilidade.duracaoPadraoMin')}
      >
        <Select
          vazia={false}
          {...register('disponibilidade.duracaoPadraoMin', { valueAsNumber: true })}
          opcoes={DURACOES_PADRAO.map((n) => ({ valor: String(n), rotulo: c.minutos(n) }))}
        />
      </Campo>

      <PreviaDisponibilidade valores={valores} />
    </>
  );
}
