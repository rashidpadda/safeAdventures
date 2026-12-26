import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { StaffRole } from '@safeadventures/shared';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;
  @Prop({ required: true })
  passwordHash: string;
  @Prop({ required: true })
  name: string;
  @Prop({ default: '' })
  phone: string;
  @Prop({ required: true, default: 'customer' })
  role: string;
  /** For `role: 'admin'` only. Admins stored without it are owners (OQ1). */
  @Prop({ type: String })
  staffRole?: StaffRole;
  /** False switches the account off. Accounts stored without it are active. */
  @Prop({ default: true })
  isActive: boolean;
  @Prop({ default: 'en' })
  locale: string;
  @Prop({ default: 'AED' })
  currency: string;
  @Prop({ type: [Object], default: [] })
  savedTravellers: { id: string; firstName: string; lastName: string }[];
  @Prop({ type: [String], default: [] })
  wishlist: string[];
  @Prop({ default: 0 })
  loyaltyPoints: number;
  @Prop({ type: Date, default: null })
  emailVerifiedAt: Date | null;
  @Prop({ type: String, default: null })
  refreshTokenHash: string | null;
  @Prop({ type: String, default: null })
  resetTokenHash: string | null;
  @Prop({ type: Date, default: null })
  resetTokenExpiresAt: Date | null;
  /** Set for staff added by invitation. */
  @Prop({ type: Date })
  invitedAt?: Date;
  /** For customers: the key their bookings carry (ADR 11). */
  @Prop({ type: String })
  customerKey?: string;
}
export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ role: 1, isActive: 1 });
UserSchema.index({ customerKey: 1 });

@Schema({ timestamps: true })
export class Category {
  @Prop({ required: true, unique: true })
  slug: string;
  @Prop({ required: true })
  group: string;
  @Prop({ type: Object, required: true })
  name: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  description: { en: string; ar: string };
  @Prop({ required: true })
  order: number;
  /** Admin switch: a disabled service disappears from the menu, listings, and search. */
  @Prop({ default: true })
  enabled: boolean;
}
export const CategorySchema = SchemaFactory.createForClass(Category);

@Schema({ timestamps: true })
export class City {
  @Prop({ required: true, unique: true })
  slug: string;
  @Prop({ type: Object, required: true })
  name: { en: string; ar: string };
}
export const CitySchema = SchemaFactory.createForClass(City);

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true, unique: true })
  slug: string;
  @Prop({ required: true })
  type: string;
  @Prop({ required: true })
  categoryId: string;
  @Prop({ required: true })
  cityId: string;
  @Prop({ required: true })
  categorySlug: string;
  @Prop({ required: true })
  citySlug: string;
  @Prop({ type: Object, required: true })
  title: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  summary: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  description: { en: string; ar: string };
  @Prop({ type: [Object], default: [] })
  highlights: { en: string; ar: string }[];
  @Prop({ type: [Object], default: [] })
  itinerary: { title: { en: string; ar: string }; body: { en: string; ar: string } }[];
  @Prop({ type: [Object], default: [] })
  inclusions: { en: string; ar: string }[];
  @Prop({ type: [Object], default: [] })
  exclusions: { en: string; ar: string }[];
  @Prop({ type: [Object], default: [] })
  whatToBring: { en: string; ar: string }[];
  @Prop({ type: [Object], default: [] })
  importantInfo: { en: string; ar: string }[];
  @Prop({ type: [Object], default: [] })
  safetyStandards: { en: string; ar: string }[];
  @Prop({ type: Object, required: true })
  meetingPoint: { lat: number; lng: number; text: { en: string; ar: string } };
  @Prop({ type: [Object], default: [] })
  pickupZones: { en: string; ar: string }[];
  @Prop({ type: [String], default: [] })
  badges: string[];
  @Prop({ required: true })
  durationMinutes: number;
  @Prop({ type: [String], default: [] })
  languages: string[];
  @Prop({ required: true })
  confirmationType: string;
  @Prop({ type: Object, required: true })
  cancellation: {
    kind: string;
    hours?: number;
    percent?: number;
    summary: { en: string; ar: string };
  };
  @Prop({ type: [Object], default: [] })
  faqs: { q: { en: string; ar: string }; a: { en: string; ar: string } }[];
  @Prop({ type: Object, required: true })
  seoTitle: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  seoDescription: { en: string; ar: string };
  @Prop({ required: true })
  ratingAvg: number;
  @Prop({ required: true })
  ratingCount: number;
  @Prop()
  featuredGroup?: string;
  @Prop({ required: true })
  imageKey: string;
  /** Chauffeur products: vehicle class, model, seats, and luggage. */
  @Prop({ type: Object, default: null })
  vehicle?: {
    model: { en: string; ar: string };
    className: { en: string; ar: string };
    seats: number;
    luggage: number;
    prices: { label: { en: string; ar: string }; variantSlug: string }[];
  } | null;
  /** Desert products: page section, card label, price basis, and chips. */
  @Prop({ type: Object, default: null })
  safari?: {
    section: string;
    label?: { en: string; ar: string };
    basis: { en: string; ar: string };
    tags: { en: string; ar: string }[];
  } | null;
  @Prop({ required: true })
  order: number;
  @Prop({ required: true })
  fromPriceMinor: number;
  @Prop({ default: 'AED' })
  currencyBase: string;
  @Prop({ default: false })
  freeCancellation: boolean;
  @Prop({ default: 'published' })
  status: string;
  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ categoryId: 1, status: 1 });
