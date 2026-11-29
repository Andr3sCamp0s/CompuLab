import { Card } from '@heroui/react'
import type { LucideIcon } from 'lucide-react'

type StatCardTone =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'

type StatCardProps = {
  label: string
  value: string | number
  description?: string
  icon: LucideIcon
  tone?: StatCardTone
}

const toneStyles: Record<StatCardTone, string> = {
  primary: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  neutral: 'bg-muted/10 text-muted',
}

export default function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone = 'primary',
}: StatCardProps) {
  return (
    <Card className="h-full border border-border bg-surface shadow-none">
      <Card.Content className="gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted">
            {label}
          </p>

          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${toneStyles[tone]}`}
          >
            <Icon size={20} aria-hidden="true" />
          </div>
        </div>

        <div>
          <p className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
            {value}
          </p>

          {description && (
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {description}
            </p>
          )}
        </div>
      </Card.Content>
    </Card>
  )
}
