-- Dataset and IAM are provisioned separately. Run in the US location.
CREATE TABLE IF NOT EXISTS `root-emissary-313321.club_core._runs` (
  run_id STRING, extracted_at TIMESTAMP, published_at TIMESTAMP, counts STRING
);
CREATE TABLE IF NOT EXISTS `root-emissary-313321.club_core._lock` (revision INT64);
INSERT INTO `root-emissary-313321.club_core._lock` (revision)
SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM `root-emissary-313321.club_core._lock`);
CREATE TABLE IF NOT EXISTS `root-emissary-313321.club_core._members` (
  run_id STRING, id STRING, payload STRING, source_hash STRING,
  loaded_at TIMESTAMP, changed_at TIMESTAMP
) CLUSTER BY run_id;
CREATE TABLE IF NOT EXISTS `root-emissary-313321.club_core._referral_codes` (
  run_id STRING, id STRING, payload STRING, source_hash STRING,
  loaded_at TIMESTAMP, changed_at TIMESTAMP
) CLUSTER BY run_id;
CREATE TABLE IF NOT EXISTS `root-emissary-313321.club_core._events` (
  run_id STRING, id STRING, payload STRING, source_hash STRING,
  loaded_at TIMESTAMP, changed_at TIMESTAMP
) CLUSTER BY run_id;
