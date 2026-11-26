import { WarningIcon } from '#/shared/ui/primitives'
import { CLASS_KINDS, CLASS_KIND_LABELS, CLASS_KIND_SHORT } from '../../domain/model/class-kind'
import type { ClassKind } from '../../domain/model/class-kind'

/** Цвет вида занятия (категориальная палитра, слоты 1–3) — всегда в паре с подписью. */
export const KIND_COLORS: Record<ClassKind, string> = {
  lecture: '#2a78d6',
  lab: '#eb6834',
  seminar: '#1baf7a',
}

export function KindMarker({ kind, className = '' }: { kind: ClassKind; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: KIND_COLORS[kind] }}
    />
  )
}

export function KindLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {CLASS_KINDS.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5">
          <KindMarker kind={kind} />
          {CLASS_KIND_LABELS[kind]} ({CLASS_KIND_SHORT[kind]})
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <WarningIcon className="text-red-700" />
        Нарушение жёсткого ограничения
      </li>
    </ul>
  )
}
