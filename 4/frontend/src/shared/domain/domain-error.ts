/** Нарушение инварианта предметной области. Сообщение показывается пользователю. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DomainError'
  }
}

export function ensure(condition: boolean, message: string): asserts condition {
  if (!condition) throw new DomainError(message)
}
