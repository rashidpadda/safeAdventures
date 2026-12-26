import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import {
  defaultBusinessSettings,
  mergeSiteSettings,
  publicBusinessOf,
  type BusinessSettings,
  type PublicSiteSettings,
  type SiteSettings,
} from '@safeadventures/shared';
import type { Response } from 'express';
import { isValidObjectId, Model } from 'mongoose';
import { Asset, SiteSetting } from '../schemas';

@ApiTags('site')
@Controller()
export class SiteController {
  constructor(
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
    @InjectModel(Asset.name) private readonly assets: Model<Asset>,
  ) {}

  /** Contact details, announcement, hero text, business details, and which home sections are on. */
  @Get('site/settings')
  async siteSettings(): Promise<PublicSiteSettings> {
    const row = await this.settings.findOne({ key: 'site' }).lean();
    return {
      ...mergeSiteSettings(row?.data as Partial<SiteSettings> | undefined),
      // Licence details and the booking pause are shown to guests.
      business: publicBusinessOf(
        (row?.business as BusinessSettings | undefined) ?? defaultBusinessSettings(),
      ),
    };
  }

  /** A photo uploaded in the admin. Ids never change, so the response can be cached for good. */
  @Get('assets/:id')
  async asset(@Param('id') id: string, @Res() res: Response) {
    if (!isValidObjectId(id)) throw new NotFoundException();
    const asset = await this.assets.findById(id).lean();
    if (!asset) throw new NotFoundException();
    res.setHeader('content-type', asset.contentType);
    res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    // Lean reads return a BSON Binary; documents return a Buffer.
    const raw = asset.data as unknown;
    const body = Buffer.isBuffer(raw) ? raw : Buffer.from((raw as { buffer: Uint8Array }).buffer);
    res.send(body);
  }
}
