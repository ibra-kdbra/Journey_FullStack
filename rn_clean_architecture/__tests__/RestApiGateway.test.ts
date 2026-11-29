import {beforeEach, describe, expect, it, jest} from '@jest/globals';

const mockHttpRequest = jest.fn<(cfg: any) => Promise<any>>();
jest.mock('axios', () => ({
  __esModule: true,
  default: {create: () => ({request: (cfg: any) => mockHttpRequest(cfg)})},
}));

import RestApiGateway from 'data/gateway/RestApiGateway';

describe('RestApiGateway', () => {
  beforeEach(() => {
    mockHttpRequest.mockReset();
  });

  it('wraps the response body in a success result', async () => {
    mockHttpRequest.mockResolvedValue({data: {hits: [{id: 1}]}});
    const out = await new RestApiGateway().request({
      path: '',
      method: 'GET',
      params: {page: 1},
    });
    expect(out).toEqual({status: 'success', result: {hits: [{id: 1}]}});
    expect(mockHttpRequest).toHaveBeenCalledWith(
      expect.objectContaining({method: 'GET', url: '', params: {page: 1}}),
    );
  });

  it('maps an HTTP error to the status code and the server message', async () => {
    mockHttpRequest.mockRejectedValue({
      message: 'Request failed with status code 429',
      response: {status: 429, data: {message: 'rate limited'}},
    });
    const out = await new RestApiGateway().request({path: '', method: 'GET'});
    expect(out).toEqual({
      status: 'failed',
      errors: {code: '429', message: 'rate limited'},
      statusCode: 429,
    });
  });

  it('falls back to the transport error when there is no response', async () => {
    mockHttpRequest.mockRejectedValue(
      Object.assign(new Error('timeout of 20000ms exceeded'), {
        code: 'ECONNABORTED',
      }),
    );
    const out = await new RestApiGateway().request({path: '', method: 'GET'});
    expect(out).toEqual({
      status: 'failed',
      errors: {code: 'ECONNABORTED', message: 'timeout of 20000ms exceeded'},
      statusCode: undefined,
    });
  });
});
