import { SePode } from '../../components/acesso/SePode';
import { CardAlergias } from '../../components/alergias/CardAlergias';
import { situacaoAlergias, textoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { tau } from '@medicore/dominio/i18n/pt-BR/auditoria';
import { HistoricoAcesso } from '../../components/auditoria/HistoricoAcesso';
import { COM_LOGIN } from '../../services/acesso';
import {
  ArrowLeft,
  Baby,
  CalendarPlus,
  GitMerge,
  Eye,
  FileText,
  EyeOff,
  Pencil,
  Trash2,
  UserCheck,
  UserRoundSearch,
  UserX,
} from 'lucide-react';
import { tdoc } from '@medicore/dominio/i18n/pt-BR/documentos';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { textoConsentimento } from '@medicore/dominio/utils/lembretes';
import { useOperadoras } from '../../hooks/useConvenios';
import { CardDuplicados } from '../../components/pacientes/CardDuplicados';
import { DialogoRecemNascido } from '../../components/pacientes/DialogoRecemNascido';
import { SeloIdentificacao } from '../../components/pacientes/SeloIdentificacao';
import {
  formatarNumeroDocumento,
  identificacaoDe,
  ocultarNumeroDocumento,
  semDocumentoAinda,
} from '@medicore/dominio/utils/documentos';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertaAlergias } from '../../components/pacientes/AlertaAlergias';
import { CardConsultasPaciente } from '../../components/pacientes/CardConsultasPaciente';
import { SituacaoHospitalarPaciente } from '../../components/pacientes/SituacaoHospitalar';
import { Avatar } from '../../components/ui/Avatar';
import { BadgeSituacao } from '../../components/ui/BadgeSituacao';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DescricaoLista } from '../../components/ui/lista/DescricaoLista';
import { MenuAcoes } from '../../components/ui/lista/MenuAcoes';
import { NaoEncontrado } from '../../components/ui/NaoEncontrado';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useAcoesPaciente } from '../../hooks/useAcoesPaciente';
import { useAgenda, usePaciente } from '../../hooks/useDados';
import { useVoltarPara } from '../../hooks/useFiltrosUrl';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { ErroNaoEncontrado } from '@medicore/dominio/erros';
import { nomeExibicaoPaciente } from '../../services/pacientes';
import { dataDoInstante, formatarData, hojeNoFuso, idade } from '@medicore/dominio/utils/datas';
import {
  mascararCep,
  mascararCpf,
  mascararTelefone,
  ocultarCpf,
} from '@medicore/dominio/utils/mascaras';
import { agora } from '@medicore/dominio/utils/relogio';

const p = t.pacientes;

/**
 * /pacientes/:id — cadastro completo, alergias em destaque, situação e histórico hospitalar
 * (20.10), consultas e ações (P3–P5).
 */
