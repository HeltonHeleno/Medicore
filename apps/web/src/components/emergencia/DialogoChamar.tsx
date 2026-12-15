import { useEffect, useState } from 'react';
import { SALAS_CHAMADA } from '@medicore/dominio/config/salas-emergencia';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { te } from '@medicore/dominio/i18n/pt-BR/emergencia';
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import { chamar, medicosParaChamar } from '../../services/emergencia';
import { nomeExibicaoMedico } from '../../services/medicos';
import type { AtendimentoDetalhado, Medico } from '@medicore/dominio/types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Select } from '../ui/form/Select';
import { SkeletonLinhas } from '../ui/Skeleton';

const d = te.dialogos;
/** Último médico escolhido **nesta aba** (sessionStorage; falha silenciosa, R-E7). */
const CHAVE = 'medicore:emergencia:ultimoMedico';
/** Fase 50: a última sala escolhida nesta aba (cada consultório chama da sua). */
const CHAVE_SALA = 'medicore:emergencia:ultimaSala';
const lerUltimo = (chave = CHAVE) => {
  try {
    return sessionStorage.getItem(chave) ?? '';
  } catch {
    return '';
  }
};
const guardarUltimo = (id: string, chave = CHAVE) => {
  try {
    sessionStorage.setItem(chave, id);
  } catch {
    // Armazenamento indisponível: só não lembra a escolha.
  }
};
const salaGuardada = () => {
  const s = lerUltimo(CHAVE_SALA);
  return (SALAS_CHAMADA as readonly string[]).includes(s) ? s : '';
};

interface DialogoChamarProps {
  atendimento: AtendimentoDetalhado | null;
  aoFechar: () => void;
  aoChamado: (medicoNome: string) => void;
  aoErro: (erro: unknown) => void;
}

/** E3: escolhe o médico (os da Emergência primeiro; o último escolhido vem marcado). */
export function DialogoChamar({ atendimento, aoFechar, aoChamado, aoErro }: DialogoChamarProps) {
  const [medicos, setMedicos] = useState<Medico[] | null>(null);
  const [medicoId, setMedicoId] = useState('');
  const [sala, setSala] = useState(salaGuardada);
  const [erro, setErro] = useState<string | undefined>();
  const [erroSala, setErroSala] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);

  const [idAntes, setIdAntes] = useState(atendimento?.id);
  if (atendimento?.id !== idAntes) {
    setIdAntes(atendimento?.id);
    setErro(undefined);
    setErroSala(undefined);
    setEnviando(false);
    setMedicoId('');
    setSala(salaGuardada());
  }

  useEffect(() => {
    if (!atendimento) return;
    let ativo = true;
    void medicosParaChamar().then((lista) => {
      if (!ativo) return;
      setMedicos(lista);
      const ultimo = lerUltimo();
      setMedicoId(lista.some((m) => m.id === ultimo) ? ultimo : (lista[0]?.id ?? ''));
    });
    return () => {
      ativo = false;
    };
  }, [atendimento]);

  async function confirmar() {
    if (!atendimento) return;
    setErro(medicoId ? undefined : d.medico);
    // Fase 50 (BL-31.2): a sala vai para a TV da sala de espera.
    setErroSala(sala ? undefined : t.validacao.selecione);
    if (!medicoId || !sala) return;
    setEnviando(true);
    try {
      await chamar(atendimento.id, medicoId, atendimento.versao, sala);
      guardarUltimo(medicoId);
      guardarUltimo(sala, CHAVE_SALA);
      const m = medicos?.find((x) => x.id === medicoId);
      aoChamado(m ? nomeExibicaoMedico(m) : '');
    } catch (e) {
      setEnviando(false);
      aoErro(e);
    }
  }

  return (
    <Modal
      aberto={atendimento !== null}
      aoFechar={aoFechar}
      titulo={atendimento ? d.chamarTitulo(atendimento.numero) : ''}
      descricao={atendimento?.nomeExibicao}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {te.voltar}
          </Button>
          <Button disabled={enviando || !medicos} onClick={confirmar}>
            {enviando ? te.salvando : te.chamar}
          </Button>
        </>
      }
    >
      {medicos ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void confirmar();
          }}
        >
          <Campo rotulo={d.medico} nome="medicoId" obrigatorio dica={d.medicoDica} erro={erro}>
            <Select
              vazia={false}
              value={medicoId}
              onChange={(e) => setMedicoId(e.target.value)}
              opcoes={medicos.map((m) => ({ valor: m.id, rotulo: nomeExibicaoMedico(m) }))}
            />
          </Campo>
          <Campo
            rotulo={tpc.salaCampo}
            nome="sala"
            obrigatorio
            dica={tpc.salaDica}
            erro={erroSala}
            className="mt-4"
          >
            <Select
              value={sala}
              onChange={(e) => setSala(e.target.value)}
              opcoes={SALAS_CHAMADA.map((x) => ({ valor: x, rotulo: x }))}
            />
          </Campo>
        </form>
      ) : (
        <SkeletonLinhas linhas={1} />
      )}
    </Modal>
  );
}
