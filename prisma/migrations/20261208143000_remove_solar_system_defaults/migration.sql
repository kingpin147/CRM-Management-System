ALTER TABLE "SolarSystem"
  ALTER COLUMN "zeroExportDevice" DROP NOT NULL,
  ALTER COLUMN "lightningProtection" DROP NOT NULL,
  ALTER COLUMN "netMetering" DROP DEFAULT,
  ALTER COLUMN "pvDgController" DROP DEFAULT,
  ALTER COLUMN "datalogger" DROP DEFAULT,
  ALTER COLUMN "lightningArrestor" DROP DEFAULT,
  ALTER COLUMN "energyAnalyzer" DROP DEFAULT;

ALTER TABLE "SystemAuditDetail"
  ALTER COLUMN "inverterStatus" DROP DEFAULT,
  ALTER COLUMN "panelStatus" DROP DEFAULT,
  ALTER COLUMN "batteryStatus" DROP DEFAULT,
  ALTER COLUMN "structureStatus" DROP DEFAULT,
  ALTER COLUMN "cableStatus" DROP DEFAULT,
  ALTER COLUMN "earthingStatus" DROP DEFAULT,
  ALTER COLUMN "breakerStatus" DROP DEFAULT,
  ALTER COLUMN "lightningProtection" DROP DEFAULT;
