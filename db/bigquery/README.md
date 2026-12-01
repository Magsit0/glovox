# Donation reporting views

`donations.sql` defines the historical donation views in
`root-emissary-313321.comunidadGlovox`. The standalone manual ingestion pipeline
applies them; application deployment only reads these assets and never applies
SQL or reloads payment data.

See the [ingestion runbook](../../scripts/donations/README.md) for source mapping,
privacy, load commands and reconciliation evidence, and the
[dashboard guide](../../app/donations/README.md) for metric definitions, access,
manual refresh and verification. Automatic ingestion remains disabled.
