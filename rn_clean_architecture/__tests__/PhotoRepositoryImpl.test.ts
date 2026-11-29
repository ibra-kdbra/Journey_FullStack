import 'reflect-metadata';
import {describe, expect, it, jest} from '@jest/globals';

import {PhotoRepositoryImpl} from 'data/repositories/PhotoRepositoryImpl';
import {PhotoRemoteDataSource} from 'data/datasources/photo/PhotoRemoteDataSource';

function repoWith(
  response: Awaited<ReturnType<PhotoRemoteDataSource['getPhoto']>>,
) {
  const getPhoto = jest.fn<PhotoRemoteDataSource['getPhoto']>();
  getPhoto.mockResolvedValue(response);
  return {repo: new PhotoRepositoryImpl({getPhoto}), getPhoto};
}

describe('PhotoRepositoryImpl', () => {
  it('forwards page and query to the data source', async () => {
    const {repo, getPhoto} = repoWith({status: 'success', result: {}});
    await repo.getPhoto(4, 'sea');
    expect(getPhoto).toHaveBeenCalledWith(4, 'sea');
  });

  it('maps data models into new domain entities', async () => {
    const model = {
      total: 9,
      totalHits: 9,
      hits: [{id: 1, user: 7, tags: 'a, b', likes: 2, previewURL: 'u'}],
    };
    const {repo} = repoWith({status: 'success', result: model});

    const out = await repo.getPhoto(1);

    expect(out.status).toBe('success');
    if (out.status !== 'success') {
      return;
    }
    expect(out.data).toEqual(model);
    expect(out.data).not.toBe(model);
    expect(out.data.hits![0]).not.toBe(model.hits[0]);
  });

  it('returns an empty hit list when the body has none', async () => {
    const {repo} = repoWith({status: 'success', result: undefined});
    const out = await repo.getPhoto(1);
    expect(out).toEqual({
      status: 'success',
      data: {total: undefined, totalHits: undefined, hits: []},
    });
  });

  it('maps a failure to a domain error with the status code', async () => {
    const {repo} = repoWith({
      status: 'failed',
      errors: {code: '400', message: 'bad'},
      statusCode: 400,
    });
    await expect(repo.getPhoto(1)).resolves.toEqual({
      status: 'failed',
      error: {code: '400', message: 'bad'},
      statusCode: 400,
    });
  });

  it('uses the first of several errors', async () => {
    const {repo} = repoWith({
      status: 'failed',
      errors: [
        {code: 'A', message: 'first'},
        {code: 'B', message: 'second'},
      ],
      statusCode: 500,
    });
    const out = await repo.getPhoto(1);
    expect(out).toMatchObject({error: {code: 'A', message: 'first'}});
  });
});
