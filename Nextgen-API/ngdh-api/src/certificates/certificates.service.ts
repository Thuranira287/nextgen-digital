import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '@nestjs/config';
import { buildCertificateSigningPayload, signCertificate, verifyCertificateSignature } from './signing.util';

@Injectable()
export class CertificatesService {
  constructor(private prisma: PrismaService, private audit: AuditService, private config: ConfigService) {}

  /** Idempotent: if a certificate already exists for this enrollment, returns it rather than duplicating. */
  async issueForEnrollment(enrollmentId: string, actingUserId: string) {
    const existing = await this.prisma.certificate.findUnique({ where: { enrollmentId } });
    if (existing) return existing;

    const enrollment = await this.prisma.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.status !== 'COMPLETED' || enrollment.progressPct < 100) {
      throw new BadRequestException('The learner must complete the course before a certificate can be requested');
    }

    const code = this.generateVerificationCode();
    // A certificate is created in PENDING_APPROVAL — it exists and is
    // trackable, but is NOT verifiable as a valid, official certificate
    // until an authorized official (Administrator/Super Admin) reviews and
    // digitally signs it. This mirrors how a real institution issues
    // certificates: automatic completion tracking, but a human signs off.
    const certificate = await this.prisma.certificate.create({
      data: {
        verificationCode: code,
        userId: enrollment.userId,
        enrollmentId,
        status: 'PENDING_APPROVAL',
      },
    });

    await this.audit.record({
      userId: actingUserId,
      action: 'certificate.created_pending_approval',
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

  /** Queue of certificates awaiting an official's sign-off. */
  async listPendingApproval() {
    return this.prisma.certificate.findMany({
      where: { status: 'PENDING_APPROVAL' },
      include: {
        user: { select: { fullName: true, email: true } },
        enrollment: { include: { course: true } },
      },
      orderBy: { issuedAt: 'asc' },
    });
  }

  /**
   * The official sign-off step. Only callable by an Administrator or Super
   * Admin (enforced via @Roles at the controller). Produces a real Ed25519
   * signature over the certificate's canonical fields — from this point,
   * the certificate is independently verifiable: tampering with any signed
   * field in the database, or forging a certificate without the private
   * key, is cryptographically detectable, not just access-controlled.
   */
  async approve(certificateId: string, signatoryName: string, signatoryTitle: string, actingUserId: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id: certificateId },
      include: { enrollment: { include: { course: true } } },
    });
    if (!certificate) throw new NotFoundException('Certificate not found');
    if (certificate.status !== 'PENDING_APPROVAL') {
      throw new BadRequestException(`Certificate is already ${certificate.status.toLowerCase()}`);
    }
    if (certificate.enrollment.status !== 'COMPLETED' || certificate.enrollment.progressPct < 100) {
      throw new BadRequestException('The learner must complete the course before a certificate can be signed');
    }

    const privateKey = this.config.get<string>('CERT_SIGNING_PRIVATE_KEY');
    if (!privateKey) {
      throw new BadRequestException(
        'Certificate signing is not configured — set CERT_SIGNING_PRIVATE_KEY (run scripts/generate-signing-keys.ts to create one).',
      );
    }

    const payload = buildCertificateSigningPayload({
      verificationCode: certificate.verificationCode,
      userId: certificate.userId,
      courseTitle: certificate.enrollment.course.title,
      issuedAt: certificate.issuedAt,
      signatoryName,
      signatoryTitle,
    });
    const signature = signCertificate(payload, privateKey.replace(/\\n/g, '\n'));

    const updated = await this.prisma.certificate.update({
      where: { id: certificateId },
      data: {
        status: 'ISSUED',
        approvedAt: new Date(),
        approvedByUserId: actingUserId,
        signatoryName,
        signatoryTitle,
        signature,
        signatureAlgorithm: 'Ed25519',
      },
    });

    await this.audit.record({
      userId: actingUserId,
      action: 'certificate.approved_and_signed',
      entityType: 'Certificate',
      entityId: certificateId,
      metadata: { signatoryName, signatoryTitle },
    });

    return updated;
  }

  /**
   * Public verification — deliberately returns only non-sensitive summary
   * data (recipient name, course, issue date, validity) keyed off the
   * unguessable verification code, never the internal database id. Rate
   * limited at the controller to slow down code-enumeration attempts.
   * Independently re-verifies the Ed25519 signature on every call — this
   * isn't just "is revokedAt null", it's "does the cryptographic signature
   * still match the stored fields", so silent DB tampering is caught too.
   */
  async verify(code: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { verificationCode: code },
      include: { user: { select: { fullName: true } }, enrollment: { include: { course: true } } },
    });

    if (!certificate) {
      return { valid: false as const, status: 'NOT_FOUND' as const };
    }

    if (certificate.status === 'PENDING_APPROVAL') {
      return {
        valid: false as const,
        status: 'PENDING_APPROVAL' as const,
        recipientName: certificate.user.fullName,
        courseTitle: certificate.enrollment.course.title,
      };
    }

    let signatureValid = false;
    const publicKey = this.config.get<string>('CERT_SIGNING_PUBLIC_KEY');
    if (certificate.signature && publicKey && certificate.signatoryName && certificate.signatoryTitle) {
      const payload = buildCertificateSigningPayload({
        verificationCode: certificate.verificationCode,
        userId: certificate.userId,
        courseTitle: certificate.enrollment.course.title,
        issuedAt: certificate.issuedAt,
        signatoryName: certificate.signatoryName,
        signatoryTitle: certificate.signatoryTitle,
      });
      signatureValid = verifyCertificateSignature(payload, certificate.signature, publicKey.replace(/\\n/g, '\n'));
    }

    return {
      valid: certificate.status === 'ISSUED' && !certificate.revokedAt && signatureValid,
      status: certificate.revokedAt ? ('REVOKED' as const) : (certificate.status as 'ISSUED'),
      signatureValid,
      recipientName: certificate.user.fullName,
      courseTitle: certificate.enrollment.course.title,
      issuedAt: certificate.issuedAt,
      approvedAt: certificate.approvedAt,
      signatoryName: certificate.signatoryName,
      signatoryTitle: certificate.signatoryTitle,
      revokedAt: certificate.revokedAt,
    };
  }

  async qrCodeDataUrl(code: string) {
    const baseUrl = this.config.get('PUBLIC_VERIFY_URL') ?? 'https://nextgendigitalhub.org/verify';
    return QRCode.toDataURL(`${baseUrl}?code=${code}`);
  }

  /** Public signing key, so third parties can verify a certificate's signature independently of this API. */
  getSigningPublicKey() {
    const publicKey = this.config.get<string>('CERT_SIGNING_PUBLIC_KEY');
    return { algorithm: 'Ed25519', publicKeyPem: publicKey ? publicKey.replace(/\\n/g, '\n') : null };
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

