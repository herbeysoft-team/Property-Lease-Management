const express = require('express');
const router = express.Router();
const {
  getOverview,
  getFinancialSummary,
  getPropertyPerformance,
} = require('../controller/dashboard.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/overview', getOverview);
router.get('/financial-summary', getFinancialSummary);
router.get('/property-performance', getPropertyPerformance);

module.exports = router;