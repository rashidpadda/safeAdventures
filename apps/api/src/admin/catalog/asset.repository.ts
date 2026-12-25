import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { Asset } from '../../schemas';

@Injectable()
export class AssetRepository {
  constructor(@InjectModel(Asset.name) private readonly assets: Model<Asset>) {}

  async insert(asset: Asset, session: ClientSession): Promise<string> {
    const [made] = await this.assets.create([asset], { session });
    return String(made!._id);
  }
}
