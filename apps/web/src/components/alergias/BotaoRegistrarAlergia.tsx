import { Plus } from 'lucide-react';
import { useState } from 'react';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import type { Paciente } from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { obterPaciente } from '../../services/pacientes';
import { SePode } from '../acesso/SePode';
import { Button } from '../ui/Button';
import { DialogoAlergia } from './DialogoAlergia';

/**
 * Fase 33 (BL-18.1): "Registrar alergia" fora do detalhe do paciente (triagem, internação). Lê o
 * paciente na hora do clique, para gravar na versão atual (R-G1).
 */
export function BotaoRegistrarAlergia({
  pacienteId,
  aoSalvar,
}: {
  pacienteId: string;
  aoSalvar?: (p: Paciente) => void;
}) {
  const toast = useToast();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  async function abrir() {
    setAbrindo(true);
    try {
      setPaciente(await obterPaciente(pacienteId));
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    } finally {
      setAbrindo(false);
    }
  }
  return (
    <SePode acao="pacientes.editar">
      <Button
        type="button"
        variante="contorno"
        tamanho="sm"
        disabled={abrindo}
        iconeEsquerda={<Plus size={15} />}
        onClick={() => void abrir()}
      >
        {tal.registrar}
      </Button>
      {paciente && (
        <DialogoAlergia
          paciente={paciente}
          aoFechar={() => setPaciente(null)}
          aoSalvar={aoSalvar}
        />
      )}
    </SePode>
  );
}
