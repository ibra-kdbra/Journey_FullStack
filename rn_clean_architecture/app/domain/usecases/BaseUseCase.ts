export abstract class BaseUseCase<T, P = void> {
  abstract execute(payload: P): Promise<T>;
}
