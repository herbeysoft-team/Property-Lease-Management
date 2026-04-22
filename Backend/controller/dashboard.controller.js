const db = require('../utils/db');
const { successResponse, errorResponse } = require('../utils/helper');
const { daysUntil } = require('../utils/dateUtils');


// GET /api/dashboard/overview
const getOverview = async (req, res) => {
  try {
    const now              = new Date();
    const startOfMonth     = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth   = new Date(now.getFullYear(), now.getMonth(), 0);
    const in30Days         = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
      [totalPropRow], [totalUnitRow], [occupiedRow], [tenantRow],
      [activeLeaseRow], expiringRows, [pendingMaintRow],
      [currRevRow], [lastRevRow], [arrearsRow],
      recentActivity, maintenanceBreakdown,
    ] = await Promise.all([
      db.query(`SELECT COUNT(*) AS c FROM property WHERE status = 'active'`),
      db.query(`SELECT COUNT(*) AS c FROM unit`),
      db.query(`SELECT COUNT(*) AS c FROM unit WHERE status = 'occupied'`),
      db.query(`SELECT COUNT(*) AS c FROM tenant`),
      db.query(`SELECT COUNT(*) AS c FROM lease WHERE status = 'active'`),

      db.query(
        `SELECT l.id, l.referenceNo, l.endDate,
           t.firstName, t.lastName, t.phone,
           u.identifier, p.name AS prop_name
         FROM lease l
         JOIN tenant t ON t.id = l.tenantId
         JOIN unit u ON u.id = l.unitId
         JOIN property p ON p.id = u.propertyId
         WHERE l.status = 'active' AND l.endDate >= ? AND l.endDate <= ?
         ORDER BY l.endDate ASC LIMIT 8`,
        [now, in30Days]
      ),

      db.query(`SELECT COUNT(*) AS c FROM maintenancerequest WHERE status = 'pending'`),

      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total 
         FROM payment WHERE status = 'cleared' AND dateIssued >= ?`,
        [startOfMonth]
      ),

      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total 
         FROM payment WHERE status = 'cleared' 
         AND dateIssued >= ? AND dateIssued <= ?`,
        [startOfLastMonth, endOfLastMonth]
      ),

      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt 
         FROM payment WHERE status IN ('arrears','overdue')`
      ),

      db.query(
        `SELECT p.id, p.receiptNo, p.category, p.description, p.amount, p.status, p.dateIssued,
           t.firstName, t.lastName,
           u.identifier, pr.name AS prop_name
         FROM payment p
         JOIN lease l ON l.id = p.leaseId
         JOIN tenant t ON t.id = l.tenantId
         JOIN unit u ON u.id = l.unitId
         JOIN property pr ON pr.id = u.propertyId
         ORDER BY p.createdAt DESC LIMIT 10`
      ),

      db.query(
        `SELECT priority, status, COUNT(*) AS cnt 
         FROM maintenancerequest GROUP BY priority, status`
      ),
    ]);

    const [expiringLeases] = expiringRows;
    const [recentPay]      = recentActivity;
    const [maintBreakdown] = maintenanceBreakdown;

    const totalUnits    = parseInt(totalUnitRow[0].c);
    const occupiedUnits = parseInt(occupiedRow[0].c);
    const currentRev    = parseFloat(currRevRow[0].total);
    const lastRev       = parseFloat(lastRevRow[0].total);

    const revenueChange =
      lastRev > 0 ? (((currentRev - lastRev) / lastRev) * 100).toFixed(1) : null;

    return successResponse(res, {
      portfolio: {
        totalProperties:  parseInt(totalPropRow[0].c),
        totalUnits,
        occupiedUnits,
        vacantUnits: totalUnits - occupiedUnits,
        occupancyRate:
          totalUnits > 0
            ? parseFloat(((occupiedUnits / totalUnits) * 100).toFixed(1))
            : 0,
        totalTenants: parseInt(tenantRow[0].c),
        totalActiveLeases: parseInt(activeLeaseRow[0].c),
      },

      revenue: {
        currentMonth: currentRev,
        lastMonth: lastRev,
        changePercent: revenueChange ? parseFloat(revenueChange) : null,
        changeDirection:
          revenueChange === null
            ? null
            : parseFloat(revenueChange) >= 0
            ? 'up'
            : 'down',
      },

      arrears: {
        total: parseFloat(arrearsRow[0].total),
        count: parseInt(arrearsRow[0].cnt),
      },

      alerts: {
        expiringLeases: expiringLeases.map((l) => ({
          id: l.id,
          referenceNo: l.referenceNo,
          endDate: l.endDate,
          daysRemaining: daysUntil(l.endDate),
          tenant: {
            firstName: l.firstName,
            lastName: l.lastName,
            phone: l.phone,
          },
          unit: {
            identifier: l.identifier,
            property: { name: l.prop_name },
          },
        })),
        expiringCount: expiringLeases.length,
        pendingMaintenance: parseInt(pendingMaintRow[0].c),
      },

      maintenanceBreakdown: maintBreakdown.map((r) => ({
        priority: r.priority,
        status: r.status,
        _count: { id: parseInt(r.cnt) },
      })),

      recentActivity: recentPay.map((p) => ({
        id: p.id,
        receiptNo: p.receiptNo,
        category: p.category,
        description: p.description,
        amount: p.amount,
        status: p.status,
        dateIssued: p.dateIssued,
        lease: {
          tenant: {
            firstName: p.firstName,
            lastName: p.lastName,
          },
          unit: {
            identifier: p.identifier,
            property: { name: p.prop_name },
          },
        },
      })),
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

    const startYear = `${year}-01-01 00:00:00`;
    const endYear   = `${year}-12-31 23:59:59`;

    // Get all cleared payments for the year
    const [payments] = await db.query(
      `SELECT amount, category, dateIssued 
       FROM payment 
       WHERE status = 'cleared' 
       AND dateIssued >= ? 
       AND dateIssued <= ?`,
      [startYear, endYear]
    );

    // Prepare monthly structure
    const monthly = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      monthName: new Date(parseInt(year), i, 1).toLocaleString('en-NG', { month: 'short' }),
      rent: 0,
      service_charge: 0,
      maintenance: 0,
      other: 0,
      total: 0,
    }));

    // Prepare category totals
    const categoryTotals = {
      rent: 0,
      service_charge: 0,
      maintenance: 0,
      security_levy: 0,
      other: 0,
      total: 0,
    };

    // Process payments
    payments.forEach(p => {
      const month  = new Date(p.dateIssued).getMonth();
      const amount = parseFloat(p.amount);

      // Monthly categories
      const mCat = ['rent', 'service_charge', 'maintenance'].includes(p.category)
        ? p.category
        : 'other';

      monthly[month][mCat] += amount;
      monthly[month].total += amount;

      // Total categories
      const tCat = ['rent', 'service_charge', 'maintenance', 'security_levy'].includes(p.category)
        ? p.category
        : 'other';

      categoryTotals[tCat] += amount;
      categoryTotals.total += amount;
    });

    // Get arrears
    const [[arrearsRow]] = await db.query(
      `SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS cnt
       FROM payment 
       WHERE status IN ('arrears','overdue') 
       AND dateIssued >= ? 
       AND dateIssued <= ?`,
      [startYear, endYear]
    );

    const data = {
      year: parseInt(year),
      monthly,
      categoryTotals,
      arrears: {
        amount: parseFloat(arrearsRow.total),
        count: parseInt(arrearsRow.cnt),
      },
    };

    return successResponse(res, data);

  } catch (err) {
    console.error('[getFinancialSummary]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

// GET /api/dashboard/property-performance
const getPropertyPerformance = async (req, res) => {
  try {
    const [properties] = await db.query(
      `SELECT * FROM property WHERE status = 'active'`
    );

    const results = await Promise.all(
      properties.map(async (prop) => {
        // Get unit stats
        const [[stats]] = await db.query(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status='occupied' THEN 1 ELSE 0 END) AS occupied,
             SUM(CASE WHEN status='vacant'   THEN 1 ELSE 0 END) AS vacant
           FROM unit WHERE propertyId = ?`,
          [prop.id]
        );

        // Get active leases
        const [activeLeases] = await db.query(
          `SELECT l.rentAmount, l.paymentFrequency
           FROM lease l
           JOIN unit u ON u.id = l.unitId
           WHERE u.propertyId = ? AND l.status = 'active'`,
          [prop.id]
        );

        // Calculate monthly yield
        const monthlyYield = activeLeases.reduce((sum, l) => {
          const rent = parseFloat(l.rentAmount);

          const monthly =
            l.paymentFrequency === 'annual'
              ? rent / 12
              : l.paymentFrequency === 'bi-annual'
              ? rent / 6
              : l.paymentFrequency === 'quarterly'
              ? rent / 3
              : rent;

          return sum + monthly;
        }, 0);

        const total = parseInt(stats.total || 0);
        const occupied = parseInt(stats.occupied || 0);
        const vacant = parseInt(stats.vacant || 0);

        return {
          id: prop.id,
          name: prop.name,
          city: prop.city,
          state: prop.state,
          type: prop.type,
          totalUnits: total,
          occupied,
          vacant,
          occupancyRate:
            total > 0
              ? parseFloat(((occupied / total) * 100).toFixed(1))
              : 0,
          estimatedMonthlyYield: Math.round(monthlyYield),
        };
      })
    );

    return successResponse(res, results);

  } catch (err) {
    console.error('[getPropertyPerformance]', err);
    return errorResponse(res, 'Server error', 500);
  }
};

module.exports = { getOverview, getFinancialSummary, getPropertyPerformance };