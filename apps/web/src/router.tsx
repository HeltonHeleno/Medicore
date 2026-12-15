import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { ProtegerSessao } from './components/acesso/ProtegerSessao';
import { AppLayout } from './components/layout/AppLayout';
import { CarregandoPagina } from './components/ui/CarregandoPagina';
import { ErroDeRota } from './components/ui/ErroDeRota';
import { itensNavegacao } from './config/navegacao';
import { t } from '@medicore/dominio/i18n/pt-BR';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';
import Placeholder from './pages/Placeholder';
import { COM_LOGIN } from './services/acesso';

/** Metadados de cada rota, lidos por `useMatches()` (título da aba e, na Fase 9, breadcrumb). */
export interface HandleRota {
  titulo: string;
  breadcrumb?: string;
}

const handle = (titulo: string, breadcrumb = titulo): HandleRota => ({ titulo, breadcrumb });

/** Página carregada sob demanda (cada tela vira um arquivo separado no build). */
const pagina = (carregar: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await carregar()).default,
});

/** Pacientes (Fase 10): lista, cadastro, detalhe e edição. */
const rotasPacientes: RouteObject = {
  path: 'pacientes',
  handle: handle(t.pacientes.titulo),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/pacientes/ListaPacientes')),
      handle: { titulo: t.pacientes.titulo },
    },
    {
      path: 'novo',
      lazy: pagina(() => import('./pages/pacientes/NovoPaciente')),
      handle: handle(t.pacientes.novo),
    },
    // Fase 33 (BL-18.4): cadastros com alergias em texto antigo.
    {
      path: 'alergias-a-revisar',
      lazy: pagina(() => import('./pages/pacientes/AlergiasARevisar')),
      handle: handle(t.pacientes.alergiasARevisarTitulo, t.pacientes.alergiasARevisarLink),
    },
    {
      path: ':id',
      handle: handle(t.pacientes.detalhe),
      children: [
        {
          index: true,
          lazy: pagina(() => import('./pages/pacientes/DetalhePaciente')),
          handle: { titulo: t.pacientes.detalhe },
        },
        {
          path: 'editar',
          lazy: pagina(() => import('./pages/pacientes/EditarPaciente')),
          handle: handle(t.pacientes.editar, t.pacientes.editarBreadcrumb),
        },
        // Fase 32 (BL-13.4): comparar e unir dois cadastros.
        {
          path: 'unir',
          lazy: pagina(() => import('./pages/pacientes/UnirPacientes')),
          handle: handle(t.identificacao.unirTitulo, t.identificacao.unirLink),
        },
        // Fase 29 (BL-03.4): relatório ao titular (só com login: os dados vêm da API).
        ...(COM_LOGIN
          ? [
              {
                path: 'titular',
                lazy: pagina(() => import('./pages/pacientes/PedidoTitular')),
                handle: handle(t.pacientes.titular),
              },
            ]
          : []),
      ],
    },
  ],
};

/** Médicos (Fase 11): lista, cadastro, detalhe e edição. */
const rotasMedicos: RouteObject = {
  path: 'medicos',
  handle: handle(t.medicos.titulo),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/medicos/ListaMedicos')),
      handle: { titulo: t.medicos.titulo },
    },
    {
      path: 'novo',
      lazy: pagina(() => import('./pages/medicos/NovoMedico')),
      handle: handle(t.medicos.novo),
    },
    {
      path: ':id',
      handle: handle(t.medicos.detalhe),
      children: [
        {
          index: true,
          lazy: pagina(() => import('./pages/medicos/DetalheMedico')),
          handle: { titulo: t.medicos.detalhe },
        },
        {
          path: 'editar',
          lazy: pagina(() => import('./pages/medicos/EditarMedico')),
          handle: handle(t.medicos.editar, t.medicos.editarBreadcrumb),
        },
      ],
    },
  ],
};

/** Consultas (Fase 12): agenda, agendamento, detalhe e reagendamento. */
const rotasConsultas: RouteObject = {
  path: 'consultas',
  handle: handle(t.agenda.titulo),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/consultas/Agenda')),
      handle: { titulo: t.agenda.titulo },
    },
    {
      path: 'nova',
      lazy: pagina(() => import('./pages/consultas/NovaConsulta')),
      handle: handle(t.agenda.nova),
    },
    {
      // Fase 31 (BL-10.2–10.4)
      path: 'bloqueios',
      lazy: pagina(() => import('./pages/consultas/Bloqueios')),
      handle: handle(t.agenda.bloqueiosTitulo, t.agenda.bloqueiosLink),
    },
    {
      // Fase 44 (BL-12.2–12.4)
      path: 'espera',
      lazy: pagina(() => import('./pages/consultas/ListaEspera')),
      handle: handle(t.agenda.esperaTitulo, t.agenda.esperaTitulo),
    },
    {
      path: ':id',
      handle: handle(t.agenda.detalhe),
      children: [
        {
          index: true,
          lazy: pagina(() => import('./pages/consultas/DetalheConsulta')),
          handle: { titulo: t.agenda.detalhe },
        },
        {
          path: 'editar',
          lazy: pagina(() => import('./pages/consultas/EditarConsulta')),
          handle: handle(t.agenda.editar, t.agenda.editarBreadcrumb),
        },
      ],
    },
  ],
};

