import type {
  PaymentLine,
} from '../../domain/payments'

export type PaymentExport = {
  fileName: string
  content: string
  mimeType: string
}

const CSV_SEPARATOR = ','

const CSV_HEADERS = [
  'asistente_id',
  'nombre_asistente',
  'categoria',
  'anio',
  'mes',
  'minutos_ordinarios',
  'minutos_con_recargo',
  'minutos_no_remunerados',
  'minutos_remunerados',
  'minutos_trabajados',
  'monto_ordinario_crc',
  'monto_con_recargo_crc',
  'monto_total_crc',
]

// Escape CSV text fields and prevent
// spreadsheet formula injection.

function escapeCSVText(
  value: string
): string {
  let text = value

  if (
    /^\s*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = `'${text}`
  }

  const escaped = text.replaceAll(
    '"',
    '""'
  )

  return `"${escaped}"`
}

// Format numeric values independently
// of the browser's locale.

function formatNumber(
  value: number
): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(
      'El archivo contiene un valor numérico inválido.'
    )
  }

  return value.toFixed(2)
}

// Generate the CSV file name.

export function getPaymentExportFileName(
  year: number,
  month: number
): string {
  const formattedMonth = String(
    month
  ).padStart(2, '0')

  return `compulab-liquidacion-${year}-${formattedMonth}.csv`
}

// Generate the CSV content.

export function generatePaymentCSV(
  year: number,
  month: number,
  lines: ReadonlyArray<Readonly<PaymentLine>>
): string {
  const rows: string[] = [
    CSV_HEADERS.join(CSV_SEPARATOR),
  ]

  const sortedLines = [...lines].sort(
    (a, b) =>
      a.assistantId.localeCompare(
        b.assistantId
      )
  )

  for (const line of sortedLines) {
    const paidMinutes =
      line.regularMinutes +
      line.surchargeMinutes

    const workedMinutes =
      paidMinutes +
      line.unpaidMinutes

    const row = [
      escapeCSVText(line.assistantId),
      escapeCSVText(line.assistantName),
      escapeCSVText(line.category),

      String(year),
      String(month),

      formatNumber(line.regularMinutes),
      formatNumber(line.surchargeMinutes),
      formatNumber(line.unpaidMinutes),

      formatNumber(paidMinutes),
      formatNumber(workedMinutes),

      formatNumber(line.regularAmount),
      formatNumber(line.surchargeAmount),
      formatNumber(line.totalAmount),
    ]

    rows.push(
      row.join(CSV_SEPARATOR)
    )
  }

  return rows.join('\r\n') + '\r\n'
}

// Generate the complete export representation.

export function createPaymentExport(
  year: number,
  month: number,
  lines: ReadonlyArray<Readonly<PaymentLine>>
): PaymentExport {
  return {
    fileName: getPaymentExportFileName(
      year,
      month
    ),

    content: generatePaymentCSV(
      year,
      month,
      lines
    ),

    mimeType: 'text/csv;charset=utf-8',
  }
}
