import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { tcid } from '@medicore/dominio/i18n/pt-BR/cid10';
import { MAXIMO_SECUNDARIOS } from '@medicore/dominio/schemas/cid10';
import type {
  Diagnostico,
  DiagnosticoCid,
  EntradaDiagnostico,
  ResultadoCid,
} from '@medicore/dominio/types';
import { rotuloCid } from '@medicore/dominio/utils/cid10';
import { buscarCid } from '../../services/cid10';
import { Button } from '../ui/Button';
import { Campo } from '../ui/form/Campo';
import { Combobox } from '../ui/form/Combobox';

type Cid = Pick<ResultadoCid, 'codigo' | 'descricao'> & Partial<ResultadoCid>;

/** A entrada (só os códigos) a partir do que está escolhido; as linhas vazias ficam de fora. */
const entrada = (principal: Cid | null, secundarios: (Cid | null)[]): EntradaDiagnostico => ({
  ...(principal ? { principal: principal.codigo } : {}),
  secundarios: secundarios.flatMap((s) => (s ? [s.codigo] : [])),
});

function CampoCid({
  rotulo,
  nome,
  valor,
  aoMudar,
  obrigatorio,
  dica,
  erro,
}: {
  rotulo: string;
  nome: string;
  valor: Cid | null;
  aoMudar: (c: Cid | null) => void;
  obrigatorio?: boolean;
  dica?: string;
  erro?: string;
}) {
  return (
    <Campo rotulo={rotulo} nome={nome} obrigatorio={obrigatorio} dica={dica} erro={erro}>
      <Combobox<Cid>
        name={nome}
        buscar={buscarCid}
        valor={valor}
        aoMudar={aoMudar}
        placeholder={tcid.campos.placeholder}
        paraTexto={rotuloCid}
        chave={(c) => c.codigo}
        renderizarOpcao={(c) => (
          <span>
            <span className="font-medium">{c.codigo}</span> — {c.descricao}
            {(c.sexo || c.asterisco) && (
              <span className="text-[12.5px] text-text-muted">
                {' '}
                (
                {[
                  c.sexo === 'F' ? tcid.busca.soFeminino : undefined,
                  c.sexo === 'M' ? tcid.busca.soMasculino : undefined,
                  c.asterisco ? tcid.busca.asterisco : undefined,
                ]
                  .filter(Boolean)
                  .join(', ')}
                )
              </span>
            )}
          </span>
        )}
      />
    </Campo>
  );
}

/**
 * Fase 35 (BL-23.2, D40) — CID principal e secundários com busca por código ou descrição. Guarda
 * a escolha (com a descrição, para mostrar) e entrega a entrada só com os códigos; a conferência
 * na tabela (existe, subcategoria, asterisco, sexo) é do serviço. Os erros vêm pelo nome do campo
 * (`diagnostico.principal`, `diagnostico.secundarios.0`), como os do serviço. Para recomeçar com
 * outro diagnóstico, monte de novo (com `key`).
 */
export function CampoDiagnostico({
  inicial,
  aoMudar,
  obrigatorio,
  erros = {},
}: {
  inicial?: Diagnostico;
  aoMudar: (e: EntradaDiagnostico) => void;
  obrigatorio?: boolean;
  erros?: Record<string, string | undefined>;
}) {
  const [principal, setPrincipal] = useState<Cid | null>(inicial?.principal ?? null);
  const [secundarios, setSecundarios] = useState<(DiagnosticoCid | Cid | null)[]>(
    inicial?.secundarios ?? [],
  );
  const mudar = (p: Cid | null, s: (Cid | null)[]) => {
    setPrincipal(p);
    setSecundarios(s);
    aoMudar(entrada(p, s));
  };
  const c = tcid.campos;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{tcid.rotulos.diagnostico}</legend>
      <CampoCid
        rotulo={c.principal}
        nome="diagnostico.principal"
        valor={principal}
        aoMudar={(p) => mudar(p, secundarios)}
        obrigatorio={obrigatorio}
        dica={c.principalDica}
        erro={erros['diagnostico.principal']}
      />
      {secundarios.map((s, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <CampoCid
              rotulo={c.secundario(i + 1)}
              nome={`diagnostico.secundarios.${i}`}
              valor={s}
              aoMudar={(x) =>
                mudar(
                  principal,
                  secundarios.map((y, j) => (j === i ? x : y)),
                )
              }
              erro={erros[`diagnostico.secundarios.${i}`]}
            />
          </div>
          <Button
            variante="suave"
            tamanho="sm"
            className="mb-0.5"
            aria-label={c.removerSecundario(s?.codigo ?? String(i + 1))}
            onClick={() =>
              mudar(
                principal,
                secundarios.filter((_, j) => j !== i),
              )
            }
          >
            <X size={16} aria-hidden />
          </Button>
        </div>
      ))}
      {erros['diagnostico.secundarios'] && (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {erros['diagnostico.secundarios']}
        </p>
      )}
      {secundarios.length < MAXIMO_SECUNDARIOS && (
        <Button
          variante="contorno"
          tamanho="sm"
          iconeEsquerda={<Plus size={14} />}
          onClick={() => mudar(principal, [...secundarios, null])}
        >
          {c.adicionarSecundario}
        </Button>
      )}
    </fieldset>
  );
}
