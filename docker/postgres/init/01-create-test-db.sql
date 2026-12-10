-- Runs only when the data volume is empty (first start or after `npm run db:reset`).
-- POSTGRES_DB already created idiomar_dev; this adds the test database.
CREATE DATABASE idiomar_test;
