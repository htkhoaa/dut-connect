DO $$
DECLARE
    c record;
BEGIN
    FOR c IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'dut_connect.proposals'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%reviewed_at%'
          AND pg_get_constraintdef(oid) ILIKE '%PENDING%'
    LOOP
        EXECUTE format('ALTER TABLE dut_connect.proposals DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE dut_connect.proposals
    ADD CONSTRAINT proposals_reviewed_at_status_check
    CHECK (status IN ('DRAFT', 'PENDING', 'CANCELLED') OR reviewed_at IS NOT NULL);
