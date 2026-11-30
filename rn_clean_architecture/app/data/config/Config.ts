export interface AppConfig {
  environment: 'Dev' | 'Production';
  endpoint?: string;
  pixabayApiKey?: string;
}

export const Environment = {
  Dev: 'Dev',
  Production: 'Production',
} as const;

export type EnvironmentName = (typeof Environment)[keyof typeof Environment];

const PIXABAY_ENDPOINT = 'https://pixabay.com/api/';

export interface BuildVariables {
  pixabayApiKey?: string;
  apiEndpoint?: string;
}

// Both are inlined at bundle time from the environment (see .env.example and
// babel.config.js). Never commit a real key.
const buildVariables = (): BuildVariables => ({
  pixabayApiKey: process.env.PIXABAY_API_KEY,
  apiEndpoint: process.env.API_ENDPOINT,
});

export const getConfig = (
  env: EnvironmentName,
  {pixabayApiKey, apiEndpoint}: BuildVariables = buildVariables(),
): AppConfig => {
  switch (env) {
    case Environment.Dev:
      return {
        environment: Environment.Dev,
        // Lets a development build point at a local mock or proxy; defaults to
        // the real API. Also inlined at bundle time.
        endpoint: apiEndpoint || PIXABAY_ENDPOINT,
        pixabayApiKey,
      };
    case Environment.Production:
      return {
        environment: Environment.Production,
        endpoint: PIXABAY_ENDPOINT,
        pixabayApiKey,
      };
  }
};

// __DEV__ is true under Metro's dev server and in debug builds, false in
// release bundles.
export const getAppConfig = (): AppConfig => {
  return getConfig(__DEV__ ? Environment.Dev : Environment.Production);
};
