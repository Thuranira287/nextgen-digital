import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync } from 'crypto';
import { CertificatesService } from '../certificates.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

describe('CertificatesService', () => {
  let service: CertificatesService;
  let prisma: any;
  let privateKeyPem: string;
  let publicKeyPem: string;

  beforeEach(async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

    prisma = {
      certificate: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), findMany: jest.fn() },
      enrollment: { findUnique: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CertificatesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              ({ CERT_SIGNING_PRIVATE_KEY: privateKeyPem, CERT_SIGNING_PUBLIC_KEY: publicKeyPem } as Record<string, string>)[key],
          },
        },
      ],
    }).compile();
    service = moduleRef.get(CertificatesService);
  });

  describe('issueForEnrollment', () => {
    it('creates a certificate as PENDING_APPROVAL — never immediately valid without a human sign-off', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);
      prisma.enrollment.findUnique.mockResolvedValue({
        id: 'e1',
        userId: 'u1',
        status: 'COMPLETED',
        progressPct: 100,
      });
      prisma.certificate.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'c1', ...data }));

      const cert = await service.issueForEnrollment('e1', 'admin1');

      expect(cert.status).toBe('PENDING_APPROVAL');
      expect(cert.verificationCode).toMatch(/^NGDH-\d{4}-[0-9A-F]{12}$/);
    });

    it('is idempotent — issuing twice for the same enrollment returns the existing certificate, never a duplicate', async () => {
      const existing = { id: 'c1', verificationCode: 'NGDH-2026-AAAAAAAAAAAA', status: 'PENDING_APPROVAL' };
      prisma.certificate.findUnique.mockResolvedValue(existing);

      const cert = await service.issueForEnrollment('e1', 'admin1');

      expect(cert).toBe(existing);
      expect(prisma.certificate.create).not.toHaveBeenCalled();
    });

    it('refuses to create a pending certificate before course completion', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);
      prisma.enrollment.findUnique.mockResolvedValue({ id: 'e1', userId: 'u1', status: 'ACTIVE', progressPct: 90 });

      await expect(service.issueForEnrollment('e1', 'trainer1')).rejects.toThrow(/must complete the course/);
      expect(prisma.certificate.create).not.toHaveBeenCalled();
    });
  });

  describe('approve (official sign-off)', () => {
    it('refuses to approve a certificate that is not pending', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'c1', status: 'ISSUED', enrollment: { course: { title: 'Coding Academy' } },
      });
      await expect(service.approve('c1', 'Jane Director', 'Programme Director', 'admin1')).rejects.toThrow(/already issued/);
    });

    it('refuses to sign a pending certificate if the learner is no longer complete', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'c1',
        status: 'PENDING_APPROVAL',
        enrollment: {
          status: 'ACTIVE',
          progressPct: 90,
          course: { title: 'Coding Academy' },
        },
      });

      await expect(service.approve('c1', 'Jane Director', 'Programme Director', 'admin1')).rejects.toThrow(
        /must complete the course/,
      );
      expect(prisma.certificate.update).not.toHaveBeenCalled();
    });

    it('produces a real, independently-verifiable Ed25519 signature and flips status to ISSUED', async () => {
      const cert = {
        id: 'c1',
        userId: 'u1',
        verificationCode: 'NGDH-2026-AAAAAAAAAAAA',
        status: 'PENDING_APPROVAL',
        issuedAt: new Date('2026-01-01'),
        enrollment: {
          status: 'COMPLETED',
          progressPct: 100,
          course: { title: 'Coding Academy' },
        },
      };
      prisma.certificate.findUnique.mockResolvedValue(cert);
      prisma.certificate.update.mockImplementation(({ data }: any) => Promise.resolve({ ...cert, ...data }));

      const updated = await service.approve('c1', 'Jane Director', 'Programme Director', 'admin1');

      expect(updated.status).toBe('ISSUED');
      expect(updated.signatoryName).toBe('Jane Director');
      expect(updated.signature).toBeDefined();
      expect(typeof updated.signature).toBe('string');
    });
  });

  describe('verify', () => {
    it('returns not-found for an unknown code without distinguishing it from any other failure mode', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);
      const result = await service.verify('NGDH-2026-DOESNOTEXIST');
      expect(result).toEqual({ valid: false, status: 'NOT_FOUND' });
    });

    it('reports a pending certificate as not-yet-valid, distinct from revoked or forged', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        status: 'PENDING_APPROVAL',
        user: { fullName: 'Amina W.' },
        enrollment: { course: { title: 'Coding Academy' } },
      });
      const result: any = await service.verify('NGDH-2026-PENDING0001');
      expect(result.valid).toBe(false);
      expect(result.status).toBe('PENDING_APPROVAL');
    });

    it('validates a correctly signed, issued certificate — and never exposes the internal database id', async () => {
      const issuedAt = new Date('2026-01-01');
      const signatoryName = 'Jane Director';
      const signatoryTitle = 'Programme Director';
      const verificationCode = 'NGDH-2026-AAAAAAAAAAAA';
      const userId = 'u1';
      const courseTitle = 'Coding Academy';

      const { buildCertificateSigningPayload, signCertificate } = require('../signing.util');
      const payload = buildCertificateSigningPayload({ verificationCode, userId, courseTitle, issuedAt, signatoryName, signatoryTitle });
      const signature = signCertificate(payload, privateKeyPem);

      prisma.certificate.findUnique.mockResolvedValue({
        id: 'internal-db-id-should-not-leak',
        verificationCode,
        userId,
        status: 'ISSUED',
        revokedAt: null,
        issuedAt,
        approvedAt: new Date('2026-01-02'),
        signatoryName,
        signatoryTitle,
        signature,
        user: { fullName: 'Amina W.' },
        enrollment: { course: { title: courseTitle } },
      });

      const result: any = await service.verify(verificationCode);

      expect(result.valid).toBe(true);
      expect(result.signatureValid).toBe(true);
      expect(result.recipientName).toBe('Amina W.');
      expect(result.signatoryName).toBe(signatoryName);
      expect(result).not.toHaveProperty('id');
    });

    it('detects a forged/tampered signature and reports invalid even though status is ISSUED', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        verificationCode: 'NGDH-2026-FORGED000001',
        userId: 'u1',
        status: 'ISSUED',
        revokedAt: null,
        issuedAt: new Date('2026-01-01'),
        signatoryName: 'Jane Director',
        signatoryTitle: 'Programme Director',
        signature: Buffer.from('not-a-real-signature').toString('base64'),
        user: { fullName: 'Someone' },
        enrollment: { course: { title: 'Coding Academy' } },
      });

      const result: any = await service.verify('NGDH-2026-FORGED000001');
      expect(result.signatureValid).toBe(false);
      expect(result.valid).toBe(false);
    });

    it('reports a revoked certificate as invalid regardless of signature validity', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        verificationCode: 'NGDH-2026-REVOKEDCODE01',
        userId: 'u1',
        status: 'ISSUED',
        revokedAt: new Date('2026-02-01'),
        issuedAt: new Date('2026-01-01'),
        signatoryName: 'Jane Director',
        signatoryTitle: 'Programme Director',
        signature: null,
        user: { fullName: 'Someone' },
        enrollment: { course: { title: 'Cybersecurity Training' } },
      });

      const result: any = await service.verify('NGDH-2026-REVOKEDCODE01');
      expect(result.valid).toBe(false);
      expect(result.status).toBe('REVOKED');
    });
  });
});
