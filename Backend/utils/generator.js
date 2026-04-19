/**
 * Generates a sequential-like receipt number e.g. 0004928
 */
const generateReceiptNo = () => {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 100)
    .toString()
    .padStart(2, '0');
  return (timestamp + random).slice(-7).padStart(7, '0');
};

/**
 * Generates a transaction ID e.g. TXN-#2025-RC-0912
 */
const generateTransactionId = () => {
  const year = new Date().getFullYear();
  const seq = Math.floor(Math.random() * 9000) + 1000;
  return `TXN-#${year}-RC-${seq}`;
};

/**
 * Generates a lease reference number e.g. OK-99-A1
 */
const generateLeaseRef = () => {
  const num = Math.floor(Math.random() * 900) + 100;
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const digit = Math.floor(Math.random() * 9) + 1;
  return `OK-${num}-${letter}${digit}`;
};

/**
 * Generates an invoice number e.g. INV-2025-00123
 */
const generateInvoiceNo = () => {
  const year = new Date().getFullYear();
  const seq = Math.floor(Math.random() * 90000) + 10000;
  return `INV-${year}-${seq}`;
};

/**
 * Generates a maintenance ref ID e.g. OKZ-MNT-55
 */
const generateMaintenanceRef = () => {
  const seq = Math.floor(Math.random() * 900) + 10;
  return `OKZ-MNT-${seq}`;
};

module.exports = {
  generateReceiptNo,
  generateTransactionId,
  generateLeaseRef,
  generateInvoiceNo,
  generateMaintenanceRef,
};