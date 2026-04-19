const prisma = require('../config/prisma');
const { successResponse, errorResponse } = require('../utils/helper');
const { isExpiringSoon, daysUntil } = require('../utils/dateUtils');

// GET /api/dashboard/overview
const getOverview = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [
      totalProperties,
      totalUnits,
      occupiedUnits,
      totalTenants,
      totalActiveLeases,
      expiringLeases,
      pendingMaintenance,
      currentMonthRevenue,
      lastMonthRevenue,
      activeArrears,
      recentActivity,
      maintenanceByPriority,
    ] = await Promise.all([
      // Properties
      prisma.property.count({ where: { status: 'active' } }),

      // Units
      prisma.unit.count(),
      prisma.unit.count({ where: { status: 'occupied' } }),

      // Tenants
      prisma.tenant.count(),

      // Active leases
      prisma.lease.count({ where: { status: 'active' } }),

      // Leases expiring in 30 days
      prisma.lease.findMany({
        where: {
          status: 'active',
          endDate: {
            gte: now,
            lte: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
          },
        },
        include: {
          tenant: { select: { firstName: true, lastName: true, phone: true } },
          unit: {
            select: {
              identifier: true,
              property: { select: { name: true } },
            },
          },
        },
        orderBy: { endDate: 'asc' },
        take: 8,
      }),

      // Pending maintenance
      prisma.maintenanceRequest.count({ where: { status: 'pending' } }),

      // Current month revenue (cleared payments)
      prisma.payment.aggregate({
        where: {
          status: 'cleared',
          dateIssued: { gte: startOfMonth },
        },
        _sum: { amount: true },
      }),

      // Last month revenue
      prisma.payment.aggregate({
        where: {
          status: 'cleared',
          dateIssued: { gte: startOfLastMonth, lte: endOfLastMonth },
        },
        _sum: { amount: true },
      }),

      // Active arrears
      prisma.payment.aggregate({
        where: { status: { in: ['arrears', 'overdue'] } },
        _sum: { amount: true },
        _count: true,
      }),

      // Recent activity (last 10 payments)
      prisma.payment.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          lease: {
            include: {
              tenant: { select: { firstName: true, lastName: true } },
              unit: {
                select: {
                  identifier: true,
                  property: { select: { name: true } },
                },
              },
            },
          },
        },
      }),

      // Maintenance grouped by priority
      prisma.maintenanceRequest.groupBy({
        by: ['priority', 'status'],
        _count: { id: true },
      }),
    ]);

    const vacantUnits = totalUnits - occupiedUnits;
    const occupancyRate =
      totalUnits > 0 ? ((occupiedUnits / totalUnits) * 100).toFixed(1) : '0.0';

    const currentRevenue = parseFloat(currentMonthRevenue._sum.amount || 0);
    const lastRevenue = parseFloat(lastMonthRevenue._sum.amount || 0);
    const revenueChange =
      lastRevenue > 0
        ? (((currentRevenue - lastRevenue) / lastRevenue) * 100).toFixed(1)
        : null;

    return successResponse(res, {
      portfolio: {
        totalProperties,
        totalUnits,
        occupiedUnits,
        vacantUnits,
        occupancyRate: parseFloat(occupancyRate),
        totalTenants,
        totalActiveLeases,
      },
      revenue: {
        currentMonth: currentRevenue,
        lastMonth: lastRevenue,
        changePercent: revenueChange ? parseFloat(revenueChange) : null,
        changeDirection:
          revenueChange === null ? null : parseFloat(revenueChange) >= 0 ? 'up' : 'down',
      },
      arrears: {
        total: parseFloat(activeArrears._sum.amount || 0),
        count: activeArrears._count,
      },
      alerts: {
        expiringLeases: expiringLeases.map((l) => ({
          ...l,
          daysRemaining: daysUntil(l.endDate),
        })),
        expiringCount: expiringLeases.length,
        pendingMaintenance,
      },
      maintenanceBreakdown: maintenanceByPriority,
      recentActivity,
    });
  } catch (err) {
    console.error('[getOverview]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/dashboard/financial-summary
const getFinancialSummary = async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.query;
    const startYear = new Date(`${year}-01-01`);
    const endYear = new Date(`${year}-12-31T23:59:59`);

    // Monthly revenue breakdown for the year
    const payments = await prisma.payment.findMany({
      where: {
        status: 'cleared',
        dateIssued: { gte: startYear, lte: endYear },
      },
      select: { amount: true, category: true, dateIssued: true },
    });

    // Build monthly breakdown
    const monthly = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      monthName: new Date(parseInt(year), i, 1).toLocaleString('en-NG', { month: 'short' }),
      rent: 0,
      service_charge: 0,
      maintenance: 0,
      other: 0,
      total: 0,
    }));

    payments.forEach((p) => {
      const month = new Date(p.dateIssued).getMonth(); // 0-based
      const amount = parseFloat(p.amount);
      const cat = ['rent', 'service_charge', 'maintenance'].includes(p.category)
        ? p.category
        : 'other';
      monthly[month][cat] += amount;
      monthly[month].total += amount;
    });

    // Category totals
    const categoryTotals = payments.reduce(
      (acc, p) => {
        const cat = ['rent', 'service_charge', 'maintenance', 'security_levy'].includes(p.category)
          ? p.category
          : 'other';
        acc[cat] = (acc[cat] || 0) + parseFloat(p.amount);
        acc.total += parseFloat(p.amount);
        return acc;
      },
      { rent: 0, service_charge: 0, maintenance: 0, security_levy: 0, other: 0, total: 0 }
    );

    // Arrears summary
    const arrearsData = await prisma.payment.aggregate({
      where: {
        status: { in: ['arrears', 'overdue'] },
        dateIssued: { gte: startYear, lte: endYear },
      },
      _sum: { amount: true },
      _count: true,
    });

    return successResponse(res, {
      year: parseInt(year),
      monthly,
      categoryTotals,
      arrears: {
        amount: parseFloat(arrearsData._sum.amount || 0),
        count: arrearsData._count,
      },
    });
  } catch (err) {
    console.error('[getFinancialSummary]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/dashboard/property-performance
const getPropertyPerformance = async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
      where: { status: 'active' },
      select: {
        id: true,
        name: true,
        city: true,
        state: true,
        type: true,
        units: {
          select: {
            id: true,
            status: true,
            leases: {
              where: { status: 'active' },
              select: {
                rentAmount: true,
                paymentFrequency: true,
              },
            },
          },
        },
      },
    });

    const performance = properties.map((p) => {
      const totalUnits = p.units.length;

      const occupied = p.units.filter((u) => u.status === 'occupied').length;
      const vacant = p.units.filter((u) => u.status === 'vacant').length;

      const occupancyRate =
        totalUnits > 0 ? Number(((occupied / totalUnits) * 100).toFixed(1)) : 0;

      // 💰 Calculate estimated monthly yield
      const estimatedMonthlyYield = p.units.reduce((sum, u) => {
        return (
          sum +
          u.leases.reduce((leaseSum, l) => {
            const rent = parseFloat(l.rentAmount) || 0;

            let monthlyRent = rent;
            if (l.paymentFrequency === 'annual') monthlyRent = rent / 12;
            else if (l.paymentFrequency === 'bi-annual') monthlyRent = rent / 6;
            else if (l.paymentFrequency === 'quarterly') monthlyRent = rent / 3;

            return leaseSum + monthlyRent;
          }, 0)
        );
      }, 0);

      return {
        id: p.id,
        name: p.name,
        city: p.city,
        state: p.state,
        type: p.type,
        totalUnits,
        occupied,
        vacant,
        occupancyRate,
        estimatedMonthlyYield: Math.round(estimatedMonthlyYield),
      };
    });

    return successResponse(res, performance);
  } catch (err) {
    console.error('[getPropertyPerformance]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getOverview, getFinancialSummary, getPropertyPerformance };