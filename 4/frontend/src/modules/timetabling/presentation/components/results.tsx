import { Card, WarningIcon } from '#/shared/ui/primitives'
import { CONSTRAINTS } from '../../domain/model/constraint'
import { ConvergenceChart } from './convergence-chart'
import { ScheduleView } from './schedule-view'
import { TermCalendarView } from './term-calendar-view'
import type { Timetable } from '../../domain/model/timetable'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'

export function Results({
  timetable,
  problem,
}: {
  timetable: Timetable
  problem: TimetablingProblem
}) {
  const { quality, run } = timetable
  const stale = !timetable.isFor(problem)
  const sessions = timetable.sessionsTotals

  return (
    <div className="space-y-4">
      {stale && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <WarningIcon className="mr-1" />
          Условия задачи изменились после расчёта — расписание показано для прежних условий.
          Нажмите «Составить расписание», чтобы пересчитать.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatTile
          label="Расписание"
          value={quality.isFeasible ? 'Допустимо' : 'Недопустимо'}
          tone={quality.isFeasible ? 'good' : 'bad'}
        />
        <StatTile label="Жёстких нарушений" value={quality.hardViolations} tone={quality.hardViolations ? 'bad' : 'neutral'} />
        <StatTile
          label="Пар в семестре"
          value={`${sessions.planned} из ${sessions.required}`}
          tone={sessions.planned < sessions.required ? 'bad' : 'neutral'}
        />
        <StatTile label="Мягкий штраф" value={quality.softPenalty} />
        <StatTile
          label="Поколений · время"
          value={`${run.generations} · ${run.elapsedSeconds.toFixed(2)} с`}
        />
      </div>

      <ScheduleView timetable={timetable} />

      <TermCalendarView timetable={timetable} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card title="Ограничения (за двухнедельный цикл)">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {CONSTRAINTS.map((c) => {
                const count = quality.violations[c.code]
                return (
                  <tr key={c.code}>
                    <td className="py-1.5 pr-2 text-slate-700">{c.label}</td>
                    <td className="py-1.5 pr-2 text-xs text-slate-500">
                      {c.severity === 'hard' ? 'жёсткое' : 'мягкое'}
                    </td>
                    <td
                      className={`whitespace-nowrap py-1.5 text-right font-semibold tabular-nums ${
                        count === 0
                          ? 'text-slate-400'
                          : c.severity === 'hard'
                            ? 'text-red-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {count === 0 ? '✓ 0' : count}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
        <Card title="Сходимость: штраф лучшего расписания">
          <ConvergenceChart points={run.convergence} />
          <details className="mt-2 text-xs text-slate-600">
            <summary className="cursor-pointer select-none">Данные графика</summary>
            <div className="mt-2 max-h-48 overflow-auto">
              <table className="w-full tabular-nums">
                <thead className="text-slate-500">
                  <tr>
                    <th className="text-left font-medium">Поколение</th>
                    <th className="text-right font-medium">Штраф</th>
                  </tr>
                </thead>
                <tbody>
                  {run.convergence.map((p) => (
                    <tr key={p.generation}>
                      <td>{p.generation}</td>
                      <td className="text-right">{p.penalty.toLocaleString('ru-RU')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Card>
      </div>
    </div>
  )
}

function StatTile({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: string | number
  tone?: 'good' | 'bad' | 'neutral'
}) {
  const color = tone === 'good' ? 'text-green-800' : tone === 'bad' ? 'text-red-800' : 'text-slate-900'
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 flex items-center gap-1.5 text-xl font-semibold tabular-nums ${color}`}>
        {tone === 'good' && <span aria-hidden>✓</span>}
        {tone === 'bad' && <WarningIcon />}
        {value}
      </div>
    </div>
  )
}