export default function DetalhePaciente() {
  const { id = '' } = useParams();
  const { data: paciente, erro, recarregar } = usePaciente(id);
  const agenda = useAgenda({ pacienteId: id });
  const operadoras = useOperadoras();
  const acoes = useAcoesPaciente();
  const voltarPara = useVoltarPara('/pacientes');
  const [mostrarCpf, setMostrarCpf] = useState(false);
  const [rnAberto, setRnAberto] = useState(false);

  if (erro instanceof ErroNaoEncontrado) {
    return (
      <NaoEncontrado
        titulo={t.erros.pacienteNaoEncontrado}
        descricao={p.naoEncontradoDescricao}
        voltarPara="/pacientes"
        rotuloVoltar={p.voltarLista}
      />
    );
  }
  if (erro) return <ErrorState aoTentarNovamente={recarregar} />;
  if (!paciente) {
    return (
      <div aria-busy="true" className="space-y-4">
        <SkeletonLinhas />
      </div>
    );
  }

  const nome = nomeExibicaoPaciente(paciente);
  const alvo = { id: paciente.id, nomeExibicao: nome };
  const consultas = agenda.data ?? [];
  const momento = agora().getTime();
  const proximas = consultas.filter(
    (c) => c.status === 'agendada' && new Date(c.inicio).getTime() >= momento,
  );
  const historico = consultas.filter((c) => !proximas.includes(c)).reverse();
  const podeExcluir = agenda.data !== null && consultas.length === 0;
  const conv = paciente.convenio;
  const vencido = conv.tipo === 'convenio' && conv.validade && conv.validade < hojeNoFuso();
  const nomePlano =
    conv.tipo === 'convenio' && conv.planoId
      ? operadoras.data
          ?.find((o) => o.id === conv.operadoraId)
          ?.planos.find((pl) => pl.id === conv.planoId)?.nome
      : undefined;
  const doc = paciente.documento;
  const semDoc = paciente.semDocumento;
  const botaoMostrar = (
    <button
      type="button"
      aria-pressed={mostrarCpf}
      onClick={() => setMostrarCpf((v) => !v)}
      className="inline-flex items-center gap-1 rounded text-[13px] font-medium text-on-primary-light hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      {mostrarCpf ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
      {mostrarCpf ? p.ocultarCpf : p.mostrarCpf}
    </button>
  );
  // Fase 32 (BL-13.1): a linha do documento depende do tipo de identificação.
  const linhaDocumento = paciente.cpf
    ? {
        termo: p.campos.cpf,
        descricao: (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="tabular-nums">
              {mostrarCpf ? mascararCpf(paciente.cpf) : ocultarCpf(paciente.cpf)}
            </span>
            {botaoMostrar}
          </span>
        ),
      }
    : doc
      ? {
          termo: t.identificacao.tipos[doc.tipo],
          descricao: (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="tabular-nums">
                {mostrarCpf || doc.numero.includes('*')
                  ? formatarNumeroDocumento(doc)
                  : ocultarNumeroDocumento(doc)}
              </span>
              {!doc.numero.includes('*') && botaoMostrar}
              {doc.paisEmissor && (
                <span className="text-text-muted">
                  ({tdoc.detalhe.pais}: {doc.paisEmissor})
                </span>
              )}
            </span>
          ),
        }
      : {
          termo: tdoc.detalhe.documento,
          descricao: (
            <span>
              {t.identificacao.motivos[semDoc?.motivo ?? 'outro']}
              {semDoc?.horaNascimento && ` ${tdoc.detalhe.hora(semDoc.horaNascimento)}`}
              {semDoc?.descricao && (
                <span className="mt-0.5 block text-[13px] text-text-muted">{semDoc.descricao}</span>
              )}
            </span>
          ),
        };

  return (
    <>
      <Link
        to={voltarPara}
        className="mb-3 inline-flex items-center gap-1.5 rounded text-[13.5px] text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <ArrowLeft size={15} aria-hidden />
        {p.voltarLista}
      </Link>
      <CabecalhoPagina
        titulo={nome}
        breadcrumbFinal={nome}
        aoLadoDoTitulo={
          <span className="inline-flex flex-wrap gap-1.5">
            <BadgeSituacao ativo={paciente.ativo} />
            <SeloIdentificacao identificacao={identificacaoDe(paciente)} motivo={semDoc?.motivo} />
            {situacaoAlergias(paciente).textoARevisar && (
              <span className="inline-flex items-center rounded border border-warning/50 bg-card px-2 py-1 text-[12px] leading-none font-medium text-text">
                {t.pacientes.alergiasARevisar}
              </span>
            )}
          </span>
        }
        descricao={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Avatar nome={nome} tamanho={28} className="ring-0" />
            {p.anos(idade(paciente.dataNascimento))}
            {paciente.nomeSocial && (
              <span>
                {p.nomeCivil}: {paciente.nome}
              </span>
            )}
          </span>
        }
        acoes={
          <>
            <SePode acao="pacientes.editar">
              <ButtonLink
                to={`/pacientes/${id}/editar`}
                variante="contorno"
                iconeEsquerda={<Pencil size={16} />}
              >
                {p.acoes.editar}
              </ButtonLink>
            </SePode>
            {paciente.ativo && (
              <ButtonLink
                to={`/consultas/nova?pacienteId=${id}`}
                iconeEsquerda={<CalendarPlus size={16} />}
              >
                {p.acoes.agendar}
              </ButtonLink>
            )}
            <MenuAcoes
              nome={nome}
              acoes={[
                paciente.ativo
                  ? {
                      rotulo: p.acoes.inativar,
                      icone: UserX,
                      perigo: true,
                      aoClicar: () => void acoes.inativar(alvo),
                      permissao: 'pacientes.editar' as const,
                    }
                  : {
                      rotulo: p.acoes.reativar,
                      icone: UserCheck,
                      aoClicar: () => void acoes.reativar(alvo),
                      permissao: 'pacientes.editar' as const,
                    },
                // Fase 32 (BL-13.2, BL-13.4)
                ...(paciente.ativo && paciente.sexo === 'feminino'
                  ? [
                      {
                        rotulo: tdoc.rn.acao,
                        icone: Baby,
                        aoClicar: () => setRnAberto(true),
                        permissao: 'pacientes.editar' as const,
                      },
                    ]
                  : []),
                ...(!paciente.unidoA
                  ? [
                      {
                        rotulo: tdoc.uniao.titulo,
                        icone: GitMerge,
                        href: `/pacientes/${id}/unir`,
                        permissao: 'pacientes.unir' as const,
                      },
                    ]
                  : []),
                ...(podeExcluir
                  ? [
                      {
                        rotulo: p.acoes.excluir,
                        icone: Trash2,
                        perigo: true,
                        aoClicar: () => void acoes.excluir(alvo),
                        permissao: 'pacientes.editar' as const,
                      },
                    ]
                  : []),
                // Fase 29 (BL-03.4): relatório ao titular, para imprimir ou salvar em PDF.
                ...(COM_LOGIN
                  ? [
                      {
                        rotulo: tau.titular.botao,
                        icone: FileText,
                        href: `/pacientes/${id}/titular`,
                        permissao: 'titular.atender' as const,
                      },
                    ]
                  : []),
              ]}
            />
          </>
        }
      />

      {rnAberto && (
        <DialogoRecemNascido mae={paciente} aberto aoFechar={() => setRnAberto(false)} />
      )}

      <div className="space-y-5">
        {paciente.unidoA && (
          <p className="rounded-[var(--radius-card)] border border-border bg-bg px-4 py-3 text-[14px]">
            {tdoc.detalhe.unidoA}{' '}
            <Link
              to={`/pacientes/${paciente.unidoA.pacienteId}`}
              className="font-medium text-on-primary-light underline underline-offset-2"
            >
              {tdoc.detalhe.abrirUnido}
            </Link>
          </p>
        )}
        {paciente.ativo && semDocumentoAinda(paciente) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-warning/40 bg-card px-4 py-3">
            <p className="text-[14px]">{tdoc.detalhe.identificarAjuda}</p>
            <SePode acao="pacientes.editar">
              <ButtonLink
                to={`/pacientes/${id}/editar`}
                variante="contorno"
                iconeEsquerda={<UserRoundSearch size={16} />}
              >
                {tdoc.detalhe.identificar}
              </ButtonLink>
            </SePode>
          </div>
        )}
        {!paciente.ativo && !paciente.unidoA && (
          <p className="rounded-[var(--radius-card)] border border-border bg-bg px-4 py-3 text-[14px]">
            {p.inativoDesde(
              paciente.inativadoEm ? formatarData(dataDoInstante(paciente.inativadoEm)) : '—',
              paciente.motivoInativacao,
            )}
          </p>
        )}
        <AlertaAlergias
          alergias={textoAlergias(paciente)}
          semAlergias={situacaoAlergias(paciente).semAlergiasConhecidas}
        />
        <SituacaoHospitalarPaciente pacienteId={paciente.id} ativo={paciente.ativo} />

        <div className="grid gap-5 lg:grid-cols-2">
          <Card titulo={p.cards.dadosPessoais}>
            <DescricaoLista
              itens={[
                ...(paciente.nomeSocial ? [{ termo: p.nomeCivil, descricao: paciente.nome }] : []),
                linhaDocumento,
                ...(paciente.maeId
                  ? [
                      {
                        termo: tdoc.detalhe.mae,
                        descricao: (
                          <Link
                            to={`/pacientes/${paciente.maeId}`}
                            className="font-medium text-on-primary-light underline underline-offset-2"
                          >
                            {paciente.responsavel?.parentesco === t.identificacao.parentescoMae
                              ? paciente.responsavel.nome
                              : tdoc.detalhe.mae}
                          </Link>
                        ),
                      },
                    ]
                  : []),
                {
                  termo: p.campos.dataNascimento,
                  descricao: `${formatarData(paciente.dataNascimento)} (${p.anos(idade(paciente.dataNascimento))})`,
                },
                { termo: p.campos.sexo, descricao: p.sexos[paciente.sexo] },
              ]}
            />
          </Card>

          <Card titulo={p.cards.contato}>
            <DescricaoLista
              itens={[
                { termo: p.campos.telefone, descricao: mascararTelefone(paciente.telefone) },
                { termo: p.campos.email, descricao: paciente.email },
                // Fase 46 (BL-15.1): os canais aceitos para os lembretes, com quando e quem.
                {
                  termo: tlb.consentimento,
                  descricao: textoConsentimento(paciente.consentimentoContato),
                  largo: true,
                },
                {
                  termo: p.secoes.endereco,
                  largo: true,
                  descricao: paciente.endereco
                    ? p.enderecoFormatado({
                        ...paciente.endereco,
                        cep: mascararCep(paciente.endereco.cep),
                      })
                    : undefined,
                },
              ]}
            />
          </Card>

          {paciente.responsavel && (
            <Card titulo={p.cards.responsavel}>
              <DescricaoLista
                itens={[
                  { termo: p.campos.responsavelNome, descricao: paciente.responsavel.nome },
                  { termo: p.campos.parentesco, descricao: paciente.responsavel.parentesco },
                  {
                    termo: p.campos.responsavelCpf,
                    descricao: paciente.responsavel.cpf
                      ? ocultarCpf(paciente.responsavel.cpf)
                      : undefined,
                  },
                  {
                    termo: p.campos.responsavelTelefone,
                    descricao: mascararTelefone(paciente.responsavel.telefone),
                  },
                ]}
              />
            </Card>
          )}

          <Card titulo={p.cards.convenio}>
            <DescricaoLista
              itens={
                conv.tipo === 'convenio'
                  ? [
                      conv.operadoraId
                        ? { termo: tcv.operadora, descricao: conv.nome }
                        : {
                            termo: p.campos.convenioNome,
                            descricao: (
                              <>
                                {conv.nome}
                                <span className="mt-0.5 block text-[13px] text-warning">
                                  {tcv.aRevisar}
                                </span>
                              </>
                            ),
                          },
                      ...(conv.operadoraId
                        ? [{ termo: tcv.plano, descricao: nomePlano ?? tcv.semPlano }]
                        : []),
                      { termo: p.campos.carteirinha, descricao: conv.carteirinha },
                      {
                        termo: p.campos.validade,
                        descricao: conv.validade ? (
                          <>
                            {formatarData(conv.validade)}
                            {vencido && (
                              <span className="mt-0.5 block text-[13px] text-warning">
                                {p.convenioVencido}
                              </span>
                            )}
                          </>
                        ) : undefined,
                      },
                    ]
                  : [{ termo: p.campos.tipoConvenio, descricao: p.campos.particular }]
              }
            />
          </Card>

          <Card titulo={p.cards.clinicas}>
            <DescricaoLista
              itens={[
                { termo: p.campos.tipoSanguineo, descricao: paciente.tipoSanguineo },
                { termo: p.campos.observacoes, descricao: paciente.observacoes, largo: true },
              ]}
            />
          </Card>

          {/* Fase 33 (BL-18): alergias estruturadas, inativas e o texto antigo a revisar. */}
          <CardAlergias paciente={paciente} aoMudar={recarregar} />

          {!paciente.unidoA && <CardDuplicados pacienteId={paciente.id} />}

          {paciente.contatoEmergencia && (
            <Card titulo={p.cards.emergencia}>
              <DescricaoLista
                itens={[
                  { termo: p.campos.emergenciaNome, descricao: paciente.contatoEmergencia.nome },
                  {
                    termo: p.campos.emergenciaParentesco,
                    descricao: paciente.contatoEmergencia.parentesco,
                  },
                  {
                    termo: p.campos.emergenciaTelefone,
                    descricao: mascararTelefone(paciente.contatoEmergencia.telefone),
                  },
                ]}
              />
            </Card>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <CardConsultasPaciente
            titulo={p.cards.proximas}
            consultas={proximas}
            vazio={p.semProximas}
          />
          <CardConsultasPaciente
            titulo={p.cards.historico}
            consultas={historico}
            vazio={p.semHistorico}
            paginado
          />
        </div>
        <HistoricoAcesso pacienteId={id} />
      </div>
    </>
  );
}
