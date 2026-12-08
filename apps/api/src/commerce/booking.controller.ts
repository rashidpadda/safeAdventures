import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { JwtAuthGuard, readUser } from '../auth/auth.guard';
import { BookingService } from './booking.service';
import { CancelDto, CheckoutDto, DevConfirmDto, LookupQuery, PromoDto, SelectionDto } from './dto';

@ApiTags('booking')
@Controller()
export class BookingController {
  constructor(
    private readonly booking: BookingService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  @Post('pricing/quote')
  quote(@Body() dto: SelectionDto) {
    return this.booking.quote(dto);
  }

  @Get('cart')
  cart(@Req() req: Request) {
    const actor = this.actor(req);
    return this.booking.getCart(actor.userId, actor.guestToken);
  }

  @Post('cart/items')
  add(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() dto: SelectionDto) {
    const actor = this.actor(req, res, true);
    return this.booking.addItem(actor.userId, actor.guestToken ?? '', dto);
  }

  @Patch('cart/items/:id')
  update(@Param('id') id: string, @Req() req: Request, @Body() dto: SelectionDto) {
    const actor = this.actor(req);
    return this.booking.updateItem(actor.userId, actor.guestToken ?? '', id, dto);
  }

  @Delete('cart/items/:id')
  remove(@Param('id') id: string, @Req() req: Request) {
    const actor = this.actor(req);
    return this.booking.removeItem(actor.userId, actor.guestToken ?? '', id);
  }

  @Post('cart/promo')
  promo(@Req() req: Request, @Body() dto: PromoDto) {
    const actor = this.actor(req);
    return this.booking.setPromo(actor.userId, actor.guestToken ?? '', dto.code);
  }

  @Delete('cart/promo')
  clearPromo(@Req() req: Request) {
    const actor = this.actor(req);
    return this.booking.clearPromo(actor.userId, actor.guestToken ?? '');
  }

  @Post('checkout/start')
  checkout(@Req() req: Request, @Body() dto: CheckoutDto) {
    const actor = this.actor(req);
    return this.booking.checkout(actor.userId, actor.guestToken, dto);
  }

  @Get('checkout/options')
  checkoutOptions() {
    return this.booking.paymentMode();
  }

  @Post('payments/dev/confirm')
  confirmDev(@Body() dto: DevConfirmDto) {
    return this.booking.confirmDev(dto.paymentId);
  }

  @Post('payments/webhook/:provider')
  @HttpCode(200)
  webhook(@Param('provider') provider: string, @Req() req: Request & { rawBody?: Buffer }) {
    return this.booking.webhook(provider, req.rawBody, req.header('stripe-signature'));
  }

  @Get('orders/lookup')
  lookup(@Query() query: LookupQuery) {
    return this.booking.lookup(query.email, query.reference);
  }

  @Get('me/orders')
  @UseGuards(JwtAuthGuard)
  mine(@Req() req: Request & { user: { sub: string } }) {
    return this.booking.myOrders(req.user.sub);
  }

  @Post('orders/:id/cancel')
  cancel(@Param('id') id: string, @Body() dto: CancelDto, @Req() req: Request) {
    const actor = this.actor(req);
    return this.booking.cancel(id, { userId: actor.userId, email: dto.email });
  }

  @Get('vouchers/:code/pdf')
  async pdf(@Param('code') code: string, @Query() query: LookupQuery, @Res() res: Response) {
    const file = await this.booking.voucherPdf(code, query.email, query.reference);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${code}.pdf"`);
    res.send(file);
  }

  private actor(req: Request, res?: Response, createGuest = false) {
    const user = readUser(req, this.jwt, this.config.get<string>('JWT_ACCESS_SECRET') ?? '');
    let guestToken = req.cookies?.sa_guest as string | undefined;
    if (!guestToken && createGuest && res) {
      guestToken = randomUUID();
      res.cookie('sa_guest', guestToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: this.config.get<string>('NODE_ENV') === 'production',
        path: '/',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }
    return { userId: user?.sub, guestToken };
  }
}
