import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import {
  discountFor,
  evaluateCancellation,
  extractVatMinor,
  formatMoney,
  HOLD_MINUTES,
  inventoryUnits,
  quotePrice,
  remainingSeats,
  slotStart,
  type Availability,
  type CancellationPolicy,
  type PriceRule,
  type QuoteResult,
} from '@safeadventures/shared';
import { Queue, Worker } from 'bullmq';
import { randomUUID } from 'crypto';
import IORedis from 'ioredis';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { MailService } from '../notifications/mail.service';
import {
  Addon,
  Cart,
  Hold,
  Inventory,
  Order,
  Payment,
  Product,
  Promo,
  Variant,
  Voucher,
} from '../schemas';
import { CheckoutDto, SelectionDto } from './dto';
import { bookingReference, voucherCode } from './reference';
import Stripe from 'stripe';

interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  date: string;
  slot: string;
  pax: { adult: number; child: number; infant: number };
  addons: { id: string; qty: number }[];
}

interface StoredItem extends CartItem {
  title: { en: string; ar: string };
  variantName: { en: string; ar: string };
  productSlug: string;
  categorySlug: string;
  imageKey: string;
  seatQty: number;
  lineTotalMinor: number;
  confirmationType: string;
  cancellation: CancellationPolicy & { summary: { en: string; ar: string } };
  start: string;
}

interface PricedItem {
  item: CartItem;
  quote: QuoteResult;
  availability: Availability;
  product: (Product & { _id: unknown }) | null;
  variant: (Variant & { _id: unknown }) | null;
  start: Date | null;
}

