import { useState } from 'react';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import {
  GRAVIDADES_ALERGIA,
  ORIGENS_ALERGIA,
  TIPOS_ALERGIA,
  type Paciente,
} from '@medicore/dominio/types';
import { sugestoesDoTexto, textoARevisar } from '@medicore/dominio/utils/alergias';
import { ErroValidacao } from '@medicore/dominio/erros';
import { useToast } from '../../hooks/useToast';
import { revisarAlergias } from '../../services/alergias';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Select } from '../ui/form/Select';
import { CampoSubstancia, type OpcaoSubstancia } from './CampoSubstancia';

interface Linha {
  chave: string;
  termo?: string;
  incluir: boolean;
  substancia: OpcaoSubstancia | null;
  tipo: string;
  gravidade: string;
  origem: string;
}

const c = tal.campos;
const r = tal.revisar;

/**
 * Fase 33 (BL-18.4): o texto antigo vira sugestões (A10 adaptado). Quem revisa inclui ou não
 * cada uma, corrige a substância e diz a gravidade — nada entra sem essa conferência.
 */
export function DialogoRevisarAlergias({
  paciente,
  aoFechar,
  aoSalvar,
}: {
  paciente: Paciente;
  aoFechar: () => void;
  aoSalvar?: (p: Paciente) => void;
}) {
  const toast = useToast();
  const texto = textoARevisar(paciente) ?? '';
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    sugestoesDoTexto(texto).map((s, i) => ({
      chave: `s${i}`,
      termo: s.termo,
      incluir: true,
      substancia: { ...s.substancia, tipo: s.tipo },
      tipo: s.tipo,
      gravidade: '',
      origem: 'relatada',
    })),
  );
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const mudar = (i: number, m: Partial<Linha>) =>
    setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...m } : l)));

  async function confirmar() {
    const incluidas = linhas.filter((l) => l.incluir);
    setEnviando(true);
    setErros({});
    try {
      const p = await revisarAlergias(
        paciente.id,
        {
          itens: incluidas.map((l) => ({
            substancia: l.substancia ?? { nome: '' },
            tipo: l.tipo as never,
            gravidade: l.gravidade as never,
            origem: l.origem as never,
          })),
        },
        paciente.versao,
      );
      toast.sucesso(tal.sucesso.revisada);
      aoSalvar?.(p);
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) {
        // `itens.N.campo` → a linha da tela (só as incluídas foram enviadas).
        const porLinha: Record<string, string> = {};
        for (const [campo, msg] of Object.entries(e.campos)) {
          const m = /^itens\.(\d+)\.(.+)$/.exec(campo);
          if (m) porLinha[`${incluidas[Number(m[1])]!.chave}.${m[2]}`] = msg;
        }
        setErros(porLinha);
        return;
      }
      toast.erro(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={r.titulo}
      tamanho="lg"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={() => void confirmar()} disabled={enviando}>
            {enviando
              ? t.formulario.salvando
              : linhas.some((l) => l.incluir)
                ? r.confirmar
                : r.semItens}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-bg px-3 py-2 text-[14px]">
          <p className="text-[12.5px] font-medium text-text-muted">{r.texto}</p>
          <p>{texto}</p>
        </div>
        {linhas.length === 0 && <p className="text-[14px] text-text-muted">{r.nenhuma}</p>}
        <ul className="space-y-4">
          {linhas.map((l, i) => {
            const erro = (campo: string) => erros[`${l.chave}.${campo}`];
            return (
              <li key={l.chave} className="rounded-lg border border-border p-3">
                <fieldset className="space-y-3">
                  <legend className="text-[13px] font-medium text-text-muted">
                    {l.termo ? r.sugestao(l.termo) : r.acrescentar}
                  </legend>
                  <Checkbox
                    rotulo={r.incluir}
                    checked={l.incluir}
                    onChange={(e) => mudar(i, { incluir: e.currentTarget.checked })}
                  />
                  {l.incluir && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Campo
                        rotulo={c.substancia}
                        nome={`${l.chave}-substancia`}
                        obrigatorio
                        erro={erro('substancia.nome')}
                        className="sm:col-span-2"
                      >
                        <CampoSubstancia
                          name={`${l.chave}-substancia`}
                          valor={l.substancia}
                          aoMudar={(v) =>
                            mudar(i, { substancia: v, ...(v?.tipo ? { tipo: v.tipo } : {}) })
                          }
                        />
                      </Campo>
                      <Campo
                        rotulo={c.tipo}
                        nome={`${l.chave}-tipo`}
                        obrigatorio
                        erro={erro('tipo')}
                      >
                        <Select
                          value={l.tipo}
                          onChange={(e) => mudar(i, { tipo: e.currentTarget.value })}
                          opcoes={TIPOS_ALERGIA.map((x) => ({ valor: x, rotulo: tal.tipos[x] }))}
                        />
                      </Campo>
                      <Campo
                        rotulo={c.gravidade}
                        nome={`${l.chave}-gravidade`}
                        obrigatorio
                        erro={erro('gravidade')}
                      >
                        <Select
                          value={l.gravidade}
                          onChange={(e) => mudar(i, { gravidade: e.currentTarget.value })}
                          opcoes={GRAVIDADES_ALERGIA.map((x) => ({
                            valor: x,
                            rotulo: tal.gravidades[x],
                          }))}
                        />
                      </Campo>
                      <Campo rotulo={c.origem} nome={`${l.chave}-origem`} obrigatorio>
                        <Select
                          value={l.origem}
                          vazia={false}
                          onChange={(e) => mudar(i, { origem: e.currentTarget.value })}
                          opcoes={ORIGENS_ALERGIA.map((x) => ({
                            valor: x,
                            rotulo: tal.origens[x],
                          }))}
                        />
                      </Campo>
                    </div>
                  )}
                </fieldset>
              </li>
            );
          })}
        </ul>
        <Button
          variante="contorno"
          onClick={() =>
            setLinhas((ls) => [
              ...ls,
              {
                chave: `n${ls.length}`,
                incluir: true,
                substancia: null,
                tipo: '',
                gravidade: '',
                origem: 'relatada',
              },
            ])
          }
        >
          {r.acrescentar}
        </Button>
      </div>
    </Modal>
  );
}
