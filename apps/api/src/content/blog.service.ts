import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { escapeRegex } from '../catalog/catalog.filters';
import { BlogPost, ContactMessage, NewsletterSubscriber, PartnerApplication } from '../schemas';

@Injectable()
export class BlogService {
  constructor(
    @InjectModel(BlogPost.name) private readonly posts: Model<BlogPost>,
    @InjectModel(NewsletterSubscriber.name)
    private readonly subscribers: Model<NewsletterSubscriber>,
    @InjectModel(ContactMessage.name) private readonly messages: Model<ContactMessage>,
    @InjectModel(PartnerApplication.name) private readonly partners: Model<PartnerApplication>,
  ) {}

  list() {
    return this.posts.find().sort({ publishedAt: -1 }).lean();
  }

  bySlug(slug: string) {
    return this.posts.findOne({ slug }).lean();
  }

  async search(q: string) {
    const pattern = escapeRegex(q);
    const posts = await this.posts
      .find({
        $or: [
          { 'title.en': { $regex: pattern, $options: 'i' } },
          { 'title.ar': { $regex: pattern, $options: 'i' } },
        ],
      })
      .limit(5)
      .lean();
    return posts.map((post) => ({ slug: post.slug, title: post.title }));
  }

  async subscribe(email: string, locale: string) {
    await this.subscribers.updateOne(
      { email: email.toLowerCase() },
      { $set: { locale } },
      { upsert: true },
    );
    return { ok: true };
  }

  async contact(input: {
    kind: string;
    name: string;
    email: string;
    phone?: string;
    message: string;
  }) {
    await this.messages.create({
      ...input,
      email: input.email.toLowerCase(),
      phone: input.phone ?? '',
    });
    return { ok: true };
  }

  async applyPartner(input: {
    companyName: string;
    licenceNo: string;
    email: string;
    phone: string;
    message: string;
  }) {
    await this.partners.create({ ...input, email: input.email.toLowerCase(), status: 'pending' });
    return { ok: true, status: 'pending' };
  }
}
