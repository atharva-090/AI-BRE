-- Rollback Migration: Remove Output Configuration Tables
-- Description: Removes output configuration functionality
-- Date: 2025-10-26

-- Drop triggers first
DROP TRIGGER IF EXISTS trigger_update_output_config_timestamp ON output_configurations;
DROP FUNCTION IF EXISTS update_output_config_timestamp();

-- Drop indexes
DROP INDEX IF EXISTS idx_output_triggers_connection;
DROP INDEX IF EXISTS idx_output_triggers_config;
DROP INDEX IF EXISTS idx_output_configs_policy_node;

-- Drop tables (in reverse order due to foreign keys)
DROP TABLE IF EXISTS output_triggers;
DROP TABLE IF EXISTS output_configurations;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Output configuration tables removed successfully';
END $$;
