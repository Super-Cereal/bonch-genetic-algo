import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useContainer } from '#/app/container'
import { DomainError } from '#/shared/domain/domain-error'
import { SolverSettings } from '../../domain/model/solver-settings'
import type { SolverSettingsProps } from '../../domain/model/solver-settings'
import type { Timetable } from '../../domain/model/timetable'
import type { TimetablingProblem } from '../../domain/model/timetabling-problem'

type Status = 'loading' | 'ready' | 'solving'

interface Workspace {
  problem: TimetablingProblem | null
  settings: SolverSettings
  timetable: Timetable | null
  status: Status
  error: string | null
  /** Применить команду к агрегату. DomainError пробрасывается вызывающему (полю ввода). */
  changeProblem: (change: (problem: TimetablingProblem) => TimetablingProblem) => void
  /** То же, но DomainError показывается баннером (для кнопок). */
  tryChangeProblem: (change: (problem: TimetablingProblem) => TimetablingProblem) => void
  changeSettings: (patch: Partial<SolverSettingsProps>) => void
  resetSettings: () => void
  solve: () => Promise<void>
  resetToSample: () => Promise<void>
  dismissError: () => void
}

const WorkspaceContext = createContext<Workspace | null>(null)

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Неизвестная ошибка'
}

/** Состояние экрана: текущая задача, настройки алгоритма и последнее решение. */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const container = useContainer()
  const [problem, setProblem] = useState<TimetablingProblem | null>(null)
  const [settings, setSettings] = useState(SolverSettings.defaults)
  const [timetable, setTimetable] = useState<Timetable | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)

  // Ссылки нужны, чтобы команды выполнялись синхронно и могли бросить DomainError
  const problemRef = useRef(problem)
  const settingsRef = useRef(settings)
  problemRef.current = problem
  settingsRef.current = settings

  useEffect(() => {
    container.loadProblem
      .execute()
      .then(setProblem)
      .catch((e: unknown) => setError(messageOf(e)))
      .finally(() => setStatus('ready'))
  }, [container])

  const changeProblem = useCallback(
    (change: (p: TimetablingProblem) => TimetablingProblem) => {
      const current = problemRef.current
      if (!current) return
      const next = change(current)
      problemRef.current = next
      setProblem(next)
      void container.saveProblem.execute(next)
    },
    [container],
  )

  const tryChangeProblem = useCallback(
    (change: (p: TimetablingProblem) => TimetablingProblem) => {
      try {
        changeProblem(change)
      } catch (e) {
        if (e instanceof DomainError) setError(e.message)
        else throw e
      }
    },
    [changeProblem],
  )

  const changeSettings = useCallback((patch: Partial<SolverSettingsProps>) => {
    const next = settingsRef.current.update(patch)
    settingsRef.current = next
    setSettings(next)
  }, [])

  const solve = useCallback(async () => {
    const current = problemRef.current
    if (!current) return
    setStatus('solving')
    setError(null)
    try {
      setTimetable(await container.solveTimetable.execute(current, settingsRef.current))
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setStatus('ready')
    }
  }, [container])

  const resetToSample = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const sample = await container.resetToSample.execute()
      setProblem(sample)
      setTimetable(null)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setStatus('ready')
    }
  }, [container])

  const value = useMemo<Workspace>(
    () => ({
      problem,
      settings,
      timetable,
      status,
      error,
      changeProblem,
      tryChangeProblem,
      changeSettings,
      resetSettings: () => setSettings(SolverSettings.defaults()),
      solve,
      resetToSample,
      dismissError: () => setError(null),
    }),
    [problem, settings, timetable, status, error, changeProblem, tryChangeProblem, changeSettings, solve, resetToSample],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('WorkspaceProvider не найден')
  return workspace
}

/** Версия для компонентов, которые показываются только после загрузки задачи. */
export function useLoadedWorkspace(): Workspace & { problem: TimetablingProblem } {
  const workspace = useWorkspace()
  if (!workspace.problem) throw new Error('Задача ещё не загружена')
  return workspace as Workspace & { problem: TimetablingProblem }
}
