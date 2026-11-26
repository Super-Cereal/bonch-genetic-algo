import { DomainError, ensure } from '#/shared/domain/domain-error'
import { CONSTRAINTS } from './constraint'
import type { ConstraintCode } from './constraint'
import type { CourseClassId } from './course-class'
import type { RoomId } from './room'
import type { SolverSettings } from './solver-settings'
import type { IsoDate, Recurrence } from './term'
import type { TimetablingProblem } from './timetabling-problem'
import type { TimeSlot } from './week'

/** Встреча — постоянное место занятия в недельной сетке. */
export interface Meeting {
  classId: CourseClassId
  /** Номер встречи внутри занятия. */
  index: number
  /** День и пара в неделе. */
  slot: TimeSlot
  roomId: RoomId
  /** Каждую неделю, по числителю или по знаменателю. */
  recurrence: Recurrence
}

/** Одна пара занятия в календаре семестра. */
export interface ScheduledSession {
  date: IsoDate
  meetingIndex: number
}

/** Расписание одного занятия на семестр. */
export interface ClassSchedule {
  classId: CourseClassId
  meetings: ReadonlyArray<Meeting>
  /** Пары по датам, в хронологическом порядке (не больше нужного числа). */
  sessions: ReadonlyArray<ScheduledSession>
  /** Сколько пар не поместилось в семестр (праздники, границы семестра). */
  shortfall: number
}

export function meetingKey(meeting: Pick<Meeting, 'classId' | 'index'>): string {
  return `${meeting.classId}#${meeting.index}`
}

/** Пересекаются ли два повторения: еженедельное — с любым, числитель — с числителем. */
export function recurrencesOverlap(a: Recurrence, b: Recurrence): boolean {
  return a === 'weekly' || b === 'weekly' || a === b
}

export interface ConvergencePoint {
  generation: number
  penalty: number
}

/** Оценка качества расписания — объект-значение. */
export class SolutionQuality {
  private constructor(readonly violations: Readonly<Record<ConstraintCode, number>>) {}

  static create(violations: Record<ConstraintCode, number>): SolutionQuality {
    for (const c of CONSTRAINTS) {
      const count = violations[c.code]
      ensure(Number.isInteger(count) && count >= 0, `Некорректное число нарушений «${c.label}»`)
    }
    return new SolutionQuality({ ...violations })
  }

  get hardViolations(): number {
    return sum(CONSTRAINTS.filter((c) => c.severity === 'hard').map((c) => this.violations[c.code]))
  }

  get softPenalty(): number {
    return sum(CONSTRAINTS.filter((c) => c.severity === 'soft').map((c) => this.violations[c.code]))
  }

  /** Допустимо ли расписание: ни одно жёсткое ограничение не нарушено. */
  get isFeasible(): boolean {
    return this.hardViolations === 0
  }
}

/** Сведения о прогоне алгоритма, который построил расписание. */
export interface SolverRun {
  settings: SolverSettings
  generations: number
  elapsedSeconds: number
  convergence: ReadonlyArray<ConvergencePoint>
}

/**
 * Агрегат «Расписание» — решение конкретной задачи.
 *
 * Хранит ссылку на ту версию задачи, для которой было построено: если
 * задачу потом отредактировали, расписание считается устаревшим.
 */
export class Timetable {
  private constructor(
    readonly problem: TimetablingProblem,
    private readonly byClass: ReadonlyMap<CourseClassId, ClassSchedule>,
    readonly quality: SolutionQuality,
    readonly run: SolverRun,
  ) {}

  static create(
    problem: TimetablingProblem,
    schedules: ReadonlyArray<ClassSchedule>,
    quality: SolutionQuality,
    run: SolverRun,
  ): Timetable {
    const byClass = new Map(schedules.map((s) => [s.classId, s]))
    ensure(byClass.size === schedules.length, 'Занятие встречается в расписании дважды')
    for (const cls of problem.classes) {
      const schedule = byClass.get(cls.id)
      ensure(schedule !== undefined, `Занятию «${cls.subject}» не назначено время`)
      ensure(schedule.meetings.length > 0, `У занятия «${cls.subject}» нет ни одной встречи`)
      ensure(
        schedule.sessions.length + schedule.shortfall === cls.pairs,
        `У занятия «${cls.subject}» число пар в календаре не сходится с объёмом`,
      )
      for (const meeting of schedule.meetings) {
        problem.room(meeting.roomId)
        ensure(problem.week.indexOf(meeting.slot) < problem.week.slotsCount, 'Слот вне учебной недели')
      }
      ensure(
        schedule.sessions.every((s) => s.meetingIndex >= 0 && s.meetingIndex < schedule.meetings.length),
        `У занятия «${cls.subject}» пара ссылается на несуществующую встречу`,
      )
    }
    return new Timetable(problem, byClass, quality, run)
  }

  scheduleOf(classId: CourseClassId): ClassSchedule {
    const schedule = this.byClass.get(classId)
    if (!schedule) throw new DomainError('Занятие отсутствует в расписании')
    return schedule
  }

  /** Все встречи всех занятий. */
  get meetings(): ReadonlyArray<Meeting> {
    return [...this.byClass.values()].flatMap((s) => s.meetings)
  }

  /** Сколько пар поставлено в календарь семестра и сколько требовалось. */
  get sessionsTotals(): { planned: number; required: number } {
    let planned = 0
    let required = 0
    for (const s of this.byClass.values()) {
      planned += s.sessions.length
      required += s.sessions.length + s.shortfall
    }
    return { planned, required }
  }

  isFor(problem: TimetablingProblem): boolean {
    return this.problem === problem
  }
}

function sum(values: ReadonlyArray<number>): number {
  return values.reduce((a, b) => a + b, 0)
}
