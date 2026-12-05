import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import type { TipoAlergia } from '@medicore/dominio/types';
import { buscarSubstancias, substanciaDoTexto } from '@medicore/dominio/utils/alergias';
import { Combobox } from '../ui/form/Combobox';

export interface OpcaoSubstancia {
  codigo?: string;
  nome: string;
  tipo?: TipoAlergia;
}

/**
 * Fase 33 (BL-18.1): substância do catálogo (com código, o alerta compara pelo código, A18) ou,
 * se não estiver lá, o texto digitado — "não codificada", conferida pelo texto (A10).
 */
export function CampoSubstancia({
  valor,
  aoMudar,
  name,
}: {
  valor: OpcaoSubstancia | null;
  aoMudar: (v: OpcaoSubstancia | null) => void;
  name?: string;
}) {
  const buscar = async (termo: string): Promise<OpcaoSubstancia[]> => {
    const achadas = buscarSubstancias(termo).map((s) => ({
      codigo: s.codigo,
      nome: s.nomes[0],
      tipo: s.tipo,
    }));
    const texto = termo.trim();
    const exata = substanciaDoTexto(texto);
    return texto.length >= 2 && !exata ? [...achadas, { nome: texto }] : achadas;
  };
  return (
    <Combobox<OpcaoSubstancia>
      name={name}
      buscar={buscar}
      atraso={0}
      valor={valor}
      aoMudar={aoMudar}
      paraTexto={(s) => s.nome}
      chave={(s) => s.codigo ?? `texto:${s.nome}`}
      renderizarOpcao={(s) => (s.codigo ? s.nome : tal.campos.usarTexto(s.nome))}
    />
  );
}
