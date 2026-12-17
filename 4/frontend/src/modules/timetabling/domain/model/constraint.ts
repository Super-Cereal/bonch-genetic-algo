export type ConstraintCode =
  | 'room_clashes'
  | 'teacher_clashes'
  | 'group_clashes'
  | 'room_capacity'
  | 'room_type'
  | 'teacher_unavailable'
  | 'term_shortfall'
  | 'group_gaps'
  | 'group_overload'
  | 'group_underload'
  | 'late_classes'

export type ConstraintSeverity = 'hard' | 'soft'

export interface ConstraintDefinition {
  code: ConstraintCode
  severity: ConstraintSeverity
  label: string
}

/**
 * Каталог ограничений задачи. Жёсткие должны выполняться всегда —
 * иначе расписание недопустимо; мягкие лишь ухудшают его качество.
 * Накладки, окна и поздние пары считаются по неделям цикла
 * четная/нечетная (еженедельная накладка — это две накладки).
 */
export const CONSTRAINTS: ReadonlyArray<ConstraintDefinition> = [
  { code: 'room_clashes', severity: 'hard', label: 'Две пары в одной аудитории одновременно' },
  { code: 'teacher_clashes', severity: 'hard', label: 'Преподаватель на двух парах одновременно' },
  { code: 'group_clashes', severity: 'hard', label: 'У группы две пары одновременно' },
  { code: 'room_capacity', severity: 'hard', label: 'Аудитория меньше численности студентов' },
  { code: 'room_type', severity: 'hard', label: 'Неподходящий тип аудитории' },
  { code: 'teacher_unavailable', severity: 'hard', label: 'Пара в нерабочий день преподавателя' },
  { code: 'term_shortfall', severity: 'hard', label: 'Пар не хватает дат в семестре' },
  { code: 'group_gaps', severity: 'soft', label: '«Окна» между парами у групп' },
  { code: 'group_overload', severity: 'soft', label: 'Пары сверх дневного лимита группы' },
  { code: 'group_underload', severity: 'soft', label: 'Пары меньше дневного лимита группы' },
  { code: 'late_classes', severity: 'soft', label: 'Пары на последнем слоте дня' },
]

export const CONSTRAINT_BY_CODE = Object.fromEntries(
  CONSTRAINTS.map((c) => [c.code, c]),
) as Record<ConstraintCode, ConstraintDefinition>
