-- Migration: Create Output Configuration Tables
-- Description: Add support for configuring multiple outputs per end node with trigger-based routing
-- Date: 2025-10-26

-- Create output_configurations table
CREATE TABLE IF NOT EXISTS output_configurations (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL,
    node_id VARCHAR(255) NOT NULL,
    output_name VARCHAR(255) NOT NULL,
    output_type VARCHAR(20) NOT NULL CHECK (output_type IN ('static', 'dynamic')),
    output_value TEXT NOT NULL,
    priority INTEGER DEFAULT 999,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE,
    FOREIGN KEY (policy_id, node_id) REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE
);

-- Create output_triggers table (maps which connections trigger which outputs)
CREATE TABLE IF NOT EXISTS output_triggers (
    id SERIAL PRIMARY KEY,
    output_config_id INTEGER NOT NULL,
    connection_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (output_config_id) REFERENCES output_configurations(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_output_configs_policy_node ON output_configurations(policy_id, node_id);
CREATE INDEX IF NOT EXISTS idx_output_triggers_config ON output_triggers(output_config_id);
CREATE INDEX IF NOT EXISTS idx_output_triggers_connection ON output_triggers(connection_id);

-- Add updated_at trigger for output_configurations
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

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Output configuration tables created successfully';
END $$;
