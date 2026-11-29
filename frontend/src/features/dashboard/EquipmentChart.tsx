import { Card } from '@heroui/react'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

type EquipmentChartItem = {
  name: string
  operational: number
  unavailable: number
}

type EquipmentChartProps = {
  data: EquipmentChartItem[]
}

export default function EquipmentChart({
  data,
}: EquipmentChartProps) {
  return (
    <Card className="min-w-0 border border-border bg-surface shadow-none">

      <Card.Content className="gap-5 p-5">

        <div>
          <h2 className="font-semibold text-foreground">
            Estado de equipos
          </h2>

          <p className="mt-1 text-sm text-muted">
            Distribución de máquinas por laboratorio.
          </p>
        </div>

        {data.length === 0 ? (
          <div className="flex h-72 items-center justify-center text-sm text-muted">
            No hay laboratorios para mostrar.
          </div>
        ) : (
          <div className="h-72 w-full min-w-0">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={data}
                margin={{
                  top: 10,
                  right: 10,
                  left: 0,
                  bottom: 10,
                }}
              >

                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="4 4"
                />

                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: 'var(--muted)',
                  }}
                />

                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={30}
                  tick={{
                    fontSize: 12,
                    fill: 'var(--muted)',
                  }}
                />

                <Tooltip
                  cursor={{
                    fill: 'var(--background)',
                  }}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    color: 'var(--foreground)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                  }}
                />

                <Legend
                  iconType="circle"
                  wrapperStyle={{
                    fontSize: 12,
                    paddingTop: 16,
                  }}
                />

                <Bar
                  dataKey="operational"
                  name="Operativos"
                  fill="var(--accent)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="unavailable"
                  name="Fuera de servicio"
                  fill="var(--danger)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />

              </BarChart>

            </ResponsiveContainer>

          </div>
        )}

      </Card.Content>

    </Card>
  )
}
