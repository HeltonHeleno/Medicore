/**
 * Fase 35 (BL-23, D40) — Textos da CID-10: o campo com busca, o diagnóstico e os erros (R-CID1).
 * Importado só pelos módulos de leitos e emergência, fora do pacote inicial.
 */
export const tcid = {
  campos: {
    principal: 'CID principal',
    principalDica: 'Busque pelo código (J18.9) ou pela descrição (pneumonia).',
    secundarios: 'CIDs secundários',
    secundariosDica: 'Opcionais, até 5.',
    adicionarSecundario: 'Adicionar CID secundário',
    removerSecundario: (codigo: string) => `Remover o CID secundário ${codigo}`,
    secundario: (n: number) => `CID secundário ${n}`,
    placeholder: 'Código ou descrição',
    limpar: 'Limpar o CID',
  },
  busca: {
    carregando: 'Carregando a tabela CID-10…',
    nada: 'Nenhum CID encontrado.',
    resultados: (n: number) => (n === 1 ? '1 CID encontrado' : `${n} CIDs encontrados`),
    soFeminino: 'só sexo feminino',
    soMasculino: 'só sexo masculino',
    asterisco: 'código asterisco',
  },
  rotulos: {
    diagnostico: 'Diagnóstico (CID-10)',
    principal: 'Principal',
    secundarios: 'Secundários',
    semCid: 'Sem CID informado',
  },
  linhaDoTempo: (rotulo: string) => `CID ${rotulo}`,
  erros: {
    obrigatorio: 'Informe o CID principal.',
    invalido: 'Informe um CID válido (ex.: J18.9).',
    naoEncontrado: 'CID não encontrado na tabela CID-10.',
    naoEscolhivel: 'Esta categoria tem subcategorias: escolha uma delas (ex.: J18.9).',
    asterisco: 'Código asterisco (*) não pode ser o CID principal.',
    sexo: (s: 'F' | 'M') =>
      s === 'F' ? 'Este CID é só para o sexo feminino.' : 'Este CID é só para o sexo masculino.',
    repetido: 'Este CID já foi informado.',
    tabelaIndisponivel: 'A tabela CID-10 não está carregada. Tente de novo em instantes.',
  },
};
