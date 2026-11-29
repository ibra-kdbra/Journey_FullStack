/**
 * What a use case hands back. Deliberately free of transport details (HTTP
 * status, axios shapes): the data layer maps its own responses into this.
 */
export type DomainError = {
  code: string;
  message: string;
};

export type Result<T> =
  | {status: 'success'; data: T}
  | {status: 'failed'; error: DomainError; statusCode?: number};
