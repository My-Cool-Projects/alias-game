import { inject } from 'vitest';

// Runs in each test worker before the test file is imported, so ConfigModule
// sees the container settings. Values set here win over the developer's .env,
// which ConfigModule does not let override existing process variables.
Object.assign(process.env, inject('testEnv'));