ProductSchema.index({ cityId: 1, status: 1 });
ProductSchema.index({ fromPriceMinor: 1 });

@Schema({ timestamps: true })
export class Variant {
  @Prop({ required: true, index: true })
  productId: string;
  @Prop({ required: true })
  slug: string;
  @Prop({ type: Object, required: true })
  name: { en: string; ar: string };
  @Prop({ required: true })
  kind: string;
  @Prop({ required: true })
  minPax: number;
  @Prop({ required: true })
  maxPax: number;
  @Prop({ required: true })
  allowChild: boolean;
  @Prop({ required: true })
  allowInfant: boolean;
  @Prop({ type: Object, required: true })
  ageRules: {
    adult: { min: number; max: number };
    child: { min: number; max: number };
    infant: { min: number; max: number };
  };
  @Prop({ type: [String], required: true })
  slots: string[];
  @Prop({ required: true })
  capacity: number;
  @Prop({ required: true })
  cutoffMinutes: number;
  @Prop({ type: [Object], required: true })
  priceRules: {
    paxType: string;
    amountMinor: number;
    validFrom?: string;
    validTo?: string;
    daysOfWeek?: number[];
    priority: number;
  }[];
  /** Off sale when false; rows from before this field are on sale. */
  @Prop()
  isActive?: boolean;
}
export const VariantSchema = SchemaFactory.createForClass(Variant);
VariantSchema.index({ productId: 1, slug: 1 }, { unique: true });

@Schema({ timestamps: true })
export class Addon {
  @Prop({ required: true, index: true })
  productId: string;
  @Prop({ required: true })
  slug: string;
  @Prop({ type: Object, required: true })
  name: { en: string; ar: string };
  @Prop({ required: true })
  priceMinor: number;
  @Prop({ required: true })
  perPax: boolean;
  @Prop({ required: true })
  maxQty: number;
  /** Off sale when false; rows from before this field are on sale. */
  @Prop()
  isActive?: boolean;
}
export const AddonSchema = SchemaFactory.createForClass(Addon);

@Schema({ timestamps: true })
export class Inventory {
  @Prop({ required: true })
  variantId: string;
  @Prop({ required: true })
  date: string;
  @Prop({ required: true })
  slot: string;
  @Prop({ required: true })
  capacity: number;
  @Prop({ default: 0 })
  booked: number;
  @Prop({ default: 0 })
  held: number;
  @Prop({ required: true })
  cutoffMinutes: number;
  @Prop({ default: false })
  blocked: boolean;
  /** Closed because the package no longer runs at this time; reopened if it does again. */
  @Prop()
  retired?: boolean;
  /** Seats or vehicles kept back for partners; not sold online. */
  @Prop({ default: 0 })
  partnerHold: number;
  /** Touched when the day is closed or opened, so a checkout in flight runs again and sees it. */
  @Prop()
  closureStamp?: Date;
  /** Staff chose this capacity: a package change leaves it. */
  @Prop()
  capacitySet?: boolean;
  /** Why the departure is closed. */
  @Prop()
  reason?: string;
  /** For drivers and the office; guests never see it. */
  @Prop()
  note?: string;
}
export const InventorySchema = SchemaFactory.createForClass(Inventory);
InventorySchema.index({ variantId: 1, date: 1, slot: 1 }, { unique: true });
/** Reads across every package of a day or a range: reports, and later the calendar. */
InventorySchema.index({ date: 1, variantId: 1 });

