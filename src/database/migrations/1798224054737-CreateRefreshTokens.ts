import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRefreshTokens1798224054737 implements MigrationInterface {
  name = 'CreateRefreshTokens1798224054737';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "refresh_token_families" (
        "id" character varying(64) NOT NULL,
        "userId" uuid NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "revokedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "refreshTokenFamiliesPk" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "refreshTokenFamiliesExpiresAtIdx" ON "refresh_token_families" ("expiresAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "refreshTokenFamiliesUserIdx" ON "refresh_token_families" ("userId")`,
    );
    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" character varying(64) NOT NULL,
        "familyId" character varying(64) NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "usedAt" TIMESTAMP WITH TIME ZONE,
        "claims" jsonb,
        CONSTRAINT "refreshTokensPk" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "refreshTokensFamilyIdx" ON "refresh_tokens" ("familyId")`,
    );
    await queryRunner.query(`
      ALTER TABLE "refresh_token_families"
        ADD CONSTRAINT "refreshTokenFamiliesUserFk" FOREIGN KEY ("userId")
        REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "refresh_tokens"
        ADD CONSTRAINT "refreshTokensFamilyFk" FOREIGN KEY ("familyId")
        REFERENCES "refresh_token_families"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "refreshTokensFamilyFk"`);
    await queryRunner.query(
      `ALTER TABLE "refresh_token_families" DROP CONSTRAINT "refreshTokenFamiliesUserFk"`,
    );
    await queryRunner.query(`DROP INDEX "public"."refreshTokensFamilyIdx"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP INDEX "public"."refreshTokenFamiliesUserIdx"`);
    await queryRunner.query(`DROP INDEX "public"."refreshTokenFamiliesExpiresAtIdx"`);
    await queryRunner.query(`DROP TABLE "refresh_token_families"`);
  }
}
