import 'reflect-metadata';
import {beforeEach, describe, expect, it, jest} from '@jest/globals';

const mockHttpRequest = jest.fn<(cfg: any) => Promise<any>>();
jest.mock('axios', () => ({
  __esModule: true,
  default: {create: () => ({request: (cfg: any) => mockHttpRequest(cfg)})},
}));
jest.mock('data/config/Config', () => ({
  getAppConfig: () => ({endpoint: 'http://test.invalid/', pixabayApiKey: 'k'}),
}));

import {container, TYPES} from 'di';
import {GetPhotoUseCase} from 'domain/usecases/photo/GetPhotoUseCase';

describe('container wiring', () => {
  beforeEach(() => {
    mockHttpRequest.mockReset();
  });

  // A dropped parameter decorator injects undefined and only fails at the first
  // call, so exercise the whole chain use case -> repository -> data source ->
  // gateway instead of peeking at private fields.
  it('resolves a use case whose dependencies reach the HTTP client', async () => {
    mockHttpRequest.mockResolvedValue({
      data: {total: 1, hits: [{id: 5, user: 1}]},
    });

    const useCase = container.get<GetPhotoUseCase>(TYPES.GetPhotoUseCase);
    const out = await useCase.execute({page: 2, query: 'x'});

    expect(mockHttpRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({page: 2, q: 'x', key: 'k'}),
      }),
    );
    expect(out).toMatchObject({
      status: 'success',
      data: {hits: [{id: 5, user: 1}]},
    });
  });
});