/** Gestão de leitos (Fase 17): mapa, internar, internações e detalhe do leito. */
const rl = t.rotasLeitos;
const rotasLeitos: RouteObject = {
  path: 'leitos',
  handle: handle(t.menu.leitos),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/leitos/MapaLeitos')),
      handle: { titulo: t.menu.leitos },
    },
    {
      path: 'internar',
      lazy: pagina(() => import('./pages/leitos/Internar')),
      handle: handle(rl.internar),
    },
    {
      path: 'internacoes',
      handle: handle(rl.internacoes),
      children: [
        {
          index: true,
          lazy: pagina(() => import('./pages/leitos/ListaInternacoes')),
          handle: { titulo: rl.internacoes },
        },
        {
          path: ':id',
          handle: handle(rl.internacao),
          children: [
            {
              index: true,
              lazy: pagina(() => import('./pages/leitos/DetalheInternacao')),
              handle: { titulo: rl.internacao },
            },
            {
              path: 'editar',
              lazy: pagina(() => import('./pages/leitos/EditarInternacao')),
              handle: handle(rl.editar, rl.editarBreadcrumb),
            },
          ],
        },
      ],
    },
    {
      // Fase 34 (BL-30): setores, quartos e leitos.
      path: 'estrutura',
      lazy: pagina(() => import('./pages/leitos/Estrutura')),
      handle: handle(rl.estrutura, rl.estruturaBreadcrumb),
    },
    {
      // Fase 48 (BL-21.3): o plano de cuidados do plantão (aprazamento e checagem).
      path: 'aprazamento',
      lazy: pagina(() => import('./pages/leitos/Aprazamento')),
      handle: handle(rl.aprazamento),
    },
    {
      path: ':leitoId',
      lazy: pagina(() => import('./pages/leitos/DetalheLeito')),
      handle: handle(rl.leito),
    },
  ],
};

/** Emergência (Fase 18): fila, chegada, histórico, atendimento e triagem. */
const re = t.rotasEmergencia;
const rotasEmergencia: RouteObject = {
  path: 'emergencia',
  handle: handle(t.menu.emergencia),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/emergencia/Fila')),
      handle: { titulo: t.menu.emergencia },
    },
    {
      path: 'chegada',
      lazy: pagina(() => import('./pages/emergencia/RegistrarChegada')),
      handle: handle(re.chegada),
    },
    {
      path: 'historico',
      lazy: pagina(() => import('./pages/emergencia/Historico')),
      handle: handle(re.historico),
    },
    {
      path: ':id',
      handle: handle(re.atendimento),
      children: [
        {
          index: true,
          lazy: pagina(() => import('./pages/emergencia/DetalheAtendimento')),
          handle: { titulo: re.atendimento },
        },
        {
          path: 'triagem',
          lazy: pagina(() => import('./pages/emergencia/Triagem')),
          handle: handle(re.triagem),
        },
      ],
    },
  ],
};

/** Farmácia (Fase 19): estoque, catálogo, entrada, dispensação, movimentações e controlados. */
const rf = t.rotasFarmacia;
const rotasFarmacia: RouteObject = {
  path: 'farmacia',
  handle: handle(t.menu.farmacia),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/farmacia/Estoque')),
      handle: { titulo: t.menu.farmacia },
    },
    {
      path: 'medicamentos',
      children: [
        {
          path: 'novo',
          lazy: pagina(() => import('./pages/farmacia/NovoMedicamento')),
          handle: handle(rf.novoMedicamento),
        },
        {
          path: ':id',
          handle: handle(rf.medicamento),
          children: [
            {
              index: true,
              lazy: pagina(() => import('./pages/farmacia/DetalheMedicamento')),
              handle: { titulo: rf.medicamento },
            },
            {
              path: 'editar',
              lazy: pagina(() => import('./pages/farmacia/EditarMedicamento')),
              handle: handle(rf.editar),
            },
          ],
        },
      ],
    },
    {
      path: 'entrada',
      lazy: pagina(() => import('./pages/farmacia/Entrada')),
      handle: handle(rf.entrada),
    },
    {
      path: 'dispensar',
      lazy: pagina(() => import('./pages/farmacia/Dispensar')),
      handle: handle(rf.dispensar),
    },
    {
      path: 'dispensacoes/:id',
      lazy: pagina(() => import('./pages/farmacia/DetalheDispensacao')),
      handle: handle(rf.dispensacao),
    },
    {
      path: 'movimentacoes',
      lazy: pagina(() => import('./pages/farmacia/Movimentacoes')),
      handle: handle(rf.movimentacoes),
    },
    {
      path: 'vencimentos',
      lazy: pagina(() => import('./pages/farmacia/Vencimentos')),
      handle: handle(rf.vencimentos),
    },
    {
      path: 'controlados',
      lazy: pagina(() => import('./pages/farmacia/Controlados')),
      handle: handle(rf.controlados),
    },
  ],
};

