-- Owned reporting views. No operational application tables are modified.
CREATE OR REPLACE VIEW `root-emissary-313321.comunidadGlovox.donation_unmapped_payments`
OPTIONS (labels=[('managed_by', 'donation-backfill')]) AS
SELECT *
FROM `root-emissary-313321.comunidadGlovox.donation_payments`
WHERE mapping_status != 'mapped';

-- Quantities count provider payments, not tickets, invitations or carried-over credit.
-- Unmapped/conflicting payments remain visible in their own bucket.
CREATE OR REPLACE VIEW `root-emissary-313321.comunidadGlovox.donations_by_event`
OPTIONS (labels=[('managed_by', 'donation-backfill')]) AS
SELECT
  event_external_id,
  COALESCE(MAX(event_name), 'Sin evento') AS event_name,
  MAX(event_date) AS event_date,
  mapping_status,
  currency,
  COUNTIF(status = 'approved' AND donation_type = 'yoga') AS yoga_payment_count,
  SUM(IF(status = 'approved' AND donation_type = 'yoga', gross_amount, 0)) AS yoga_gross_amount,
  COUNTIF(status = 'approved' AND donation_type = 'courtesy') AS courtesy_payment_count,
  SUM(IF(status = 'approved' AND donation_type = 'courtesy', gross_amount, 0)) AS courtesy_gross_amount,
  COUNTIF(status = 'approved') AS approved_payment_count,
  SUM(IF(status = 'approved', gross_amount, 0)) AS approved_gross_amount,
  SUM(refunded_amount) AS refunded_amount,
  COUNTIF(status = 'refunded') AS fully_refunded_payment_count,
  COUNTIF(status = 'charged_back') AS charged_back_payment_count,
  SUM(IF(status = 'charged_back', gross_amount, 0)) AS charged_back_gross_amount,
  SUM(IF(status = 'approved', provider_net_amount, 0)) AS approved_provider_net_amount,
  COUNTIF(status = 'approved' AND provider_net_amount IS NULL) AS approved_missing_net_count,
  MAX(last_observed_at) AS last_synced_at
FROM `root-emissary-313321.comunidadGlovox.donation_payments`
WHERE live_mode IS TRUE
GROUP BY event_external_id, mapping_status, currency;
