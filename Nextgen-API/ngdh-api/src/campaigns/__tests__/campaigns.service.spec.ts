import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CampaignsService } from '../campaigns.service';
import { sanitizeEmailHtml } from '../sanitize.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { EMAIL_PROVIDER } from '../../email/email.module';

describe('sanitizeEmailHtml', () => {
  it('removes script/iframe/style blocks, inline handlers and javascript: URLs but keeps normal formatting', () => {
    const dirty =
      '<p onclick="steal()">Hi</p><script>alert(1)</script><iframe src="x"></iframe><style>p{}</style>' +
      '<a href="javascript:alert(1)">bad</a><a href="https://ok.example">good</a><h2>Title</h2>';
    const clean = sanitizeEmailHtml(dirty);
    expect(clean).not.toMatch(/script|iframe|<style|onclick|javascript:/i);
    expect(clean).toContain('<h2>Title</h2>');
    expect(clean).toContain('href="https://ok.example"');
  });
});

describe('CampaignsService', () => {
  let service: CampaignsService;
  let prisma: any;
  let email: { send: jest.Mock };

  const draft = { id: 'c1', name: 'n', subject: 'Hello', bodyHtml: '<p>Body text here</p>', audience: 'NEWSLETTER_SUBSCRIBERS', status: 'DRAFT' };

  beforeEach(async () => {
    prisma = {
      emailCampaign: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
      newsletterSubscriber: { findMany: jest.fn() },
      user: { findMany: jest.fn() },
      enrollment: { findMany: jest.fn() },
    };
    email = { send: jest.fn().mockResolvedValue(undefined) };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CampaignsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: ConfigService, useValue: { get: () => undefined } },
        { provide: EMAIL_PROVIDER, useValue: email },
      ],
    }).compile();
    service = moduleRef.get(CampaignsService);
  });

  describe('create / update', () => {
    it('requires a role when the audience is ROLE, and a course when it is COURSE_ENROLLEES', async () => {
      const base = { name: 'n', subject: 'Subject', bodyHtml: '<p>Body text here</p>' };
      await expect(service.create({ ...base, audience: 'ROLE' as any }, 'a1')).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.create({ ...base, audience: 'COURSE_ENROLLEES' as any }, 'a1')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('sanitizes the body before it is ever stored', async () => {
      prisma.emailCampaign.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'c1', ...data }));
      await service.create({ name: 'n', subject: 'Subject', bodyHtml: '<p>Hi</p><script>x()</script>', audience: 'NEWSLETTER_SUBSCRIBERS' as any }, 'a1');
      expect(prisma.emailCampaign.create.mock.calls[0][0].data.bodyHtml).not.toMatch(/script/i);
    });

    it('refuses to edit a campaign that has already been sent', async () => {
      prisma.emailCampaign.findUnique.mockResolvedValue({ ...draft, status: 'SENT' });
      await expect(service.update('c1', { subject: 'New subject' }, 'a1')).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('resolveRecipients', () => {
    it('de-duplicates and lower-cases addresses', async () => {
      prisma.newsletterSubscriber.findMany.mockResolvedValue([{ email: 'A@x.com' }, { email: 'a@x.com' }, { email: 'b@x.com' }]);
      expect(await service.resolveRecipients(draft)).toEqual(['a@x.com', 'b@x.com']);
    });

    it('only targets active, non-anonymized users for a role audience', async () => {
      prisma.user.findMany.mockResolvedValue([{ email: 't@x.com' }]);
      await service.resolveRecipients({ audience: 'ROLE', audienceRole: 'TRAINER' });
      const where = prisma.user.findMany.mock.calls[0][0].where;
      expect(where.isActive).toBe(true);
      expect(where.NOT.email.endsWith).toBe('@anonymized.invalid');
    });

    it('targets only active/completed enrollments of active users for a course audience', async () => {
      prisma.enrollment.findMany.mockResolvedValue([{ user: { email: 's@x.com' } }]);
      expect(await service.resolveRecipients({ audience: 'COURSE_ENROLLEES', audienceCourseId: 'course1' })).toEqual(['s@x.com']);
      const where = prisma.enrollment.findMany.mock.calls[0][0].where;
      expect(where.status.in).toEqual(['ACTIVE', 'COMPLETED']);
      expect(where.user.isActive).toBe(true);
    });
  });

  describe('renderEmail', () => {
    it('adds a per-recipient unsubscribe link for newsletter audiences only', () => {
      const news = service.renderEmail(draft, 'a@x.com');
      expect(news).toContain('unsubscribe.html?email=a%40x.com');
      const roleHtml = service.renderEmail({ ...draft, audience: 'ROLE' }, 'a@x.com');
      expect(roleHtml).not.toContain('unsubscribe.html');
    });
  });

  describe('send', () => {
    beforeEach(() => {
      prisma.emailCampaign.findUnique.mockResolvedValue(draft);
      prisma.emailCampaign.update.mockImplementation(({ data }: any) => Promise.resolve({ ...draft, ...data }));
    });

    it('cannot be sent twice: a lost claim returns a conflict and sends nothing', async () => {
      prisma.emailCampaign.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.send('c1', 'a1')).rejects.toBeInstanceOf(ConflictException);
      expect(email.send).not.toHaveBeenCalled();
    });

    it('returns 404 rather than a conflict for a campaign that does not exist', async () => {
      prisma.emailCampaign.updateMany.mockResolvedValue({ count: 0 });
      prisma.emailCampaign.findUnique.mockResolvedValue(null);
      await expect(service.send('nope', 'a1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('puts the campaign back to DRAFT and sends nothing when the audience is empty', async () => {
      prisma.emailCampaign.updateMany.mockResolvedValue({ count: 1 });
      prisma.newsletterSubscriber.findMany.mockResolvedValue([]);
      await expect(service.send('c1', 'a1')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.emailCampaign.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { status: 'DRAFT' } });
      expect(email.send).not.toHaveBeenCalled();
    });

    it('keeps going after a single failed delivery and records accurate counts', async () => {
      prisma.emailCampaign.updateMany.mockResolvedValue({ count: 1 });
      prisma.newsletterSubscriber.findMany.mockResolvedValue([{ email: 'a@x.com' }, { email: 'bad@x.com' }, { email: 'c@x.com' }]);
      email.send.mockImplementation(({ to }: any) => (to === 'bad@x.com' ? Promise.reject(new Error('mailbox full')) : Promise.resolve()));

      const result = await service.send('c1', 'a1');

      expect(email.send).toHaveBeenCalledTimes(3);
      expect(result).toMatchObject({ status: 'SENT', recipientCount: 3, sentCount: 2, failedCount: 1 });
    });

    it('marks the campaign FAILED when not a single delivery succeeded', async () => {
      prisma.emailCampaign.updateMany.mockResolvedValue({ count: 1 });
      prisma.newsletterSubscriber.findMany.mockResolvedValue([{ email: 'a@x.com' }]);
      email.send.mockRejectedValue(new Error('smtp down'));
      const result = await service.send('c1', 'a1');
      expect(result).toMatchObject({ status: 'FAILED', sentCount: 0, failedCount: 1 });
    });
  });
});
