import { detectConflicts } from '../../domain/services/conflict-detector'
import { meetingKey, recurrencesOverlap } from '../../domain/model/timetable'
import type { ClassKind } from '../../domain/model/class-kind'
import type { CourseClassId } from '../../domain/model/course-class'
import type { Recurrence } from '../../domain/model/term'
import type { Meeting, Timetable } from '../../domain/model/timetable'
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
  /** meetingKey — уникален для встречи. */
  key: string
  classId: CourseClassId
  subject: string
  kind: ClassKind
  recurrence: Recurrence
  hours: number
  /** Сколько всего встреч в неделю у этого занятия. */
  meetingsCount: number
  roomName: string
  teacherName: string
  groupNames: string
  students: number
  conflicts: ReadonlyArray<ClassConflict>
}

/** Модель чтения: сетка «пара × день» (встречи) для одной группы, аудитории или преподавателя. */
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

  const belongs = (meeting: Meeting): boolean => {
    const cls = problem.courseClass(meeting.classId)
    switch (perspective) {
      case 'group':
        return cls.groupIds.some((g) => g === entityId)
      case 'room':
        return meeting.roomId === entityId
      case 'teacher':
        return cls.teacherId === entityId
    }
  }

  const cells: Array<Array<Array<GridEntry>>> = week.slotTimes.map(() =>
    week.days.map(() => []),
  )
  let classesCount = 0

  for (const meeting of timetable.meetings) {
    if (!belongs(meeting)) continue
    if (weekFilter !== 'all' && !recurrencesOverlap(meeting.recurrence, weekFilter)) continue
    const cls = problem.courseClass(meeting.classId)
    classesCount++
    cells[meeting.slot.pair][meeting.slot.day].push({
      key: meetingKey(meeting),
      classId: cls.id,
      subject: cls.subject,
      kind: cls.kind,
      recurrence: meeting.recurrence,
      hours: cls.hours,
      meetingsCount: timetable.scheduleOf(cls.id).meetings.length,
      roomName: problem.room(meeting.roomId).name,
      teacherName: problem.teacher(cls.teacherId).name,
      groupNames: cls.groupIds.map((g) => problem.group(g).name).join(', '),
      students: problem.classSize(cls),
      conflicts: conflicts.get(meetingKey(meeting)) ?? [],
    })
  }

  return { days: week.days, slotTimes: week.slotTimes, cells, classesCount }
}
