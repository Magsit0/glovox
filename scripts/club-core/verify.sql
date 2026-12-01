-- Run in the US location. No personal fields are returned.
SELECT run_id, extracted_at, published_at, counts
FROM `root-emissary-313321.club_core._runs`
ORDER BY extracted_at DESC LIMIT 2;
SELECT 'members' AS dimension, COUNT(*) AS row_count, COUNT(DISTINCT id) AS distinct_ids,
  COUNT(DISTINCT run_id) AS published_runs FROM `root-emissary-313321.club_core.members`
UNION ALL
SELECT 'referral_codes', COUNT(*), COUNT(DISTINCT id), COUNT(DISTINCT run_id)
FROM `root-emissary-313321.club_core.referral_codes`
UNION ALL
SELECT 'events', COUNT(*), COUNT(DISTINCT id), COUNT(DISTINCT run_id)
FROM `root-emissary-313321.club_core.events`;
SELECT COUNT(*) AS orphan_codes FROM `root-emissary-313321.club_core.referral_codes` c
LEFT JOIN `root-emissary-313321.club_core.members` m ON m.id=c.member_id
WHERE m.id IS NULL;
SELECT COUNT(*) AS duplicate_external_ids FROM (
  SELECT external_id FROM `root-emissary-313321.club_core.events`
  GROUP BY external_id HAVING COUNT(*)>1
);
