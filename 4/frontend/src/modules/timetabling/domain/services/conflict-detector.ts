import { meetingKey, recurrencesOverlap } from '../model/timetable'
import { RECURRENCE_SHORT } from '../model/term'
import type { ConstraintCode } from '../model/constraint'
import type { Meeting, Timetable } from '../model/timetable'

export interface ClassConflict {
  constraint: ConstraintCode
  message: string
}

/**
 * Доменный сервис: объясняет, какие именно встречи нарушают жёсткие
 * ограничения и почему. Алгоритм возвращает только число нарушений,
 * а интерфейсу нужно подсветить конкретные ячейки.
 *
 * Ключ результата — meetingKey(встреча).
 */
export function detectConflicts(
  timetable: Timetable,
): ReadonlyMap<string, ReadonlyArray<ClassConflict>> {
  const { problem } = timetable
  const result = new Map<string, Array<ClassConflict>>()
  const add = (meeting: Meeting, conflict: ClassConflict) => {
    const key = meetingKey(meeting)
    const list = result.get(key) ?? []
    list.push(conflict)
    result.set(key, list)
  }

  const bySlot = new Map<string, Array<Meeting>>()
  for (const meeting of timetable.meetings) {
    const list = bySlot.get(meeting.slot.key) ?? []
    list.push(meeting)
    bySlot.set(meeting.slot.key, list)
  }

  const describe = (meeting: Meeting) => {
    const subject = problem.courseClass(meeting.classId).subject
    const short = RECURRENCE_SHORT[meeting.recurrence]
    return short ? `${subject} (${short})` : subject
  }

  for (const meetings of bySlot.values()) {
    for (let i = 0; i < meetings.length; i++) {
      for (let j = i + 1; j < meetings.length; j++) {
        const a = meetings[i]
        const b = meetings[j]
        // Числитель и знаменатель в одном слоте не мешают друг другу
        if (!recurrencesOverlap(a.recurrence, b.recurrence)) continue
        const first = problem.courseClass(a.classId)
        const second = problem.courseClass(b.classId)
        const both = [
          [a, b],
          [b, a],
        ] as const

        if (a.roomId === b.roomId) {
          const room = problem.room(a.roomId)
          for (const [m, other] of both) {
            add(m, { constraint: 'room_clashes', message: `Ауд. ${room.name} одновременно занята: ${describe(other)}` })
          }
        }
        if (first.teacherId === second.teacherId) {
          const teacher = problem.teacher(first.teacherId)
          for (const [m, other] of both) {
            add(m, { constraint: 'teacher_clashes', message: `${teacher.name} одновременно ведёт: ${describe(other)}` })
          }
        }
        const shared = first.groupIds.filter((g) => second.attends(g))
        if (shared.length > 0) {
          const names = shared.map((g) => problem.group(g).name).join(', ')
          for (const [m, other] of both) {
            add(m, { constraint: 'group_clashes', message: `У ${names} одновременно: ${describe(other)}` })
          }
        }
      }
    }
  }

  for (const cls of problem.classes) {
    const schedule = timetable.scheduleOf(cls.id)
    const size = problem.classSize(cls)
    const teacher = problem.teacher(cls.teacherId)
    for (const meeting of schedule.meetings) {
      const room = problem.room(meeting.roomId)
      if (!room.fitsStudents(size)) {
        add(meeting, {
          constraint: 'room_capacity',
          message: `Ауд. ${room.name} на ${room.capacity} мест, а студентов ${size}`,
        })
      }
      if (!room.fitsType(cls.kind)) {
        add(meeting, { constraint: 'room_type', message: `Ауд. ${room.name} не подходит по типу` })
      }
      if (!teacher.isAvailableOn(meeting.slot.day)) {
        add(meeting, {
          constraint: 'teacher_unavailable',
          message: `${teacher.name} не работает в ${problem.week.days[meeting.slot.day]}`,
        })
      }
      if (schedule.shortfall > 0) {
        add(meeting, {
          constraint: 'term_shortfall',
          message: `В семестре помещается ${schedule.sessions.length} пар из ${cls.pairs} (${cls.hours} ч)`,
        })
      }
    }
  }

  return result
}
