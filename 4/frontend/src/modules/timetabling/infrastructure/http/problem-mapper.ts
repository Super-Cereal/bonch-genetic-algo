import { DomainError } from '#/shared/domain/domain-error'
import { CLASS_KINDS } from '../../domain/model/class-kind'
import { Discipline, IS_STREAM_KIND, NO_PART } from '../../domain/model/discipline'
import { Group } from '../../domain/model/group'
import { ROOM_TYPES, Room } from '../../domain/model/room'
import { Teacher } from '../../domain/model/teacher'
import { Term } from '../../domain/model/term'
import { TimetablingProblem } from '../../domain/model/timetabling-problem'
import { Week } from '../../domain/model/week'
import type { ClassKind } from '../../domain/model/class-kind'
import type { DisciplinePart, DisciplineParts } from '../../domain/model/discipline'
import type { RoomType } from '../../domain/model/room'
import type { TeacherId } from '../../domain/model/teacher'
import type { ProblemDto, StoredProblemDto } from './dto'

type ClassDto = ProblemDto['classes'][number]
type CommonDto = Omit<ProblemDto, 'classes'>

/**
 * Антикоррупционный слой между доменной моделью (сущности с id) и
 * контрактом API (массивы с индексными ссылками).
 *
 * API работает с занятиями, домен — с дисциплинами: в API уходят
 * занятия, полученные из дисциплин, а занятия из API собираются
 * обратно в дисциплины.
 */
export const problemMapper = {
  toDto(problem: TimetablingProblem): ProblemDto {
    const groupIndex = new Map(problem.groups.map((g, i) => [g.id, i]))
    const teacherIndex = new Map(problem.teachers.map((t, i) => [t.id, i]))
    return {
      ...commonToDto(problem),
      classes: problem.classes.map((c) => ({
        subject: c.subject,
        type: c.kind,
        teacher: teacherIndex.get(c.teacherId)!,
        groups: c.groupIds.map((g) => groupIndex.get(g)!),
        hours: c.hours,
      })),
    }
  },

  fromDto(dto: ProblemDto): TimetablingProblem {
    const common = commonFromDto(dto)
    const disciplines = groupIntoDisciplines(dto.classes).map((d) =>
      Discipline.create({
        subject: d.subject,
        groupIds: d.groups.map((g) => at(common.groups, g, 'группа').id),
        parts: partsFrom((kind) => {
          const part = d.parts[kind]
          if (!part) return NO_PART
          return { hours: part.hours, teacherId: at(common.teachers, part.teacher, 'преподаватель').id }
        }),
      }),
    )
    return TimetablingProblem.create({ ...common, disciplines })
  },

  toStored(problem: TimetablingProblem): StoredProblemDto {
    const groupIndex = new Map(problem.groups.map((g, i) => [g.id, i]))
    const teacherIndex = new Map(problem.teachers.map((t, i) => [t.id, i]))
    return {
      ...commonToDto(problem),
      disciplines: problem.disciplines.map((d) => ({
        subject: d.subject,
        groups: d.groupIds.map((g) => groupIndex.get(g)!),
        parts: Object.fromEntries(
          CLASS_KINDS.map((k) => {
            const { hours, teacherId } = d.parts[k]
            return [k, { hours, teacher: teacherId === null ? null : teacherIndex.get(teacherId)! }]
          }),
        ),
      })),
    }
  },

  fromStored(dto: StoredProblemDto): TimetablingProblem {
    const common = commonFromDto(dto)
    const disciplines = dto.disciplines.map((d) =>
      Discipline.create({
        subject: d.subject,
        groupIds: d.groups.map((g) => at(common.groups, g, 'группа').id),
        parts: partsFrom((kind) => {
          const part = d.parts[kind] as StoredProblemDto['disciplines'][number]['parts'][string] | undefined
          if (!part) return NO_PART
          const teacherId: TeacherId | null =
            part.teacher === null ? null : at(common.teachers, part.teacher, 'преподаватель').id
          return { hours: part.hours, teacherId }
        }),
      }),
    )
    return TimetablingProblem.create({ ...common, disciplines })
  },
}

