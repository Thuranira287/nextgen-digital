import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CertificatesService {
  constructor(private prisma: PrismaService, private audit: AuditService, private config: ConfigService) {}

  /** Idempotent: if a certificate already exists for this enrollment, returns it rather than duplicating. */
  async issueForEnrollment(enrollmentId: string, actingUserId: string) {
    const existing = await this.prisma.certificate.findUnique({ where: { enrollmentId } });
    if (existing) return existing;

    const enrollment = await this.prisma.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!enrollment) throw new NotFoundException('Enrollment not found');

    const code = this.generateVerificationCode();
    const certificate = await this.prisma.certificate.create({
      data: {
        verificationCode: code,
        userId: enrollment.userId,
        enrollmentId,
      },
    });

    await this.audit.record({
      userId: actingUserId,
      action: 'certificate.issued',
      entityType: 'Certificate',
      entityId: certificate.id,
      metadata: { forUserId: enrollment.userId },
    });

    return certificate;
  }

  async myCertificates(userId: string) {
    return this.prisma.certificate.findMany({
      where: { userId },
      include: { enrollment: { include: { course: true } } },
      orderBy: { issuedAt: 'desc' },
    });
  }

  /**
   * Public verification — deliberately returns only non-sensitive summary
   * data (recipient name, course, issue date, validity) keyed off the
   * unguessable verification code, never the internal database id. Rate
   * limited at the controller to slow down code-enumeration attempts.
   */
  async verify(code: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { verificationCode: code },
      include: { user: { select: { fullName: true } }, enrollment: { include: { course: true } } },
    });

    if (!certificate) {
      return { valid: false as const };
    }

    return {
      valid: !certificate.revokedAt,
      recipientName: certificate.user.fullName,
      courseTitle: certificate.enrollment.course.title,
      issuedAt: certificate.issuedAt,
      revokedAt: certificate.revokedAt,
    };
  }

  async qrCodeDataUrl(code: string) {
    const baseUrl = this.config.get('PUBLIC_VERIFY_URL') ?? 'https://nextgendigitalhub.org/verify';
    return QRCode.toDataURL(`${baseUrl}?code=${code}`);
  }

  async revoke(certificateId: string, reason: string, actingUserId: string) {
    const certificate = await this.prisma.certificate.update({
      where: { id: certificateId },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    await this.audit.record({
      userId: actingUserId,
      action: 'certificate.revoked',
      entityType: 'Certificate',
      entityId: certificateId,
      metadata: { reason },
    });
    return certificate;
  }

  /** Cryptographically random, non-sequential — guarantees certificate codes can't be guessed or enumerated. */
  private generateVerificationCode(): string {
    const year = new Date().getFullYear();
    const random = randomBytes(6).toString('hex').toUpperCase(); // 12 hex chars ≈ 48 bits of entropy
    return `NGDH-${year}-${random}`;
  }
}
