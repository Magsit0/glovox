#!/usr/bin/env bash
set -euo pipefail
# Run from the repository root after the infrastructure scope has been approved.
project='root-emissary-313321'
region='us-central1'
runtime="donation-pipeline@${project}.iam.gserviceaccount.com"
scheduler="donation-scheduler@${project}.iam.gserviceaccount.com"
node scripts/donations/cloud/package-source.mjs
gcloud functions deploy donations-daily --gen2 --project="$project" --region="$region" \
  --runtime=nodejs22 --source=.cache/donation-backfill/cloud-source --entry-point=main \
  --trigger-http --no-allow-unauthenticated --service-account="$runtime" \
  --memory=1Gi --timeout=540s --max-instances=1 --min-instances=0 --concurrency=1 \
  --set-env-vars=BIGQUERY_PROJECT_ID=root-emissary-313321,DONATION_RUNTIME=cloud,DONATION_COLLECTOR_ID=810421351 \
  --set-secrets=FF_DATABASE_URL=donations-ff-database-url:latest,CLUB_DATABASE_URL=donations-club-database-url:latest,MERCADOPAGO_ACCESS_TOKEN=donations-mercadopago-token:latest \
  --quiet
uri=$(gcloud functions describe donations-daily --gen2 --project="$project" --region="$region" --format='value(serviceConfig.uri)')
gcloud run services add-iam-policy-binding donations-daily --project="$project" --region="$region" \
  --member="serviceAccount:$scheduler" --role=roles/run.invoker --quiet
action='create'
if gcloud scheduler jobs describe donations-daily --project="$project" --location="$region" >/dev/null 2>&1; then action='update'; fi
gcloud scheduler jobs "$action" http donations-daily --project="$project" --location="$region" \
  --schedule='45 6 * * *' --time-zone=America/Santiago --uri="$uri" --http-method=POST \
  --oidc-service-account-email="$scheduler" --oidc-token-audience="$uri" \
  --message-body='{}' --attempt-deadline=540s --max-retry-attempts=3 \
  --min-backoff=60s --max-backoff=600s --max-retry-duration=3600s --quiet
# Scheduler requires an enabled job for RunJob. Pause on verification failure.
state=$(gcloud scheduler jobs describe donations-daily --project="$project" --location="$region" --format='value(state)')
if [[ "$state" == 'PAUSED' ]]; then
  gcloud scheduler jobs resume donations-daily --project="$project" --location="$region" --quiet
fi
gcloud scheduler jobs run donations-daily --project="$project" --location="$region" --quiet
