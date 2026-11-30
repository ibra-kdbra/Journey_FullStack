import NetInfo from '@react-native-community/netinfo';

export default class NetworkInfo {
  /**
   * Resolves to the device's current connectivity. An unknown state (netinfo
   * reports `null` until it has probed) or a failed lookup counts as offline.
   */
  static async isConnected(): Promise<boolean> {
    try {
      const state = await NetInfo.fetch();
      return state.isConnected === true;
    } catch {
      return false;
    }
  }
}
