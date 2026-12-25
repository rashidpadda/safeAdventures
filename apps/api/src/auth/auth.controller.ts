import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotImplementedException,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  ForgotDto,
  LoginDto,
  RegisterDto,
  ResetDto,
  TravellerDto,
  UpdateMeDto,
  WishlistDto,
} from './dto';
import { StrictLimit } from '../common/strict-limit.decorator';
import { AuthUser, JwtAuthGuard } from './auth.guard';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('auth/register')
  register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.register(dto, res, req.cookies?.sa_guest);
  }

  @Post('auth/login')
  @StrictLimit(10)
  login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(dto.email, dto.password, res, req.cookies?.sa_guest);
  }

  @Post('auth/refresh')
  refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.refresh(req.cookies?.sa_refresh, res);
  }

  @Post('auth/logout')
  logout(@Req() req: Request & { user?: AuthUser }, @Res({ passthrough: true }) res: Response) {
    return this.auth.logout(req.user?.sub, res);
  }

  @Post('auth/forgot')
  @StrictLimit(5)
  forgot(@Body() dto: ForgotDto) {
    return this.auth.forgot(dto.email);
  }

  @Post('auth/reset')
  reset(@Body() dto: ResetDto) {
    return this.auth.reset(dto);
  }

  @Post('auth/google')
  google() {
    throw new NotImplementedException('Google sign-in needs GOOGLE_CLIENT_ID');
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: Request & { user: AuthUser }) {
    return this.auth.me(req.user.sub);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  update(@Req() req: Request & { user: AuthUser }, @Body() dto: UpdateMeDto) {
    return this.auth.update(req.user.sub, dto);
  }

  @Get('me/wishlist')
  @UseGuards(JwtAuthGuard)
  wishlist(@Req() req: Request & { user: AuthUser }) {
    return this.auth.me(req.user.sub).then((profile) => ({ slugs: profile.wishlist }));
  }

  @Post('me/wishlist')
  @UseGuards(JwtAuthGuard)
  mergeWishlist(@Req() req: Request & { user: AuthUser }, @Body() dto: WishlistDto) {
    return this.auth.mergeWishlist(req.user.sub, dto.slugs);
  }

  /** Delta removal, so a device with a stale list cannot wipe what was saved elsewhere. */
  @Delete('me/wishlist/:slug')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  async removeWishlist(@Req() req: Request & { user: AuthUser }, @Param('slug') slug: string) {
    if (slug.length > 100) throw new BadRequestException('SLUG_INVALID');
    await this.auth.removeWishlist(req.user.sub, slug);
  }

  @Post('me/travellers')
  @UseGuards(JwtAuthGuard)
  addTraveller(@Req() req: Request & { user: AuthUser }, @Body() dto: TravellerDto) {
    return this.auth.addTraveller(req.user.sub, dto);
  }

  @Delete('me/travellers/:id')
  @UseGuards(JwtAuthGuard)
  removeTraveller(@Req() req: Request & { user: AuthUser }, @Param('id') id: string) {
    return this.auth.removeTraveller(req.user.sub, id);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  deleteMe(@Req() req: Request & { user: AuthUser }, @Res({ passthrough: true }) res: Response) {
    return this.auth.deleteMe(req.user.sub, res);
  }
}
