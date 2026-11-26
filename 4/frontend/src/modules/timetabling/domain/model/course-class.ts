import { ensure } from '#/shared/domain/domain-error'
import { newId } from '#/shared/domain/id'
import type { Id } from '#/shared/domain/id'
import type { ClassKind } from './class-kind'
import type { GroupId } from './group'
import type { TeacherId } from './teacher'

export type CourseClassId = Id<'CourseClass'>

export interface CourseClassProps {
  subject: string
  kind: ClassKind
  teacherId: TeacherId
  /** Группы, посещающие занятие. Несколько групп — поточное занятие. */
  groupIds: ReadonlyArray<GroupId>
  /** Объём за семестр в академических часах (одна пара — 2 часа). */
  hours: number
}

export const ACADEMIC_HOURS_PER_PAIR = 2
export const MAX_HOURS = 1000

/** Занятие, которому нужно назначить время и аудиторию. */
export class CourseClass {
  private constructor(
    readonly id: CourseClassId,
    readonly subject: string,
    readonly kind: ClassKind,
    readonly teacherId: TeacherId,
    readonly groupIds: ReadonlyArray<GroupId>,
    readonly hours: number,
  ) {}

  static create(props: CourseClassProps, id: CourseClassId = newId<'CourseClass'>()): CourseClass {
    const subject = props.subject.trim()
    ensure(subject.length > 0, 'Название дисциплины не может быть пустым')
    const groupIds = [...new Set(props.groupIds)]
    ensure(groupIds.length > 0, `У занятия «${subject}» должна быть хотя бы одна группа`)
    ensure(
      Number.isInteger(props.hours) && props.hours >= ACADEMIC_HOURS_PER_PAIR && props.hours <= MAX_HOURS,
      `Объём «${subject}» должен быть целым числом часов от ${ACADEMIC_HOURS_PER_PAIR} до ${MAX_HOURS}`,
    )
    ensure(
      props.hours % ACADEMIC_HOURS_PER_PAIR === 0,
      `Объём «${subject}» должен быть чётным: пара — ${ACADEMIC_HOURS_PER_PAIR} академических часа`,
    )
    return new CourseClass(id, subject, props.kind, props.teacherId, groupIds, props.hours)
  }

  get props(): CourseClassProps {
    return {
      subject: this.subject,
      kind: this.kind,
      teacherId: this.teacherId,
      groupIds: this.groupIds,
      hours: this.hours,
    }
  }

  /** Сколько пар нужно провести за семестр. */
  get pairs(): number {
    return this.hours / ACADEMIC_HOURS_PER_PAIR
  }

  update(patch: Partial<CourseClassProps>): CourseClass {
    return CourseClass.create({ ...this.props, ...patch }, this.id)
  }

  attends(groupId: GroupId): boolean {
    return this.groupIds.includes(groupId)
  }

  toggleGroup(groupId: GroupId): CourseClass {
    const groupIds = this.attends(groupId)
      ? this.groupIds.filter((g) => g !== groupId)
      : [...this.groupIds, groupId]
    return this.update({ groupIds })
  }
}
