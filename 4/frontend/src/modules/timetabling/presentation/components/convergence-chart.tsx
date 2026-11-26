import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { ConvergencePoint } from '../../domain/model/timetable'

const HEIGHT = 240
const MARGIN = { top: 12, right: 16, bottom: 32, left: 56 }
const SERIES = '#2a78d6'

/** symlog: штраф падает на порядки и может стать ровно 0. */
const toScale = (penalty: number) => Math.log10(1 + Math.max(0, penalty))

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

const formatPenalty = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 0 })

/** Сходимость: штраф лучшего расписания по поколениям (одна серия — без легенды). */
export function ConvergenceChart({ points }: { points: ReadonlyArray<ConvergencePoint> }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)

  if (points.length === 0) return null

  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 50)
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
  const maxGen = Math.max(points[points.length - 1].generation, 1)
  const maxY = Math.max(toScale(Math.max(...points.map((p) => p.penalty))), 1)

  const x = (g: number) => MARGIN.left + (g / maxGen) * innerW
  const y = (p: number) => MARGIN.top + innerH - (toScale(p) / maxY) * innerH

  const yTicks = [0, ...Array.from({ length: Math.ceil(maxY) }, (_, i) => 10 ** (i + 1) - 1)]
    .filter((v) => toScale(v) <= maxY + 1e-9)
  const xTicks = Array.from({ length: 5 }, (_, i) => Math.round((maxGen * i) / 4))

  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.generation)},${y(p.penalty)}`).join('')

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const gen = ((e.clientX - rect.left) / rect.width) * maxGen
    let best = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].generation - gen) < Math.abs(points[best].generation - gen)) best = i
    }
    setHover(best)
  }

  const active = hover === null ? null : points[hover]

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={HEIGHT} role="img" aria-label="График сходимости: штраф лучшего расписания по поколениям">
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={MARGIN.left} x2={MARGIN.left + innerW} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
            <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px] tabular-nums">
              {formatPenalty(t === 0 ? 0 : t + 1)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={HEIGHT - 10} textAnchor="middle" className="fill-slate-500 text-[11px] tabular-nums">
            {t}
          </text>
        ))}
        <path d={path} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" />
        {active && (
          <g>
            <line x1={x(active.generation)} x2={x(active.generation)} y1={MARGIN.top} y2={MARGIN.top + innerH} stroke="#94a3b8" strokeDasharray="3 3" />
            <circle cx={x(active.generation)} cy={y(active.penalty)} r={4.5} fill={SERIES} stroke="white" strokeWidth={2} />
          </g>
        )}
        <rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {active && (
        <div
          className="pointer-events-none absolute rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow-md"
          style={{
            left: Math.min(x(active.generation) + 10, width - 150),
            top: Math.max(y(active.penalty) - 44, 0),
          }}
        >
          <div className="text-slate-500">Поколение {active.generation}</div>
          <div className="font-semibold tabular-nums text-slate-900">Штраф {formatPenalty(active.penalty)}</div>
        </div>
      )}
      <div className="text-center text-xs text-slate-500">Поколение</div>
    </div>
  )
}
