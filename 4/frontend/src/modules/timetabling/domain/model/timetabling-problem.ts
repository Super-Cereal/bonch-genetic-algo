import { DomainError, ensure } from '#/shared/domain/domain-error'
import { CLASS_KIND_LABELS } from './class-kind'
import { CourseClass } from './course-class'
import { Group } from './group'
import { REQUIRED_ROOM_TYPE, ROOM_TYPES, ROOM_TYPE_LABELS, Room } from './room'
import { Teacher } from './teacher'
import { Term } from './term'
import { Week } from './week'
import type { CourseClassId, CourseClassProps } from './course-class'
import type { GroupId, GroupProps } from './group'
import type { RoomId, RoomProps } from './room'
import type { TeacherId, TeacherProps } from './teacher'
import type { Frequency } from './term'

interface ProblemParts {
  week: Week
  term: Term
  rooms: ReadonlyArray<Room>
  groups: ReadonlyArray<Group>
  teachers: ReadonlyArray<Teacher>
  classes: ReadonlyArray<CourseClass>
}

/** Причина, по которой расписание без нарушений заведомо невозможно. */
export interface FeasibilityIssue {
  message: string
}

/**
 * Агрегат «Задача составления расписания».
 *
 * Единственная точка изменения семестра, аудиторий, групп, преподавателей
 * и занятий.
 * Неизменяем: каждая команда возвращает новый экземпляр, проверив
 * инварианты (ссылочная целостность, уникальность названий).
 */
export class TimetablingProblem {
  private constructor(
    readonly week: Week,
    readonly term: Term,
    readonly rooms: ReadonlyArray<Room>,
    readonly groups: ReadonlyArray<Group>,
    readonly teachers: ReadonlyArray<Teacher>,
    readonly classes: ReadonlyArray<CourseClass>,
  ) {}

  static create(parts: ProblemParts): TimetablingProblem {
    assertUniqueNames(parts.rooms.map((r) => r.name), 'Аудитория')
    assertUniqueNames(parts.groups.map((g) => g.name), 'Группа')
    assertUniqueNames(parts.teachers.map((t) => t.name), 'Преподаватель')

    const groupIds = new Set(parts.groups.map((g) => g.id))
    const teacherIds = new Set(parts.teachers.map((t) => t.id))
    for (const cls of parts.classes) {
      ensure(teacherIds.has(cls.teacherId), `У занятия «${cls.subject}» не найден преподаватель`)
      ensure(
        cls.groupIds.every((g) => groupIds.has(g)),
        `У занятия «${cls.subject}» указана несуществующая группа`,
      )
    }
    for (const teacher of parts.teachers) {
      ensure(
        teacher.unavailableDays.every((d) => d < parts.week.daysCount),
        `У преподавателя «${teacher.name}» отмечен день вне учебной недели`,
      )
    }

    return new TimetablingProblem(
      parts.week,
      parts.term,
      [...parts.rooms],
      [...parts.groups],
      [...parts.teachers],
      [...parts.classes],
    )
  }

  static empty(): TimetablingProblem {
    return TimetablingProblem.create({
      week: Week.standard(),
      term: Term.autumn2026(),
      rooms: [],
      groups: [],
      teachers: [],
      classes: [],
    })
  }

  // ---------- Запросы ----------

  room(id: RoomId): Room {
    return found(this.rooms.find((r) => r.id === id), 'Аудитория')
  }

  group(id: GroupId): Group {
    return found(this.groups.find((g) => g.id === id), 'Группа')
  }

  teacher(id: TeacherId): Teacher {
    return found(this.teachers.find((t) => t.id === id), 'Преподаватель')
  }

  courseClass(id: CourseClassId): CourseClass {
    return found(this.classes.find((c) => c.id === id), 'Занятие')
  }

  /** Число студентов на занятии — сумма численностей его групп. */
  classSize(cls: CourseClass): number {
    return cls.groupIds.reduce((sum, id) => sum + this.group(id).size, 0)
  }

  suitableRooms(cls: CourseClass): ReadonlyArray<Room> {
    const size = this.classSize(cls)
    return this.rooms.filter((r) => r.canHost(cls.kind, size))
  }

  /** Каждую неделю или раз в две недели — зависит от числа пар за семестр. */
  frequencyOf(cls: CourseClass): Frequency {
    return this.term.frequencyFor(cls.sessions)
  }

  /** Средняя нагрузка занятия на неделю: 1 — еженедельно, 0.5 — раз в две недели. */
  weeklyLoad(cls: CourseClass): number {
    return this.frequencyOf(cls) === 'weekly' ? 1 : 0.5
  }

  /** Наибольшее число учебных дат в одном дне недели за семестр. */
  get maxSessionsPerSlot(): number {
    let best = 0
    for (let day = 0; day < this.week.daysCount; day++) {
      best = Math.max(best, this.term.teachingDates(day, 'weekly').length)
    }
    return best
  }

  classesOfGroup(id: GroupId): ReadonlyArray<CourseClass> {
    return this.classes.filter((c) => c.attends(id))
  }

  classesOfTeacher(id: TeacherId): ReadonlyArray<CourseClass> {
    return this.classes.filter((c) => c.teacherId === id)
  }

  get isSolvable(): boolean {
    return this.rooms.length > 0 && this.classes.length > 0
  }

