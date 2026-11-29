import 'react-native';
import React from 'react';
import {beforeEach, describe, expect, it, jest} from '@jest/globals';
import renderer, {act} from 'react-test-renderer';

import {useBloc} from 'presentation/features/photo/Photo.hook';
import {UseCaseProvider} from 'presentation/providers/UseCaseProvider';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mockExecute = jest.fn<(args: any) => Promise<any>>();

const hits = (start: number, n: number) =>
  Array.from({length: n}, (_, i) => ({id: start + i}));
const ok = (h: any[] | undefined) => ({
  status: 'success',
  data: h === undefined ? {} : {hits: h},
});

async function mount() {
  let current!: ReturnType<typeof useBloc>;
  const Probe = () => {
    current = useBloc();
    return null;
  };
  await act(async () => {
    renderer.create(
      <UseCaseProvider useCases={{getPhoto: {execute: mockExecute}}}>
        <Probe />
      </UseCaseProvider>,
    );
  });
  return () => current;
}

describe('useBloc pagination', () => {
  beforeEach(() => {
    mockExecute.mockReset();
  });

  it('appends the next page into a new array', async () => {
    mockExecute
      .mockResolvedValueOnce(ok(hits(0, 20)))
      .mockResolvedValueOnce(ok(hits(20, 5)));
    const get = await mount();
    const first = get().photos;
    expect(first).toHaveLength(20);

    await act(async () => {
      get().onEndReached();
    });
    expect(mockExecute).toHaveBeenLastCalledWith({page: 2, query: undefined});
    expect(get().photos).toHaveLength(25);
    expect(get().photos).not.toBe(first);
  });

  it('does not request another page after a short page', async () => {
    mockExecute.mockResolvedValueOnce(ok(hits(0, 5)));
    const get = await mount();

    await act(async () => {
      get().onEndReached();
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it('restarts at page 1 with the keyword and keeps it for later pages', async () => {
    mockExecute
      .mockResolvedValueOnce(ok(hits(0, 20)))
      .mockResolvedValueOnce(ok(hits(100, 20)))
      .mockResolvedValueOnce(ok(hits(120, 3)));
    const get = await mount();

    await act(async () => {
      get().onLastValueChange('cats');
    });
    expect(mockExecute).toHaveBeenLastCalledWith({page: 1, query: 'cats'});
    expect(get().photos.map(p => p.id)[0]).toBe(100);

    await act(async () => {
      get().onEndReached();
    });
    expect(mockExecute).toHaveBeenLastCalledWith({page: 2, query: 'cats'});
    expect(get().photos).toHaveLength(23);
  });

  it('does not throw when hits is missing', async () => {
    mockExecute.mockResolvedValueOnce(ok(undefined));
    const get = await mount();
    expect(get().photos).toEqual([]);
    expect(get().error).toBeNull();
  });

  it('exposes an error for a failed result', async () => {
    mockExecute.mockResolvedValueOnce({
      status: 'failed',
      statusCode: 500,
      error: {code: 'E', message: 'boom'},
    });
    const get = await mount();
    expect(get().error).toBe('boom');
  });

  it('exposes an error when the use case rejects', async () => {
    mockExecute.mockRejectedValueOnce(new Error('PIXABAY_API_KEY is not set'));
    const get = await mount();
    expect(get().error).toBe('PIXABAY_API_KEY is not set');
    expect(get().isLoading).toBe(false);
  });
});
