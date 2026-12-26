ALTER TABLE dut_connect.proposals
    ADD COLUMN IF NOT EXISTS donation_qr_data bytea,
    ADD COLUMN IF NOT EXISTS donation_qr_content_type varchar(100);

ALTER TABLE dut_connect.campaigns
    ADD COLUMN IF NOT EXISTS donation_qr_data bytea,
    ADD COLUMN IF NOT EXISTS donation_qr_content_type varchar(100);
