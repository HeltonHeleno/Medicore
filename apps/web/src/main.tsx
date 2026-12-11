// Fase 30: antes de tudo (o CSP não libera `eval`; ver o arquivo).
import './zod-sem-eval';
import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { iniciarMonitoramento } from './monitoramento';

// Fase 39 (BL-51.4): a densidade das tabelas já na primeira pintura (o resto das preferências vem
// depois, em `components/perfil/preferencias-locais.ts`, carregado sob demanda).
try {
  if (JSON.parse(localStorage.getItem('medicore-preferencias') ?? '{}').densidade === 'compacta')
    document.documentElement.dataset.densidade = 'compacta';
} catch {
  /* preferências ilegíveis: densidade padrão */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Monitoramento de erros (Fase 23): o SDK só carrega se houver DSN, quando o navegador fica livre.
iniciarMonitoramento();

// Módulos operacionais: retenção diária (A15) e, em desenvolvimento, as invariantes (A17).
// Carregados sob demanda, quando o navegador fica livre, para não pesar na primeira abertura.
const iniciarOperacoes = () =>
  void import('./services/inicializacao-operacoes')
    .then((m) => m.iniciarOperacoes())
    .catch(() => {});
if ('requestIdleCallback' in window) requestIdleCallback(iniciarOperacoes, { timeout: 5000 });
else setTimeout(iniciarOperacoes, 2000);
