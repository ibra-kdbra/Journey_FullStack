import {Result} from 'domain/entities/Result';
import {Photos} from 'domain/entities/photo';

export interface PhotoRepository {
  getPhoto(page: number, query?: string): Promise<Result<Photos>>;
}
