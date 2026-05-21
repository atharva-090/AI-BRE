-- Migration: Create Output Parameters System
-- Description: Creates tables for global output parameters management with policy-level selection
-- Date: 2025-10-28

-- ============================================================================
-- 1. Create output_parameters table (Master List)
-- ============================================================================

CREATE TABLE IF NOT EXISTS output_parameters (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    data_type VARCHAR(50) NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'object', 'array')),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_output_parameters_active ON output_parameters(is_active);
CREATE INDEX IF NOT EXISTS idx_output_parameters_name ON output_parameters(name);

-- ============================================================================
-- 2. Create policy_output_parameters table (Policy Selection)
-- ============================================================================

CREATE TABLE IF NOT EXISTS policy_output_parameters (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    output_parameter_id INTEGER NOT NULL REFERENCES output_parameters(id) ON DELETE CASCADE,
    is_required BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(policy_id, output_parameter_id)
);

-- Indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_policy_output_params_policy ON policy_output_parameters(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_output_params_output ON policy_output_parameters(output_parameter_id);

-- ============================================================================
-- 3. Insert common output parameters
-- ============================================================================

INSERT INTO output_parameters (name, data_type, description) VALUES
    ('status', 'string', 'Execution status (success, error, warning)'),
    ('message', 'string', 'Human-readable message or description'),
    ('result', 'object', 'Main result data object'),
    ('error_code', 'string', 'Error code for failed executions'),
    ('error_message', 'string', 'Detailed error message'),
    ('data', 'object', 'Generic data output'),
    ('value', 'string', 'Generic value output'),
    ('approved', 'boolean', 'Approval status'),
    ('rejected', 'boolean', 'Rejection status'),
    ('score', 'number', 'Numeric score or rating'),
    ('category', 'string', 'Category classification'),
    ('priority', 'string', 'Priority level (high, medium, low)'),
    ('timestamp', 'string', 'Execution timestamp'),
    ('metadata', 'object', 'Additional metadata')
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 4. Migration from existing data (if applicable)
-- ============================================================================

-- Note: If you have existing output configurations in the future,
-- you can add migration logic here to populate output_parameters
-- and policy_output_parameters tables from that data.

-- ============================================================================
-- 5. Create updated_at trigger for output_parameters
-- ============================================================================

CREATE OR REPLACE FUNCTION update_output_parameters_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_output_parameters_updated_at
    BEFORE UPDATE ON output_parameters
    FOR EACH ROW
    EXECUTE FUNCTION update_output_parameters_updated_at();

-- ============================================================================
-- 6. Create view for easy querying
-- ============================================================================

CREATE OR REPLACE VIEW policy_output_parameters_view AS
SELECT 
    pop.id,
    pop.policy_id,
    p.name as policy_name,
    pop.output_parameter_id,
    op.name as parameter_name,
    op.data_type,
    op.description,
    pop.is_required,
    pop.display_order,
    pop.created_at
FROM policy_output_parameters pop
JOIN policies p ON pop.policy_id = p.id
JOIN output_parameters op ON pop.output_parameter_id = op.id
WHERE op.is_active = true
ORDER BY pop.policy_id, pop.display_order;

-- ============================================================================
-- Migration Complete
-- ============================================================================

-- Verify migration
SELECT 'Output Parameters Created:' as status, COUNT(*) as count FROM output_parameters;
SELECT 'Policy Output Parameters Linked:' as status, COUNT(*) as count FROM policy_output_parameters;
SELECT 'Policies with Output Parameters:' as status, COUNT(DISTINCT policy_id) as count FROM policy_output_parameters;