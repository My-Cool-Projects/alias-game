import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1798210866302 implements MigrationInterface {
  name = 'CreateUsers1798210866302';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(255) NOT NULL,
        "nickname" character varying(20) NOT NULL,
        "nicknameNorm" character varying(20) NOT NULL,
        "passwordHash" text,
        "role" character varying(10) NOT NULL DEFAULT 'player',
        "uiLocale" character varying(2) NOT NULL DEFAULT 'en',
        "dataConsentAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "activatedAt" TIMESTAMP WITH TIME ZONE,
        "blockedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "usersUiLocaleCheck" CHECK ("uiLocale" IN ('en', 'ru', 'uk')),
        CONSTRAINT "usersRoleCheck" CHECK ("role" IN ('player', 'admin')),
        CONSTRAINT "usersNicknameNormCheck" CHECK ("nicknameNorm" = lower("nickname")),
        CONSTRAINT "usersEmailLowerCheck" CHECK ("email" = lower("email")),
        CONSTRAINT "usersPk" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "usersNicknameNormUq" ON "users" ("nicknameNorm")`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "usersEmailUq" ON "users" ("email")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."usersEmailUq"`);
    await queryRunner.query(`DROP INDEX "public"."usersNicknameNormUq"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
