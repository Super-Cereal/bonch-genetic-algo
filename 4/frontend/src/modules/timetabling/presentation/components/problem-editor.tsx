import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Card, CommitInput, Select, Tabs, TrashIcon, WarningIcon } from '#/shared/ui/primitives'
import { CLASS_KINDS } from '../../domain/model/class-kind'
import { ROOM_TYPES, ROOM_TYPE_LABELS } from '../../domain/model/room'
import { useLoadedWorkspace } from '../state/workspace'
import { KindMarker } from './kind-marker'
import type { ClassKind } from '../../domain/model/class-kind'
import type { Discipline } from '../../domain/model/discipline'
import type { RoomType } from '../../domain/model/room'
import type { MeetingPlan } from '../../domain/model/term'
import type { TeacherId } from '../../domain/model/teacher'

type Section = 'term' | 'disciplines' | 'rooms' | 'groups' | 'teachers'

const ROOM_TYPE_OPTIONS = ROOM_TYPES.map((t) => ({ value: t, label: ROOM_TYPE_LABELS[t] }))
const NO_TEACHER = ''

const CLASS_KIND_PLURAL: Record<ClassKind, string> = {
  lecture: 'Лекции',
  seminar: 'Семинары',
  lab: 'Лабораторные',
}

/** «2×нед. + раз в 2 нед.» — сколько встреч в сетке даёт объём занятия. */
function describePlan(plan: MeetingPlan): string {
  const parts = []
  if (plan.weekly > 0) parts.push(plan.weekly === 1 ? 'каждую нед.' : `${plan.weekly}×нед.`)
  if (plan.biweekly > 0) parts.push('раз в 2 нед.')
  return parts.join(' + ')
}

function uniqueName(base: string, existing: ReadonlyArray<string>): string {
  const taken = new Set(existing.map((n) => n.toLocaleLowerCase('ru')))
  for (let i = 1; ; i++) {
    const name = `${base} ${i}`
    if (!taken.has(name.toLocaleLowerCase('ru'))) return name
  }
}

/** Редактор задачи: все правки идут через команды агрегата TimetablingProblem. */
export function ProblemEditor() {
  const { problem } = useLoadedWorkspace()
  const [section, setSection] = useState<Section>('term')

  return (
    <Card
      title="Условия задачи"
      actions={
        <Tabs
          value={section}
          onChange={setSection}
          tabs={[
            { value: 'term', label: 'Семестр' },
            { value: 'disciplines', label: 'Дисциплины', count: problem.disciplines.length },
            { value: 'rooms', label: 'Аудитории', count: problem.rooms.length },
            { value: 'groups', label: 'Группы', count: problem.groups.length },
            { value: 'teachers', label: 'Преподаватели', count: problem.teachers.length },
          ]}
        />
      }
    >
      {section === 'term' && <TermEditor />}
      {section === 'disciplines' && <DisciplinesEditor />}
      {section === 'rooms' && <RoomsEditor />}
      {section === 'groups' && <GroupsEditor />}
      {section === 'teachers' && <TeachersEditor />}
    </Card>
  )
}

