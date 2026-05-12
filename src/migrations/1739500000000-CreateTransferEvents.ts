import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTransferEvents1739500000000 implements MigrationInterface {
  name = 'CreateTransferEvents1739500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE transfer_events (
        event_id VARCHAR(512) PRIMARY KEY,
        station_id VARCHAR(256) NOT NULL,
        amount DECIMAL(18,4) NOT NULL,
        status VARCHAR(64) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS transfer_events`);
  }
}
