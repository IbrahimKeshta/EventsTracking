import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { CreateTransferEvents1739500000000 } from '../migrations/1739500000000-CreateTransferEvents';
import { TransferEvent } from '../transfers/transfer-event.entity';

loadEnv();

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'events',
  entities: [TransferEvent],
  migrations: [CreateTransferEvents1739500000000],
  synchronize: false,
});