  /** Проверки, которые находят заведомо невыполнимые условия ещё до запуска алгоритма. */
  feasibilityIssues(): ReadonlyArray<FeasibilityIssue> {
    const issues: Array<FeasibilityIssue> = []
    const slots = this.week.slotsCount

    for (const cls of this.classes) {
      if (this.suitableRooms(cls).length === 0) {
        issues.push({
          message:
            `${cls.subject} (${CLASS_KIND_LABELS[cls.kind].toLowerCase()}, ${this.classSize(cls)} чел.): ` +
            `нет аудитории типа «${ROOM_TYPE_LABELS[REQUIRED_ROOM_TYPE[cls.kind]]}» подходящей вместимости`,
        })
      }
    }

    const maxSessions = this.maxSessionsPerSlot
    for (const cls of this.classes) {
      if (cls.sessions > maxSessions) {
        issues.push({
          message: `${cls.subject}: нужно ${cls.sessions} пар, а в семестре не больше ${maxSessions} учебных недель`,
        })
      }
    }

    const load = (classes: ReadonlyArray<CourseClass>) =>
      classes.reduce((sum, c) => sum + this.weeklyLoad(c), 0)

    for (const group of this.groups) {
      const groupLoad = load(this.classesOfGroup(group.id))
      if (groupLoad > slots) {
        issues.push({
          message: `У группы ${group.name} ${groupLoad} пар в неделю — больше, чем слотов (${slots})`,
        })
      }
    }

    for (const teacher of this.teachers) {
      const teacherLoad = load(this.classesOfTeacher(teacher.id))
      const available = (this.week.daysCount - teacher.unavailableDays.length) * this.week.slotsPerDay
      if (teacherLoad > available) {
        issues.push({
          message: `У преподавателя ${teacher.name} ${teacherLoad} пар в неделю, а доступных слотов только ${available}`,
        })
      }
    }

    for (const type of ROOM_TYPES) {
      const demand = load(this.classes.filter((c) => REQUIRED_ROOM_TYPE[c.kind] === type))
      const supply = this.rooms.filter((r) => r.type === type).length * slots
      if (demand > supply) {
        issues.push({
          message: `Занятиям нужно ${demand} слотов в неделю в аудиториях типа «${ROOM_TYPE_LABELS[type]}», доступно ${supply}`,
        })
      }
    }

    return issues
  }

  // ---------- Команды ----------

  updateTerm(change: (term: Term) => Term): TimetablingProblem {
    return this.with({ term: change(this.term) })
  }

  addRoom(props: RoomProps): TimetablingProblem {
    return this.with({ rooms: [...this.rooms, Room.create(props)] })
  }

  updateRoom(id: RoomId, patch: Partial<RoomProps>): TimetablingProblem {
    return this.with({ rooms: this.rooms.map((r) => (r.id === id ? r.update(patch) : r)) })
  }

  removeRoom(id: RoomId): TimetablingProblem {
    return this.with({ rooms: this.rooms.filter((r) => r.id !== id) })
  }

  addGroup(props: GroupProps): TimetablingProblem {
    return this.with({ groups: [...this.groups, Group.create(props)] })
  }

  updateGroup(id: GroupId, patch: Partial<GroupProps>): TimetablingProblem {
    return this.with({ groups: this.groups.map((g) => (g.id === id ? g.update(patch) : g)) })
  }

  removeGroup(id: GroupId): TimetablingProblem {
    const used = this.classesOfGroup(id).length
    ensure(
      used === 0,
      `Группу ${this.group(id).name} нельзя удалить: она указана в ${used} занятиях. Сначала уберите её из занятий.`,
    )
    return this.with({ groups: this.groups.filter((g) => g.id !== id) })
  }

  addTeacher(props: TeacherProps): TimetablingProblem {
    return this.with({ teachers: [...this.teachers, Teacher.create(props)] })
  }

  updateTeacher(id: TeacherId, change: (teacher: Teacher) => Teacher): TimetablingProblem {
    return this.with({ teachers: this.teachers.map((t) => (t.id === id ? change(t) : t)) })
  }

  removeTeacher(id: TeacherId): TimetablingProblem {
    const used = this.classesOfTeacher(id).length
    ensure(
      used === 0,
      `Преподавателя ${this.teacher(id).name} нельзя удалить: он ведёт ${used} занятий. Сначала переназначьте их.`,
    )
    return this.with({ teachers: this.teachers.filter((t) => t.id !== id) })
  }

  addClass(props: CourseClassProps): TimetablingProblem {
    return this.with({ classes: [...this.classes, CourseClass.create(props)] })
  }

  updateClass(id: CourseClassId, change: (cls: CourseClass) => CourseClass): TimetablingProblem {
    return this.with({ classes: this.classes.map((c) => (c.id === id ? change(c) : c)) })
  }

  removeClass(id: CourseClassId): TimetablingProblem {
    return this.with({ classes: this.classes.filter((c) => c.id !== id) })
  }

  private with(changes: Partial<ProblemParts>): TimetablingProblem {
    return TimetablingProblem.create({
      week: this.week,
      term: this.term,
      rooms: this.rooms,
      groups: this.groups,
      teachers: this.teachers,
      classes: this.classes,
      ...changes,
    })
  }
}

function assertUniqueNames(names: ReadonlyArray<string>, entity: string) {
  const seen = new Set<string>()
  for (const name of names) {
    const key = name.toLocaleLowerCase('ru')
    ensure(!seen.has(key), `${entity} «${name}» уже существует`)
    seen.add(key)
  }
}

function found<T>(value: T | undefined, entity: string): T {
  if (value === undefined) throw new DomainError(`${entity} не найдена`)
  return value
}
