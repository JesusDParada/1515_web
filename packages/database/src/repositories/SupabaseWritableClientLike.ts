import type { QueryResult, SupabaseClientLike } from './SupabaseClientLike';

export interface SupabaseWritableQueryBuilderLike<T> extends PromiseLike<QueryResult<T>> {
  select(columns?: string): SupabaseWritableQueryBuilderLike<T>;
  insert(values: object): SupabaseWritableQueryBuilderLike<T>;
  update(values: object): SupabaseWritableQueryBuilderLike<T>;
  eq(column: string, value: unknown): SupabaseWritableQueryBuilderLike<T>;
  in(column: string, values: readonly unknown[]): SupabaseWritableQueryBuilderLike<T>;
  order(column: string, options?: { ascending?: boolean }): SupabaseWritableQueryBuilderLike<T>;
  single(): Promise<QueryResult<T>>;
  maybeSingle(): Promise<QueryResult<T>>;
}

export interface SupabaseWritableClientLike extends SupabaseClientLike {
  from(table: string): SupabaseWritableQueryBuilderLike<unknown>;
}
