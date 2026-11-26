import { recurrencesOverlap } from '../model/timetable'
import { RECURRENCE_SHORT } from '../model/term'
import type { ConstraintCode } from '../model/constraint'
import type { CourseClassId } from '../model/course-class'
import type { Timetable } from '../model/timetable'

export interface ClassConflict {
  constraint: ConstraintCode
  message: string
}

/**
 * Доменный сервис: объясняет, какие именно занятия нарушают жёсткие
 * ограничения и почему. Алгоритм возвращает только число нарушений,
 * а интерфейсу нужно подсветить конкретные ячейки.
 */
export function detectConflicts(
  timetable: Timetable,
): ReadonlyMap<CourseClassId, ReadonlyArray<ClassConflict>> {
  const { problem } = timetable
  const result = new Map<CourseClassId, Array<ClassConflict>>()
  const add = (id: CourseClassId, conflict: ClassConflict) => {
    const list = result.get(id) ?? []
    list.push(conflict)
    result.set(id, list)
  }

  const bySlot = new Map<string, Array<CourseClassId>>()
  for (const a of timetable.assignments) {
    const list = bySlot.get(a.slot.key) ?? []
    list.push(a.classId)
    bySlot.set(a.slot.key, list)
  }

  for (const ids of bySlot.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const first = problem.courseClass(ids[i])
        const second = problem.courseClass(ids[j])
        const a = timetable.assignmentOf(first.id)
        const b = timetable.assignmentOf(second.id)
        // Числитель и знаменатель в одном слоте не мешают друг другу
        if (!recurrencesOverlap(a.recurrence, b.recurrence)) continue

        const pair = [first, second] as const
        const describe = (other: typeof first) => {
          const short = RECURRENCE_SHORT[timetable.assignmentOf(other.id).recurrence]
          return short ? `${other.subject} (${short})` : other.subject
        }

        if (a.roomId === b.roomId) {
          const room = problem.room(timetable.assignmentOf(first.id).roomId)
          for (const [cls, other] of [pair, [second, first] as const]) {
            add(cls.id, {
              constraint: 'room_clashes',
              message: `Ауд. ${room.name} одновременно занята: ${describe(other)}`,
            })
          }
        }
        if (first.teacherId === second.teacherId) {
          const teacher = problem.teacher(first.teacherId)
          for (const [cls, other] of [pair, [second, first] as const]) {
            add(cls.id, {
              constraint: 'teacher_clashes',
              message: `${teacher.name} одновременно ведёт: ${describe(other)}`,
            })
          }
        }
        const shared = first.groupIds.filter((g) => second.attends(g))
        if (shared.length > 0) {
          const names = shared.map((g) => problem.group(g).name).join(', ')
          for (const [cls, other] of [pair, [second, first] as const]) {
            add(cls.id, {
              constraint: 'group_clashes',
              message: `У ${names} одновременно: ${describe(other)}`,
            })
          }
        }
      }
    }
  }

  for (const cls of problem.classes) {
    const a = timetable.assignmentOf(cls.id)
    const room = problem.room(a.roomId)
    const size = problem.classSize(cls)
    if (!room.fitsStudents(size)) {
      add(cls.id, {
        constraint: 'room_capacity',
        message: `Ауд. ${room.name} на ${room.capacity} мест, а студентов ${size}`,
      })
    }
    if (!room.fitsType(cls.kind)) {
      add(cls.id, { constraint: 'room_type', message: `Ауд. ${room.name} не подходит по типу` })
    }
    if (a.shortfall > 0) {
      add(cls.id, {
        constraint: 'term_shortfall',
        message: `В семестре только ${a.dates.length} подходящих дат из ${cls.sessions} нужных`,
      })
    }
    const teacher = problem.teacher(cls.teacherId)
    if (!teacher.isAvailableOn(a.slot.day)) {
      add(cls.id, {
        constraint: 'teacher_unavailable',
        message: `${teacher.name} не работает в ${problem.week.days[a.slot.day]}`,
      })
    }
  }

  return result
}
