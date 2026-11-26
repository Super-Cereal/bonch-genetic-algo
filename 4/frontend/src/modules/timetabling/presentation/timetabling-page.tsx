import { Button, WarningIcon } from '#/shared/ui/primitives'
import { ProblemEditor } from './components/problem-editor'
import { Results } from './components/results'
import { FeasibilityPanel, SolverSettingsPanel } from './components/side-panels'
import { WorkspaceProvider, useWorkspace } from './state/workspace'

export function TimetablingPage() {
  return (
    <WorkspaceProvider>
      <Page />
    </WorkspaceProvider>
  )
}

function Page() {
  const { problem, timetable, status, error, solve, resetToSample, dismissError } = useWorkspace()
  const busy = status !== 'ready'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-semibold">Расписание занятий на семестр</h1>
            <p className="text-sm text-slate-500">
              Время, аудитория и даты каждой лекции, семинара и лабораторной — генетическим алгоритмом
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              disabled={busy}
              onClick={() => {
                if (confirm('Заменить текущие условия учебным примером? Правки будут потеряны.')) {
                  void resetToSample()
                }
              }}
            >
              Загрузить пример
            </Button>
            <Button variant="primary" disabled={busy || !problem?.isSolvable} onClick={() => void solve()}>
              {status === 'solving' ? 'Идёт расчёт…' : 'Составить расписание'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-4">
        {error && (
          <div role="alert" className="flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-900">
            <span>
              <WarningIcon className="mr-1.5" />
              {error}
            </span>
            <button type="button" onClick={dismissError} className="text-red-700 hover:text-red-900" aria-label="Закрыть">
              ✕
            </button>
          </div>
        )}

        {status === 'loading' && !problem && (
          <p className="py-16 text-center text-sm text-slate-500">Загрузка условий задачи…</p>
        )}

        {problem && (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <ProblemEditor />
              <div className="space-y-4">
                <FeasibilityPanel />
                <SolverSettingsPanel />
              </div>
            </div>

            {timetable ? (
              <Results timetable={timetable} problem={problem} />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                {status === 'solving'
                  ? 'Генетический алгоритм ищет расписание…'
                  : 'Расписание ещё не составлено. Проверьте условия и нажмите «Составить расписание».'}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
