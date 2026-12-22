import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EMAIL_PROVIDER } from '../email/email.module';
import { EmailProviderStrategy } from '../email/email-provider.interface';

@Injectable()
export class NewsletterService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private config: ConfigService,
    @Inject(EMAIL_PROVIDER) private emailProvider: EmailProviderStrategy,
  ) {}

  private get siteUrl(): string {
    return (this.config.get<string>('SITE_URL') ?? 'https://nextgendigitalhub.netlify.app').replace(/\/$/, '');
  }

  async subscribe(email: string) {
    const normalized = email.toLowerCase();
    // Upsert keeps this idempotent — resubscribing just clears unsubscribedAt,
    // and never reveals via a different response whether the email already existed.
    await this.prisma.newsletterSubscriber.upsert({
      where: { email: normalized },
      update: { unsubscribedAt: null },
      create: { email: normalized },
    });
    await this.audit.record({ action: 'newsletter.subscribed', metadata: { email: normalized } });
    return { subscribed: true };
  }

  async unsubscribe(email: string) {
    const normalized = email.toLowerCase();
    await this.prisma.newsletterSubscriber.updateMany({
      where: { email: normalized },
      data: { unsubscribedAt: new Date() },
    });
    await this.audit.record({ action: 'newsletter.unsubscribed', metadata: { email: normalized } });
    return { unsubscribed: true };
  }

  async list() {
    return this.prisma.newsletterSubscriber.findMany({
      where: { unsubscribedAt: null },
      orderBy: { subscribedAt: 'desc' },
    });
  }

  /**
   * Builds the digest HTML from the newest published blog posts (both
   * NGDH-authored and synced from aitechblogs.netlify.app) that haven't
   * appeared in a previous digest. Returns null if there's nothing new —
   * callers should skip sending rather than mail an empty digest.
   */
  async buildDigest(limit = 8): Promise<{ html: string; postIds: string[] } | null> {
    const lastDigest = await this.prisma.newsletterDigest.findFirst({ orderBy: { sentAt: 'desc' } });
    const posts = await this.prisma.blogPost.findMany({
      where: {
        isPublished: true,
        ...(lastDigest ? { publishedAt: { gt: lastDigest.sentAt } } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });

    if (!posts.length) return null;

    const siteUrl = this.siteUrl;
    const items = posts
      .map((p: any) => {
        const url = p.source === 'EXTERNAL' && p.externalUrl ? p.externalUrl : `${siteUrl}/post.html?slug=${encodeURIComponent(p.slug)}`;
        const sourceLabel = p.source === 'EXTERNAL' ? ` · ${p.externalSourceName}` : '';
        return `
          <tr><td style="padding:16px 0;border-bottom:1px solid #e5e7eb;">
            <a href="${url}" style="font-size:17px;font-weight:600;color:#0a1a3c;text-decoration:none;">${this.escapeHtml(p.title)}</a>
            <div style="font-size:12px;color:#7b869e;margin:4px 0 8px;text-transform:uppercase;letter-spacing:.04em;">${this.escapeHtml(p.category || 'Article')}${sourceLabel}</div>
            <p style="font-size:14px;color:#45506b;margin:0;">${this.escapeHtml(p.excerpt)}</p>
          </td></tr>`;
      })
      .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
        <div style="background:#0a1a3c;padding:24px;text-align:center;">
          <span style="color:#f0ab00;font-size:20px;font-weight:700;">NextGen Digital Hub</span>
        </div>
        <div style="padding:24px;">
          <h1 style="font-size:20px;color:#0a1a3c;">Latest from the blog</h1>
          <table style="width:100%;border-collapse:collapse;">${items}</table>
          <p style="font-size:12px;color:#7b869e;margin-top:24px;">
            You're receiving this because you subscribed to NextGen Digital Hub updates.
            <a href="${siteUrl}/unsubscribe.html">Unsubscribe</a>.
          </p>
        </div>
      </div>`;

    return { html, postIds: posts.map((p: any) => p.id) };
  }

  /** Sends the digest to every active subscriber and records the send for the next digest's "what's new" window. */
  async sendDigestToAllSubscribers() {
    const digest = await this.buildDigest();
    if (!digest) return { sent: false as const, reason: 'No new posts since the last digest.' };

    const subscribers = await this.prisma.newsletterSubscriber.findMany({ where: { unsubscribedAt: null } });
    let sentCount = 0;
    for (const sub of subscribers) {
      try {
        await this.emailProvider.send({ to: sub.email, subject: 'New from NextGen Digital Hub', html: digest.html });
        sentCount++;
      } catch {
        // One failed delivery shouldn't abort the whole run — continue to the rest.
      }
    }

    await this.prisma.newsletterDigest.create({
      data: { postCount: digest.postIds.length, recipientCount: sentCount, postIdsJson: digest.postIds },
    });
    await this.audit.record({ action: 'newsletter.digest.sent', metadata: { recipientCount: sentCount, postCount: digest.postIds.length } });

    return { sent: true as const, recipientCount: sentCount, postCount: digest.postIds.length };
  }

  // Every Monday at 08:00 server time.
  @Cron('0 8 * * 1')
  async scheduledDigest() {
    await this.sendDigestToAllSubscribers();
  }

  private escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
  }
}
