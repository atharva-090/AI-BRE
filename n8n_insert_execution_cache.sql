-- ============================================
-- N8N POSTGRES NODE: Insert/Update Execution Cache
-- ============================================
-- This query inserts or updates the policy execution cache

INSERT INTO policy_execution_cache (
    policy_id,
    policy_name,
    policy_status,
    execution_data,
    updated_at
)
VALUES (
    $1,
    $2,
    $3,
    $4::jsonb,
    CURRENT_TIMESTAMP
)
ON CONFLICT (policy_id)
DO UPDATE SET
    policy_name = EXCLUDED.policy_name,
    policy_status = EXCLUDED.policy_status,
    execution_data = EXCLUDED.execution_data,
    updated_at = CURRENT_TIMESTAMP
RETURNING id, policy_id, policy_name;
