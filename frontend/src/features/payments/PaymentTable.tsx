import { Card } from '@heroui/react'
import { ReceiptText } from 'lucide-react'

import type {
  PaymentLine,
} from '../../domain/payments'

import {
  formatCurrency,
  formatWorkedHours,
} from '../../services/payments/paymentSelectors'

type PaymentTableProps = {
  lines: ReadonlyArray<Readonly<PaymentLine>>
  totalAmount: number
  isClosed: boolean
}

const headerClassName =
  'whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted'

const cellClassName =
  'whitespace-nowrap px-4 py-4 text-sm'

export default function PaymentTable({
  lines,
  totalAmount,
  isClosed,
}: PaymentTableProps) {
  return (
    <Card className="min-w-0 border border-border bg-surface shadow-none">

      <Card.Content className="gap-5 p-5">

        {/* Header */}

        <div>

          <h2 className="text-lg font-semibold">
            Detalle de liquidación
          </h2>

          <p className="mt-1 text-sm text-muted">
            {isClosed
              ? 'Resultados definitivos del periodo cerrado.'
              : 'Cálculo preliminar de los pagos por asistente.'}
          </p>

        </div>

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">

            <ReceiptText
              size={34}
              className="text-muted"
              aria-hidden="true"
            />

            <h3 className="font-medium">
              No hay pagos registrados
            </h3>

            <p className="text-sm text-muted">
              No existen asistencias válidas para
              liquidar en este periodo.
            </p>

          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">

            <table className="w-full min-w-237.5 border-collapse">

              <thead className="border-b border-border bg-background">

                <tr>

                  <th className={headerClassName}>
                    Asistente
                  </th>

                  <th className={headerClassName}>
                    Categoría
                  </th>

                  <th className={headerClassName}>
                    Horas ordinarias
                  </th>

                  <th className={headerClassName}>
                    Horas con recargo
                  </th>

                  <th className={headerClassName}>
                    No remuneradas
                  </th>

                  <th className={headerClassName}>
                    Monto ordinario
                  </th>

                  <th className={headerClassName}>
                    Monto con recargo
                  </th>

                  <th className={`${headerClassName} text-right`}>
                    Total
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-border">

                {lines.map((line) => (
                  <tr
                    key={line.id}
                    className="transition-colors hover:bg-background/70"
                  >

                    <td className={cellClassName}>

                      <p className="font-semibold">
                        {line.assistantName}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {line.assistantId}
                      </p>

                    </td>

                    <td className={cellClassName}>

                      <span className="inline-flex rounded-md bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                        {line.category}
                      </span>

                    </td>

                    <td className={cellClassName}>
                      {formatWorkedHours(
                        line.regularMinutes
                      )}
                    </td>

                    <td className={cellClassName}>
                      {formatWorkedHours(
                        line.surchargeMinutes
                      )}
                    </td>

                    <td
                      className={`${cellClassName} ${
                        line.unpaidMinutes > 0
                          ? 'font-medium text-warning'
                          : 'text-muted'
                      }`}
                    >
                      {formatWorkedHours(
                        line.unpaidMinutes
                      )}
                    </td>

                    <td className={`${cellClassName} tabular-nums`}>
                      {formatCurrency(
                        line.regularAmount
                      )}
                    </td>

                    <td className={`${cellClassName} tabular-nums`}>
                      {formatCurrency(
                        line.surchargeAmount
                      )}
                    </td>

                    <td className={`${cellClassName} text-right font-semibold tabular-nums`}>
                      {formatCurrency(
                        line.totalAmount
                      )}
                    </td>

                  </tr>
                ))}

              </tbody>

              <tfoot className="border-t border-border bg-background">

                <tr>

                  <td
                    colSpan={7}
                    className="px-4 py-4 text-sm font-semibold"
                  >
                    Total a liquidar
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-right text-base font-bold tabular-nums text-success">
                    {formatCurrency(totalAmount)}
                  </td>

                </tr>

              </tfoot>

            </table>

          </div>
        )}

        <p className="text-xs leading-relaxed text-muted">
          El monto con recargo incluye la tarifa base
          correspondiente a esas horas y el porcentaje
          adicional aplicable.
        </p>

      </Card.Content>

    </Card>
  )
}
