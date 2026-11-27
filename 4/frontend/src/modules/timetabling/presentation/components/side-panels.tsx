import { Button, Card, CommitInput, WarningIcon } from '#/shared/ui/primitives'
import { SETTING_SPECS } from '../../domain/model/solver-settings'
import { useLoadedWorkspace } from '../state/workspace'

export function SolverSettingsPanel() {
  const { settings, changeSettings, resetSettings } = useLoadedWorkspace()
  return (
    <Card
      title="Параметры алгоритма"
      actions={
        <Button variant="ghost" onClick={resetSettings} className="text-xs">
          По умолчанию
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        {SETTING_SPECS.map((spec) => (
          <label key={spec.key} className="block" title={spec.hint}>
            <span className="mb-1 block text-xs font-medium text-slate-600">{spec.label}</span>
            <CommitInput
              label={spec.label}
              type="number"
              step={spec.step}
              value={settings.values[spec.key]}
              onCommit={(v) => changeSettings({ [spec.key]: v.trim() === '' ? NaN : Number(v) })}
            />
          </label>
        ))}
      </div>
    </Card>
  )
}

export function FeasibilityPanel() {
  const { problem } = useLoadedWorkspace()
  const issues = problem.feasibilityIssues()
  const stats = [
    ['Дисциплин', problem.disciplines.length],
    ['Занятий', problem.classes.length],
    ['Недель в семестре', problem.term.weeksCount],
    ['Слотов в неделе', problem.week.slotsCount],
    ['Часов за семестр', problem.totalHours],
  ] as const

  return (
    <Card title="Проверка условий">
      <dl className="mb-3 grid grid-cols-2 gap-2">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      {issues.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-slate-700">
          <span aria-hidden className="text-green-700">✓</span>
          Заведомых противоречий не найдено
        </p>
      ) : (
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-red-800">
            <WarningIcon />
            Расписание без нарушений невозможно:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
            {issues.map((issue, i) => (
              <li key={i}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
