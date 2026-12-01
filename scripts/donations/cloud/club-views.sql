CREATE OR REPLACE VIEW public.donation_reporting_events WITH (security_barrier=true) AS
SELECT id,"externalId" external_id,name,date event_date FROM public."Event";
CREATE OR REPLACE VIEW public.donation_reporting_yoga WITH (security_barrier=true) AS
SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"mpPaymentId" payment_id
FROM public."YogaRegistration";
CREATE OR REPLACE VIEW public.donation_reporting_amigos WITH (security_barrier=true) AS
SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"mpPaymentId" payment_id
FROM public."AmigoInvite";
CREATE OR REPLACE VIEW public.donation_reporting_attempts WITH (security_barrier=true) AS
SELECT a.id,i."eventId" event_id,a."createdAt" created_at,a."updatedAt" updated_at,a."mpPaymentId" payment_id
FROM public."AmigoDonationAttempt" a JOIN public."AmigoInvite" i ON i.id=a."inviteId";
CREATE OR REPLACE VIEW public.donation_reporting_registry WITH (security_barrier=true) AS
SELECT "mpPaymentId" payment_id,"yogaRegistrationId" registration_id,"rawPayload"->>'external_reference' reference
FROM public."MercadoPagoPayment" WHERE kind::text='YOGA' OR "rawPayload"->>'external_reference' LIKE 'yoga:%'
  OR "rawPayload"->>'external_reference' LIKE 'amigo:%';
