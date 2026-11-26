/** Вид занятия. Определяет, какой тип аудитории для него нужен. */
export type ClassKind = 'lecture' | 'seminar' | 'lab'

export const CLASS_KINDS: ReadonlyArray<ClassKind> = ['lecture', 'seminar', 'lab']

export const CLASS_KIND_LABELS: Record<ClassKind, string> = {
  lecture: 'Лекция',
  seminar: 'Семинар',
  lab: 'Лабораторная',
}

export const CLASS_KIND_SHORT: Record<ClassKind, string> = {
  lecture: 'Л',
  seminar: 'С',
  lab: 'ЛР',
}