@Schema({ timestamps: true })
export class Hold {
  @Prop({ required: true })
  orderId: string;
  @Prop({ required: true })
  cartId: string;
  @Prop({ required: true })
  variantId: string;
  @Prop({ required: true })
  date: string;
  @Prop({ required: true })
  slot: string;
  @Prop({ required: true })
  qty: number;
  @Prop({ required: true })
  expiresAt: Date;
}
export const HoldSchema = SchemaFactory.createForClass(Hold);
HoldSchema.index({ expiresAt: 1 });
HoldSchema.index({ orderId: 1 });
/** The calendar reads a month's holds by package. */
HoldSchema.index({ variantId: 1, date: 1 });

@Schema({ timestamps: true })
export class Cart {
  @Prop()
  userId?: string;
  @Prop()
  guestToken?: string;
  @Prop({ default: 'AED' })
  currency: string;
  @Prop()
  promoCode?: string;
  @Prop({ type: [Object], default: [] })
  items: {
    id: string;
    productId: string;
    variantId: string;
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
    addons: { id: string; qty: number }[];
  }[];
}
export const CartSchema = SchemaFactory.createForClass(Cart);
CartSchema.index({ guestToken: 1 });
CartSchema.index({ userId: 1 });

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  reference: string;
  /** online: paid at checkout. pay_on_arrival: confirmed now, paid to the driver or guide. */
  @Prop({ default: 'online' })
  paymentMode: string;
  @Prop()
  userId?: string;
  @Prop({ required: true })
  email: string;
  @Prop({ required: true })
  cartId: string;
  @Prop({ type: [Object], required: true })
  items: Record<string, unknown>[];
  @Prop({ type: Object, required: true })
  contact: { name: string; email: string; phone: string };
  @Prop({ type: [Object], default: [] })
  travellers: { firstName: string; lastName: string; lead: boolean }[];
  @Prop({ default: '' })
  pickup: string;
  @Prop({ default: '' })
  requests: string;
  @Prop({ type: Object, required: true })
  totals: { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number };
  @Prop({ default: 'AED' })
  currency: string;
  @Prop({ required: true })
  status: string;
  /** Set while a cancel is refunding, so a second call cannot refund again. */
  @Prop()
  cancellingAt?: Date;
  /** A newer checkout from the same cart replaced this one: a payment for it is refunded. */
  @Prop()
  supersededAt?: Date;
  /** Set when the hold ran out unpaid: the order is `failed`, but no payment failed. */
  @Prop()
  holdExpiredAt?: Date;
  @Prop({ type: [String], default: [] })
  paymentIds: string[];
  @Prop()
  promoCode?: string;
  /** Whether this order has a use of its code reserved or spent, or gave it back. */
  @Prop({ type: String })
  promoUse?: 'held' | 'released';
  @Prop({ default: 'web' })
  source: string;
  @Prop({ type: [Object], default: [] })
  notes: { at: string; text: string; author: string }[];
  /** The earliest and latest trip day, YYYY-MM-DD. */
  @Prop()
  firstTripDate?: string;
  @Prop()
  lastTripDate?: string;
  /** HMAC of the email (ADR 11): every order of one customer has the same key. */
  @Prop()
  customerKey?: string;
  /** Money given back, in fils. Every refund path adds to it. */
  @Prop({ default: 0 })
  refundedMinor: number;
  /** Why staff cancelled it. */
  @Prop()
  cancelReason?: string;
  /** Written to by each refund reservation, so two of one order cannot both pass the cap. */
  @Prop()
  refundRevision?: number;
}
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ email: 1, reference: 1 });
// The admin's lists, filters, sorts and figures (plan, section 8).
OrderSchema.index({ createdAt: -1, _id: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ status: 1, lastTripDate: 1 });
OrderSchema.index({ firstTripDate: 1, _id: 1 });
OrderSchema.index({ 'items.productId': 1, createdAt: -1 });
OrderSchema.index({ 'totals.totalMinor': 1, _id: 1 });
OrderSchema.index({ customerKey: 1, createdAt: -1 });
OrderSchema.index({ 'contact.phone': 1 });
OrderSchema.index({ promoCode: 1, createdAt: -1 });

