import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Env } from '../config/env';
import { startMemoryMongo } from './memory-mongo';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<Env, true>) => {
        const memory = config.get('MONGO_MEMORY', { infer: true }) === 'true';
        const uri = memory ? await startMemoryMongo() : config.get('MONGO_URI', { infer: true });
        return { uri };
      },
    }),
  ],
})
export class DatabaseModule {}
