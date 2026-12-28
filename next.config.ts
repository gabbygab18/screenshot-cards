import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone', // self-contained server for the desktop app
  outputFileTracingRoot: import.meta.dirname,
  outputFileTracingIncludes: { '/api/*': ['./lib/avatar.svg', './node_modules/playwright-core/**/*'] },
  outputFileTracingExcludes: { '/*': ['./release/**', './.profile/**', './electron/**', './build/**'] },
  serverExternalPackages: ['playwright-core'],
  devIndicators: false,
};
export default config;
