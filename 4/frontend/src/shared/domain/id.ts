declare const brand: unique symbol

/** Идентификатор сущности, помеченный её типом: RoomId нельзя передать вместо GroupId. */
export type Id<TEntity extends string> = string & { readonly [brand]: TEntity }

export function newId<TEntity extends string>(): Id<TEntity> {
  return crypto.randomUUID() as Id<TEntity>
}
