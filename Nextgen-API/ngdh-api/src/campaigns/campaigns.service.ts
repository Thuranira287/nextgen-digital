import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EMAIL_PROVIDER } from '../email/email.module';
import { EmailProviderStrategy } from '../email/email-provider.interface';
import { CreateCampaignDto, UpdateCampaignDto } from './dto/campaign.dto';
import { sanitizeEmailHtml } from './sanitize.util';
import { Role } from '@prisma/client';

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private config: ConfigService,
    @Inject(EMAIL_PROVIDER) private email: EmailProviderStrategy,
  ) {}

  private get siteUrl(): string {
    return (this.config.get<string>('SITE_URL') ?? 'https://nextgendigitalhub.org').replace(/\/$/, '');
  }

  private assertAudienceFields(d: { audience?: string | null; audienceRole?: Role | null; audienceCourseId?: string | null }) {
    if (d.audience === 'ROLE' && !d.audienceRole) throw new BadRequestException('Choose which role to send to');
    if (d.audience === 'COURSE_ENROLLEES' && !d.audienceCourseId) throw new BadRequestException('Choose which course to send to');
  }

  list() {
    return this.prisma.emailCampaign.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async get(id: string) {
    const campaign = await this.prisma.emailCampaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async create(dto: CreateCampaignDto, actingUserId: string) {
    this.assertAudienceFields(dto);
    const campaign = await this.prisma.emailCampaign.create({
      data: { ...dto, bodyHtml: sanitizeEmailHtml(dto.bodyHtml), createdByUserId: actingUserId },
    });
    await this.audit.record({ userId: actingUserId, action: 'campaign.created', entityType: 'EmailCampaign', entityId: campaign.id });
    return campaign;
  }

  async update(id: string, dto: UpdateCampaignDto, actingUserId: string) {
    const existing = await this.get(id);
    if (existing.status !== 'DRAFT') throw new ConflictException('Only a draft campaign can be edited');
    const merged = { ...existing, ...dto };
    this.assertAudienceFields(merged);
    const campaign = await this.prisma.emailCampaign.update({
      where: { id },
      data: { ...dto, ...(dto.bodyHtml ? { bodyHtml: sanitizeEmailHtml(dto.bodyHtml) } : {}) },
    });
    await this.audit.record({ userId: actingUserId, action: 'campaign.updated', entityType: 'EmailCampaign', entityId: id });
    return campaign;
  }

  async resolveRecipients(campaign: { audience: string; audienceRole?: Role | null; audienceCourseId?: string | null }): Promise<string[]> {
    let emails: string[] = [];
    if (campaign.audience === 'NEWSLETTER_SUBSCRIBERS') {
      const rows = await this.prisma.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, select: { email: true } });
      emails = rows.map((r: any) => r.email);
    } else if (campaign.audience === 'ROLE') {
      const rows = await this.prisma.user.findMany({
        where: { role: campaign.audienceRole ?? undefined, isActive: true, NOT: { email: { endsWith: '@anonymized.invalid' } } },
        select: { email: true },
      });
      emails = rows.map((r: any) => r.email);
    } else if (campaign.audience === 'COURSE_ENROLLEES') {
      const rows = await this.prisma.enrollment.findMany({
        where: { courseId: campaign.audienceCourseId ?? undefined, status: { in: ['ACTIVE', 'COMPLETED'] }, user: { isActive: true } },
        select: { user: { select: { email: true } } },
      });
      emails = rows.map((r: any) => r.user.email);
    }
    return Array.from(new Set(emails.map((e) => e.toLowerCase())));
  }

  /** Wraps the authored body in the branded shell. Newsletter audiences get a per-recipient unsubscribe link. */
  renderEmail(campaign: { subject: string; bodyHtml: string; audience: string }, recipient?: string): string {
    const unsubscribe =
      campaign.audience === 'NEWSLETTER_SUBSCRIBERS'
        ? `<p style="font-size:12px;color:#7b869e;margin-top:24px;">You're receiving this because you subscribed at nextgendigitalhub.org. <a href="${this.siteUrl}/unsubscribe.html${recipient ? `?email=${encodeURIComponent(recipient)}` : ''}">Unsubscribe</a>.</p>`
        : `<p style="font-size:12px;color:#7b869e;margin-top:24px;">You're receiving this message as part of your NextGen Digital Hub account.</p>`;
    return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#0a1a3c;padding:24px;text-align:center;"><span style="color:#f0ab00;font-size:20px;font-weight:700;">NextGen Digital Hub</span></div>
      <div style="padding:24px;font-size:15px;line-height:1.6;color:#0b1730;">${sanitizeEmailHtml(campaign.bodyHtml)}${unsubscribe}</div>
    </div>`;
  }

  async preview(id: string) {
    const campaign = await this.get(id);
    const recipients = await this.resolveRecipients(campaign);
    return { subject: campaign.subject, html: this.renderEmail(campaign), recipientCount: recipients.length };
  }

  async sendTest(id: string, toEmail: string, actingUserId: string) {
    const campaign = await this.get(id);
    await this.email.send({ to: toEmail, subject: `[TEST] ${campaign.subject}`, html: this.renderEmail(campaign, toEmail) });
    await this.audit.record({ userId: actingUserId, action: 'campaign.test_sent', entityType: 'EmailCampaign', entityId: id });
    return { sent: true };
  }

  /**
   * Sends to the resolved audience. The DRAFT -> SENDING transition is a
   * single conditional update, so two admins clicking "Send" at once (or a
   * retried request) cannot both pass: only one wins the claim, the other
   * gets a conflict. One failed delivery never aborts the run; counts are
   * recorded, and the campaign is FAILED only if nothing was delivered.
   */
  async send(id: string, actingUserId: string) {
    const claimed = await this.prisma.emailCampaign.updateMany({ where: { id, status: 'DRAFT' }, data: { status: 'SENDING' } });
    if (claimed.count === 0) {
      await this.get(id); // 404 if it doesn't exist
      throw new ConflictException('This campaign has already been sent or is being sent');
    }

    const campaign = await this.get(id);
    let recipients: string[];
    try {
      recipients = await this.resolveRecipients(campaign);
    } catch (err) {
      await this.prisma.emailCampaign.update({ where: { id }, data: { status: 'DRAFT' } });
      throw err;
    }
    if (recipients.length === 0) {
      await this.prisma.emailCampaign.update({ where: { id }, data: { status: 'DRAFT' } });
      throw new BadRequestException('This audience has no recipients');
    }

    let sent = 0;
    let failed = 0;
    for (const to of recipients) {
      try {
        await this.email.send({ to, subject: campaign.subject, html: this.renderEmail(campaign, to) });
        sent++;
      } catch (err) {
        failed++;
        this.logger.warn(`Campaign ${id}: delivery to ${to} failed: ${(err as Error).message}`);
      }
    }

    const updated = await this.prisma.emailCampaign.update({
      where: { id },
      data: { status: sent === 0 ? 'FAILED' : 'SENT', recipientCount: recipients.length, sentCount: sent, failedCount: failed, sentAt: new Date() },
    });
    await this.audit.record({ userId: actingUserId, action: 'campaign.sent', entityType: 'EmailCampaign', entityId: id, metadata: { recipients: recipients.length, sent, failed } });
    return updated;
  }
}
