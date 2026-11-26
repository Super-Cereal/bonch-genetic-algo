import type { SolverSettings } from '../model/solver-settings'
import type { Timetable } from '../model/timetable'
import type { TimetablingProblem } from '../model/timetabling-problem'

/** Порт: внешний решатель, который строит расписание для задачи. */
export interface TimetableSolver {
  solve: (problem: TimetablingProblem, settings: SolverSettings) => Promise<Timetable>
}
