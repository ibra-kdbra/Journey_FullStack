import {describe, expect, it} from '@jest/globals';

import {Environment, getAppConfig, getConfig} from 'data/config/Config';

describe('app config', () => {
  it('gives Dev and Production different configs', () => {
    const vars = {pixabayApiKey: 'k', apiEndpoint: 'http://localhost:4000/'};
    const dev = getConfig(Environment.Dev, vars);
    const prod = getConfig(Environment.Production, vars);

    expect(dev).toEqual({
      environment: 'Dev',
      endpoint: 'http://localhost:4000/',
      pixabayApiKey: 'k',
    });
    expect(prod).toEqual({
      environment: 'Production',
      endpoint: 'https://pixabay.com/api/',
      pixabayApiKey: 'k',
    });
  });

  it('Dev falls back to the real API when no override is set', () => {
    expect(getConfig(Environment.Dev, {}).endpoint).toBe(
      'https://pixabay.com/api/',
    );
  });

  it('selects the environment from __DEV__', () => {
    // jest runs with __DEV__ === true
    expect(getAppConfig().environment).toBe('Dev');
    const g = globalThis as unknown as {__DEV__: boolean};
    g.__DEV__ = false;
    try {
      expect(getAppConfig().environment).toBe('Production');
    } finally {
      g.__DEV__ = true;
    }
  });
});
