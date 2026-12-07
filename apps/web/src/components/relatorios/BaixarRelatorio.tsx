/**
 * Fase 36 (BL-40.6) — "Baixar" em CSV, Excel ou PDF. No modo API o arquivo vem da API (e a
 * exportação fica na auditoria); no navegador, é gerado aqui.
 */
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import type { FiltrosRelatorio, FormatoExportacao, TipoRelatorio } from '@medicore/dominio/types';
import { FORMATOS_EXPORTACAO } from '@medicore/dominio/types/relatorio';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { baixarRelatorio } from '../../services/relatorios';
import { Button } from '../ui/Button';
import { salvarArquivo } from './salvar-arquivo';

export function BaixarRelatorio({
  tipo,
  filtros,
  desabilitado,
}: {
  tipo: TipoRelatorio;
  filtros: FiltrosRelatorio;
  desabilitado?: boolean;
}) {
  const toast = useToast();
  const [gerando, setGerando] = useState<FormatoExportacao | null>(null);

  const baixar = async (formato: FormatoExportacao) => {
    setGerando(formato);
    try {
      const arquivo = await baixarRelatorio(tipo, filtros, formato);
      salvarArquivo(arquivo);
      toast.sucesso(
        arquivo.auditado ? trl.tela.baixadoAuditoria(arquivo.nome) : trl.tela.baixado(arquivo.nome),
      );
    } catch {
      toast.erro(trl.tela.falhaArquivo);
    } finally {
      setGerando(null);
    }
  };

  return (
    <div role="group" aria-label={trl.tela.baixar} className="flex flex-wrap gap-2 print:hidden">
      {FORMATOS_EXPORTACAO.map((f) => (
        <Button
          key={f}
          variante="contorno"
          tamanho="sm"
          iconeEsquerda={<Download size={15} />}
          disabled={desabilitado || gerando !== null}
          aria-busy={gerando === f || undefined}
          title={trl.formatos[f].descricao}
          onClick={() => void baixar(f)}
        >
          {gerando === f ? trl.tela.baixando : trl.tela.baixarComo(trl.formatos[f].nome)}
        </Button>
      ))}
    </div>
  );
}
