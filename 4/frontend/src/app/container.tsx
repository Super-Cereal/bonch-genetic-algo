import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import {
  LoadProblem,
  ResetToSample,
  SaveProblem,
} from '#/modules/timetabling/application/use-cases/problem-use-cases'
import { SolveTimetable } from '#/modules/timetabling/application/use-cases/solve-timetable'
import { HttpClient } from '#/modules/timetabling/infrastructure/http/http-client'
import { HttpSampleProblemSource } from '#/modules/timetabling/infrastructure/http/http-sample-problem-source'
import { HttpTimetableSolver } from '#/modules/timetabling/infrastructure/http/http-timetable-solver'
import { LocalStorageProblemRepository } from '#/modules/timetabling/infrastructure/storage/local-storage-problem-repository'

/**
 * Корень композиции: единственное место, где сценарии (application)
 * связываются с конкретными адаптерами (infrastructure).
 */
export function createContainer() {
  const http = new HttpClient(import.meta.env.VITE_API_URL ?? '')
  const repository = new LocalStorageProblemRepository()
  const samples = new HttpSampleProblemSource(http)
  const solver = new HttpTimetableSolver(http)

  return {
    loadProblem: new LoadProblem(repository, samples),
    resetToSample: new ResetToSample(repository, samples),
    saveProblem: new SaveProblem(repository),
    solveTimetable: new SolveTimetable(solver),
  }
}

export type Container = ReturnType<typeof createContainer>

const ContainerContext = createContext<Container | null>(null)

const defaultContainer = createContainer()

export function ContainerProvider({
  container = defaultContainer,
  children,
}: {
  container?: Container
  children: ReactNode
}) {
  return <ContainerContext.Provider value={container}>{children}</ContainerContext.Provider>
}

export function useContainer(): Container {
  const container = useContext(ContainerContext)
  if (!container) throw new Error('ContainerProvider не найден')
  return container
}
