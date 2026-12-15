/**
 * Fase 47 (BL-16.3) — "Exportar" nas listas: baixa a lista em CSV com os filtros da tela. No modo
 * API o arquivo vem do servidor (CPF oculto para quem não pode ver; a exportação fica na auditoria).
 */
import type { FiltrosExportacao } from '@medicore/dominio/cliente/importacao';
import { tim } from '@medicore/dominio/i18n/pt-BR/importacao';
import type { ListaExportacao } from '@medicore/dominio/types/importacao';
import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { usePermissao } from '../../hooks/useSessao';
import { exportarLista } from '../../services/exportacao';
import { salvarArquivo } from '../relatorios/salvar-arquivo';
import { Button } from '../ui/Button';

export function BotaoExportar<L extends ListaExportacao>({
  lista,
  filtros,
}: {
  lista: L;
  filtros: FiltrosExportacao[L];
}) {
  const pode = usePermissao('listas.exportar');
  const toast = useToast();
  const [gerando, setGerando] = useState(false);
  if (!pode) return null;

  const exportar = async () => {
    setGerando(true);
    try {
      const arquivo = await exportarLista(lista, filtros);
      salvarArquivo(arquivo);
      toast.sucesso(
        arquivo.auditado ? tim.exportadoAuditoria(arquivo.nome) : tim.exportado(arquivo.nome),
      );
    } catch {
      toast.erro(tim.falhaExportar);
    } finally {
      setGerando(false);
    }
  };

  return (
    <Button
      variante="contorno"
      iconeEsquerda={<FileDown size={18} />}
      disabled={gerando}
      aria-busy={gerando || undefined}
      title={tim.exportarDica}
      onClick={() => void exportar()}
    >
      {gerando ? tim.exportando : tim.exportar}
    </Button>
  );
}
