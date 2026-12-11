/**
 * Fase 40 (BL-17, D44) — Textos do campo de data, de hora e do calendário. Ficam fora do pacote
 * inicial (os formulários e o calendário são carregados sob demanda).
 */
export const tcd = {
  formatoData: 'dd/mm/aaaa',
  formatoHora: 'hh:mm',
  formatoDataHora: 'dd/mm/aaaa hh:mm',
  /** Lido junto do rótulo do campo (o formato esperado). */
  ajudaData: 'Formato dd/mm/aaaa',
  ajudaHora: 'Formato hh:mm (24 horas)',
  ajudaDataHora: 'Formato dd/mm/aaaa hh:mm (24 horas)',
  abrirCalendario: 'Escolher a data no calendário',
  abrirCalendarioDe: (rotulo: string) => `Escolher no calendário: ${rotulo}`,
  calendario: 'Calendário',
  mesAnterior: 'Mês anterior',
  proximoMes: 'Próximo mês',
  anoAnterior: 'Ano anterior',
  proximoAno: 'Próximo ano',
  hoje: 'Hoje',
  fechar: 'Fechar o calendário',
  instrucoes:
    'Setas mudam o dia; Page Up e Page Down, o mês (com Shift, o ano); Home e End, o começo e o fim da semana; Enter escolhe; Esc fecha.',
  /** Cabeçalho das colunas (domingo primeiro, como os calendários brasileiros). */
  diasCurtos: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'],
  diasLongos: [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ],
  meses: [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ],
  mesAno: (mes: string, ano: number) => `${mes} de ${ano}`,
  /** "segunda-feira, 23 de novembro de 2026" (nome acessível de cada dia). */
  diaPorExtenso: (semana: string, dia: number, mes: string, ano: number) =>
    `${semana}, ${dia} de ${mes} de ${ano}`,
  indisponivel: 'fora do período permitido',
  selecionado: 'selecionado',
};