@Injectable()
export class BookingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BookingService.name);
  private timer?: NodeJS.Timeout;
  private worker?: Worker;
  private queue?: Queue;
  private redis?: IORedis;
  private sweeping = false;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    @InjectModel(Cart.name) private readonly carts: Model<Cart>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Addon.name) private readonly addons: Model<Addon>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Hold.name) private readonly holds: Model<Hold>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Voucher.name) private readonly vouchers: Model<Voucher>,
    @InjectModel(Promo.name) private readonly promos: Model<Promo>,
  ) {}

  async onModuleInit() {
    if (this.config.get<string>('NODE_ENV') === 'test') return;
    if (this.config.get<string>('REDIS_ENABLED') === 'true') {
      try {
        this.redis = new IORedis(this.config.get<string>('REDIS_URL') ?? '', {
          maxRetriesPerRequest: null,
        });
        this.queue = new Queue('holds', { connection: this.redis });
        await this.queue.add('sweep', {}, { repeat: { every: 15000 }, jobId: 'sweep-holds' });
        this.worker = new Worker('holds', async () => this.sweepOnce(), { connection: this.redis });
        this.logger.log('Hold sweeper queued on Redis');
        return;
      } catch (error) {
        this.logger.warn(
          `Redis unavailable, using in-process hold sweeper. ${error instanceof Error ? error.message : ''}`,
        );
      }
    }
    this.timer = setInterval(() => void this.sweepOnce(), 15000);
    this.logger.log('Hold sweeper running in-process');
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.worker?.close();
    await this.queue?.close();
    await this.redis?.quit();
  }

  async quote(selection: SelectionDto) {
    const priced = await this.priceSelection(selection, null);
    return { quote: priced.quote, availability: priced.availability };
  }

  async getCart(userId?: string, guestToken?: string) {
    const cart = await this.findCart(userId, guestToken, false);
    if (!cart)
      return { id: null, currency: 'AED', promoCode: null, items: [], totals: this.emptyTotals() };
    return this.presentCart(cart);
  }

  async addItem(userId: string | undefined, guestToken: string, selection: SelectionDto) {
    const priced = await this.priceSelection(selection, null);
    if (!priced.quote.ok || !priced.availability.bookable) {
      throw new ConflictException({
        message: 'UNAVAILABLE',
        errors: priced.quote.errors,
        availability: priced.availability,
      });
    }
    const cart = await this.findCart(userId, guestToken, true);
    if (!cart) throw new BadRequestException('CART');
    if (cart.items.length >= 10) throw new BadRequestException('CART_FULL');
    cart.items.push({ id: randomUUID(), ...selection });
    cart.markModified('items');
    await cart.save();
    return this.presentCart(cart);
  }

  async updateItem(
    userId: string | undefined,
    guestToken: string,
    itemId: string,
    selection: SelectionDto,
  ) {
    const cart = await this.requireCart(userId, guestToken);
    const priced = await this.priceSelection(selection, null);
    if (!priced.quote.ok || !priced.availability.bookable) {
      throw new ConflictException({
        message: 'UNAVAILABLE',
        errors: priced.quote.errors,
        availability: priced.availability,
      });
    }
    const index = cart.items.findIndex((item) => item.id === itemId);
    if (index < 0) throw new NotFoundException('Item not found');
    cart.items[index] = { id: itemId, ...selection };
    cart.markModified('items');
    await cart.save();
    return this.presentCart(cart);
  }

  async removeItem(userId: string | undefined, guestToken: string, itemId: string) {
    const cart = await this.requireCart(userId, guestToken);
    cart.items = cart.items.filter((item) => item.id !== itemId);
    cart.markModified('items');
    await cart.save();
    return this.presentCart(cart);
  }

  async setPromo(userId: string | undefined, guestToken: string, code: string) {
    const promo = await this.promos.findOne({ code: code.toUpperCase() }).lean();
    if (!promo) throw new BadRequestException('PROMO_INVALID');
    const today = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if ((promo.validFrom && today < promo.validFrom) || (promo.validTo && today > promo.validTo)) {
      throw new BadRequestException('PROMO_INVALID');
    }
    const cart = await this.requireCart(userId, guestToken);
    cart.promoCode = promo.code;
    await cart.save();
    return this.presentCart(cart);
  }

  async clearPromo(userId: string | undefined, guestToken: string) {
    const cart = await this.requireCart(userId, guestToken);
    cart.promoCode = undefined;
    await cart.save();
    return this.presentCart(cart);
  }

  async mergeGuestCart(userId: string, guestToken?: string) {
    if (!guestToken) return;
    const guest = await this.carts.findOne({ guestToken, userId: { $exists: false } });
    if (!guest) return;
    const mine = await this.carts.findOne({ userId });
    if (!mine) {
      guest.userId = userId;
      guest.guestToken = undefined;
      await guest.save();
      return;
    }
    mine.items.push(...guest.items);
    mine.markModified('items');
    await mine.save();
    await guest.deleteOne();
  }

  async checkout(userId: string | undefined, guestToken: string | undefined, dto: CheckoutDto) {
    const cart = await this.requireCart(userId, guestToken);
    if (cart.items.length === 0) throw new BadRequestException('CART_EMPTY');
    const promo = cart.promoCode
      ? await this.promos.findOne({ code: cart.promoCode }).lean()
      : null;
    const priced = await Promise.all(cart.items.map((item) => this.priceSelection(item, null)));
    if (
      priced.some(
        (row) =>
          !row.quote.ok || !row.availability.bookable || !row.product || !row.variant || !row.start,
      )
    ) {
      throw new ConflictException({
        message: 'UNAVAILABLE',
        items: priced.map((row) => ({ errors: row.quote.errors, availability: row.availability })),
      });
    }
    const subtotalMinor = priced.reduce((sum, row) => sum + row.quote.subtotalMinor, 0);
    const discountMinor = discountFor(
      subtotalMinor,
      promo
        ? {
            type: promo.type as 'percent' | 'fixed',
            value: promo.value,
            minSpendMinor: promo.minSpendMinor,
          }
        : null,
    );
    const totalMinor = subtotalMinor - discountMinor;
    const taxMinor = extractVatMinor(totalMinor);
    const provider = this.providerName();
    const orderId = new Types.ObjectId();
    const paymentId = new Types.ObjectId();
    const reference = bookingReference();
    const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
    const stored: StoredItem[] = priced.map((row) => ({
      id: row.item.id,
      productId: row.item.productId,
      variantId: row.item.variantId,
      date: row.item.date,
      slot: row.item.slot,
      pax: row.item.pax,
      addons: row.item.addons,
      title: row.product!.title,
      variantName: row.variant!.name,
      productSlug: row.product!.slug,
      categorySlug: row.product!.categorySlug,
      imageKey: row.product!.imageKey,
      seatQty: inventoryUnits(row.variant!.kind as 'shared' | 'private' | 'vip', row.item.pax),
      lineTotalMinor: row.quote.subtotalMinor,
      confirmationType: row.product!.confirmationType,
      cancellation: row.product!.cancellation as StoredItem['cancellation'],
      start: row.start!.toISOString(),
    }));

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const pending = await this.orders
          .find({ cartId: String(cart._id), status: 'pending_payment' })
          .session(session);
        for (const previous of pending) {
          await this.releaseOrder(String(previous._id), session);
          previous.status = 'failed';
          await previous.save({ session });
        }
        for (const row of stored) {
          const active = await this.activeQty(row.variantId, row.date, row.slot, session);
          await this.inventory.updateOne(
            { variantId: row.variantId, date: row.date, slot: row.slot },
            { $set: { held: active } },
            { session },
          );
          const updated = await this.inventory.findOneAndUpdate(
            {
              variantId: row.variantId,
              date: row.date,
              slot: row.slot,
              blocked: false,
              $expr: {
                $gte: [{ $subtract: ['$capacity', { $add: ['$booked', '$held'] }] }, row.seatQty],
              },
            },
            { $inc: { held: row.seatQty } },
            { session, new: true },
          );
          if (!updated) throw new ConflictException('SOLD_OUT');
          await this.holds.create(
            [
              {
                orderId: String(orderId),
                cartId: String(cart._id),
                variantId: row.variantId,
                date: row.date,
                slot: row.slot,
                qty: row.seatQty,
                expiresAt,
              },
            ],
            { session },
          );
        }
        await this.orders.create(
          [
            {
              _id: orderId,
              reference,
              userId,
              email: dto.contact.email.toLowerCase(),
              cartId: String(cart._id),
              items: stored,
              contact: { ...dto.contact, email: dto.contact.email.toLowerCase() },
              travellers: [
                { ...dto.lead, lead: true },
                ...dto.otherTravellers.map((traveller) => ({ ...traveller, lead: false })),
              ],
              pickup: dto.pickup ?? '',
              requests: dto.requests ?? '',
              totals: { subtotalMinor, discountMinor, taxMinor, totalMinor },
              currency: 'AED',
              status: 'pending_payment',
              paymentMode: provider === 'pay_on_arrival' ? 'pay_on_arrival' : 'online',
              paymentIds: [String(paymentId)],
              promoCode: promo?.code,
              source: 'web',
              notes: [],
            },
          ],
          { session },
        );
        await this.payments.create(
          [
            {
              _id: paymentId,
              orderId: String(orderId),
              provider,
              providerRef:
                provider === 'stripe'
                  ? `pending_${paymentId.toString()}`
                  : `${provider}_${paymentId.toString()}`,
              amountMinor: totalMinor,
              currency: 'AED',
              status: 'requires_action',
              rawEventIds: [],
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    let checkoutUrl: string | null = null;
    if (provider === 'stripe') {
      try {
        // Stripe's hosted payment page: card details never touch this site.
        const stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY') ?? '');
        const web = (this.config.get<string>('WEB_ORIGIN') ?? '').replace(/\/+$/, '');
        const locale = dto.locale ?? 'en';
        const email = dto.contact.email.toLowerCase();
        const session = await stripe.checkout.sessions.create({
          mode: 'payment',
          customer_email: email,
          locale: locale === 'ar' ? 'auto' : 'en',
          client_reference_id: reference,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: 'aed',
                unit_amount: totalMinor,
                product_data: { name: `safeAdventures booking ${reference}` },
              },
            },
          ],
          metadata: { orderId: String(orderId), reference },
          payment_intent_data: { metadata: { orderId: String(orderId), reference } },
          expires_at: Math.floor(expiresAt.getTime() / 1000) + 30 * 60,
          success_url: `${web}/${locale}/orders/${reference}?email=${encodeURIComponent(email)}`,
          cancel_url: `${web}/${locale}/cart`,
        });
        await this.payments.updateOne({ _id: paymentId }, { $set: { providerRef: session.id } });
        checkoutUrl = session.url;
      } catch (error) {
        await this.failOrder(String(orderId));
        this.logger.error(error instanceof Error ? error.message : 'Stripe error');
        throw new BadRequestException('PAYMENT_PROVIDER');
      }
    }

    return {
      orderId: String(orderId),
      reference,
      expiresAt: expiresAt.toISOString(),
      totals: { subtotalMinor, discountMinor, taxMinor, totalMinor, currency: 'AED' as const },
      payment: { id: String(paymentId), provider, checkoutUrl },
      status:
        provider === 'pay_on_arrival'
          ? await this.confirmPayOnArrival(String(paymentId))
          : 'pending_payment',
    };
  }

  /** Reserve now, pay on the day: the booking is confirmed and the payment is marked due. */
  private async confirmPayOnArrival(paymentId: string) {
    await this.finalize(paymentId, `pay_on_arrival_${paymentId}`, `poa-${paymentId}`, 'due');
    const payment = await this.payments.findById(paymentId).lean();
    const order = payment ? await this.orders.findById(payment.orderId).lean() : null;
    return order?.status ?? 'pending_payment';
  }

  /** Which payment methods checkout uses, so the page can explain it before the guest pays. */
  paymentMode(): { provider: 'stripe' | 'pay_on_arrival' | 'dev' } {
    return { provider: this.providerName() };
  }

  async confirmDev(paymentId: string) {
    if (this.config.get<string>('NODE_ENV') === 'production') throw new NotFoundException();
    const payment = await this.payments.findById(paymentId).lean();
    if (!payment || payment.provider !== 'dev') throw new NotFoundException();
    await this.finalize(String(payment._id), payment.providerRef, `dev-${paymentId}`);
    const order = await this.orders.findById(payment.orderId).lean();
    return { reference: order?.reference, email: order?.email, status: order?.status };
  }

  async webhook(provider: string, raw: Buffer | undefined, signature: string | undefined) {
    if (provider !== 'stripe') throw new BadRequestException('UNKNOWN_PROVIDER');
    const key = this.config.get<string>('STRIPE_SECRET_KEY') ?? '';
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET') ?? '';
    if (!key || !secret || !raw || !signature) throw new BadRequestException('SIGNATURE');
    const stripe = new Stripe(key);
    const event = stripe.webhooks.constructEvent(raw, signature, secret);
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await this.payments.findOne({ providerRef: session.id }).lean();
      if (payment && session.payment_status === 'paid') {
        // Keep the payment intent id: refunds are made against it.
        const intent =
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : (session.payment_intent?.id ?? session.id);
        await this.finalize(String(payment._id), intent, event.id);
      }
    }
    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object as Stripe.PaymentIntent;
      await this.finalizeByRef(intent.id, event.id);
    }
    return { received: true };
  }

  async lookup(email: string, reference: string) {
    const order = await this.orders.findOne({ email: email.toLowerCase(), reference }).lean();
    if (!order) throw new NotFoundException('Booking not found');
    const vouchers = await this.vouchers.find({ orderId: String(order._id) }).lean();
    return this.presentOrder(
      order,
      vouchers.map((voucher) => ({ code: voucher.code, qrData: voucher.qrData })),
    );
  }

  async myOrders(userId: string) {
    const orders = await this.orders.find({ userId }).sort({ createdAt: -1 }).lean();
    return Promise.all(orders.map(async (order) => this.presentOrder(order, [])));
  }

  async cancel(orderId: string, actor: { userId?: string; email?: string; admin?: boolean }) {
    const order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundException();
    const owns =
      actor.admin ||
      (actor.userId && order.userId === actor.userId) ||
      (actor.email && order.email === actor.email.toLowerCase());
    if (!owns) throw new ForbiddenException();
    if (order.status === 'cancelled' || order.status === 'refunded')
      return this.presentOrder(order.toObject(), []);
    if (order.status === 'pending_payment' || order.status === 'failed') {
      await this.failOrder(String(order._id), 'cancelled');
      const fresh = await this.orders.findById(orderId).lean();
      return this.presentOrder(fresh!, []);
    }
    const items = order.items as unknown as StoredItem[];
    if (!actor.admin) {
      for (const item of items) {
        const decision = evaluateCancellation(
          item.cancellation,
          new Date(item.start),
          new Date(),
          item.lineTotalMinor,
        );
        if (!decision.allowed) throw new ConflictException(decision.reason);
      }
    }
    // Pay-on-the-day bookings have taken no money, so there is nothing to refund.
    const unpaid = order.paymentMode === 'pay_on_arrival';
    const refundMinor = unpaid
      ? 0
      : actor.admin
        ? order.totals.totalMinor
        : Math.min(
            order.totals.totalMinor,
            items.reduce(
              (sum, item) =>
                sum +
                evaluateCancellation(
                  item.cancellation,
                  new Date(item.start),
                  new Date(),
                  item.lineTotalMinor,
                ).refundMinor,
              0,
            ),
          );
    if (unpaid)
      await this.payments.updateMany(
        { orderId: String(order._id), status: 'due' },
        { $set: { status: 'cancelled' } },
      );
    else await this.refundPayment(String(order._id), refundMinor);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        for (const item of items) {
          await this.inventory.updateOne(
            {
              variantId: item.variantId,
              date: item.date,
              slot: item.slot,
              booked: { $gte: item.seatQty },
            },
            { $inc: { booked: -item.seatQty } },
            { session },
          );
        }
        order.status = refundMinor > 0 ? 'refunded' : 'cancelled';
        order.notes.push({
          at: new Date().toISOString(),
          text: `Refund ${refundMinor}`,
          author: actor.userId ?? 'guest',
        });
        order.markModified('notes');
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }
    return { status: order.status, refundMinor };
  }

  async voucherPdf(code: string, email: string, reference: string) {
    const voucher = await this.vouchers.findOne({ code }).lean();
    if (!voucher) throw new NotFoundException();
    const order = await this.orders
      .findOne({ _id: voucher.orderId, email: email.toLowerCase(), reference })
      .lean();
    if (!order) throw new NotFoundException();
    const item = (order.items as unknown as StoredItem[]).find(
      (row) => row.id === voucher.orderItemId,
    );
    return this.mail.voucherPdf({
      reference: order.reference,
      code: voucher.code,
      title: item?.title.en ?? 'safeAdventures',
      when: item ? `${item.date} ${item.slot} GST` : '',
      guests: item
        ? `${item.pax.adult} adults, ${item.pax.child} children, ${item.pax.infant} infants`
        : '',
      qrData: voucher.qrData,
    });
  }

  private providerName(): 'stripe' | 'pay_on_arrival' | 'dev' {
    const configured = this.config.get<string>('PAYMENT_PROVIDER') ?? 'auto';
    const production = this.config.get<string>('NODE_ENV') === 'production';
    if (configured === 'telr') throw new BadRequestException('TELR_NOT_LIVE');
    if (configured === 'pay_on_arrival') return 'pay_on_arrival';
    // The test adapter never runs in production: it would confirm bookings without payment.
    if (configured === 'dev') return production ? 'pay_on_arrival' : 'dev';
    if (configured === 'stripe' || this.config.get<string>('STRIPE_SECRET_KEY')) return 'stripe';
    return production ? 'pay_on_arrival' : 'dev';
  }

  private async finalizeByRef(providerRef: string, eventId: string) {
    const payment = await this.payments.findOne({ providerRef }).lean();
    if (!payment) return;
    await this.finalize(String(payment._id), providerRef, eventId);
  }

  private async finalize(
    paymentId: string,
    providerRef: string,
    eventId: string,
    paymentStatus: 'paid' | 'due' = 'paid',
  ) {
    const existing = await this.payments.findById(paymentId).lean();
    if (!existing || existing.status === 'paid' || existing.rawEventIds.includes(eventId)) return;
    const order = await this.orders.findById(existing.orderId);
    if (!order) return;
    const items = order.items as unknown as StoredItem[];
    const session = await this.connection.startSession();
    let created = false;
    try {
      await session.withTransaction(async () => {
        const updated = await this.payments.findOneAndUpdate(
          { _id: paymentId, status: { $ne: 'paid' }, rawEventIds: { $ne: eventId } },
          { $set: { status: paymentStatus, providerRef }, $addToSet: { rawEventIds: eventId } },
          { session, new: true },
        );
        if (!updated) return;
        const holds = await this.holds.find({ orderId: String(order._id) }).session(session);
        for (const hold of holds) {
          await this.inventory.updateOne(
            { variantId: hold.variantId, date: hold.date, slot: hold.slot },
            { $inc: { held: -hold.qty, booked: hold.qty } },
            { session },
          );
          await this.holds.deleteOne({ _id: hold._id }).session(session);
        }
        order.status = items.every((item) => item.confirmationType === 'instant')
          ? 'confirmed'
          : 'paid';
        await order.save({ session });
        if (order.promoCode) {
          await this.promos.updateOne(
            { code: order.promoCode, $expr: { $lt: ['$usedCount', '$usageLimit'] } },
            { $inc: { usedCount: 1 } },
            { session },
          );
        }
        const already = await this.vouchers
          .countDocuments({ orderId: String(order._id) })
          .session(session);
        if (already === 0) {
          await this.vouchers.create(
            items.map((item) => {
              const code = voucherCode();
              return {
                orderId: String(order._id),
                orderItemId: item.id,
                code,
                qrData: `SAV|${order.reference}|${code}`,
                pdfPath: '',
              };
            }),
            { session },
          );
        }
        created = true;
      });
    } finally {
      await session.endSession();
    }
    if (!created) return;
    await this.carts.updateOne({ _id: order.cartId }, { $set: { items: [] } });
    const vouchers = await this.vouchers.find({ orderId: String(order._id) }).lean();
    await this.mail.sendBooking({
      to: order.email,
      name: order.contact.name,
      reference: order.reference,
      total:
        paymentStatus === 'due'
          ? `Total to pay on the day ${formatMoney(order.totals.totalMinor, 'AED', 'en')} (cash or card)`
          : `Total paid ${formatMoney(order.totals.totalMinor, 'AED', 'en')}`,
      lines: [
        ...items.map((item) => `${item.title.en} · ${item.date} ${item.slot}`),
        ...vouchers.map((voucher) => `Voucher ${voucher.code}`),
      ],
      heading:
        order.status === 'confirmed'
          ? 'You are booked.'
          : 'Payment received. Awaiting confirmation.',
      preview: `safeAdventures ${order.reference}`,
    });
  }

  private async failOrder(orderId: string, status = 'failed') {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.releaseOrder(orderId, session);
        await this.orders.updateOne({ _id: orderId }, { $set: { status } }, { session });
        await this.payments.updateOne(
          { orderId, status: { $ne: 'paid' } },
          { $set: { status: 'failed' } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
  }

  private async releaseOrder(orderId: string, session: ClientSession) {
    const holds = await this.holds.find({ orderId }).session(session);
    for (const hold of holds) {
      await this.inventory.updateOne(
        { variantId: hold.variantId, date: hold.date, slot: hold.slot },
        { $inc: { held: -hold.qty } },
        { session },
      );
      await this.holds.deleteOne({ _id: hold._id }).session(session);
    }
  }

  private async refundPayment(orderId: string, amountMinor: number) {
    const payment = await this.payments.findOne({ orderId, status: 'paid' });
    if (!payment || amountMinor <= 0) return;
    if (payment.provider === 'stripe' && payment.providerRef.startsWith('pi_')) {
      const stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY') ?? '');
      await stripe.refunds.create({ payment_intent: payment.providerRef, amount: amountMinor });
    }
    payment.status = amountMinor < payment.amountMinor ? 'partially_refunded' : 'refunded';
    await payment.save();
  }

  private async sweepOnce() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      for (;;) {
        const hold = await this.holds.findOneAndDelete({ expiresAt: { $lte: new Date() } });
        if (!hold) break;
        await this.inventory.updateOne(
          { variantId: hold.variantId, date: hold.date, slot: hold.slot },
          { $inc: { held: -hold.qty } },
        );
        const stillHeld = await this.holds.countDocuments({ orderId: hold.orderId });
        if (stillHeld === 0) {
          await this.orders.updateOne(
            { _id: hold.orderId, status: 'pending_payment' },
            { $set: { status: 'failed' } },
          );
          await this.payments.updateOne(
            { orderId: hold.orderId, status: 'requires_action' },
            { $set: { status: 'failed' } },
          );
        }
      }
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Sweep failed');
    } finally {
      this.sweeping = false;
    }
  }

  private async activeQty(variantId: string, date: string, slot: string, session?: ClientSession) {
    const query = this.holds.find({ variantId, date, slot, expiresAt: { $gt: new Date() } });
    if (session) query.session(session);
    const rows = await query.lean();
    return rows.reduce((sum, row) => sum + row.qty, 0);
  }

  private async priceSelection(
    selection: CartItem | SelectionDto,
    promo: Promo | null,
  ): Promise<PricedItem> {
    const item: CartItem = { id: 'id' in selection ? selection.id : 'quote', ...selection };
    const unavailable: Availability = { remaining: 0, bookable: false, reason: 'SOLD_OUT' };
    const empty = quotePrice({
      date: selection.date,
      pax: selection.pax,
      addons: [],
      kind: 'shared',
      minPax: 1,
      maxPax: 99,
      allowChild: true,
      allowInfant: true,
      rules: [],
      addonsCatalog: [],
      promo: null,
    });
    const product = await this.products.findById(selection.productId).lean();
    const variant = await this.variants.findById(selection.variantId).lean();
    if (
      !product ||
      !variant ||
      variant.productId !== String(product._id) ||
      product.status !== 'published'
    ) {
      return {
        item,
        quote: { ...empty, ok: false, errors: ['NO_PRICE'] },
        availability: unavailable,
        product: null,
        variant: null,
        start: null,
      };
    }
    const addons = await this.addons.find({ productId: String(product._id) }).lean();
    const quote = quotePrice({
      date: selection.date,
      pax: selection.pax,
      addons: selection.addons,
      kind: variant.kind as 'shared' | 'private' | 'vip',
      minPax: variant.minPax,
      maxPax: variant.maxPax,
      allowChild: variant.allowChild,
      allowInfant: variant.allowInfant,
      rules: variant.priceRules as PriceRule[],
      addonsCatalog: addons.map((addon) => ({
        id: String(addon._id),
        priceMinor: addon.priceMinor,
        perPax: addon.perPax,
        maxQty: addon.maxQty,
      })),
      promo: promo
        ? {
            type: promo.type as 'percent' | 'fixed',
            value: promo.value,
            minSpendMinor: promo.minSpendMinor,
          }
        : null,
    });
    const start = slotStart(selection.date, selection.slot);
    const slot = variant.slots.includes(selection.slot)
      ? await this.inventory
          .findOne({ variantId: String(variant._id), date: selection.date, slot: selection.slot })
          .lean()
      : null;
    if (!start || !slot) {
      return { item, quote, availability: unavailable, product, variant, start };
    }
    const availability = remainingSeats(
      {
        capacity: slot.capacity,
        booked: slot.booked,
        activeHolds: await this.activeQty(String(variant._id), selection.date, selection.slot),
        blocked: slot.blocked,
        cutoffMinutes: slot.cutoffMinutes,
        start,
      },
      new Date(),
      inventoryUnits(variant.kind as 'shared' | 'private' | 'vip', selection.pax),
    );
    return { item, quote, availability, product, variant, start };
  }

  private async presentCart(cart: Cart & { _id: unknown; items: CartItem[] }) {
    const promo = cart.promoCode
      ? await this.promos.findOne({ code: cart.promoCode }).lean()
      : null;
    const priced = await Promise.all(cart.items.map((item) => this.priceSelection(item, null)));
    const bookable = priced.filter((row) => row.quote.ok && row.availability.bookable);
    const subtotalMinor = bookable.reduce((sum, row) => sum + row.quote.subtotalMinor, 0);
    const discountMinor = discountFor(
      subtotalMinor,
      promo
        ? {
            type: promo.type as 'percent' | 'fixed',
            value: promo.value,
            minSpendMinor: promo.minSpendMinor,
          }
        : null,
    );
    const totalMinor = Math.max(0, subtotalMinor - discountMinor);
    return {
      id: String(cart._id),
      currency: 'AED' as const,
      promoCode: cart.promoCode ?? null,
      items: priced.map((row) => ({
        ...row.item,
        title: row.product?.title ?? null,
        variantName: row.variant?.name ?? null,
        productSlug: row.product?.slug ?? null,
        categorySlug: row.product?.categorySlug ?? null,
        imageKey: row.product?.imageKey ?? null,
        quote: row.quote,
        availability: row.availability,
      })),
      totals: {
        subtotalMinor,
        discountMinor,
        taxMinor: extractVatMinor(totalMinor),
        totalMinor,
        currency: 'AED' as const,
      },
    };
  }

  private presentOrder(
    order: {
      _id: unknown;
      reference: string;
      email: string;
      status: string;
      items: unknown[];
      totals: Order['totals'];
      contact: Order['contact'];
      travellers: Order['travellers'];
      pickup: string;
      requests: string;
      currency: string;
      paymentMode?: string;
    },
    vouchers: { code: string; qrData: string }[],
  ) {
    return {
      id: String(order._id),
      reference: order.reference,
      email: order.email,
      status: order.status,
      items: order.items,
      totals: order.totals,
      contact: order.contact,
      travellers: order.travellers,
      pickup: order.pickup,
      requests: order.requests,
      currency: order.currency,
      paymentMode: order.paymentMode ?? 'online',
      vouchers,
    };
  }

  private emptyTotals() {
    return {
      subtotalMinor: 0,
      discountMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
      currency: 'AED' as const,
    };
  }

  private async findCart(userId?: string, guestToken?: string, create = false) {
    if (userId) {
      const existing = await this.carts.findOne({ userId });
      if (existing || !create) return existing;
      return this.carts.create({ userId, currency: 'AED', items: [] });
    }
    if (!guestToken) return null;
    const existing = await this.carts.findOne({ guestToken });
    if (existing || !create) return existing;
    return this.carts.create({ guestToken, currency: 'AED', items: [] });
  }

  private async requireCart(userId?: string, guestToken?: string) {
    const cart = await this.findCart(userId, guestToken, true);
    if (!cart) throw new BadRequestException('CART');
    return cart;
  }
}
