/**
 * Fase 39 (BL-51.4) — Preferências: tema, página inicial, densidade e idioma. Com login, ficam na
 * conta; sem login, neste navegador. Valem na hora.
 * Fase 42 (BL-06.3): o aviso sonoro opcional (desligado por padrão).
 */
import {
  DENSIDADES,
  IDIOMAS,
  PAGINAS_INICIAIS,
  TEMAS,
  type Preferencias,
} from '@medicore/dominio/config/preferencias';
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import { Save } from 'lucide-react';
import { useState } from 'react';
import { usePode } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import { COM_LOGIN } from '../../services/acesso';
import { salvarPreferencias } from '../../services/perfil';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Checkbox } from '../ui/form/Checkbox';
import { Campo } from '../ui/form/Campo';
import { Select } from '../ui/form/Select';
import { mensagem } from './erros';
import { aplicarPreferencias } from './preferencias-locais';

const p = tpf.preferencias;

export function CartaoPreferencias({ iniciais }: { iniciais: Preferencias }) {
  const toast = useToast();
  const pode = usePode();
  const [valor, setValor] = useState(iniciais);
  const [salvando, setSalvando] = useState(false);
  const paginas = PAGINAS_INICIAIS.filter(
    (pg) => pg !== '/relatorios' || pode('relatorios.ver') || pode('relatorios.farmacia'),
  );

  async function salvar() {
    setSalvando(true);
    try {
      const salvas = await salvarPreferencias(valor);
      aplicarPreferencias(salvas);
      toast.sucesso(p.salvas);
    } catch (e) {
      toast.erro(mensagem(e, tpf.falha));
    } finally {
      setSalvando(false);
    }
  }

  const mudar = <K extends keyof Preferencias>(k: K, v: string) =>
    setValor((x) => ({ ...x, [k]: v as Preferencias[K] }));

  return (
    <Card titulo={p.titulo}>
      <p className="mb-4 text-[13.5px] text-text-muted">
        {COM_LOGIN ? p.descricao : p.descricaoLocal}
      </p>
      <form
        noValidate
        className="grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <Campo rotulo={p.tema} nome="tema">
          <Select
            vazia={false}
            value={valor.tema}
            onChange={(e) => mudar('tema', e.target.value)}
            opcoes={TEMAS.map((t) => ({ valor: t, rotulo: p.temas[t] }))}
          />
        </Campo>
        <Campo rotulo={p.paginaInicial} nome="paginaInicial" dica={p.paginaInicialAjuda}>
          <Select
            vazia={false}
            value={valor.paginaInicial}
            onChange={(e) => mudar('paginaInicial', e.target.value)}
            opcoes={paginas.map((pg) => ({ valor: pg, rotulo: p.paginas[pg] }))}
          />
        </Campo>
        <Campo rotulo={p.densidade} nome="densidade">
          <Select
            vazia={false}
            value={valor.densidade}
            onChange={(e) => mudar('densidade', e.target.value)}
            opcoes={DENSIDADES.map((d) => ({ valor: d, rotulo: p.densidades[d] }))}
          />
        </Campo>
        <Campo rotulo={p.idioma} nome="idioma" dica={p.idiomaAjuda}>
          <Select
            vazia={false}
            value={valor.idioma}
            onChange={(e) => mudar('idioma', e.target.value)}
            opcoes={IDIOMAS.map((i) => ({ valor: i, rotulo: p.idiomas[i] }))}
          />
        </Campo>
        <Checkbox
          className="md:col-span-2"
          name="somAlertas"
          rotulo={p.somAlertas}
          descricao={p.somAlertasAjuda}
          checked={valor.somAlertas}
          onChange={(e) => setValor((x) => ({ ...x, somAlertas: e.target.checked }))}
        />
        <div className="flex justify-end md:col-span-2">
          <Button type="submit" iconeEsquerda={<Save size={17} />} disabled={salvando}>
            {p.salvar}
          </Button>
        </div>
      </form>
    </Card>
  );
}
