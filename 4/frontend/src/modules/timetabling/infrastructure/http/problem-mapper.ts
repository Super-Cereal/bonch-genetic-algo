import { DomainError } from '#/shared/domain/domain-error'
import { CLASS_KINDS } from '../../domain/model/class-kind'
import { CourseClass } from '../../domain/model/course-class'
import { Group } from '../../domain/model/group'
import { ROOM_TYPES, Room } from '../../domain/model/room'
import { Teacher } from '../../domain/model/teacher'
import { Term } from '../../domain/model/term'
import { TimetablingProblem } from '../../domain/model/timetabling-problem'
import { Week } from '../../domain/model/week'
import type { ClassKind } from '../../domain/model/class-kind'
import type { RoomType } from '../../domain/model/room'
import type { ProblemDto } from './dto'

/**
 * Антикоррупционный слой между доменной моделью (сущности с id) и
 * контрактом API (массивы с индексными ссылками).
 */
export const problemMapper = {
  toDto(problem: TimetablingProblem): ProblemDto {
    const groupIndex = new Map(problem.groups.map((g, i) => [g.id, i]))
    const teacherIndex = new Map(problem.teachers.map((t, i) => [t.id, i]))

    return {
      days: [...problem.week.days],
      slotTimes: [...problem.week.slotTimes],
      term: { ...problem.term.props, holidays: [...problem.term.holidays] },
      rooms: problem.rooms.map((r) => ({ name: r.name, capacity: r.capacity, type: r.type })),
      groups: problem.groups.map((g) => ({ name: g.name, size: g.size })),
      teachers: problem.teachers.map((t) => ({
        name: t.name,
        unavailableDays: [...t.unavailableDays],
      })),
      classes: problem.classes.map((c) => ({
        subject: c.subject,
        type: c.kind,
        teacher: teacherIndex.get(c.teacherId)!,
        groups: c.groupIds.map((g) => groupIndex.get(g)!),
        sessions: c.sessions,
      })),
    }
  },

  fromDto(dto: ProblemDto): TimetablingProblem {
    const rooms = dto.rooms.map((r) =>
      Room.create({ name: r.name, capacity: r.capacity, type: asRoomType(r.type) }),
    )
    const groups = dto.groups.map((g) => Group.create(g))
    const teachers = dto.teachers.map((t) => Teacher.create(t))
    const classes = dto.classes.map((c) =>
      CourseClass.create({
        subject: c.subject,
        kind: asClassKind(c.type),
        teacherId: at(teachers, c.teacher, 'преподаватель').id,
        groupIds: c.groups.map((g) => at(groups, g, 'группа').id),
        sessions: c.sessions,
      }),
    )
    return TimetablingProblem.create({
      week: Week.create(dto.days, dto.slotTimes),
      term: Term.create(dto.term),
      rooms,
      groups,
      teachers,
      classes,
    })
  },
}

function asRoomType(value: string): RoomType {
  if ((ROOM_TYPES as ReadonlyArray<string>).includes(value)) return value as RoomType
  throw new DomainError(`Неизвестный тип аудитории «${value}»`)
}

function asClassKind(value: string): ClassKind {
  if ((CLASS_KINDS as ReadonlyArray<string>).includes(value)) return value as ClassKind
  throw new DomainError(`Неизвестный вид занятия «${value}»`)
}

function at<T>(items: ReadonlyArray<T>, index: number, what: string): T {
  const item = items[index] as T | undefined
  if (item === undefined) throw new DomainError(`Ссылка на несуществующий объект: ${what} #${index}`)
  return item
}
