import { ensure } from '#/shared/domain/domain-error'
import { newId } from '#/shared/domain/id'
import { CLASS_KINDS, CLASS_KIND_LABELS } from './class-kind'
import { ACADEMIC_HOURS_PER_PAIR, CourseClass, MAX_HOURS } from './course-class'
import type { Id } from '#/shared/domain/id'
import type { ClassKind } from './class-kind'
import type { CourseClassId } from './course-class'
import type { GroupId } from './group'
import type { TeacherId } from './teacher'

export type DisciplineId = Id<'Discipline'>

/** Часть дисциплины одного вида: объём и преподаватель. 0 часов — такого вида занятий нет. */
export interface DisciplinePart {
  /** Академических часов за семестр на каждый поток / каждую группу. */
  hours: number
  /** Обязателен, если часов больше нуля. */
  teacherId: TeacherId | null
}

export type DisciplineParts = Readonly<Record<ClassKind, DisciplinePart>>

export interface DisciplineProps {
  subject: string
  /** Группы, изучающие дисциплину. */
  groupIds: ReadonlyArray<GroupId>
  parts: DisciplineParts
}

/**
 * Лекции читаются всему потоку (всем группам дисциплины сразу),
 * семинары и лабораторные проводятся для каждой группы отдельно.
 */
export const IS_STREAM_KIND: Record<ClassKind, boolean> = {
  lecture: true,
  seminar: false,
  lab: false,
}

export const NO_PART: DisciplinePart = { hours: 0, teacherId: null }

/**
 * Дисциплина учебного плана: группы и по каждому виду занятий —
 * объём в академических часах и преподаватель. Из неё получаются
 * занятия (CourseClass), которые раскладывает алгоритм.
 */
export class Discipline {
  private constructor(
    readonly id: DisciplineId,
    readonly subject: string,
    readonly groupIds: ReadonlyArray<GroupId>,
    readonly parts: DisciplineParts,
  ) {}

  static create(props: DisciplineProps, id: DisciplineId = newId<'Discipline'>()): Discipline {
    const subject = props.subject.trim()
    ensure(subject.length > 0, 'Название дисциплины не может быть пустым')
    const groupIds = [...new Set(props.groupIds)]
    ensure(groupIds.length > 0, `У дисциплины «${subject}» должна быть хотя бы одна группа`)

    const parts = {} as Record<ClassKind, DisciplinePart>
    for (const kind of CLASS_KINDS) {
      const part = props.parts[kind]
      const what = `${CLASS_KIND_LABELS[kind]} «${subject}»`
      ensure(
        Number.isInteger(part.hours) && part.hours >= 0 && part.hours <= MAX_HOURS,
        `${what}: объём должен быть целым числом часов от 0 до ${MAX_HOURS}`,
      )
      ensure(
        part.hours % ACADEMIC_HOURS_PER_PAIR === 0,
        `${what}: объём должен быть чётным — пара занимает ${ACADEMIC_HOURS_PER_PAIR} академических часа`,
      )
      ensure(part.hours === 0 || part.teacherId !== null, `${what}: выберите преподавателя`)
      parts[kind] = { hours: part.hours, teacherId: part.teacherId }
    }
    ensure(
      CLASS_KINDS.some((k) => parts[k].hours > 0),
      `У дисциплины «${subject}» должен быть ненулевой объём хотя бы одного вида занятий`,
    )
    return new Discipline(id, subject, groupIds, parts)
  }

  get props(): DisciplineProps {
    return { subject: this.subject, groupIds: this.groupIds, parts: this.parts }
  }

  /** Виды занятий, которые у дисциплины есть (объём больше нуля). */
  get activeKinds(): ReadonlyArray<ClassKind> {
    return CLASS_KINDS.filter((k) => this.parts[k].hours > 0)
  }

  /** Часов по учебному плану (без учёта деления на группы). */
  get plannedHours(): number {
    return CLASS_KINDS.reduce((sum, k) => sum + this.parts[k].hours, 0)
  }

  update(patch: Partial<DisciplineProps>): Discipline {
    return Discipline.create({ ...this.props, ...patch }, this.id)
  }

  updatePart(kind: ClassKind, patch: Partial<DisciplinePart>): Discipline {
    const part = { ...this.parts[kind], ...patch }
    return this.update({ parts: { ...this.parts, [kind]: part } })
  }

  attends(groupId: GroupId): boolean {
    return this.groupIds.includes(groupId)
  }

  toggleGroup(groupId: GroupId): Discipline {
    const groupIds = this.attends(groupId)
      ? this.groupIds.filter((g) => g !== groupId)
      : [...this.groupIds, groupId]
    return this.update({ groupIds })
  }

  /** Ведёт ли преподаватель хотя бы один вид занятий с ненулевым объёмом. */
  teaches(teacherId: TeacherId): boolean {
    return this.activeKinds.some((k) => this.parts[k].teacherId === teacherId)
  }

  /** Убрать преподавателя из видов занятий без объёма. */
  forgetTeacher(teacherId: TeacherId): Discipline {
    const parts = { ...this.parts }
    for (const kind of CLASS_KINDS) {
      if (parts[kind].teacherId === teacherId) parts[kind] = { ...parts[kind], teacherId: null }
    }
    return this.update({ parts })
  }

  /**
   * Занятия, которые нужно поставить в расписание. Идентификаторы
   * детерминированы, поэтому одна и та же дисциплина всегда даёт
   * одни и те же занятия.
   */
  toClasses(): ReadonlyArray<CourseClass> {
    const classes: Array<CourseClass> = []
    for (const kind of this.activeKinds) {
      const { hours, teacherId } = this.parts[kind]
      const audiences = IS_STREAM_KIND[kind] ? [this.groupIds] : this.groupIds.map((g) => [g])
      for (const groupIds of audiences) {
        const id = [this.id, kind, ...(IS_STREAM_KIND[kind] ? [] : groupIds)].join(':') as CourseClassId
        classes.push(
          CourseClass.create({ subject: this.subject, kind, teacherId: teacherId!, groupIds, hours }, id),
        )
      }
    }
    return classes
  }
}
