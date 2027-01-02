-- Requests synced by agents were saved as drafts by mistake, so no quote on them could be approved
UPDATE "requests" SET "status" = 'SUBMITTED' WHERE "status" = 'DRAFT' AND "description" LIKE '%[Agent Local ID: %';
