-- Reassign the 3 featured campaigns seeded in V34 strictly to student account 123230114 (Huỳnh Tuấn Khoa).
-- V34 matched by full_name with ORDER BY created_at ASC, which could select an older account sharing the same name.
DO $$
DECLARE
    khoa_student_id uuid;
    featured_proposals uuid[] := ARRAY[
        'f3400000-0000-4000-8000-000000000101'::uuid,
        'f3400000-0000-4000-8000-000000000102'::uuid,
        'f3400000-0000-4000-8000-000000000103'::uuid
    ];
    featured_campaigns uuid[] := ARRAY[
        'f3400000-0000-4000-8000-000000000201'::uuid,
        'f3400000-0000-4000-8000-000000000202'::uuid,
        'f3400000-0000-4000-8000-000000000203'::uuid
    ];
    featured_gallery uuid[] := ARRAY[
        'f3400000-0000-4000-8000-000000000301'::uuid,
        'f3400000-0000-4000-8000-000000000302'::uuid,
        'f3400000-0000-4000-8000-000000000303'::uuid,
        'f3400000-0000-4000-8000-000000000304'::uuid,
        'f3400000-0000-4000-8000-000000000305'::uuid,
        'f3400000-0000-4000-8000-000000000306'::uuid,
        'f3400000-0000-4000-8000-000000000307'::uuid,
        'f3400000-0000-4000-8000-000000000308'::uuid,
        'f3400000-0000-4000-8000-000000000309'::uuid
    ];
BEGIN
    SELECT id INTO khoa_student_id
    FROM dut_connect.users
    WHERE student_id = '123230114'
       OR lower(email) = '123230114@sv1.dut.udn.vn'
    ORDER BY CASE WHEN student_id = '123230114' THEN 0 ELSE 1 END, created_at ASC
    LIMIT 1;

    IF khoa_student_id IS NULL THEN
        RETURN;
    END IF;

    UPDATE dut_connect.proposals
    SET proposer_user_id = khoa_student_id
    WHERE id = ANY(featured_proposals)
      AND proposer_user_id <> khoa_student_id;

    UPDATE dut_connect.campaigns
    SET primary_contact_user_id = khoa_student_id
    WHERE id = ANY(featured_campaigns)
      AND primary_contact_user_id <> khoa_student_id;

    -- Remove any non-owner membership for khoa_student_id before promoting to OWNER
    DELETE FROM dut_connect.campaign_managers
    WHERE campaign_id = ANY(featured_campaigns)
      AND user_id = khoa_student_id
      AND manager_role <> 'OWNER';

    -- Update the single OWNER row in-place so deferred campaign_owner_on_membership trigger and uk_campaign_owner stay valid
    UPDATE dut_connect.campaign_managers
    SET user_id = khoa_student_id
    WHERE campaign_id = ANY(featured_campaigns)
      AND manager_role = 'OWNER'
      AND user_id <> khoa_student_id;

    UPDATE dut_connect.campaign_gallery
    SET created_by = khoa_student_id
    WHERE id = ANY(featured_gallery)
      AND (created_by IS NULL OR created_by <> khoa_student_id);

    -- Redirect any owner notifications already generated for these 3 campaigns to 123230114
    UPDATE dut_connect.notifications
    SET user_id = khoa_student_id
    WHERE entity_type = 'CAMPAIGN'
      AND entity_id = ANY(featured_campaigns)
      AND type IN ('DONATION_RECEIVED', 'VOLUNTEER_APPLIED')
      AND user_id <> khoa_student_id;
END $$;