function Table({ head, children }: { head: ReadonlyArray<string>; children: ReactNode }) {
  return (
    <div className="max-h-[520px] overflow-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
            {head.map((h, i) => (
              <th key={i} className="px-2 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

function Cell({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`px-2 py-1.5 align-top ${className}`}>{children}</td>
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="danger" aria-label={label} title={label} onClick={onClick} className="px-2">
      <TrashIcon />
    </Button>
  )
}

function TermEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  const { term } = problem
  const [holiday, setHoliday] = useState('')
  const setTerm = (patch: Parameters<typeof term.update>[0]) =>
    changeProblem((p) => p.updateTerm((t) => t.update(patch)))

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Название</span>
          <CommitInput label="Название семестра" value={term.name} onCommit={(name) => setTerm({ name })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Начало</span>
          <CommitInput label="Начало семестра" type="date" value={term.startDate} onCommit={(startDate) => setTerm({ startDate })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Конец</span>
          <CommitInput label="Конец семестра" type="date" value={term.endDate} onCommit={(endDate) => setTerm({ endDate })} />
        </label>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <dt className="text-xs text-slate-500">Учебных недель</dt>
          <dd className="text-lg font-semibold tabular-nums">{term.weeksCount}</dd>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <dt className="text-xs text-slate-500">Встреча раз в 2 недели даёт</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {term.pairsPerBiweeklyMeeting} пар · {term.pairsPerBiweeklyMeeting * 2} ч
          </dd>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <dt className="text-xs text-slate-500">Часов за семестр (все занятия)</dt>
          <dd className="text-lg font-semibold tabular-nums">{problem.totalHours}</dd>
        </div>
      </dl>
      <p className="text-xs text-slate-500">
        Недели считаются с понедельника недели начала семестра: 1-я — четная, 2-я —
        нечетная и так далее. Даты до начала, после конца и праздники пропускаются.
        Объём занятий задаётся в академических часах (пара — 2 часа).
      </p>

      <div>
        <h3 className="mb-2 text-xs font-medium text-slate-600">Праздничные дни</h3>
        <div className="flex flex-wrap items-center gap-2">
          {term.holidays.map((date) => (
            <span key={date} className="inline-flex items-center gap-1 rounded-full border border-slate-300 py-0.5 pl-2.5 pr-1 text-xs tabular-nums">
              {new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short', timeZone: 'UTC' })}
              <button
                type="button"
                aria-label={`Удалить праздник ${date}`}
                onClick={() => tryChangeProblem((p) => p.updateTerm((t) => t.removeHoliday(date)))}
                className="rounded-full px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </span>
          ))}
          {term.holidays.length === 0 && <span className="text-xs text-slate-500">Нет</span>}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="date"
            aria-label="Дата праздника"
            value={holiday}
            min={term.startDate}
            max={term.endDate}
            onChange={(e) => setHoliday(e.target.value)}
            className="rounded-md border border-slate-200 px-2 py-1 text-sm"
          />
          <Button
            disabled={!holiday}
            onClick={() => {
              tryChangeProblem((p) => p.updateTerm((t) => t.addHoliday(holiday)))
              setHoliday('')
            }}
          >
            + Праздник
          </Button>
        </div>
      </div>
    </div>
  )
}

function RoomsEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  return (
    <>
      <Table head={['Аудитория', 'Мест', 'Тип', 'Занятий в ней возможно', '']}>
        {problem.rooms.map((room) => {
          const hostable = problem.classes.filter((c) =>
            room.canHost(c.kind, problem.classSize(c)),
          ).length
          return (
            <tr key={room.id}>
              <Cell>
                <CommitInput
                  label="Название аудитории"
                  value={room.name}
                  onCommit={(name) => changeProblem((p) => p.updateRoom(room.id, { name }))}
                />
              </Cell>
              <Cell className="w-24">
                <CommitInput
                  label="Вместимость"
                  type="number"
                  value={room.capacity}
                  onCommit={(v) => changeProblem((p) => p.updateRoom(room.id, { capacity: Number(v) }))}
                />
              </Cell>
              <Cell>
                <Select<RoomType>
                  label="Тип аудитории"
                  value={room.type}
                  options={ROOM_TYPE_OPTIONS}
                  onChange={(type) => tryChangeProblem((p) => p.updateRoom(room.id, { type }))}
                />
              </Cell>
              <Cell className="pt-2.5 tabular-nums text-slate-600">{hostable}</Cell>
              <Cell className="w-10">
                <RemoveButton
                  label={`Удалить аудиторию ${room.name}`}
                  onClick={() => tryChangeProblem((p) => p.removeRoom(room.id))}
                />
              </Cell>
            </tr>
          )
        })}
      </Table>
      <Button
        className="mt-3"
        onClick={() =>
          tryChangeProblem((p) =>
            p.addRoom({
              name: uniqueName('Ауд.', p.rooms.map((r) => r.name)),
              capacity: 30,
              type: 'seminar_room',
            }),
          )
        }
      >
        + Аудитория
      </Button>
    </>
  )
}

function GroupsEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  return (
    <>
      <Table head={['Группа', 'Студентов', 'Пар в неделю', '']}>
        {problem.groups.map((group) => (
          <tr key={group.id}>
            <Cell>
              <CommitInput
                label="Название группы"
                value={group.name}
                onCommit={(name) => changeProblem((p) => p.updateGroup(group.id, { name }))}
              />
            </Cell>
            <Cell className="w-28">
              <CommitInput
                label="Численность"
                type="number"
                value={group.size}
                onCommit={(v) => changeProblem((p) => p.updateGroup(group.id, { size: Number(v) }))}
              />
            </Cell>
            <Cell className="pt-2.5 tabular-nums text-slate-600">
              {problem.classesOfGroup(group.id).length}
            </Cell>
            <Cell className="w-10">
              <RemoveButton
                label={`Удалить группу ${group.name}`}
                onClick={() => tryChangeProblem((p) => p.removeGroup(group.id))}
              />
            </Cell>
          </tr>
        ))}
      </Table>
      <Button
        className="mt-3"
        onClick={() =>
          tryChangeProblem((p) =>
            p.addGroup({ name: uniqueName('Группа', p.groups.map((g) => g.name)), size: 25 }),
          )
        }
      >
        + Группа
      </Button>
    </>
  )
}

function TeachersEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  const { days } = problem.week
  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        Нажмите на день, чтобы отметить его нерабочим (зачёркнут).
      </p>
      <Table head={['Преподаватель', 'Рабочие дни', 'Пар в неделю', '']}>
        {problem.teachers.map((teacher) => (
          <tr key={teacher.id}>
            <Cell>
              <CommitInput
                label="Имя преподавателя"
                value={teacher.name}
                onCommit={(name) => changeProblem((p) => p.updateTeacher(teacher.id, (t) => t.update({ name })))}
              />
            </Cell>
            <Cell>
              <div className="flex gap-1">
                {days.map((day, i) => {
                  const available = teacher.isAvailableOn(i)
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={available}
                      title={available ? `${day}: работает` : `${day}: не работает`}
                      onClick={() => tryChangeProblem((p) => p.updateTeacher(teacher.id, (t) => t.toggleDay(i)))}
                      className={`w-9 rounded-md border py-1 text-xs font-medium ${
                        available
                          ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          : 'border-slate-200 bg-slate-100 text-slate-400 line-through hover:bg-slate-200'
                      }`}
                    >
                      {day}
                    </button>
                  )
                })}
              </div>
            </Cell>
            <Cell className="pt-2.5 tabular-nums text-slate-600">
              {problem.classesOfTeacher(teacher.id).length}
            </Cell>
            <Cell className="w-10">
              <RemoveButton
                label={`Удалить преподавателя ${teacher.name}`}
                onClick={() => tryChangeProblem((p) => p.removeTeacher(teacher.id))}
              />
            </Cell>
          </tr>
        ))}
      </Table>
      <Button
        className="mt-3"
        onClick={() =>
          tryChangeProblem((p) =>
            p.addTeacher({
              name: uniqueName('Преподаватель', p.teachers.map((t) => t.name)),
              unavailableDays: [],
            }),
          )
        }
      >
        + Преподаватель
      </Button>
    </>
  )
}

function DisciplinesEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  const canAdd = problem.teachers.length > 0 && problem.groups.length > 0
  const { pairsPerBiweeklyMeeting } = problem.term

  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        Для каждого вида занятий укажите объём в академических часах за семестр (пара = 2 ч) и
        преподавателя; 0 ч — такого вида занятий нет. Лекция читается всему потоку, семинары и
        лабораторные — каждой группе отдельно, с тем же объёмом. Встреча раз в две недели даёт{' '}
        {pairsPerBiweeklyMeeting * 2} ч, еженедельная — {pairsPerBiweeklyMeeting * 4} ч; четная или
        нечетная неделя выбирает алгоритм.
      </p>
      <Table head={['Дисциплина', 'Группы', ...CLASS_KINDS.map((k) => CLASS_KIND_PLURAL[k]), '']}>
        {problem.disciplines.map((discipline) => (
          <tr key={discipline.id}>
            <Cell className="min-w-40">
              <CommitInput
                label="Дисциплина"
                value={discipline.subject}
                onCommit={(subject) =>
                  changeProblem((p) => p.updateDiscipline(discipline.id, (d) => d.update({ subject })))
                }
              />
              <span className="mt-0.5 block text-[11px] leading-tight text-slate-500">
                {discipline.groupIds.reduce((sum, g) => sum + problem.group(g).size, 0)} чел. ·{' '}
                {discipline.plannedHours} ч по плану
              </span>
            </Cell>
            <Cell>
              <div className="flex min-w-36 max-w-56 flex-wrap gap-1">
                {problem.groups.map((group) => {
                  const on = discipline.attends(group.id)
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        tryChangeProblem((p) =>
                          p.updateDiscipline(discipline.id, (d) => d.toggleGroup(group.id)),
                        )
                      }
                      className={`rounded-full border px-2 py-0.5 text-xs ${
                        on
                          ? 'border-slate-800 bg-slate-800 text-white'
                          : 'border-slate-200 text-slate-500 hover:border-slate-400'
                      }`}
                    >
                      {group.name}
                    </button>
                  )
                })}
              </div>
            </Cell>
            {CLASS_KINDS.map((kind) => (
              <Cell key={kind} className="w-44 min-w-40">
                <PartEditor discipline={discipline} kind={kind} />
              </Cell>
            ))}
            <Cell className="w-10">
              <RemoveButton
                label={`Удалить дисциплину ${discipline.subject}`}
                onClick={() => tryChangeProblem((p) => p.removeDiscipline(discipline.id))}
              />
            </Cell>
          </tr>
        ))}
      </Table>
      <Button
        className="mt-3"
        disabled={!canAdd}
        title={canAdd ? undefined : 'Сначала добавьте преподавателя и группу'}
        onClick={() =>
          tryChangeProblem((p) => {
            const teacherId = p.teachers[0].id
            return p.addDiscipline({
              subject: uniqueName('Дисциплина', p.disciplines.map((d) => d.subject)),
              groupIds: [p.groups[0].id],
              parts: {
                lecture: { hours: 32, teacherId },
                seminar: { hours: 32, teacherId },
                lab: { hours: 0, teacherId: null },
              },
            })
          })
        }
      >
        + Дисциплина
      </Button>
    </>
  )
}

