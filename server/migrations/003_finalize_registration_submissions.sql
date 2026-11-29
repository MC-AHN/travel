ALTER TABLE registration_drafts
  ADD COLUMN invoice_number VARCHAR(40) NULL,
  ADD COLUMN submitted_amount_idr BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY registration_drafts_invoice_number_unique (invoice_number);
