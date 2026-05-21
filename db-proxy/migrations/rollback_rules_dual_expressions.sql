-- Rollback Migration: Revert rules and rule_attributes table changes
-- Date: 2025-10-26
-- Description: Remove pass/fail expressions and policy_id columns

-- ============================================
-- ROLLBACK: RULE_ATTRIBUTES table
-- ============================================

-- Drop index
DROP INDEX IF EXISTS idx_rule_attributes_policy_id;

-- Drop foreign key constraint
ALTER TABLE rule_attributes 
DROP CONSTRAINT IF EXISTS rule_attributes_policy_id_fkey;

-- Drop policy_id column
ALTER TABLE rule_attributes 
DROP COLUMN IF EXISTS policy_id;

-- ============================================
-- ROLLBACK: RULES table
-- ============================================

-- Drop index
DROP INDEX IF EXISTS idx_rules_policy_id;

-- Drop foreign key constraint
ALTER TABLE rules 
DROP CONSTRAINT IF EXISTS rules_policy_id_fkey;

-- Drop policy_id column
ALTER TABLE rules 
DROP COLUMN IF EXISTS policy_id;

-- Drop pass_expression and fail_expression columns
ALTER TABLE rules 
DROP COLUMN IF EXISTS pass_expression,
DROP COLUMN IF EXISTS fail_expression;

-- Restore unique constraint on rule name (if it was removed)
-- ALTER TABLE rules ADD CONSTRAINT rules_name_key UNIQUE (name);

-- ============================================
-- Verification
-- ============================================

-- Verify rollback (uncomment to run)
/*
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'rules' 
ORDER BY ordinal_position;

SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'rule_attributes' 
ORDER BY ordinal_position;
*/
