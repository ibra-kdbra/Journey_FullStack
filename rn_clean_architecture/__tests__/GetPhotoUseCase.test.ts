import 'reflect-metadata';
import {describe, expect, it, jest} from '@jest/globals';

import {GetPhotoUseCase} from 'domain/usecases/photo/GetPhotoUseCase';
import {Photos} from 'domain/entities/photo';
import {Result} from 'domain/entities/Result';
import {PhotoRepository} from 'domain/repositories/PhotoRepository';

describe('GetPhotoUseCase', () => {
  it('asks the repository for the requested page and query', async () => {
    const result: Result<Photos> = {status: 'success', data: {hits: []}};
    const getPhoto = jest.fn<PhotoRepository['getPhoto']>();
    getPhoto.mockResolvedValue(result);

    const out = await new GetPhotoUseCase({getPhoto}).execute({
      page: 3,
      query: 'dogs',
    });

    expect(getPhoto).toHaveBeenCalledWith(3, 'dogs');
    expect(out).toBe(result);
  });

  it('passes a failure through unchanged', async () => {
    const failure: Result<Photos> = {
      status: 'failed',
      error: {code: '429', message: 'slow down'},
      statusCode: 429,
    };
    const getPhoto = jest.fn<PhotoRepository['getPhoto']>();
    getPhoto.mockResolvedValue(failure);

    await expect(
      new GetPhotoUseCase({getPhoto}).execute({page: 1}),
    ).resolves.toBe(failure);
  });
});
