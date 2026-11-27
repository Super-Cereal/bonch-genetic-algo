import { DomainError, ensure } from '#/shared/domain/domain-error'
import { CLASS_KIND_LABELS } from './class-kind'
import { Discipline } from './discipline'
import { Group } from './group'
import { REQUIRED_ROOM_TYPE, ROOM_TYPES, ROOM_TYPE_LABELS, Room } from './room'
import { Teacher } from './teacher'
import { Term } from './term'
import { Week } from './week'
import type { CourseClass, CourseClassId } from './course-class'
import type { DisciplineId, DisciplineProps } from './discipline'
import type { GroupId, GroupProps } from './group'
import type { RoomId, RoomProps } from './room'
import type { TeacherId, TeacherProps } from './teacher'
import type { MeetingPlan } from './term'

interface ProblemParts {
  week: Week
  term: Term
  rooms: ReadonlyArray<Room>
  groups: ReadonlyArray<Group>
  teachers: ReadonlyArray<Teacher>
  disciplines: ReadonlyArray<Discipline>
}

/** Причина, по которой расписание без нарушений заведомо невозможно. */
export interface FeasibilityIssue {
  message: string
}

/**
 * Агрегат «Задача составления расписания».
 *
 * Единственная точка изменения семестра, аудиторий, групп, преподавателей
 * и дисциплин. Занятия (CourseClass) выводятся из дисциплин.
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
    readonly disciplines: ReadonlyArray<Discipline>,
    /** Занятия всех дисциплин — то, что раскладывает алгоритм. */
    readonly classes: ReadonlyArray<CourseClass>,
  ) {}

  static create(parts: ProblemParts): TimetablingProblem {
    assertUniqueNames(parts.rooms.map((r) => r.name), 'Аудитория')
    assertUniqueNames(parts.groups.map((g) => g.name), 'Группа')
    assertUniqueNames(parts.teachers.map((t) => t.name), 'Преподаватель')

    const groupIds = new Set(parts.groups.map((g) => g.id))
    const teacherIds = new Set(parts.teachers.map((t) => t.id))
    for (const d of parts.disciplines) {
      ensure(
        Object.values(d.parts).every((part) => part.teacherId === null || teacherIds.has(part.teacherId)),
        `У дисциплины «${d.subject}» не найден преподаватель`,
      )
      ensure(
        d.groupIds.every((g) => groupIds.has(g)),
        `У дисциплины «${d.subject}» указана несуществующая группа`,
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
      [...parts.disciplines],
      parts.disciplines.flatMap((d) => d.toClasses()),
    )
  }

  static empty(): TimetablingProblem {
    return TimetablingProblem.create({
      week: Week.standard(),
      term: Term.autumn2026(),
      rooms: [],
      groups: [],
      teachers: [],
      disciplines: [],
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

  discipline(id: DisciplineId): Discipline {
    return found(this.disciplines.find((d) => d.id === id), 'Дисциплина')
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

  /** Сколько встреч в сетке нужно занятию для его объёма в часах. */
  meetingPlanOf(cls: CourseClass): MeetingPlan {
    return this.term.meetingPlan(cls.pairs)
  }

  /** Средняя нагрузка занятия, пар в неделю: еженедельная встреча — 1, раз в две недели — 0.5. */
  weeklyLoad(cls: CourseClass): number {
    const plan = this.meetingPlanOf(cls)
    return plan.weekly + plan.biweekly / 2
  }

  get totalHours(): number {
    return this.classes.reduce((sum, c) => sum + c.hours, 0)
  }

  classesOfGroup(id: GroupId): ReadonlyArray<CourseClass> {
    return this.classes.filter((c) => c.attends(id))
  }

  classesOfTeacher(id: TeacherId): ReadonlyArray<CourseClass> {
    return this.classes.filter((c) => c.teacherId === id)
  }

  disciplinesOfGroup(id: GroupId): ReadonlyArray<Discipline> {
    return this.disciplines.filter((d) => d.attends(id))
  }

  disciplinesOfTeacher(id: TeacherId): ReadonlyArray<Discipline> {
    return this.disciplines.filter((d) => d.teaches(id))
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
    const used = this.disciplinesOfGroup(id).length
    ensure(
      used === 0,
      `Группу ${this.group(id).name} нельзя удалить: она указана в ${used} дисциплинах. Сначала уберите её из дисциплин.`,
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
    const used = this.disciplinesOfTeacher(id).length
    ensure(
      used === 0,
      `Преподавателя ${this.teacher(id).name} нельзя удалить: он ведёт занятия по ${used} дисциплинам. Сначала переназначьте их.`,
    )
    return this.with({
      teachers: this.teachers.filter((t) => t.id !== id),
      disciplines: this.disciplines.map((d) => d.forgetTeacher(id)),
    })
  }

  addDiscipline(props: DisciplineProps): TimetablingProblem {
    return this.with({ disciplines: [...this.disciplines, Discipline.create(props)] })
  }

  updateDiscipline(id: DisciplineId, change: (d: Discipline) => Discipline): TimetablingProblem {
    return this.with({ disciplines: this.disciplines.map((d) => (d.id === id ? change(d) : d)) })
  }

  removeDiscipline(id: DisciplineId): TimetablingProblem {
    return this.with({ disciplines: this.disciplines.filter((d) => d.id !== id) })
  }

  private with(changes: Partial<ProblemParts>): TimetablingProblem {
    return TimetablingProblem.create({
      week: this.week,
      term: this.term,
      rooms: this.rooms,
      groups: this.groups,
      teachers: this.teachers,
      disciplines: this.disciplines,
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
