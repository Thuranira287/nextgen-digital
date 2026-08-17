import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class NewsletterService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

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
}
