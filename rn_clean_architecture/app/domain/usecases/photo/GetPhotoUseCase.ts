import {inject, injectable} from 'inversify';
import 'reflect-metadata';

import {TYPES} from 'common/di/tokens';
import {BaseUseCase} from 'domain/usecases/BaseUseCase';
import {PhotoRepository} from 'domain/repositories/PhotoRepository';
import {Photos} from 'domain/entities/photo';
import {Result} from 'domain/entities/Result';

export type GetPhotoParams = {page: number; query?: string};

@injectable()
export class GetPhotoUseCase extends BaseUseCase<
  Result<Photos>,
  GetPhotoParams
> {
  constructor(
    @inject(TYPES.PhotoRepository)
    private readonly _repository: PhotoRepository,
  ) {
    super();
  }

  execute({page, query}: GetPhotoParams): Promise<Result<Photos>> {
    return this._repository.getPhoto(page, query);
  }
}
