-- Short numbers that people can read out, starting at 1001 and given to existing rows by age
ALTER TABLE "requests" ADD COLUMN     "number" SERIAL NOT NULL;
UPDATE "requests" SET "number" = 1000 + "aged"."position"
FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS "position" FROM "requests") AS "aged"
WHERE "requests"."id" = "aged"."id";
SELECT setval(pg_get_serial_sequence('"requests"', 'number'), 1000 + (SELECT count(*) FROM "requests"));
CREATE UNIQUE INDEX "requests_number_key" ON "requests"("number");

ALTER TABLE "orders" ADD COLUMN     "number" SERIAL NOT NULL;
UPDATE "orders" SET "number" = 1000 + "aged"."position"
FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS "position" FROM "orders") AS "aged"
WHERE "orders"."id" = "aged"."id";
SELECT setval(pg_get_serial_sequence('"orders"', 'number'), 1000 + (SELECT count(*) FROM "orders"));
CREATE UNIQUE INDEX "orders_number_key" ON "orders"("number");
