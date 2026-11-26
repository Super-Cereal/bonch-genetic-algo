import { ensure } from '#/shared/domain/domain-error'
import type { SolverSettings } from '../../domain/model/solver-settings'
import type { Timetable } from '../../domain/model/timetable'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'
import type { TimetableSolver } from '../../domain/ports/timetable-solver'

/** Составить расписание генетическим алгоритмом. */
export class SolveTimetable {
  constructor(private readonly solver: TimetableSolver) {}

  async execute(problem: TimetablingProblem, settings: SolverSettings): Promise<Timetable> {
    ensure(problem.rooms.length > 0, 'Добавьте хотя бы одну аудиторию')
    ensure(problem.classes.length > 0, 'Добавьте хотя бы одно занятие')
    return this.solver.solve(problem, settings)
  }
}
