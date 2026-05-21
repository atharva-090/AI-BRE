-- Migration: Add pass_expression and fail_expression to policy_nodes
-- Date: 2025-10-26
-- Description: Support dual-condition rule nodes (Pass/Fail with Not Sure as default)

-- Add new columns for pass and fail expressions
ALTER TABLE policy_nodes 
ADD COLUMN IF NOT EXISTS pass_expression TEXT,
ADD COLUMN IF NOT EXISTS fail_expression TEXT;

-- Update existing nodes to use pass_expression (backward compatibility)
UPDATE policy_nodes 
SET pass_expression = expression 
WHERE expression IS NOT NULL AND pass_expression IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN policy_nodes.pass_expression IS 'Expression that must be TRUE for the Pass path';
COMMENT ON COLUMN policy_nodes.fail_expression IS 'Expression that must be TRUE for the Fail path. If both pass and fail are FALSE, Not Sure path is taken.';
