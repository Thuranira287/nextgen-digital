import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async overview() {
    const [
      totalUsers,
      usersByRole,
      totalEnrollments,
      enrollmentsByStatus,
      totalCertificatesIssued,
      pendingCertificates,
      totalDonationsSucceeded,
      donationSumResult,
      newUsersLast30Days,
      totalCourses,
      publishedCourses,
      upcomingEvents,
      activeVolunteers,
      volunteerApplications,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.groupBy({ by: ['role'], _count: { role: true } }),
      this.prisma.enrollment.count(),
      this.prisma.enrollment.groupBy({ by: ['status'], _count: { status: true } }),
      this.prisma.certificate.count({ where: { status: 'ISSUED' } }),
      this.prisma.certificate.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.prisma.donation.count({ where: { status: 'SUCCEEDED' } }),
      this.prisma.donation.aggregate({ where: { status: 'SUCCEEDED' }, _sum: { amountCents: true } }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
      this.prisma.course.count(),
      this.prisma.course.count({ where: { isPublished: true } }),
      this.prisma.event.count({ where: { isPublished: true, startsAt: { gte: new Date() } } }),
      this.prisma.user.count({ where: { role: 'VOLUNTEER', isActive: true } }),
      this.prisma.volunteerApplication.count(),
    ]);

    return {
      users: {
        total: totalUsers,
        newLast30Days: newUsersLast30Days,
        byRole: Object.fromEntries(usersByRole.map((r: any) => [r.role, r._count.role])),
      },
      enrollments: {
        total: totalEnrollments,
        byStatus: Object.fromEntries(enrollmentsByStatus.map((e: any) => [e.status, e._count.status])),
      },
      certificates: { totalIssued: totalCertificatesIssued, pendingApproval: pendingCertificates },
      courses: { total: totalCourses, published: publishedCourses },
      events: { upcoming: upcomingEvents },
      volunteers: { activeAccounts: activeVolunteers, applications: volunteerApplications },
      donations: {
        totalSucceeded: totalDonationsSucceeded,
        totalAmountCents: donationSumResult._sum.amountCents ?? 0,
      },
    };
  }

  /** Monthly donation totals for the last 12 months — powers a simple trend chart. */
  async donationTrend() {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const donations = await this.prisma.donation.findMany({
      where: { status: 'SUCCEEDED', createdAt: { gte: twelveMonthsAgo } },
      select: { amountCents: true, createdAt: true },
    });

    const byMonth = new Map<string, number>();
    for (const d of donations as any[]) {
      const key = `${d.createdAt.getFullYear()}-${String(d.createdAt.getMonth() + 1).padStart(2, '0')}`;
      byMonth.set(key, (byMonth.get(key) ?? 0) + d.amountCents);
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, amountCents]) => ({ month, amountCents }));
  }
}