@Schema({ timestamps: true })
export class Payment {
  @Prop({ required: true, index: true })
  orderId: string;
  @Prop({ required: true })
  provider: string;
  @Prop({ required: true })
  providerRef: string;
  @Prop({ required: true })
  amountMinor: number;
  @Prop({ default: 'AED' })
  currency: string;
  @Prop({ required: true })
  status: string;
  @Prop({ type: [String], default: [] })
  rawEventIds: string[];
  /** Set before this payment's money is sent back as too late: from then on it cannot confirm. */
  @Prop()
  refundStartedAt?: Date;
  /** When the money arrived, written once. Payments that never collected have none. */
  @Prop()
  paidAt?: Date;
}
export const PaymentSchema = SchemaFactory.createForClass(Payment);
PaymentSchema.index({ providerRef: 1 });
PaymentSchema.index({ createdAt: -1, _id: -1 });
PaymentSchema.index({ status: 1, createdAt: -1 });
PaymentSchema.index({ paidAt: -1 });

@Schema({ timestamps: true })
export class Voucher {
  @Prop({ required: true })
  orderId: string;
  @Prop({ required: true })
  orderItemId: string;
  @Prop({ required: true, unique: true })
  code: string;
  @Prop({ required: true })
  qrData: string;
  @Prop({ default: '' })
  pdfPath: string;
}
export const VoucherSchema = SchemaFactory.createForClass(Voucher);
VoucherSchema.index({ orderId: 1 });

@Schema({ timestamps: true })
export class Promo {
  @Prop({ required: true, unique: true, uppercase: true })
  code: string;
  @Prop({ required: true })
  type: string;
  @Prop({ required: true })
  value: number;
  @Prop({ default: 0 })
  minSpendMinor: number;
  @Prop({ required: true })
  usageLimit: number;
  @Prop({ default: 0 })
  usedCount: number;
  @Prop()
  validFrom?: string;
  @Prop()
  validTo?: string;
  /** False pauses the code. Codes stored without it are on. */
  @Prop({ default: true })
  isActive: boolean;
  /** Tours it is for, by web name; empty means every tour. */
  @Prop({ type: [String], default: [] })
  productSlugs: string[];
  /** Null or absent: a guest may use it any number of times. */
  @Prop({ type: Number, default: null })
  perGuestLimit: number | null;
  @Prop({ default: false })
  isFirstBookingOnly: boolean;
  @Prop({ default: 1 })
  minPax: number;
}
export const PromoSchema = SchemaFactory.createForClass(Promo);

@Schema({ timestamps: true })
export class BlogPost {
  @Prop({ required: true, unique: true })
  slug: string;
  @Prop({ type: Object, required: true })
  title: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  excerpt: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  body: { en: string; ar: string };
  @Prop({ type: Object, required: true })
  category: { en: string; ar: string };
  @Prop({ required: true })
  publishedAt: string;
  @Prop({ type: [String], default: [] })
  relatedProductSlugs: string[];
}
export const BlogPostSchema = SchemaFactory.createForClass(BlogPost);

@Schema({ timestamps: true })
export class NewsletterSubscriber {
  @Prop({ required: true, unique: true, lowercase: true })
  email: string;
  @Prop({ default: 'en' })
  locale: string;
}
export const NewsletterSubscriberSchema = SchemaFactory.createForClass(NewsletterSubscriber);

@Schema({ timestamps: true })
export class ContactMessage {
  @Prop({ required: true })
  kind: string;
  @Prop({ required: true })
  name: string;
  @Prop({ required: true })
  email: string;
  @Prop({ default: '' })
  phone: string;
  @Prop({ required: true })
  message: string;
}
export const ContactMessageSchema = SchemaFactory.createForClass(ContactMessage);

