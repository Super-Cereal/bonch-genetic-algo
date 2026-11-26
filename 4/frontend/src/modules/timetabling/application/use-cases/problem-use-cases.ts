import type { TimetablingProblem } from '../../domain/model/timetabling-problem'
import type {
  ProblemRepository,
  SampleProblemSource,
} from '../../domain/ports/problem-repository'

/** Открыть сохранённую задачу, а если её нет — учебный пример. */
export class LoadProblem {
  constructor(
    private readonly repository: ProblemRepository,
    private readonly samples: SampleProblemSource,
  ) {}

  async execute(): Promise<TimetablingProblem> {
    const saved = await this.repository.load()
    if (saved) return saved
    const sample = await this.samples.getSample()
    await this.repository.save(sample)
    return sample
  }
}

/** Заменить текущую задачу учебным примером. */
export class ResetToSample {
  constructor(
    private readonly repository: ProblemRepository,
    private readonly samples: SampleProblemSource,
  ) {}

  async execute(): Promise<TimetablingProblem> {
    const sample = await this.samples.getSample()
    await this.repository.save(sample)
    return sample
  }
}

/** Сохранить отредактированную задачу. */
export class SaveProblem {
  constructor(private readonly repository: ProblemRepository) {}

  async execute(problem: TimetablingProblem): Promise<void> {
    await this.repository.save(problem)
  }
}
