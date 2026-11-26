/**
 * Контракт HTTP API (4/controllers/timetabling_controller.py).
 * Ссылки между сущностями — индексы в массивах, а не идентификаторы.
 */

export interface ProblemDto {
  days: Array<string>
  slotTimes: Array<string>
  rooms: Array<{ name: string; capacity: number; type: string }>
  groups: Array<{ name: string; size: number }>
  teachers: Array<{ name: string; unavailableDays: Array<number> }>
  classes: Array<{ subject: string; type: string; teacher: number; groups: Array<number> }>
}

export interface SolveRequestDto {
  problem: ProblemDto
  settings: Record<string, number>
}

export interface SolveResponseDto {
  assignments: Array<{ slot: number; room: number }>
  violations: Record<string, number>
  hardViolations: number
  softPenalty: number
  penalty: number
  generations: number
  elapsedSeconds: number
  convergence: Array<{ generation: number; penalty: number }>
}
