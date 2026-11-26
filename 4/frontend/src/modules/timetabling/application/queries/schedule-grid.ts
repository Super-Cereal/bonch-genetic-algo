import { detectConflicts } from '../../domain/services/conflict-detector'
import { recurrencesOverlap } from '../../domain/model/timetable'
import type { ClassKind } from '../../domain/model/class-kind'
import type { CourseClass, CourseClassId } from '../../domain/model/course-class'
import type { Recurrence } from '../../domain/model/term'
import type { Timetable } from '../../domain/model/timetable'
import type { ClassConflict } from '../../domain/services/conflict-detector'

/** С чьей точки зрения смотрим на расписание. */
export type Perspective = 'group' | 'room' | 'teacher'

export const PERSPECTIVE_LABELS: Record<Perspective, string> = {
  group: 'Группы',
  room: 'Аудитории',
  teacher: 'Преподаватели',
}

/** Какие недели цикла показывать в сетке. */
export type WeekFilter = 'all' | 'odd' | 'even'

export const WEEK_FILTER_LABELS: Record<WeekFilter, string> = {
  all: 'Обе недели',
  odd: 'Числитель',
  even: 'Знаменатель',
}

export interface PerspectiveOption {
  id: string
  label: string
}

export interface GridEntry {
  classId: CourseClassId
  subject: string
  kind: ClassKind
  recurrence: Recurrence
  sessions: number
  roomName: string
  teacherName: string
  groupNames: string
  students: number
  conflicts: ReadonlyArray<ClassConflict>
}

/** Модель чтения: сетка «пара × день» для одной группы, аудитории или преподавателя. */
export interface ScheduleGrid {
  days: ReadonlyArray<string>
  slotTimes: ReadonlyArray<string>
  /** cells[pair][day] — занятия в этом слоте; числитель и знаменатель уживаются в одном слоте. */
  cells: ReadonlyArray<ReadonlyArray<ReadonlyArray<GridEntry>>>
  classesCount: number
}

export function perspectiveOptions(
  timetable: Timetable,
  perspective: Perspective,
): ReadonlyArray<PerspectiveOption> {
  const { problem } = timetable
  switch (perspective) {
    case 'group':
      return problem.groups.map((g) => ({ id: g.id, label: `${g.name} · ${g.size} чел.` }))
    case 'room':
      return problem.rooms.map((r) => ({ id: r.id, label: `${r.name} · ${r.capacity} мест` }))
    case 'teacher':
      return problem.teachers.map((t) => ({ id: t.id, label: t.name }))
  }
}

export function buildScheduleGrid(
  timetable: Timetable,
  perspective: Perspective,
  entityId: string,
  weekFilter: WeekFilter = 'all',
): ScheduleGrid {
  const { problem } = timetable
  const { week } = problem
  const conflicts = detectConflicts(timetable)

  const belongs = (cls: CourseClass): boolean => {
    switch (perspective) {
      case 'group':
        return cls.groupIds.some((g) => g === entityId)
      case 'room':
        return timetable.assignmentOf(cls.id).roomId === entityId
      case 'teacher':
        return cls.teacherId === entityId
    }
  }

  const cells: Array<Array<Array<GridEntry>>> = week.slotTimes.map(() =>
    week.days.map(() => []),
  )
  let classesCount = 0

  for (const cls of problem.classes) {
    if (!belongs(cls)) continue
    const assignment = timetable.assignmentOf(cls.id)
    if (weekFilter !== 'all' && !recurrencesOverlap(assignment.recurrence, weekFilter)) continue
    classesCount++
    cells[assignment.slot.pair][assignment.slot.day].push({
      classId: cls.id,
      subject: cls.subject,
      kind: cls.kind,
      recurrence: assignment.recurrence,
      sessions: cls.sessions,
      roomName: problem.room(assignment.roomId).name,
      teacherName: problem.teacher(cls.teacherId).name,
      groupNames: cls.groupIds.map((g) => problem.group(g).name).join(', '),
      students: problem.classSize(cls),
      conflicts: conflicts.get(cls.id) ?? [],
    })
  }

  return { days: week.days, slotTimes: week.slotTimes, cells, classesCount }
}
