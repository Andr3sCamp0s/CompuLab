import type { PaymentLine } from '../../domain/payments'

export type PaymentExport = { fileName: string; content: string; mimeType: string }

const CSV_HEADERS = 'periodo,carne,nombre,categoria,horas_regulares,horas_con_recargo,horas_sobre_tope_sin_pago,tarifa_hora_crc,porcentaje_recargo,monto_pagar_crc'

function escapeCSVText(value: string): string {
  const text = /^\s*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value
  return /[,"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError('El archivo contiene un valor numérico inválido.')
  return (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2)
}

function compare(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0 }

export function getPaymentExportFileName(year: number, month: number): string {
  return `compulab-liquidacion-${year}-${String(month).padStart(2, '0')}.csv`
}

export function generatePaymentCSV(year: number, month: number, lines: ReadonlyArray<Readonly<PaymentLine>>): string {
  const period = `${year}-${String(month).padStart(2, '0')}`
  const rows = [CSV_HEADERS]
  for (const line of [...lines].sort((a, b) => compare(a.studentId, b.studentId) || compare(a.assistantId, b.assistantId))) {
    rows.push([
      period, escapeCSVText(line.studentId), escapeCSVText(line.assistantName),
      line.category === 'A' ? 'CATEGORIA_1' : 'CATEGORIA_2',
      formatNumber(line.regularMinutes / 60), formatNumber(line.surchargeMinutes / 60),
      formatNumber(line.unpaidMinutes / 60), formatNumber(line.hourlyRate),
      formatNumber(line.surchargePercentage), formatNumber(line.totalAmount),
    ].join(','))
  }
  return rows.join('\n') + '\n'
}

export function createPaymentExport(year: number, month: number, lines: ReadonlyArray<Readonly<PaymentLine>>): PaymentExport {
  return { fileName: getPaymentExportFileName(year, month), content: generatePaymentCSV(year, month, lines), mimeType: 'text/csv;charset=utf-8' }
}
