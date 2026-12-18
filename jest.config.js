module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
  clearMocks: true,
  passWithNoTests: true,
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
