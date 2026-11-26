import { ensure } from '#/shared/domain/domain-error'
import { newId } from '#/shared/domain/id'
import type { Id } from '#/shared/domain/id'

export type TeacherId = Id<'Teacher'>

export interface TeacherProps {
  name: string
  /** Индексы дней недели, в которые преподаватель не ведёт занятия. */
  unavailableDays: ReadonlyArray<number>
}

/** Преподаватель с днями, в которые он недоступен. */
export class Teacher {
  private constructor(
    readonly id: TeacherId,
    readonly name: string,
    readonly unavailableDays: ReadonlyArray<number>,
  ) {}

  static create(props: TeacherProps, id: TeacherId = newId<'Teacher'>()): Teacher {
    const name = props.name.trim()
    ensure(name.length > 0, 'Имя преподавателя не может быть пустым')
    ensure(
      props.unavailableDays.every((d) => Number.isInteger(d) && d >= 0),
      `Недоступные дни преподавателя «${name}» заданы некорректно`,
    )
    const days = [...new Set(props.unavailableDays)].sort((a, b) => a - b)
    return new Teacher(id, name, days)
  }

  get props(): TeacherProps {
    return { name: this.name, unavailableDays: this.unavailableDays }
  }

  update(patch: Partial<TeacherProps>): Teacher {
    return Teacher.create({ ...this.props, ...patch }, this.id)
  }

  isAvailableOn(day: number): boolean {
    return !this.unavailableDays.includes(day)
  }

  toggleDay(day: number): Teacher {
    const days = this.isAvailableOn(day)
      ? [...this.unavailableDays, day]
      : this.unavailableDays.filter((d) => d !== day)
    return this.update({ unavailableDays: days })
  }
}
