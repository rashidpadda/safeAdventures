/** A domain module protects its routes with nothing but the decorator: the rest is global. */
import { Get, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { stopMemoryMongo } from '../../database/memory-mongo';
import { AdminController, Can } from './admin-controller.decorator';

jest.setTimeout(120_000);

@AdminController('probe')
class ProbeController {
  @Get()
  @Can('bookings.read')
  probe() {
    return [];
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

afterAll(async () => {
  await stopMemoryMongo();
});

describe('platform module', () => {
  it('gives the staff guard what it needs in a module that imports nothing', async () => {
    Object.assign(process.env, { NODE_ENV: 'test', MONGO_MEMORY: 'true', SEED_ON_BOOT: 'false' });
    // Imported after the env is set: ConfigModule reads it when the module loads.
    const { AppModule } = await import('../../app.module');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, ProbeModule],
    }).compile();
    const app = moduleRef.createNestApplication({ logger: false });
    await app.init();

    await app.close();
  });
});
