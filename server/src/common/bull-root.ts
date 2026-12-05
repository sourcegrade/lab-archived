import { BullModule } from '@nestjs/bullmq';

export const bullRoot = () =>
  BullModule.forRoot({
    connection: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: Number(process.env.REDIS_PORT ?? 6379),
      password: process.env.REDIS_PASSWORD || undefined,
    },
  });
