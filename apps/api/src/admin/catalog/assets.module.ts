import { Module } from '@nestjs/common';
import { AssetRepository } from './asset.repository';
import { AssetService } from './asset.service';
import { AssetsController } from './assets.controller';

/** Registered in the app at the tours cut-over (B43); until then only specs load it. */
@Module({
  controllers: [AssetsController],
  providers: [AssetRepository, AssetService],
})
export class AssetsModule {}
