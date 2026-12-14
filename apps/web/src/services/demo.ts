/**
 * "Restaurar dados de exemplo" (13.5): apaga os dados locais e semeia de novo,
 * já gravando no storage para que as outras abas recebam os mesmos dados.
 * Desde a Fase 15, inclui as coleções dos módulos operacionais (usado só na vitrine `/ui`).
 */
import {
  repoAtividades,
  repoBloqueios,
  repoConsultas,
  repoEspera,
  repoMedicos,
  repoPacientes,
} from './colecoes';
import { garantirSemeadura } from './colecoes-operacoes';
import { resetar } from './repositorio';

export function restaurarDadosExemplo(): void {
  resetar();
  for (const repo of [
    repoPacientes,
    repoMedicos,
    repoConsultas,
    repoAtividades,
    repoBloqueios,
    repoEspera,
  ]) {
    repo.todos();
  }
  garantirSemeadura();
}