@Schema({ timestamps: true })
export class PartnerApplication {
  @Prop({ required: true })
  companyName: string;
  @Prop({ required: true })
  licenceNo: string;
  @Prop({ required: true })
  email: string;
  @Prop({ required: true })
  phone: string;
  @Prop({ required: true })
  message: string;
  @Prop({ default: 'pending' })
  status: string;
  /** Set by a staff decision. */
  @Prop({ type: Date })
  decidedAt?: Date;
  @Prop({ type: String })
  decidedBy?: string;
  @Prop({ type: String })
  note?: string;
}
export const PartnerApplicationSchema = SchemaFactory.createForClass(PartnerApplication);
PartnerApplicationSchema.index({ status: 1, createdAt: -1 });
PartnerApplicationSchema.index({ createdAt: -1, _id: -1 });

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ required: true })
  actorId: string;
  @Prop({ required: true })
  action: string;
  @Prop({ required: true })
  entityType: string;
  @Prop({ required: true })
  entityId: string;
  @Prop({ type: Object })
  meta?: Record<string, unknown>;
}
export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.index({ createdAt: -1, _id: -1 });
// Each ends with _id, the tie-break every list sort carries.
AuditLogSchema.index({ entityType: 1, createdAt: -1, _id: -1 });
AuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1, _id: -1 });
AuditLogSchema.index({ actorId: 1, createdAt: -1, _id: -1 });

/**
 * Site-wide settings edited in the admin, stored as one document per key. `updatedAt` is the version
 * a business settings change is made on.
 */
@Schema({ timestamps: true })
export class SiteSetting {
  @Prop({ required: true, unique: true })
  key: string;
  @Prop({ type: Object, default: {} })
  data: Record<string, unknown>;
  /** The `site` document's business settings, apart from what the public reads. */
  @Prop({ type: Object })
  business?: Record<string, unknown>;
}
export const SiteSettingSchema = SchemaFactory.createForClass(SiteSetting);

/** Photos uploaded in the admin. Served from /v1/assets/:id. */
@Schema({ timestamps: true })
export class Asset {
  @Prop({ required: true })
  contentType: string;
  @Prop({ type: Buffer, required: true })
  data: Buffer;
  @Prop({ required: true })
  size: number;
  @Prop({ default: '' })
  name: string;
}
export const AssetSchema = SchemaFactory.createForClass(Asset);

/** The refund ledger (plan, section 5): one entry for each refund asked for. */
@Schema({ timestamps: true })
export class Refund {
  @Prop({ required: true })
  orderId: string;
  /** The payment the money goes back to: the provider counts refunds per payment. */
  @Prop({ required: true })
  paymentId: string;
  /** Made by whoever asks, so asking twice cannot move money twice. */
  @Prop({ required: true })
  idempotencyKey: string;
  @Prop({ required: true })
  amountMinor: number;
  @Prop({ required: true, enum: ['pending', 'succeeded', 'failed'] })
  status: string;
  @Prop({ default: '' })
  reason: string;
  /** The staff member, or "system". */
  @Prop({ required: true })
  actorId: string;
}
export const RefundSchema = SchemaFactory.createForClass(Refund);
RefundSchema.index({ idempotencyKey: 1 }, { unique: true });
RefundSchema.index({ orderId: 1, createdAt: -1 });
RefundSchema.index({ paymentId: 1 });
// The background settling of refunds left unanswered.
RefundSchema.index({ status: 1, updatedAt: 1 });
RefundSchema.index({ createdAt: -1, _id: -1 });

/**
 * A day staff closed or reopened (ADR 12): for one tour, or with `productId` null for every tour.
 * A tour's own record wins over the all-tours one.
 */
@Schema({ timestamps: true })
export class Closure {
  @Prop({ type: String, default: null })
  productId: string | null;
  @Prop({ required: true })
  date: string;
  @Prop({ required: true })
  isClosed: boolean;
  @Prop()
  reason?: string;
}
export const ClosureSchema = SchemaFactory.createForClass(Closure);
ClosureSchema.index({ date: 1, productId: 1 }, { unique: true });
