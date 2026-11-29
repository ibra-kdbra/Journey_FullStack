import {Text} from 'react-native';
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, jest} from '@jest/globals';
import renderer, {act} from 'react-test-renderer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mockExecute = jest.fn<(args: any) => Promise<any>>();
// App.tsx is the composition root: replace the container so nothing real is
// built, and replace axios so any stray request fails the test loudly.
jest.mock('di', () => ({
  container: {get: () => ({execute: (args: any) => mockExecute(args)})},
  TYPES: {GetPhotoUseCase: 'GetPhotoUseCase'},
}));
jest.mock('axios', () => {
  const fail = () => {
    throw new Error('App test must not touch the network');
  };
  return {__esModule: true, default: {create: fail, request: fail}};
});

import App from '../App';

const texts = (tree: renderer.ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map(n => n.props.children)
    .flat();

const mounted: renderer.ReactTestRenderer[] = [];
async function render() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<App />);
  });
  mounted.push(tree);
  return tree;
}

describe('App', () => {
  // Unmount so VirtualizedList's batching timers die with the test instead of
  // firing after Jest has torn the environment down.
  afterEach(async () => {
    await act(async () => {
      mounted.splice(0).forEach(t => t.unmount());
    });
  });

  beforeEach(() => {
    mockExecute.mockReset();
  });

  it('loads page 1 through the use case and renders the photos', async () => {
    mockExecute.mockResolvedValue({
      status: 'success',
      data: {
        hits: [{id: 1, user: 'alice', tags: 'cat', likes: 3, comments: 1}],
      },
    });

    const tree = await render();

    expect(mockExecute).toHaveBeenCalledWith({page: 1, query: undefined});
    expect(texts(tree)).toContain('alice');
  });

  it('shows the error message when the use case fails', async () => {
    mockExecute.mockResolvedValue({
      status: 'failed',
      error: {code: '500', message: 'boom'},
    });

    const tree = await render();

    expect(texts(tree)).toContain('boom');
  });
});
