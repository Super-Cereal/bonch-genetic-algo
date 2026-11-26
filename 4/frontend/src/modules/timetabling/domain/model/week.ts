import { ensure } from '#/shared/domain/domain-error'

/** Временной слот (день + номер пары) — объект-значение. */
export class TimeSlot {
  private constructor(
    readonly day: number,
    readonly pair: number,
  ) {}

  static of(day: number, pair: number): TimeSlot {
    ensure(Number.isInteger(day) && day >= 0, 'Некорректный день')
    ensure(Number.isInteger(pair) && pair >= 0, 'Некорректный номер пары')
    return new TimeSlot(day, pair)
  }

  equals(other: TimeSlot): boolean {
    return this.day === other.day && this.pair === other.pair
  }

  get key(): string {
    return `${this.day}:${this.pair}`
  }
}

/** Учебная неделя: дни и время начала пар — объект-значение. */
export class Week {
  private constructor(
    readonly days: ReadonlyArray<string>,
    readonly slotTimes: ReadonlyArray<string>,
  ) {}

  static create(days: ReadonlyArray<string>, slotTimes: ReadonlyArray<string>): Week {
    ensure(days.length > 0 && days.length <= 7, 'В неделе должно быть от 1 до 7 учебных дней')
    ensure(slotTimes.length > 0 && slotTimes.length <= 12, 'В дне должно быть от 1 до 12 пар')
    return new Week([...days], [...slotTimes])
  }

  static standard(): Week {
    return Week.create(['Пн', 'Вт', 'Ср', 'Чт', 'Пт'], ['08:30', '10:15', '12:00', '13:45', '15:30'])
  }

  get daysCount(): number {
    return this.days.length
  }

  get slotsPerDay(): number {
    return this.slotTimes.length
  }

  get slotsCount(): number {
    return this.daysCount * this.slotsPerDay
  }

  slotAt(index: number): TimeSlot {
    ensure(index >= 0 && index < this.slotsCount, `Слот ${index} вне учебной недели`)
    return TimeSlot.of(Math.floor(index / this.slotsPerDay), index % this.slotsPerDay)
  }

  indexOf(slot: TimeSlot): number {
    return slot.day * this.slotsPerDay + slot.pair
  }

  label(slot: TimeSlot): string {
    return `${this.days[slot.day]} ${this.slotTimes[slot.pair]}`
  }
}
