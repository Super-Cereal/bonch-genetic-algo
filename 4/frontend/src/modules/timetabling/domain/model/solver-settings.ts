import { ensure } from '#/shared/domain/domain-error'

export interface SolverSettingsProps {
  populationSize: number
  maxGenerations: number
  stagnationLimit: number
  crossoverRate: number
  /** Сколько занятий в среднем переносится у каждого потомка. */
  mutationsPerChild: number
  tournamentSize: number
  eliteCount: number
  /** Во сколько раз жёсткое нарушение «дороже» мягкого. */
  hardWeight: number
  maxClassesPerDay: number
  minClassesPerDay: number
  seed: number
}

export type SolverSettingKey = keyof SolverSettingsProps

export interface SettingSpec {
  key: SolverSettingKey
  label: string
  hint: string
  min: number
  max: number
  step: number
  integer: boolean
}

export const SETTING_SPECS: ReadonlyArray<SettingSpec> = [
  { key: 'populationSize', label: 'Размер популяции', hint: 'Число расписаний в поколении', min: 10, max: 2000, step: 10, integer: true },
  { key: 'maxGenerations', label: 'Макс. поколений', hint: 'Жёсткий предел длительности', min: 1, max: 20000, step: 100, integer: true },
  { key: 'stagnationLimit', label: 'Предел стагнации', hint: 'Стоп, если столько поколений нет улучшений', min: 1, max: 20000, step: 10, integer: true },
  { key: 'crossoverRate', label: 'Вероятность скрещивания', hint: 'Равномерное скрещивание', min: 0, max: 1, step: 0.05, integer: false },
  { key: 'mutationsPerChild', label: 'Мутаций на потомка', hint: 'Среднее число перенесённых занятий', min: 0, max: 20, step: 0.5, integer: false },
  { key: 'tournamentSize', label: 'Размер турнира', hint: 'Давление отбора', min: 1, max: 20, step: 1, integer: true },
  { key: 'eliteCount', label: 'Элита', hint: 'Лучшие особи без изменений', min: 0, max: 200, step: 1, integer: true },
  { key: 'hardWeight', label: 'Вес жёстких ограничений', hint: 'Штраф за одно жёсткое нарушение', min: 1, max: 1_000_000, step: 100, integer: false },
  { key: 'maxClassesPerDay', label: 'Пар в день у группы', hint: 'Больше — мягкий штраф', min: 1, max: 20, step: 1, integer: true },
  { key: 'minClassesPerDay', label: 'Минимальное кол-во пар в день у группы', hint: 'Меньше — мягкий штраф', min: 1, max: 20, step: 1, integer: true },
  { key: 'seed', label: 'Seed', hint: 'Зерно генератора случайных чисел', min: 0, max: 2 ** 31 - 1, step: 1, integer: true },
]

const DEFAULTS: SolverSettingsProps = {
  populationSize: 300,
  maxGenerations: 5000,
  stagnationLimit: 200,
  crossoverRate: 0.9,
  mutationsPerChild: 1.5,
  tournamentSize: 3,
  eliteCount: 5,
  hardWeight: 1000,
  maxClassesPerDay: 3,
  minClassesPerDay: 2,
  seed: 0,
}

/** Параметры генетического алгоритма — объект-значение с проверкой диапазонов. */
export class SolverSettings {
  private constructor(readonly values: Readonly<SolverSettingsProps>) {}

  static create(props: SolverSettingsProps): SolverSettings {
    for (const spec of SETTING_SPECS) {
      const value = props[spec.key]
      ensure(Number.isFinite(value), `«${spec.label}»: нужно число`)
      ensure(!spec.integer || Number.isInteger(value), `«${spec.label}»: нужно целое число`)
      ensure(
        value >= spec.min && value <= spec.max,
        `«${spec.label}»: допустимо от ${spec.min} до ${spec.max}`,
      )
    }
    ensure(
      props.eliteCount < props.populationSize,
      'Элитных особей должно быть меньше, чем размер популяции',
    )
    return new SolverSettings({ ...props })
  }

  static defaults(): SolverSettings {
    return SolverSettings.create(DEFAULTS)
  }

  update(patch: Partial<SolverSettingsProps>): SolverSettings {
    return SolverSettings.create({ ...this.values, ...patch })
  }
}
