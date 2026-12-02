import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSubPropertyAvailability1781000000015 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "property" ADD "isAvailable" boolean NOT NULL DEFAULT true',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "property" DROP COLUMN "isAvailable"');
  }
}
