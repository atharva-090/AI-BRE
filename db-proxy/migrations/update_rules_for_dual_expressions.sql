-- Migration: Update rules and rule_attributes tables for dual expressions and policy linking
-- Date: 2025-10-26
-- Description: Add pass/fail expressions to rules table and link rules to policies

-- ============================================
-- 1. Update RULES table
-- ============================================

-- Add pass_expression and fail_expression columns
ALTER TABLE rules 
ADD COLUMN IF NOT EXISTS pass_expression TEXT,
ADD COLUMN IF NOT EXISTS fail_expression TEXT;

-- Add policy_id to link rules to specific policies (optional, can be NULL for global rules)
ALTER TABLE rules 
ADD COLUMN IF NOT EXISTS policy_id INTEGER,
ADD CONSTRAINT rules_policy_id_fkey 
  FOREIGN KEY (policy_id) 
  REFERENCES policies(id) 
  ON DELETE CASCADE;

-- Migrate existing expression data to pass_expression for backward compatibility
UPDATE rules 
SET pass_expression = expression 
WHERE expression IS NOT NULL AND pass_expression IS NULL;

-- Add index for faster policy-based rule queries
CREATE INDEX IF NOT EXISTS idx_rules_policy_id ON rules(policy_id);

-- Add comments for documentation
COMMENT ON COLUMN rules.pass_expression IS 'Expression that must be TRUE for the Pass path';
COMMENT ON COLUMN rules.fail_expression IS 'Expression that must be TRUE for the Fail path. If both pass and fail are FALSE, Not Sure path is taken.';
COMMENT ON COLUMN rules.policy_id IS 'Optional: Links rule to a specific policy. NULL means rule is global/reusable.';

-- ============================================
-- 2. Update RULE_ATTRIBUTES table (Optional)
-- ============================================

-- Add policy_id to rule_attributes for better tracking (optional)
-- This helps track which attributes are used in which policies
ALTER TABLE rule_attributes 
ADD COLUMN IF NOT EXISTS policy_id INTEGER,
ADD CONSTRAINT rule_attributes_policy_id_fkey 
  FOREIGN KEY (policy_id) 
  REFERENCES policies(id) 
  ON DELETE CASCADE;

-- Add index for faster policy-based attribute queries
CREATE INDEX IF NOT EXISTS idx_rule_attributes_policy_id ON rule_attributes(policy_id);

-- Add comment
COMMENT ON COLUMN rule_attributes.policy_id IS 'Optional: Links rule-attribute relationship to a specific policy for tracking.';

-- ============================================
-- 3. Update constraints (if needed)
-- ============================================

-- Remove the unique constraint on rule name if it exists (to allow same rule name in different policies)
-- Uncomment the following lines if you want rules to be policy-specific
-- ALTER TABLE rules DROP CONSTRAINT IF EXISTS rules_name_key;
-- ALTER TABLE rules ADD CONSTRAINT rules_name_policy_unique UNIQUE (name, policy_id);

-- ============================================
-- 4. Sample data update (optional)
-- ============================================

-- Example: Update existing rules to have both pass and fail expressions
-- UPDATE rules 
-- SET 
--   pass_expression = '[Bureau.Credit Score] > 600',
--   fail_expression = '[Bureau.Credit Score] < 400'
-- WHERE name = 'Credit Score Check';

-- ============================================
-- 5. Verification queries
-- ============================================

-- Verify the changes (uncomment to run)
/*
-- Check rules table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'rules' 
ORDER BY ordinal_position;

-- Check rule_attributes table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'rule_attributes' 
ORDER BY ordinal_position;

-- Check rules with policy links
SELECT r.id, r.name, r.policy_id, p.name as policy_name, 
       r.pass_expression, r.fail_expression
FROM rules r
LEFT JOIN policies p ON r.policy_id = p.id;
*/
