import type { TimetablingProblem } from '../model/timetabling-problem'

/** Порт: хранилище задачи, которую редактирует пользователь. */
export interface ProblemRepository {
  load: () => Promise<TimetablingProblem | null>
  save: (problem: TimetablingProblem) => Promise<void>
}

/** Порт: источник учебного примера задачи. */
export interface SampleProblemSource {
  getSample: () => Promise<TimetablingProblem>
}
