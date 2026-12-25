import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { brandHex } from '@safeadventures/shared';
import { renderBookingEmail } from '@safeadventures/emails';
import { mkdir, writeFile } from 'fs/promises';
import { createTransport } from 'nodemailer';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { join } from 'path';

export interface VoucherPdfInput {
  reference: string;
  code: string;
  title: string;
  when: string;
  guests: string;
  qrData: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  /** False when the mail server could not take it and it was only written to the outbox. */
  async sendBooking(input: {
    to: string;
    name: string;
    reference: string;
    total: string;
    lines: string[];
    heading: string;
    preview: string;
    /** Left out for a booking confirmation, which explains the voucher. */
    footer?: string;
  }): Promise<boolean> {
    const html = await renderBookingEmail({
      ...input,
      footer:
        input.footer ??
        'Show the QR voucher at the meeting point. A safety briefing is part of every departure.',
    });
    const transporter = createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port: this.config.get<number>('SMTP_PORT'),
      secure: false,
    });
    try {
      await transporter.sendMail({
        from: this.config.get<string>('EMAIL_FROM'),
        to: input.to,
        subject: input.preview,
        html,
      });
      return true;
    } catch (error) {
      const dir = join(process.cwd(), 'storage', 'outbox');
      await mkdir(dir, { recursive: true });
      const file = join(dir, `${input.reference}.html`);
      await writeFile(file, html, 'utf8');
      this.logger.warn(
        `SMTP unavailable. Wrote ${file}. ${error instanceof Error ? error.message : ''}`,
      );
      return false;
    }
  }

  async voucherPdf(input: VoucherPdfInput): Promise<Buffer> {
    const qr = await QRCode.toBuffer(input.qrData, { width: 180, margin: 1 });
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve) =>
      doc.on('end', () => resolve(Buffer.concat(chunks))),
    );
    doc.fillColor(brandHex.goldDark).fontSize(22).text('safeAdventures');
    doc.moveDown(0.4);
    doc.fillColor(brandHex.ink).fontSize(18).text('Booking voucher');
    doc.moveDown(0.6);
    doc.fontSize(12).text(`Reference  ${input.reference}`);
    doc.text(`Voucher    ${input.code}`);
    doc.moveDown(0.4);
    doc.text(input.title);
    doc.text(input.when);
    doc.text(input.guests);
    doc.moveDown(0.6);
    doc.image(qr, { width: 140 });
    doc.moveDown(0.6);
    doc
      .fillColor(brandHex.slate)
      .fontSize(11)
      .text(
        'Show this QR code at the meeting point. A safety briefing is part of every departure. Times are Gulf Standard Time.',
      );
    doc.end();
    return done;
  }
}
