import {inject, injectable} from 'inversify';

import {ApiResType} from 'common/helper/APIHelper';
import {TYPES} from 'common/di/tokens';
import RestApiGateway from 'data/gateway/RestApiGateway';
import {Photos} from 'data/models/photo';
import {getAppConfig} from 'data/config/Config';

export interface PhotoRemoteDataSource {
  getPhoto(page: number, query?: string): Promise<ApiResType<Photos>>;
}

@injectable()
export class PhotoRemoteDataSourceImpl implements PhotoRemoteDataSource {
  constructor(
    @inject(TYPES.RestApiGateway)
    private readonly _api: RestApiGateway,
  ) {}

  async getPhoto(page: number, query?: string): Promise<ApiResType<Photos>> {
    const apiKey = getAppConfig().pixabayApiKey;
    if (!apiKey) {
      throw new Error(
        'PIXABAY_API_KEY is not set. Copy .env.example to .env and add your key.',
      );
    }
    return await this._api.request<Photos>({
      path: '',
      params: {
        key: apiKey,
        ...(query ? {q: query} : {}),
        page,
        per_page: 20,
      },
      method: 'GET',
    });
  }
}
