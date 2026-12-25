import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmailTokens1798216874597 implements MigrationInterface {
  name = 'CreateEmailTokens1798216874597';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "email_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "purpose" character varying(20) NOT NULL,
        "tokenHash" character(64) NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "usedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "emailTokensPurposeCheck" CHECK ("purpose" IN ('activation', 'passwordReset')),
        CONSTRAINT "emailTokensPk" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "emailTokensTokenHashUq" ON "email_tokens" ("tokenHash")`,
    );
    await queryRunner.query(`CREATE INDEX "emailTokensUserIdx" ON "email_tokens" ("userId")`);
    await queryRunner.query(`
      ALTER TABLE "email_tokens"
        ADD CONSTRAINT "emailTokensUserFk" FOREIGN KEY ("userId")
        REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "email_tokens" DROP CONSTRAINT "emailTokensUserFk"`);
    await queryRunner.query(`DROP INDEX "public"."emailTokensUserIdx"`);
    await queryRunner.query(`DROP INDEX "public"."emailTokensTokenHashUq"`);
    await queryRunner.query(`DROP TABLE "email_tokens"`);
  }
}
