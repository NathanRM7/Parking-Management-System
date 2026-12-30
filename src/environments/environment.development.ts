export const environment = {
  production: false,
  /** Local development talks to the .NET API. Set to true to work from the mock JSON instead. */
  useMockData: false,
  /** Relative, so the dev server proxies it (proxy.conf.json) and the auth cookies stay same-origin. */
  apiBaseUrl: '/api',
  mockLatencyMs: 150,
};
