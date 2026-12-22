import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateAttendanceSessionDto, RecordAttendanceDto } from './dto/lms.dto';

@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async createSession(dto: CreateAttendanceSessionDto, actingUserId: string) {
    const session = await this.prisma.attendanceSession.create({
      data: { cohortId: dto.cohortId, sessionDate: new Date(dto.sessionDate), topic: dto.topic },
    });
    await this.audit.record({ userId: actingUserId, action: 'attendance.session_created', entityType: 'AttendanceSession', entityId: session.id });
    return session;
  }

  async listSessionsForCohort(cohortId: string) {
    return this.prisma.attendanceSession.findMany({ where: { cohortId }, orderBy: { sessionDate: 'desc' } });
  }

  async recordAttendance(sessionId: string, dto: RecordAttendanceDto, actingUserId: string) {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Attendance session not found');

    const records = await Promise.all(
      dto.records.map((r) =>
        this.prisma.attendanceRecord.upsert({
          where: { sessionId_userId: { sessionId, userId: r.userId } },
          update: { status: r.status, note: r.note },
          create: { sessionId, userId: r.userId, status: r.status, note: r.note },
        }),
      ),
    );

    await this.audit.record({
      userId: actingUserId,
      action: 'attendance.recorded',
      entityType: 'AttendanceSession',
      entityId: sessionId,
      metadata: { count: records.length },
    });
    return records;
  }

  async myAttendance(cohortId: string, userId: string) {
    return this.prisma.attendanceRecord.findMany({
      where: { userId, session: { cohortId } },
      include: { session: true },
      orderBy: { session: { sessionDate: 'desc' } },
    });
  }

  async attendanceSummary(cohortId: string) {
    const sessions = await this.prisma.attendanceSession.findMany({ where: { cohortId }, include: { records: true } });
    const totalSessions = sessions.length;
    const byUser = new Map<string, { present: number; total: number }>();

    for (const session of sessions as any[]) {
      for (const record of session.records) {
        const entry = byUser.get(record.userId) ?? { present: 0, total: 0 };
        entry.total++;
        if (record.status === 'PRESENT' || record.status === 'LATE') entry.present++;
        byUser.set(record.userId, entry);
      }
    }

    return {
      totalSessions,
      byUser: Array.from(byUser.entries()).map(([userId, { present, total }]) => ({
        userId,
        attendanceRatePct: total > 0 ? Math.round((present / total) * 100) : 0,
      })),
    };
  }
}
