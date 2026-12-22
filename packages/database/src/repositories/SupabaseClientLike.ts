export interface QueryErrorLike {
  readonly message: string;
}

export interface QueryResult<T> {
  readonly data: T | null;
  readonly error: QueryErrorLike | null;
}

export interface SupabaseQueryBuilderLike<T> extends PromiseLike<QueryResult<T>> {
  select(columns: string): SupabaseQueryBuilderLike<T>;
  eq(column: string, value: unknown): SupabaseQueryBuilderLike<T>;
  in(column: string, values: readonly unknown[]): SupabaseQueryBuilderLike<T>;
  order(column: string, options?: { ascending?: boolean }): SupabaseQueryBuilderLike<T>;
  maybeSingle(): Promise<QueryResult<T>>;
}

export interface SupabaseClientLike {
  from(table: string): SupabaseQueryBuilderLike<unknown>;
}
