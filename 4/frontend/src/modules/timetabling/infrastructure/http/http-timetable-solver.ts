import { CONSTRAINTS } from '../../domain/model/constraint'
import { SolutionQuality, Timetable } from '../../domain/model/timetable'
import { problemMapper } from './problem-mapper'
import type { ConstraintCode } from '../../domain/model/constraint'
import type { SolverSettings } from '../../domain/model/solver-settings'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'
import type { TimetableSolver } from '../../domain/ports/timetable-solver'
import type { SolveRequestDto, SolveResponseDto } from './dto'
import type { HttpClient } from './http-client'

/** Адаптер порта TimetableSolver: генетический алгоритм на Python-сервере. */
export class HttpTimetableSolver implements TimetableSolver {
  constructor(private readonly http: HttpClient) {}

  async solve(problem: TimetablingProblem, settings: SolverSettings): Promise<Timetable> {
    const request: SolveRequestDto = {
      problem: problemMapper.toDto(problem),
      settings: { ...settings.values },
    }
    const response = await this.http.post<SolveResponseDto>('/api/timetabling/solve', request)

    // Ответ ссылается на занятия и аудитории по индексам — возвращаемся к id
    const assignments = response.assignments.map((a, i) => ({
      classId: problem.classes[i].id,
      slot: problem.week.slotAt(a.slot),
      roomId: problem.rooms[a.room].id,
      recurrence: a.recurrence,
      dates: a.dates,
      shortfall: a.shortfall,
    }))

    const violations = Object.fromEntries(
      CONSTRAINTS.map((c) => [c.code, response.violations[c.code] ?? 0]),
    ) as Record<ConstraintCode, number>

    return Timetable.create(problem, assignments, SolutionQuality.create(violations), {
      settings,
      generations: response.generations,
      elapsedSeconds: response.elapsedSeconds,
      convergence: response.convergence,
    })
  }
}
