-- DropForeignKey
ALTER TABLE `lease` DROP FOREIGN KEY `Lease_unitId_fkey`;

-- DropForeignKey
ALTER TABLE `unit` DROP FOREIGN KEY `Unit_propertyId_fkey`;

-- DropIndex
DROP INDEX `Lease_unitId_fkey` ON `lease`;

-- DropIndex
DROP INDEX `Unit_propertyId_fkey` ON `unit`;

-- AddForeignKey
ALTER TABLE `Unit` ADD CONSTRAINT `Unit_propertyId_fkey` FOREIGN KEY (`propertyId`) REFERENCES `Property`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lease` ADD CONSTRAINT `Lease_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `Unit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
