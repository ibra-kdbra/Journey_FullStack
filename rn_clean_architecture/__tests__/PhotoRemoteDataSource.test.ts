import {beforeEach, describe, expect, it, jest} from '@jest/globals';

const mockConfig = {pixabayApiKey: 'fake-test-key' as string | undefined};
jest.mock('data/config/Config', () => ({
  getAppConfig: () => mockConfig,
}));

import {PhotoRemoteDataSourceImpl} from 'data/datasources/photo/PhotoRemoteDataSource';

const request = jest.fn<(req: any) => Promise<any>>();
const gateway: any = {request};

describe('PhotoRemoteDataSourceImpl', () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({status: 'success'});
    mockConfig.pixabayApiKey = 'fake-test-key';
  });

  it('passes the search query as a param instead of building the path', async () => {
    await new PhotoRemoteDataSourceImpl(gateway).getPhoto(2, 'a&b=c');

    const req = request.mock.calls[0][0];
    expect(req.path).toBe('');
    expect(req.params).toMatchObject({
      key: 'fake-test-key',
      q: 'a&b=c',
      page: 2,
      per_page: 20,
    });
  });

  it('omits q when there is no query', async () => {
    await new PhotoRemoteDataSourceImpl(gateway).getPhoto(1);

    expect(request.mock.calls[0][0].params).not.toHaveProperty('q');
  });

  it('refuses to call the API without a key', async () => {
    mockConfig.pixabayApiKey = undefined;
    await expect(
      new PhotoRemoteDataSourceImpl(gateway).getPhoto(1),
    ).rejects.toThrow('PIXABAY_API_KEY is not set');
    expect(request).not.toHaveBeenCalled();
  });
});
