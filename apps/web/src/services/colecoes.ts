/**
 * As coleções persistidas do sistema. Cada uma é semeada com os dados de exemplo
 * na primeira leitura (ou depois de "Restaurar dados de exemplo").
 */
import { semearAtividades } from '@medicore/dominio/seeds/atividades';
import { semearConsultas } from '@medicore/dominio/seeds/consultas';
import { semearMedicos } from '@medicore/dominio/seeds/medicos';
import { semearPacientes } from '@medicore/dominio/seeds/pacientes';
import type {
  Atividade,
  BloqueioAgenda,
  Consulta,
  ItemEspera,
  Medico,
  Paciente,
} from '@medicore/dominio/types';
import { criarRepositorio } from './repositorio';

export const repoPacientes = criarRepositorio<Paciente>('pacientes', semearPacientes);
export const repoMedicos = criarRepositorio<Medico>('medicos', semearMedicos);
export const repoConsultas = criarRepositorio<Consulta>('consultas', semearConsultas);
export const repoAtividades = criarRepositorio<Atividade>('atividades', semearAtividades);
/** Fase 31 (BL-10.2): começa vazia (os dados de exemplo não têm bloqueios). */
export const repoBloqueios = criarRepositorio<BloqueioAgenda>('bloqueios', () => []);
/** Fase 44 (BL-12.2): a lista de espera também começa vazia. */
export const repoEspera = criarRepositorio<ItemEspera>('lista_espera', () => []);
