import {beforeEach, describe, expect, it, jest} from '@jest/globals';

const mockFetch = jest.fn<() => Promise<{isConnected: boolean | null}>>();
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {fetch: () => mockFetch()},
}));

import NetworkInfo from 'data/helper/network/NetworkInfo';

describe('NetworkInfo.isConnected', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('resolves true when the device is connected', async () => {
    mockFetch.mockResolvedValue({isConnected: true});
    await expect(NetworkInfo.isConnected()).resolves.toBe(true);
  });

  it('resolves false when the device is offline', async () => {
    mockFetch.mockResolvedValue({isConnected: false});
    await expect(NetworkInfo.isConnected()).resolves.toBe(false);
  });

  it('treats an unknown state as offline', async () => {
    mockFetch.mockResolvedValue({isConnected: null});
    await expect(NetworkInfo.isConnected()).resolves.toBe(false);
  });

  it('resolves false when the lookup fails', async () => {
    mockFetch.mockRejectedValue(new Error('boom'));
    await expect(NetworkInfo.isConnected()).resolves.toBe(false);
  });
});
