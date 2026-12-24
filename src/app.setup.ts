import { INestApplication, VersioningType } from '@nestjs/common';

/**
 * HTTP setup shared by main.ts and e2e tests, so tests hit the same routes
 * as the running application.
 */
export function configureApp(app: INestApplication): void {
  // REST routes are served as /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}
