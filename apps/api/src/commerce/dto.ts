import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class PaxDto {
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(20)
  adult: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(20)
  child: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(10)
  infant: number;
}

export class AddonQtyDto {
  @ApiProperty()
  @IsMongoId()
  id: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(10)
  qty: number;
}

export class SelectionDto {
  @ApiProperty()
  @IsMongoId()
  productId: string;

  @ApiProperty()
  @IsMongoId()
  variantId: string;

  @ApiProperty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @ApiProperty()
  @Matches(/^\d{2}:\d{2}$/)
  slot: string;

  @ApiProperty({ type: PaxDto })
  @ValidateNested()
  @Type(() => PaxDto)
  pax: PaxDto;

  @ApiProperty({ type: [AddonQtyDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddonQtyDto)
  addons: AddonQtyDto[];
}

export class PromoDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  code: string;
}

export class TravellerDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;
}

export class ContactDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  phone: string;
}

export class CheckoutDto {
  @ApiProperty({ type: ContactDto })
  @ValidateNested()
  @Type(() => ContactDto)
  contact: ContactDto;

  @ApiProperty({ type: TravellerDto })
  @ValidateNested()
  @Type(() => TravellerDto)
  lead: TravellerDto;

  @ApiProperty({ type: [TravellerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TravellerDto)
  otherTravellers: TravellerDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  pickup?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  requests?: string;

  /** Site language, so Stripe returns the guest to the right page. */
  @ApiPropertyOptional({ enum: ['en', 'ar'] })
  @IsOptional()
  @IsIn(['en', 'ar'])
  locale?: 'en' | 'ar';
}

export class LookupQuery {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  reference: string;
}

export class CancelDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class DevConfirmDto {
  @ApiProperty()
  @IsMongoId()
  paymentId: string;
}

export class NoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  text: string;
}
