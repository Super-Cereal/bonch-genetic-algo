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
  /** Сколько пар нужно провести за семестр (16 пар = 32 часа). */
  sessions: number
}

export const MAX_SESSIONS = 210

/** Занятие, которому нужно назначить время и аудиторию. */
export class CourseClass {
  private constructor(
    readonly id: CourseClassId,
    readonly subject: string,
    readonly kind: ClassKind,
    readonly teacherId: TeacherId,
    readonly groupIds: ReadonlyArray<GroupId>,
    readonly sessions: number,
  ) {}

  static create(props: CourseClassProps, id: CourseClassId = newId<'CourseClass'>()): CourseClass {
    const subject = props.subject.trim()
    ensure(subject.length > 0, 'Название дисциплины не может быть пустым')
    const groupIds = [...new Set(props.groupIds)]
    ensure(groupIds.length > 0, `У занятия «${subject}» должна быть хотя бы одна группа`)
    ensure(
      Number.isInteger(props.sessions) && props.sessions >= 1 && props.sessions <= MAX_SESSIONS,
      `Число пар за семестр у «${subject}» должно быть целым от 1 до ${MAX_SESSIONS}`,
    )
    return new CourseClass(id, subject, props.kind, props.teacherId, groupIds, props.sessions)
  }

  get props(): CourseClassProps {
    return {
      subject: this.subject,
      kind: this.kind,
      teacherId: this.teacherId,
      groupIds: this.groupIds,
      sessions: this.sessions,
    }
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
