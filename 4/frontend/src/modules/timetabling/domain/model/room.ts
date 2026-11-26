import { ensure } from '#/shared/domain/domain-error'
import { newId } from '#/shared/domain/id'
import type { Id } from '#/shared/domain/id'
import type { ClassKind } from './class-kind'

export type RoomId = Id<'Room'>

export type RoomType = 'lecture_hall' | 'seminar_room' | 'computer_lab'

export const ROOM_TYPES: ReadonlyArray<RoomType> = ['lecture_hall', 'seminar_room', 'computer_lab']

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  lecture_hall: 'Лекционная',
  seminar_room: 'Семинарская',
  computer_lab: 'Компьютерный класс',
}

/** Какой тип аудитории требуется для каждого вида занятия. */
export const REQUIRED_ROOM_TYPE: Record<ClassKind, RoomType> = {
  lecture: 'lecture_hall',
  seminar: 'seminar_room',
  lab: 'computer_lab',
}

export interface RoomProps {
  name: string
  capacity: number
  type: RoomType
}

/** Аудитория — сущность с вместимостью и типом. */
export class Room {
  private constructor(
    readonly id: RoomId,
    readonly name: string,
    readonly capacity: number,
    readonly type: RoomType,
  ) {}

  static create(props: RoomProps, id: RoomId = newId<'Room'>()): Room {
    const name = props.name.trim()
    ensure(name.length > 0, 'Название аудитории не может быть пустым')
    ensure(
      Number.isInteger(props.capacity) && props.capacity > 0,
      `Вместимость аудитории «${name}» должна быть целым положительным числом`,
    )
    return new Room(id, name, props.capacity, props.type)
  }

  get props(): RoomProps {
    return { name: this.name, capacity: this.capacity, type: this.type }
  }

  update(patch: Partial<RoomProps>): Room {
    return Room.create({ ...this.props, ...patch }, this.id)
  }

  fitsType(kind: ClassKind): boolean {
    return this.type === REQUIRED_ROOM_TYPE[kind]
  }

  fitsStudents(students: number): boolean {
    return students <= this.capacity
  }

  canHost(kind: ClassKind, students: number): boolean {
    return this.fitsType(kind) && this.fitsStudents(students)
  }
}
