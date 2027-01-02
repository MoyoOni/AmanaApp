// otplib and the packages it uses are published as ES modules, which Jest must convert
const ES_MODULES = ['otplib', '@otplib', '@scure', '@noble'];

module.exports = {
  rootDir: '.',
  testRegex: 'test/.*\\.e2e-spec\\.ts$',
  moduleFileExtensions: ['js', 'json', 'ts'],
  transform: {
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: {
          allowJs: true,
          isolatedModules: true,
          module: 'commonjs',
          target: 'ES2022',
          esModuleInterop: true,
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
        },
      },
    ],
  },
  transformIgnorePatterns: [`/node_modules/(?!\\.pnpm/|(${ES_MODULES.join('|')})/)`, `/node_modules/\\.pnpm/(?!(${ES_MODULES.map((name) => name.replace('/', '\\+')).join('|')})[@+])`],
  moduleNameMapper: { '^@amana/core$': '<rootDir>/../../packages/core/src' },
  globalSetup: '<rootDir>/test/create-database.ts',
  setupFiles: ['<rootDir>/test/environment.ts'],
  testEnvironment: 'node',
  testTimeout: 30_000,
};