/** Объём и преподаватель одного вида занятий дисциплины. */
function PartEditor({ discipline, kind }: { discipline: Discipline; kind: ClassKind }) {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  const part = discipline.parts[kind]
  const active = part.hours > 0
  const label = `${CLASS_KIND_PLURAL[kind]} «${discipline.subject}»`
  const teacherOptions = [
    ...(part.teacherId === null ? [{ value: NO_TEACHER, label: '— преподаватель —' }] : []),
    ...problem.teachers.map((t) => ({ value: t.id, label: t.name })),
  ]
  const classes = discipline.toClasses().filter((c) => c.kind === kind)
  const noRoom = classes.some((c) => problem.suitableRooms(c).length === 0)

  /** При включении вида занятий без преподавателя берём того, кто уже ведёт дисциплину. */
  const fallbackTeacher = (): TeacherId | null =>
    part.teacherId ??
    discipline.activeKinds.map((k) => discipline.parts[k].teacherId).find((t) => t !== null) ??
    problem.teachers.at(0)?.id ??
    null

  return (
    <div className={`space-y-1 ${active ? '' : 'opacity-60'}`}>
      <div className="flex items-center gap-1.5">
        <KindMarker kind={kind} />
        <CommitInput
          className="w-20"
          label={`${label}: академических часов`}
          type="number"
          step={2}
          value={part.hours}
          onCommit={(v) =>
            changeProblem((p) =>
              p.updateDiscipline(discipline.id, (d) =>
                d.updatePart(kind, { hours: Number(v), teacherId: fallbackTeacher() }),
              ),
            )
          }
        />
        <span className="text-xs text-slate-500">ч</span>
      </div>
      <Select<string>
        className="w-full"
        label={`${label}: преподаватель`}
        value={part.teacherId ?? NO_TEACHER}
        options={teacherOptions}
        onChange={(v) =>
          tryChangeProblem((p) =>
            p.updateDiscipline(discipline.id, (d) =>
              d.updatePart(kind, { teacherId: v === NO_TEACHER ? null : (v as TeacherId) }),
            ),
          )
        }
      />
      {active && classes.length > 0 && (
        <span className="block text-[11px] leading-tight text-slate-500">
          {classes[0].pairs} пар · {describePlan(problem.meetingPlanOf(classes[0]))}
          {classes.length > 1 && ` · ${classes.length} гр.`}
        </span>
      )}
      {noRoom && (
        <span className="flex items-center gap-1 text-[11px] font-semibold leading-tight text-red-700">
          <WarningIcon />
          Нет подходящей аудитории
        </span>
      )}
    </div>
  )
}
