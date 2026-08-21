import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const DEFAULTS: Record<string, unknown> = {
  maintenanceMode: false,
  registrationsOpen: true,
  donationsEnabled: true,
  featureFlags: { blogSync: true, newsletterDigest: true },
};

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.prisma.systemSetting.findMany();
    const stored = Object.fromEntries(rows.map((r: any) => [r.key, r.value]));
    return { ...DEFAULTS, ...stored };
  }

  async get(key: string): Promise<unknown> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key } });
    return row ? row.value : DEFAULTS[key];
  }

  async set(key: string, value: unknown, actingUserId: string) {
    const setting = await this.prisma.systemSetting.upsert({
      where: { key },
      update: { value: value as any },
      create: { key, value: value as any },
    });
    await this.audit.record({ userId: actingUserId, action: 'settings.updated', metadata: { key, value } });
    return setting;
  }
}
