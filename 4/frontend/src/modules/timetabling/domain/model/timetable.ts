import { DomainError, ensure } from '#/shared/domain/domain-error'
import { CONSTRAINTS } from './constraint'
import type { ConstraintCode } from './constraint'
import type { CourseClassId } from './course-class'
import type { RoomId } from './room'
import type { SolverSettings } from './solver-settings'
import type { TimetablingProblem } from './timetabling-problem'
import type { TimeSlot } from './week'

/** Назначение занятия: когда и где оно проходит. */
export interface Assignment {
  classId: CourseClassId
  slot: TimeSlot
  roomId: RoomId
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
    private readonly byClass: ReadonlyMap<CourseClassId, Assignment>,
    readonly quality: SolutionQuality,
    readonly run: SolverRun,
  ) {}

  static create(
    problem: TimetablingProblem,
    assignments: ReadonlyArray<Assignment>,
    quality: SolutionQuality,
    run: SolverRun,
  ): Timetable {
    const byClass = new Map(assignments.map((a) => [a.classId, a]))
    ensure(byClass.size === assignments.length, 'Занятие назначено дважды')
    for (const cls of problem.classes) {
      ensure(byClass.has(cls.id), `Занятию «${cls.subject}» не назначено время`)
    }
    for (const a of assignments) {
      problem.courseClass(a.classId)
      problem.room(a.roomId)
      ensure(problem.week.indexOf(a.slot) < problem.week.slotsCount, 'Слот вне учебной недели')
    }
    return new Timetable(problem, byClass, quality, run)
  }

  get assignments(): ReadonlyArray<Assignment> {
    return [...this.byClass.values()]
  }

  assignmentOf(classId: CourseClassId): Assignment {
    const assignment = this.byClass.get(classId)
    if (!assignment) throw new DomainError('Занятие отсутствует в расписании')
    return assignment
  }

  isFor(problem: TimetablingProblem): boolean {
    return this.problem === problem
  }
}

function sum(values: ReadonlyArray<number>): number {
  return values.reduce((a, b) => a + b, 0)
}
