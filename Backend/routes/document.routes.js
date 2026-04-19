const express = require('express');
const router = express.Router();
const {
  getDocuments,
  getDocument,
  uploadSingleDocument,
  uploadMultipleDocuments,
  deleteDocument,
} = require('../controller/document.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', getDocuments);
router.get('/:id', getDocument);
router.post('/upload', uploadSingleDocument);
router.post('/upload-multiple', uploadMultipleDocuments);
router.delete('/:id', deleteDocument);

module.exports = router;