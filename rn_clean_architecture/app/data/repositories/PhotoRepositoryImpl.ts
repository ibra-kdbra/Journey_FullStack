import {injectable, inject} from 'inversify';

import {TYPES} from 'common/di/tokens';
import {PhotoRepository} from 'domain/repositories/PhotoRepository';
import {Photos} from 'domain/entities/photo';
import {Result} from 'domain/entities/Result';
import {PhotoRemoteDataSource} from 'data/datasources/photo/PhotoRemoteDataSource';
import {toDomainError, toPhotos} from 'data/mappers/PhotoMapper';

@injectable()
export class PhotoRepositoryImpl implements PhotoRepository {
  constructor(
    @inject(TYPES.PhotoRemoteDataSource)
    private readonly _dataSource: PhotoRemoteDataSource,
  ) {}

  async getPhoto(page: number, query?: string): Promise<Result<Photos>> {
    const res = await this._dataSource.getPhoto(page, query);
    if (res.status === 'success') {
      return {status: 'success', data: toPhotos(res.result)};
    }
    return {
      status: 'failed',
      error: toDomainError(res.errors),
      statusCode: res.statusCode,
    };
  }
}