/** Relatórios gerenciais (Fase 36, BL-40): o catálogo e cada relatório. */
const rotasRelatorios: RouteObject = {
  path: 'relatorios',
  handle: handle(t.menu.relatorios),
  children: [
    {
      index: true,
      lazy: pagina(() => import('./pages/relatorios/Catalogo')),
      handle: { titulo: t.menu.relatorios },
    },
    {
      path: ':tipo',
      lazy: pagina(() => import('./pages/relatorios/Relatorio')),
      handle: handle(t.rotasRelatorios.relatorio),
    },
  ],
};

/** Fase 28: telas de acesso, fora do layout (só no modo API, que tem login). */
const rotasAcesso: RouteObject[] = COM_LOGIN
  ? [
      { path: 'entrar', lazy: pagina(() => import('./pages/acesso/Entrar')) },
      { path: 'primeiro-acesso', lazy: pagina(() => import('./pages/acesso/PrimeiroAcesso')) },
      { path: 'esqueci-senha', lazy: pagina(() => import('./pages/acesso/EsqueciSenha')) },
      { path: 'redefinir-senha', lazy: pagina(() => import('./pages/acesso/RedefinirSenha')) },
    ].map((r) => ({
      ...r,
      errorElement: <ErroDeRota />,
      hydrateFallbackElement: <CarregandoPagina />,
    }))
  : [];

/**
 * Fase 46 (BL-15.3): o link do lembrete, público e fora do layout (o paciente não tem login). No
 * modo navegador a página só avisa que os lembretes dependem do servidor.
 */
const rotasPublicas: RouteObject[] = [
  // Fase 50 (BL-31): a TV do painel de chamada (token de dispositivo no modo API; sem login).
  {
    path: 'painel-chamada',
    lazy: pagina(() => import('./pages/painel-chamada/PainelChamada')),
    errorElement: <ErroDeRota />,
    hydrateFallbackElement: <CarregandoPagina />,
  },
  {
    path: 'lembrete/:token',
    lazy: pagina(() => import('./pages/lembrete/Lembrete')),
    errorElement: <ErroDeRota />,
    hydrateFallbackElement: <CarregandoPagina />,
  },
];

/** Itens do menu que já têm telas próprias (os demais usam o Placeholder). */
const COM_TELA = new Set([
  '/configuracoes',
  '/',
  '/pacientes',
  '/medicos',
  '/consultas',
  '/leitos',
  '/emergencia',
  '/farmacia',
  '/relatorios',
]);

/**
 * Árvore de rotas da aplicação.
 *
 * - A rota de layout tem um `errorElement` próprio: se o layout falhar, o erro aparece sozinho.
 * - Uma rota intermediária sem caminho também tem `errorElement`: erros de uma página
 *   aparecem DENTRO do layout, com a sidebar e o cabeçalho funcionando (E-09).
 *
 * `rotasExtras` permite que os testes injetem rotas (ex.: uma página que lança erro).
 */
export function criarRotas(rotasExtras: RouteObject[] = []): RouteObject[] {
  return [
    ...rotasAcesso,
    ...rotasPublicas,
    {
      element: (
        <ProtegerSessao>
          <AppLayout />
        </ProtegerSessao>
      ),
      errorElement: <ErroDeRota />,
      hydrateFallbackElement: <CarregandoPagina />,
      children: [
        {
          errorElement: <ErroDeRota />,
          children: [
            { index: true, element: <Dashboard />, handle: handle(t.menu.painel) },
            rotasPacientes,
            rotasMedicos,
            rotasConsultas,
            rotasLeitos,
            rotasEmergencia,
            rotasFarmacia,
            rotasRelatorios,
            ...itensNavegacao
              .filter((item) => !COM_TELA.has(item.caminho))
              .map<RouteObject>((item) => ({
                path: item.caminho.slice(1),
                element: <Placeholder titulo={item.rotulo} />,
                handle: handle(item.rotulo),
              })),
            {
              // Fase 37 (BL-44): "Ver todas" do sino e as preferências.
              path: 'notificacoes',
              lazy: pagina(() => import('./pages/Notificacoes')),
              handle: handle(t.header.notificacoes),
            },
            {
              path: 'configuracoes',
              lazy: pagina(() => import('./pages/Configuracoes')),
              handle: handle(t.menu.configuracoes),
            },
            {
              path: 'perfil',
              lazy: pagina(() => import('./pages/Perfil')),
              handle: handle(t.userMenu.meuPerfil),
            },
            // Vitrine só em desenvolvimento; carregada sob demanda para não entrar no build.
            ...(import.meta.env.DEV
              ? [
                  {
                    path: 'ui',
                    lazy: async () => ({ Component: (await import('./pages/UiShowcase')).default }),
                    handle: handle(t.vitrine.titulo),
                  },
                ]
              : []),
            ...rotasExtras,
            { path: '*', element: <NotFound />, handle: handle(t.paginas.naoEncontrada) },
          ],
        },
      ],
    },
  ];
}

export const router = createBrowserRouter(criarRotas());
