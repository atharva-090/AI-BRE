-- Migration: Create Output Configuration Tables V2 (Path-Based)
-- Description: Support for complex execution path combinations
-- Date: 2025-10-26

-- Drop old tables if they exist
DROP TABLE IF EXISTS output_triggers;
DROP TABLE IF EXISTS output_configurations;

-- Create output_configurations table with execution path support
CREATE TABLE IF NOT EXISTS output_configurations (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL,
    node_id VARCHAR(255) NOT NULL,
    output_name VARCHAR(255) NOT NULL,
    output_type VARCHAR(20) NOT NULL CHECK (output_type IN ('static', 'dynamic')),
    output_value TEXT NOT NULL,
    priority INTEGER DEFAULT 999,
    -- Execution path stores the combination of rule results that trigger this output
    -- Format: {"rule_1": "pass", "rule_2": "fail", "rule_3": "not-sure"}
    -- Can also use connection IDs: {"conn-1-fail": true, "conn-2-pass": true}
    execution_path JSONB NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE,
    FOREIGN KEY (policy_id, node_id) REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_output_configs_policy_node ON output_configurations(policy_id, node_id);
CREATE INDEX IF NOT EXISTS idx_output_configs_path ON output_configurations USING GIN (execution_path);
CREATE INDEX IF NOT EXISTS idx_output_configs_priority ON output_configurations(priority);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_output_config_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_output_config_timestamp
    BEFORE UPDATE ON output_configurations
    FOR EACH ROW
    EXECUTE FUNCTION update_output_config_timestamp();

-- Example data for documentation
-- INSERT INTO output_configurations (policy_id, node_id, output_name, output_type, output_value, priority, execution_path)
-- VALUES (
--     1, 
--     'end-approved', 
--     'Low Risk Approval',
--     'static',
--     '{"interest_rate": "12%", "loan_term": "2.5 years"}',
--     1,
--     '{"rule_credit": "fail", "rule_income": "not-sure", "rule_employment": "fail"}'::jsonb
-- );

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Output configuration tables V2 (path-based) created successfully';
END $$;
