import { problemMapper } from '../http/problem-mapper'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'
import type { ProblemRepository } from '../../domain/ports/problem-repository'
import type { ProblemDto } from '../http/dto'

/**
 * Хранит задачу в localStorage браузера, чтобы правки не терялись при
 * перезагрузке. Если хранилище недоступно или данные повреждены —
 * ведёт себя как пустое. Ключ версионирован: v2 добавил семестр, v3 —
 * объём занятий в академических часах; старые черновики не читаются.
 */
export class LocalStorageProblemRepository implements ProblemRepository {
  constructor(private readonly key = 'timetabling.problem.v3') {}

  async load(): Promise<TimetablingProblem | null> {
    try {
      const raw = localStorage.getItem(this.key)
      return raw ? problemMapper.fromDto(JSON.parse(raw) as ProblemDto) : null
    } catch {
      return null
    }
  }

  async save(problem: TimetablingProblem): Promise<void> {
    try {
      localStorage.setItem(this.key, JSON.stringify(problemMapper.toDto(problem)))
    } catch {
      // Хранилище недоступно (приватный режим и т. п.) — работаем без сохранения
    }
  }
}
