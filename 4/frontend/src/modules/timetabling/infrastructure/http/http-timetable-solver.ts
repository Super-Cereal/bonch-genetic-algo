import { CONSTRAINTS } from '../../domain/model/constraint'
import { SolutionQuality, Timetable } from '../../domain/model/timetable'
import { problemMapper } from './problem-mapper'
import type { ConstraintCode } from '../../domain/model/constraint'
import type { ClassSchedule, Meeting } from '../../domain/model/timetable'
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

    // Ответ ссылается на занятия, встречи и аудитории по индексам — возвращаемся к id.
    // Глобальный индекс встречи переводим в номер встречи внутри её занятия.
    const localIndex = new Map<number, number>()
    const meetingsByClass = problem.classes.map((): Array<Meeting> => [])
    response.meetings.forEach((m, globalIndex) => {
      const list = meetingsByClass[m.class]
      localIndex.set(globalIndex, list.length)
      list.push({
        classId: problem.classes[m.class].id,
        index: list.length,
        slot: problem.week.slotAt(m.slot),
        roomId: problem.rooms[m.room].id,
        recurrence: m.recurrence,
      })
    })

    const schedules: Array<ClassSchedule> = problem.classes.map((cls, i) => ({
      classId: cls.id,
      meetings: meetingsByClass[i],
      sessions: response.classes[i].sessions.map((s) => ({
        date: s.date,
        meetingIndex: localIndex.get(s.meeting)!,
      })),
      shortfall: response.classes[i].shortfall,
    }))

    const violations = Object.fromEntries(
      CONSTRAINTS.map((c) => [c.code, response.violations[c.code] ?? 0]),
    ) as Record<ConstraintCode, number>

    return Timetable.create(problem, schedules, SolutionQuality.create(violations), {
      settings,
      generations: response.generations,
      elapsedSeconds: response.elapsedSeconds,
      convergence: response.convergence,
    })
  }
}
