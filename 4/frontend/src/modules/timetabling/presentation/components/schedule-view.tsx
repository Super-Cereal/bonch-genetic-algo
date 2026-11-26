import { useMemo, useState } from 'react'
import { Card, Select, Tabs, WarningIcon } from '#/shared/ui/primitives'
import {
  PERSPECTIVE_LABELS,
  WEEK_FILTER_LABELS,
  buildScheduleGrid,
  perspectiveOptions,
} from '../../application/queries/schedule-grid'
import { CLASS_KIND_SHORT } from '../../domain/model/class-kind'
import { RECURRENCE_LABELS, RECURRENCE_SHORT } from '../../domain/model/term'
import { KIND_COLORS, KindLegend } from './kind-marker'
import type { GridEntry, Perspective, WeekFilter } from '../../application/queries/schedule-grid'
import type { Timetable } from '../../domain/model/timetable'

export const PERSPECTIVES: ReadonlyArray<Perspective> = ['group', 'room', 'teacher']
const WEEK_FILTERS: ReadonlyArray<WeekFilter> = ['all', 'odd', 'even']

export function ScheduleView({ timetable }: { timetable: Timetable }) {
  const [perspective, setPerspective] = useState<Perspective>('group')
  const options = perspectiveOptions(timetable, perspective)
  const [selected, setSelected] = useState<Record<Perspective, string | undefined>>({
    group: undefined,
    room: undefined,
    teacher: undefined,
  })
  const [weekFilter, setWeekFilter] = useState<WeekFilter>('all')
  const entityId =
    options.find((o) => o.id === selected[perspective])?.id ?? options.at(0)?.id

  const grid = useMemo(
    () => (entityId ? buildScheduleGrid(timetable, perspective, entityId, weekFilter) : null),
    [timetable, perspective, entityId, weekFilter],
  )

  return (
    <Card
      title="Расписание на неделю"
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
          <Tabs
            value={weekFilter}
            onChange={setWeekFilter}
            tabs={WEEK_FILTERS.map((w) => ({ value: w, label: WEEK_FILTER_LABELS[w] }))}
          />
        </div>
      }
    >
      {grid ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-collapse text-xs">
              <thead>
                <tr>
                  <th className="w-16" />
                  {grid.days.map((day) => (
                    <th key={day} className="pb-2 text-center text-xs font-medium text-slate-500">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.slotTimes.map((time, pair) => (
                  <tr key={time}>
                    <th className="pr-2 text-right align-top text-xs font-medium tabular-nums text-slate-500">
                      <span className="relative top-2">{time}</span>
                    </th>
                    {grid.days.map((day, d) => (
                      <td key={day} className="h-20 border border-slate-100 p-1 align-top">
                        <div className="flex h-full flex-col gap-1">
                          {grid.cells[pair][d].map((entry) => (
                            <EntryCard key={entry.key} entry={entry} perspective={perspective} />
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <KindLegend />
            <span className="text-xs text-slate-500">
              «чис.» / «зн.» — раз в две недели · занятий в сетке: {grid.classesCount}
            </span>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-500">Нет данных для отображения.</p>
      )}
    </Card>
  )
}

function EntryCard({ entry, perspective }: { entry: GridEntry; perspective: Perspective }) {
  const conflicted = entry.conflicts.length > 0
  // Показываем то, чего не видно из выбранной перспективы
  const details = [
    perspective !== 'room' && `ауд. ${entry.roomName}`,
    perspective !== 'teacher' && entry.teacherName,
    perspective !== 'group' && entry.groupNames,
  ].filter(Boolean)

  const tooltip = [
    `${entry.subject} (${CLASS_KIND_SHORT[entry.kind]}), ${RECURRENCE_LABELS[entry.recurrence]}`,
    `${entry.hours} ч за семестр, встреч в сетке: ${entry.meetingsCount}`,
    `Ауд. ${entry.roomName} · ${entry.teacherName}`,
    `${entry.groupNames} · ${entry.students} чел.`,
    ...entry.conflicts.map((c) => `⚠ ${c.message}`),
  ].join('\n')

  return (
    <div
      title={tooltip}
      className={`flex-1 rounded-md border-l-[3px] px-1.5 py-1 leading-tight ${
        conflicted ? 'bg-red-50 ring-1 ring-red-300' : 'bg-slate-50'
      }`}
      style={{ borderLeftColor: KIND_COLORS[entry.kind] }}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="font-medium text-slate-900">{entry.subject}</span>
        <span className="shrink-0 text-[10px] font-semibold text-slate-500">
          {conflicted && <WarningIcon className="mr-0.5 text-red-700" />}
          {CLASS_KIND_SHORT[entry.kind]}
          {entry.recurrence !== 'weekly' && (
            <span className="ml-1 rounded bg-slate-200 px-1 font-medium text-slate-700">
              {RECURRENCE_SHORT[entry.recurrence]}
            </span>
          )}
        </span>
      </div>
      <div className="mt-0.5 truncate text-[11px] text-slate-600">{details.join(' · ')}</div>
    </div>
  )
}
