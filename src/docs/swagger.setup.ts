import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Alias Online API')
    .setDescription('REST API of the Alias Online backend.')
    .setVersion('1')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // SwaggerModule serves the document outside Nest's router, so it does not
  // list its own route: add it so every served route is documented.
  document.paths[`/${SWAGGER_PATH}-json`] = {
    get: {
      tags: ['docs'],
      summary: 'This OpenAPI document',
      responses: { '200': { description: 'The OpenAPI document' } },
    },
  };

  return document;
}

/**
 * Serves Swagger UI at /docs and the JSON document at /docs-json.
 * Call it only where docs are allowed (SWAGGER_ENABLED), after configureApp().
 */
export function setupSwagger(app: INestApplication): void {
  SwaggerModule.setup(SWAGGER_PATH, app, () => createOpenApiDocument(app));
}
