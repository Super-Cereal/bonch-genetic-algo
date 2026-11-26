import type { ClassKind } from '../../domain/model/class-kind'
import type { CourseClass, CourseClassId } from '../../domain/model/course-class'
import type { IsoDate } from '../../domain/model/term'
import type { Timetable } from '../../domain/model/timetable'
import type { Perspective } from './schedule-grid'

export interface CalendarSession {
  classId: CourseClassId
  pair: number
  time: string
  subject: string
  kind: ClassKind
  roomName: string
  /** Порядковый номер пары этого занятия в семестре и сколько их всего. */
  number: number
  total: number
}

export interface CalendarDay {
  date: IsoDate
  holiday: boolean
  /** День вне семестра (неделя началась раньше или закончилась позже). */
  outside: boolean
  sessions: ReadonlyArray<CalendarSession>
}

export interface CalendarWeek {
  /** Номер учебной недели, с 1. */
  number: number
  parity: 'odd' | 'even'
  days: ReadonlyArray<CalendarDay>
  sessionsCount: number
}

/** Модель чтения: календарь семестра по неделям для группы, аудитории или преподавателя. */
export interface TermCalendar {
  termName: string
  dayNames: ReadonlyArray<string>
  weeks: ReadonlyArray<CalendarWeek>
  totalSessions: number
}

export function buildTermCalendar(
  timetable: Timetable,
  perspective: Perspective,
  entityId: string,
): TermCalendar {
  const { problem } = timetable
  const { term, week } = problem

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

  const byDate = new Map<IsoDate, Array<CalendarSession>>()
  let totalSessions = 0
  for (const cls of problem.classes) {
    if (!belongs(cls)) continue
    const a = timetable.assignmentOf(cls.id)
    const total = cls.sessions
    a.dates.forEach((date, i) => {
      const list = byDate.get(date) ?? []
      list.push({
        classId: cls.id,
        pair: a.slot.pair,
        time: week.slotTimes[a.slot.pair],
        subject: cls.subject,
        kind: cls.kind,
        roomName: problem.room(a.roomId).name,
        number: i + 1,
        total,
      })
      byDate.set(date, list)
      totalSessions++
    })
  }

  const weeks: Array<CalendarWeek> = []
  for (let w = 0; w < term.weeksCount; w++) {
    const days = week.days.map((_, d): CalendarDay => {
      const date = term.dateOf(w, d)
      const sessions = (byDate.get(date) ?? []).sort((x, y) => x.pair - y.pair)
      return { date, holiday: term.isHoliday(date), outside: !term.isWithin(date), sessions }
    })
    weeks.push({
      number: w + 1,
      parity: term.weekParity(w),
      days,
      sessionsCount: days.reduce((sum, d) => sum + d.sessions.length, 0),
    })
  }

  return { termName: term.name, dayNames: week.days, weeks, totalSessions }
}
