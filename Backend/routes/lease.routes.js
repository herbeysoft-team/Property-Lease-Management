const express = require('express');
const router = express.Router();
const {
  getLeases,
  getExpiringLeases,
  getLease,
  createLease,
  updateLease,
  deleteLease,
} = require('../controller/lease.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

// /expiring must come before /:id to avoid being caught as an ID param
router.get('/expiring', getExpiringLeases);

router.get('/', getLeases);
router.post('/', createLease);
router.get('/:id', getLease);
router.put('/:id', updateLease);
router.delete('/:id', deleteLease);

module.exports = router;