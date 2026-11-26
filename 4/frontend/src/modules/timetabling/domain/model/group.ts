import { ensure } from '#/shared/domain/domain-error'
import { newId } from '#/shared/domain/id'
import type { Id } from '#/shared/domain/id'

export type GroupId = Id<'Group'>

export interface GroupProps {
  name: string
  size: number
}

/** Учебная группа студентов. */
export class Group {
  private constructor(
    readonly id: GroupId,
    readonly name: string,
    readonly size: number,
  ) {}

  static create(props: GroupProps, id: GroupId = newId<'Group'>()): Group {
    const name = props.name.trim()
    ensure(name.length > 0, 'Название группы не может быть пустым')
    ensure(
      Number.isInteger(props.size) && props.size > 0,
      `Численность группы «${name}» должна быть целым положительным числом`,
    )
    return new Group(id, name, props.size)
  }

  get props(): GroupProps {
    return { name: this.name, size: this.size }
  }

  update(patch: Partial<GroupProps>): Group {
    return Group.create({ ...this.props, ...patch }, this.id)
  }
}
