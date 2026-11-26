import { ensure } from '#/shared/domain/domain-error'

/** Дата без времени в формате ГГГГ-ММ-ДД. */
export type IsoDate = string

/** Как занятие повторяется в цикле: каждую неделю, по числителю или по знаменателю. */
export type Recurrence = 'weekly' | 'odd' | 'even'

/** Сколько встреч в недельной сетке нужно занятию. */
export interface MeetingPlan {
  weekly: number
  biweekly: number
}

export const RECURRENCE_LABELS: Record<Recurrence, string> = {
  weekly: 'каждую неделю',
  odd: 'по числителю',
  even: 'по знаменателю',
}

export const RECURRENCE_SHORT: Record<Recurrence, string> = {
  weekly: '',
  odd: 'чис.',
  even: 'зн.',
}

const DAY_MS = 24 * 60 * 60 * 1000
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

/** Разбор ГГГГ-ММ-ДД в UTC, чтобы часовой пояс не сдвигал дни. */
export function parseIsoDate(value: IsoDate): number {
  ensure(ISO_RE.test(value), `Некорректная дата «${value}»`)
  const time = Date.parse(`${value}T00:00:00Z`)
  ensure(!Number.isNaN(time) && toIsoDate(time) === value, `Некорректная дата «${value}»`)
  return time
}

export function toIsoDate(time: number): IsoDate {
  return new Date(time).toISOString().slice(0, 10)
}

export function formatDate(value: IsoDate): string {
  const [, month, day] = value.split('-')
  return `${day}.${month}`
}

export interface TermProps {
  name: string
  startDate: IsoDate
  endDate: IsoDate
  holidays: ReadonlyArray<IsoDate>
}

export const MAX_TERM_WEEKS = 30

/**
 * Учебный семестр — объект-значение.
 *
 * Недели считаются с понедельника недели, на которую приходится начало;
 * первая неделя — числитель, вторая — знаменатель и т. д. Правило, сколько
 * встреч нужно занятию, совпадает с решателем (resolvers/timetabling/timetabling.py).
 */
export class Term {
  private constructor(
    readonly name: string,
    readonly startDate: IsoDate,
    readonly endDate: IsoDate,
    readonly holidays: ReadonlyArray<IsoDate>,
  ) {}

  static create(props: TermProps): Term {
    const name = props.name.trim()
    ensure(name.length > 0, 'Название семестра не может быть пустым')
    const start = parseIsoDate(props.startDate)
    const end = parseIsoDate(props.endDate)
    ensure(start <= end, 'Начало семестра должно быть не позже конца')
    props.holidays.forEach(parseIsoDate)
    const holidays = [...new Set(props.holidays)].sort()
    const term = new Term(name, props.startDate, props.endDate, holidays)
    ensure(term.weeksCount <= MAX_TERM_WEEKS, `Семестр не может быть длиннее ${MAX_TERM_WEEKS} недель`)
    return term
  }

  static autumn2026(): Term {
    return Term.create({
      name: 'Осенний семестр 2026',
      startDate: '2026-09-01',
      endDate: '2026-12-27',
      holidays: ['2026-11-04'],
    })
  }

  get props(): TermProps {
    return { name: this.name, startDate: this.startDate, endDate: this.endDate, holidays: this.holidays }
  }

  update(patch: Partial<TermProps>): Term {
    return Term.create({ ...this.props, ...patch })
  }

  addHoliday(date: IsoDate): Term {
    return this.update({ holidays: [...this.holidays, date] })
  }

  removeHoliday(date: IsoDate): Term {
    return this.update({ holidays: this.holidays.filter((h) => h !== date) })
  }

  private get firstMonday(): number {
    const start = parseIsoDate(this.startDate)
    const weekday = (new Date(start).getUTCDay() + 6) % 7 // 0 = понедельник
    return start - weekday * DAY_MS
  }

  get weeksCount(): number {
    return Math.floor((parseIsoDate(this.endDate) - this.firstMonday) / (7 * DAY_MS)) + 1
  }

  /** Сколько пар гарантированно даёт встреча раз в две недели (с запасом на праздники). */
  get pairsPerBiweeklyMeeting(): number {
    return Math.max(1, Math.floor(this.weeksCount / 2))
  }

  /**
   * Сколько встреч нужно для `pairs` пар: считаем в встречах раз в две
   * недели, две такие складываются в еженедельную.
   */
  meetingPlan(pairs: number): MeetingPlan {
    const halves = Math.ceil(pairs / this.pairsPerBiweeklyMeeting)
    return { weekly: Math.floor(halves / 2), biweekly: halves % 2 }
  }

  /** Дата дня `day` (0 = понедельник) недели `week` (0 = первая). */
  dateOf(week: number, day: number): IsoDate {
    return toIsoDate(this.firstMonday + (week * 7 + day) * DAY_MS)
  }

  weekParity(week: number): Exclude<Recurrence, 'weekly'> {
    return week % 2 === 0 ? 'odd' : 'even'
  }

  isHoliday(date: IsoDate): boolean {
    return this.holidays.includes(date)
  }

  isWithin(date: IsoDate): boolean {
    return date >= this.startDate && date <= this.endDate
  }

  isTeachingDate(date: IsoDate): boolean {
    return this.isWithin(date) && !this.isHoliday(date)
  }

  /** Учебные даты для дня недели при заданном повторении. */
  teachingDates(day: number, recurrence: Recurrence): ReadonlyArray<IsoDate> {
    const dates: Array<IsoDate> = []
    for (let week = 0; week < this.weeksCount; week++) {
      if (recurrence !== 'weekly' && this.weekParity(week) !== recurrence) continue
      const date = this.dateOf(week, day)
      if (this.isTeachingDate(date)) dates.push(date)
    }
    return dates
  }
}
