-- Scope all new indexes exclusively to transactional request receipts. Old log
-- entries and all existing notification/marketing queues remain unchanged.
CREATE UNIQUE INDEX IF NOT EXISTS request_receipt_per_source_idx ON notif_dispatch_log ((payload->>'requestKey')) WHERE template_key='transactional_request_receipt_v1';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS request_receipt_recent_idx ON notif_dispatch_log (created_at DESC, id) WHERE template_key='transactional_request_receipt_v1';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS request_receipt_submission_idx ON notif_dispatch_log ((payload->>'submissionHash'), created_at DESC) WHERE template_key='transactional_request_receipt_v1';
