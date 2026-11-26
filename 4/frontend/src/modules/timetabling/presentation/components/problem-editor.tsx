import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Card, CommitInput, Select, Tabs, TrashIcon, WarningIcon } from '#/shared/ui/primitives'
import { CLASS_KINDS, CLASS_KIND_LABELS } from '../../domain/model/class-kind'
import { ROOM_TYPES, ROOM_TYPE_LABELS } from '../../domain/model/room'
import { useLoadedWorkspace } from '../state/workspace'
import { KindMarker } from './kind-marker'
import type { ClassKind } from '../../domain/model/class-kind'
import type { RoomType } from '../../domain/model/room'
import type { MeetingPlan } from '../../domain/model/term'
import type { TeacherId } from '../../domain/model/teacher'

type Section = 'term' | 'classes' | 'rooms' | 'groups' | 'teachers'

const ROOM_TYPE_OPTIONS = ROOM_TYPES.map((t) => ({ value: t, label: ROOM_TYPE_LABELS[t] }))
const KIND_OPTIONS = CLASS_KINDS.map((k) => ({ value: k, label: CLASS_KIND_LABELS[k] }))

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
            { value: 'classes', label: 'Занятия', count: problem.classes.length },
            { value: 'rooms', label: 'Аудитории', count: problem.rooms.length },
            { value: 'groups', label: 'Группы', count: problem.groups.length },
            { value: 'teachers', label: 'Преподаватели', count: problem.teachers.length },
          ]}
        />
      }
    >
      {section === 'term' && <TermEditor />}
      {section === 'classes' && <ClassesEditor />}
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
        Недели считаются с понедельника недели начала семестра: 1-я — числитель, 2-я —
        знаменатель и так далее. Даты до начала, после конца и праздники пропускаются.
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

function ClassesEditor() {
  const { problem, changeProblem, tryChangeProblem } = useLoadedWorkspace()
  const teacherOptions = problem.teachers.map((t) => ({ value: t.id, label: t.name }))
  const canAdd = problem.teachers.length > 0 && problem.groups.length > 0

  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        Объём — академических часов за семестр (пара = 2 ч). Из него получается число встреч в
        неделю: встреча раз в две недели даёт {problem.term.pairsPerBiweeklyMeeting * 2} ч,
        еженедельная — {problem.term.pairsPerBiweeklyMeeting * 4} ч. Числитель или знаменатель
        выбирает алгоритм.
      </p>
      <Table head={['Дисциплина', 'Вид', 'Преподаватель', 'Группы', 'Часов', 'Чел.', 'Ауд.', '']}>
        {problem.classes.map((cls) => {
          const suitable = problem.suitableRooms(cls).length
          return (
            <tr key={cls.id}>
              <Cell className="min-w-40">
                <div className="flex items-start gap-2">
                  <KindMarker kind={cls.kind} className="mt-1.5" />
                  <CommitInput
                    className="flex-1"
                    label="Дисциплина"
                    value={cls.subject}
                    onCommit={(subject) => changeProblem((p) => p.updateClass(cls.id, (c) => c.update({ subject })))}
                  />
                </div>
              </Cell>
              <Cell>
                <Select<ClassKind>
                  label="Вид занятия"
                  value={cls.kind}
                  options={KIND_OPTIONS}
                  onChange={(kind) => tryChangeProblem((p) => p.updateClass(cls.id, (c) => c.update({ kind })))}
                />
              </Cell>
              <Cell>
                <Select<TeacherId>
                  label="Преподаватель"
                  value={cls.teacherId}
                  options={teacherOptions}
                  onChange={(teacherId) =>
                    tryChangeProblem((p) => p.updateClass(cls.id, (c) => c.update({ teacherId })))
                  }
                />
              </Cell>
              <Cell>
                <div className="flex min-w-48 max-w-64 flex-wrap gap-1">
                  {problem.groups.map((group) => {
                    const on = cls.attends(group.id)
                    return (
                      <button
                        key={group.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          tryChangeProblem((p) => p.updateClass(cls.id, (c) => c.toggleGroup(group.id)))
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
              <Cell className="w-32 min-w-28">
                <CommitInput
                  label="Академических часов за семестр"
                  type="number"
                  step={2}
                  value={cls.hours}
                  onCommit={(v) =>
                    changeProblem((p) => p.updateClass(cls.id, (c) => c.update({ hours: Number(v) })))
                  }
                />
                <span className="mt-0.5 block text-[11px] leading-tight text-slate-500">
                  {cls.pairs} пар · {describePlan(problem.meetingPlanOf(cls))}
                </span>
              </Cell>
              <Cell className="pt-2.5 tabular-nums text-slate-600">{problem.classSize(cls)}</Cell>
              <Cell
                className={`pt-2.5 tabular-nums ${suitable === 0 ? 'font-semibold text-red-700' : 'text-slate-600'}`}
              >
                <span
                  title="Подходящих по типу и вместимости аудиторий"
                  className="inline-flex items-center gap-1 whitespace-nowrap"
                >
                  {suitable === 0 && <WarningIcon />}
                  {suitable}
                </span>
              </Cell>
              <Cell className="w-10">
                <RemoveButton
                  label={`Удалить занятие ${cls.subject}`}
                  onClick={() => tryChangeProblem((p) => p.removeClass(cls.id))}
                />
              </Cell>
            </tr>
          )
        })}
      </Table>
      <Button
        className="mt-3"
        disabled={!canAdd}
        title={canAdd ? undefined : 'Сначала добавьте преподавателя и группу'}
        onClick={() =>
          tryChangeProblem((p) =>
            p.addClass({
              subject: 'Новая дисциплина',
              kind: 'seminar',
              teacherId: p.teachers[0].id,
              groupIds: [p.groups[0].id],
              hours: 32,
            }),
          )
        }
      >
        + Занятие
      </Button>
    </>
  )
}
