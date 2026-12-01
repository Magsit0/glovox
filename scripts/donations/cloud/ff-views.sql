-- Expose only attribution columns; never grant access to raw paymentInfo or PII.
CREATE OR REPLACE VIEW public.donation_reporting_events WITH (security_barrier=true) AS
SELECT id,"externalId" external_id,name,"eventDate" event_date FROM public."Event";
CREATE OR REPLACE VIEW public.donation_reporting_invitations WITH (security_barrier=true) AS
SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,
  "voluntaryPaymentInfo"->>'id' voluntary_id,"mandatoryPaymentInfo"->>'id' mandatory_id
FROM public."Invitation";
CREATE OR REPLACE VIEW public.donation_reporting_yoga WITH (security_barrier=true) AS
SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"paymentInfo"->>'id' payment_id
FROM public."YogaInvitation";
