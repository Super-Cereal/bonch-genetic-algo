import { useMemo, useState } from 'react'
import { Card, Select, Tabs } from '#/shared/ui/primitives'
import { PERSPECTIVE_LABELS, perspectiveOptions } from '../../application/queries/schedule-grid'
import { buildTermCalendar } from '../../application/queries/term-calendar'
import { CLASS_KIND_SHORT } from '../../domain/model/class-kind'
import { formatDate } from '../../domain/model/term'
import { KIND_COLORS } from './kind-marker'
import { PERSPECTIVES } from './schedule-view'
import type { Perspective } from '../../application/queries/schedule-grid'
import type { CalendarDay } from '../../application/queries/term-calendar'
import type { Timetable } from '../../domain/model/timetable'

/** Календарь семестра: каждая учебная неделя с конкретными датами и парами. */
export function TermCalendarView({ timetable }: { timetable: Timetable }) {
  const [perspective, setPerspective] = useState<Perspective>('group')
  const [selected, setSelected] = useState<Record<Perspective, string | undefined>>({
    group: undefined,
    room: undefined,
    teacher: undefined,
  })
  const options = perspectiveOptions(timetable, perspective)
  const entityId =
    options.find((o) => o.id === selected[perspective])?.id ?? options.at(0)?.id

  const calendar = useMemo(
    () => (entityId ? buildTermCalendar(timetable, perspective, entityId) : null),
    [timetable, perspective, entityId],
  )

  return (
    <Card
      title={calendar ? `Календарь: ${calendar.termName}` : 'Календарь семестра'}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={perspective}
            onChange={setPerspective}
            tabs={PERSPECTIVES.map((p) => ({ value: p, label: PERSPECTIVE_LABELS[p] }))}
          />
          {entityId && (
            <Select
              label={PERSPECTIVE_LABELS[perspective]}
              value={entityId}
              options={options.map((o) => ({ value: o.id, label: o.label }))}
              onChange={(id) => setSelected((s) => ({ ...s, [perspective]: id }))}
            />
          )}
        </div>
      }
    >
      {calendar ? (
        <>
          <div className="max-h-[640px] overflow-auto">
            <table className="w-full min-w-[820px] table-fixed border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-white">
                <tr className="text-slate-500">
                  <th className="w-24 pb-2 text-left font-medium">Неделя</th>
                  {calendar.dayNames.map((d) => (
                    <th key={d} className="pb-2 text-left font-medium">
                      {d}
                    </th>
                  ))}
                  <th className="w-12 pb-2 text-right font-medium">Пар</th>
                </tr>
              </thead>
              <tbody>
                {calendar.weeks.map((week) => (
                  <tr key={week.number} className="border-t border-slate-100 align-top">
                    <th className="py-1.5 pr-2 text-left font-medium text-slate-700">
                      <div className="tabular-nums">{week.number}-я</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {week.parity === 'odd' ? 'числитель' : 'знаменатель'}
                      </div>
                    </th>
                    {week.days.map((day) => (
                      <DayCell key={day.date} day={day} />
                    ))}
                    <td className="py-1.5 text-right font-semibold tabular-nums text-slate-700">
                      {week.sessionsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Всего пар за семестр: <span className="font-semibold tabular-nums text-slate-700">{calendar.totalSessions}</span>.
            Число «3/16» — третья пара дисциплины из шестнадцати.
          </p>
        </>
      ) : (
        <p className="text-sm text-slate-500">Нет данных для отображения.</p>
      )}
    </Card>
  )
}

function DayCell({ day }: { day: CalendarDay }) {
  if (day.outside) {
    return (
      <td className="px-1 py-1.5">
        <span className="text-[11px] tabular-nums text-slate-300">{formatDate(day.date)}</span>
      </td>
    )
  }
  return (
    <td className={`px-1 py-1.5 ${day.holiday ? 'bg-slate-100' : ''}`}>
      <div className="mb-1 text-[11px] tabular-nums text-slate-500">
        {formatDate(day.date)}
        {day.holiday && <span className="ml-1 font-medium text-slate-700">праздник</span>}
      </div>
      <ul className="space-y-0.5">
        {day.sessions.map((s) => (
          <li
            key={s.classId}
            title={`${s.time} · ${s.subject} (${CLASS_KIND_SHORT[s.kind]}) · ауд. ${s.roomName} · пара ${s.number} из ${s.total}`}
            className="truncate border-l-2 pl-1 leading-tight text-slate-800"
            style={{ borderLeftColor: KIND_COLORS[s.kind] }}
          >
            <span className="tabular-nums text-slate-500">{s.time}</span> {s.subject}{' '}
            <span className="tabular-nums text-slate-500">
              {s.number}/{s.total}
            </span>
          </li>
        ))}
      </ul>
    </td>
  )
}