function commonToDto(problem: TimetablingProblem): CommonDto {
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
  }
}

function commonFromDto(dto: CommonDto) {
  return {
    week: Week.create(dto.days, dto.slotTimes),
    term: Term.create(dto.term),
    rooms: dto.rooms.map((r) =>
      Room.create({ name: r.name, capacity: r.capacity, type: asRoomType(r.type) }),
    ),
    groups: dto.groups.map((g) => Group.create(g)),
    teachers: dto.teachers.map((t) => Teacher.create(t)),
  }
}

function partsFrom(part: (kind: ClassKind) => DisciplinePart): DisciplineParts {
  return Object.fromEntries(CLASS_KINDS.map((k) => [k, part(k)])) as Record<ClassKind, DisciplinePart>
}

interface DisciplineDraft {
  subject: string
  groups: Array<number>
  parts: Partial<Record<ClassKind, { hours: number; teacher: number }>>
}

/**
 * Собирает занятия в дисциплины: занятия одного предмета делятся по
 * потокам лекций (семинары и лабораторные — к потоку своей группы,
 * без лекции — в общий поток предмета). Поток становится дисциплиной,
 * если в нём одна лекция на весь поток, а семинары и лабораторные —
 * по одному занятию на каждую группу с одинаковыми преподавателем и
 * объёмом. Иначе каждое его занятие становится отдельной дисциплиной.
 */
function groupIntoDisciplines(classes: ReadonlyArray<ClassDto>): Array<DisciplineDraft> {
  const buckets = new Map<string, { subject: string; items: Array<ClassDto> }>()
  const lectureStream = new Map<string, number>()
  classes.forEach((c, i) => {
    if (IS_STREAM_KIND[asClassKind(c.type)]) {
      for (const g of c.groups) lectureStream.set(`${c.subject.trim()}\u0000${g}`, i)
    }
  })
  classes.forEach((c, i) => {
    const subject = c.subject.trim()
    const stream = IS_STREAM_KIND[asClassKind(c.type)]
      ? i
      : c.groups.length === 1
        ? lectureStream.get(`${subject}\u0000${c.groups[0]}`)
        : undefined
    const key = `${subject}\u0000${stream ?? 'rest'}`
    const bucket = buckets.get(key) ?? { subject, items: [] }
    bucket.items.push(c)
    buckets.set(key, bucket)
  })
  return [...buckets.values()].flatMap(({ subject, items }) => {
    const merged = mergeSubject(subject, items)
    return merged ? [merged] : items.map((c) => single(subject, c))
  })
}

function mergeSubject(subject: string, items: ReadonlyArray<ClassDto>): DisciplineDraft | null {
  const sameSet = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
    a.length === b.length && a.every((x) => b.includes(x))
  const stream = [...new Set(items.flatMap((c) => c.groups))].sort((a, b) => a - b)
  const parts: DisciplineDraft['parts'] = {}

  for (const kind of CLASS_KINDS) {
    const ofKind = items.filter((c) => asClassKind(c.type) === kind)
    if (ofKind.length === 0) continue
    const [first] = ofKind
    if (IS_STREAM_KIND[kind]) {
      if (ofKind.length !== 1 || !sameSet(first.groups, stream)) return null
    } else {
      const uniform = ofKind.every(
        (c) => c.groups.length === 1 && c.teacher === first.teacher && c.hours === first.hours,
      )
      if (!uniform || !sameSet(ofKind.map((c) => c.groups[0]), stream)) return null
    }
    parts[kind] = { hours: first.hours, teacher: first.teacher }
  }
  return { subject, groups: stream, parts }
}

function single(subject: string, c: ClassDto): DisciplineDraft {
  const kind = asClassKind(c.type)
  if (!IS_STREAM_KIND[kind] && c.groups.length > 1) {
    throw new DomainError(
      `«${subject}»: семинары и лабораторные проводятся для каждой группы отдельно, а не для потока`,
    )
  }
  return { subject, groups: c.groups, parts: { [kind]: { hours: c.hours, teacher: c.teacher } } }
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
