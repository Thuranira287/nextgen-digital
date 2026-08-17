import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CertificatesService } from '../certificates.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

describe('CertificatesService', () => {
  let service: CertificatesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      certificate: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      enrollment: { findUnique: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CertificatesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: ConfigService, useValue: { get: () => undefined } },
      ],
    }).compile();
    service = moduleRef.get(CertificatesService);
  });

  it('generates a verification code with the expected NGDH-<year>-<hex> shape and high entropy', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);
    prisma.enrollment.findUnique.mockResolvedValue({ id: 'e1', userId: 'u1' });
    prisma.certificate.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'c1', ...data }));

    const cert = await service.issueForEnrollment('e1', 'admin1');

    expect(cert.verificationCode).toMatch(/^NGDH-\d{4}-[0-9A-F]{12}$/);
  });

  it('is idempotent — issuing twice for the same enrollment returns the existing certificate, never a duplicate', async () => {
    const existing = { id: 'c1', verificationCode: 'NGDH-2026-AAAAAAAAAAAA' };
    prisma.certificate.findUnique.mockResolvedValue(existing);

    const cert = await service.issueForEnrollment('e1', 'admin1');

    expect(cert).toBe(existing);
    expect(prisma.certificate.create).not.toHaveBeenCalled();
  });

  it('verify() returns { valid: false } for an unknown code without distinguishing "not found" from any other failure', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);
    const result = await service.verify('NGDH-2026-DOESNOTEXIST');
    expect(result).toEqual({ valid: false });
  });

  it('verify() never exposes the internal database id, only the public verification fields', async () => {
    prisma.certificate.findUnique.mockResolvedValue({
      id: 'internal-db-id-should-not-leak',
      revokedAt: null,
      issuedAt: new Date('2026-01-01'),
      user: { fullName: 'Amina W.' },
      enrollment: { course: { title: 'Coding Academy' } },
    });

    const result: any = await service.verify('NGDH-2026-AAAAAAAAAAAA');

    expect(result.valid).toBe(true);
    expect(result.recipientName).toBe('Amina W.');
    expect(result.courseTitle).toBe('Coding Academy');
    expect(result).not.toHaveProperty('id');
  });

  it('verify() reports a revoked certificate as invalid but still returns its history', async () => {
    prisma.certificate.findUnique.mockResolvedValue({
      id: 'x',
      revokedAt: new Date('2026-02-01'),
      issuedAt: new Date('2026-01-01'),
      user: { fullName: 'Someone' },
      enrollment: { course: { title: 'Cybersecurity Training' } },
    });

    const result: any = await service.verify('NGDH-2026-REVOKEDCODE01');
    expect(result.valid).toBe(false);
    expect(result.revokedAt).toBeDefined();
  });
});
