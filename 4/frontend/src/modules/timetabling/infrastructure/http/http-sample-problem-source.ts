import { problemMapper } from './problem-mapper'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'
import type { SampleProblemSource } from '../../domain/ports/problem-repository'
import type { ProblemDto } from './dto'
import type { HttpClient } from './http-client'

/** Учебный пример берётся с сервера — тот же, что в main_timetabling.py. */
export class HttpSampleProblemSource implements SampleProblemSource {
  constructor(private readonly http: HttpClient) {}

  async getSample(): Promise<TimetablingProblem> {
    const dto = await this.http.get<ProblemDto>('/api/timetabling/sample')
    return problemMapper.fromDto(dto)
  }
}
