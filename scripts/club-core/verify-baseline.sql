WITH latest AS (
  SELECT run_id FROM `root-emissary-313321.club_core._runs` ORDER BY extracted_at DESC LIMIT 1
), versions AS (
  SELECT 'members' AS dimension, id, payload, source_hash, changed_at FROM `root-emissary-313321.club_core._members` WHERE run_id = (SELECT run_id FROM latest)
  UNION ALL
  SELECT 'referral_codes', id, payload, source_hash, changed_at FROM `root-emissary-313321.club_core._referral_codes` WHERE run_id = (SELECT run_id FROM latest)
  UNION ALL
  SELECT 'events', id, payload, source_hash, changed_at FROM `root-emissary-313321.club_core._events` WHERE run_id = (SELECT run_id FROM latest)
), parsed AS (
  SELECT *, SAFE.PARSE_JSON(payload) AS body FROM versions
)
SELECT dimension, COUNT(*) AS rows_checked,
  COUNTIF(JSON_TYPE(body) IS DISTINCT FROM 'object' OR JSON_TYPE(JSON_QUERY(body, '$.id')) IS DISTINCT FROM 'string' OR JSON_VALUE(body, '$.id') IS DISTINCT FROM id OR id IS NULL) AS invalid_payload_id,
  COUNTIF(source_hash IS NULL OR source_hash = '' OR changed_at IS NULL) AS invalid_metadata,
  COUNTIF(dimension = 'referral_codes' AND (
    JSON_TYPE(JSON_QUERY(body, '$.code')) IS DISTINCT FROM 'string' OR TRIM(JSON_VALUE(body, '$.code')) = ''
    OR JSON_TYPE(JSON_QUERY(body, '$.member_id')) IS DISTINCT FROM 'string' OR JSON_VALUE(body, '$.member_id') = ''
    OR IFNULL(JSON_VALUE(body, '$.kind'), '') NOT IN ('current', 'legacy')
  )) AS invalid_alias_contract
FROM parsed GROUP BY dimension ORDER BY dimension
