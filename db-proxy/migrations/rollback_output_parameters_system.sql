-- Rollback: Output Parameters System
-- Description: Removes output parameters tables and related objects
-- Date: 2025-10-28

-- ============================================================================
-- WARNING: This will delete all output parameter configurations
-- ============================================================================

-- Drop view
DROP VIEW IF EXISTS policy_output_parameters_view;

-- Drop trigger and function
DROP TRIGGER IF EXISTS trigger_update_output_parameters_updated_at ON output_parameters;
DROP FUNCTION IF EXISTS update_output_parameters_updated_at();

-- Drop tables (CASCADE will remove foreign key constraints)
DROP TABLE IF EXISTS policy_output_parameters CASCADE;
DROP TABLE IF EXISTS output_parameters CASCADE;

-- Verify rollback
SELECT 'Rollback complete - output parameters system removed' as status;
