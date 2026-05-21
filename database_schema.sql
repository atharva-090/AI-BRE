-- =============================================================================
-- Visual BRE Platform - Complete Database Schema
-- =============================================================================
-- This script creates the entire database schema for the AI-powered Visual
-- Business Rules Engine (BRE) platform from scratch.
--
-- Target: PostgreSQL 14+
-- Run as: psql -U postgres -d postgres -f database_schema.sql
-- =============================================================================

-- =============================================================================
-- EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 1. CATEGORIES TABLE
-- Logical grouping of attributes (e.g., "Bureau", "Bank", "Applicant")
-- =============================================================================
CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);

-- =============================================================================
-- 2. ATTRIBUTES TABLE
-- Specific data points within a category (e.g., "Credit Score" in "Bureau")
-- =============================================================================
CREATE TABLE IF NOT EXISTS attributes (
    id          SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name        VARCHAR(255) NOT NULL,
    data_type   VARCHAR(50)  NOT NULL CHECK (data_type IN ('string','number','boolean','date','object','array')),
    description TEXT,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (category_id, name)
);

CREATE INDEX IF NOT EXISTS idx_attributes_category ON attributes(category_id);


-- =============================================================================
-- 3. POLICIES TABLE
-- The primary workflow artifact: a visual flowchart of connected rules
-- =============================================================================
CREATE TABLE IF NOT EXISTS policies (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    description TEXT,
    status      VARCHAR(50)  NOT NULL DEFAULT 'Draft'
                CHECK (status IN ('Draft','Active','Inactive','Archived')),
    canvas_json JSONB,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_policies_status ON policies(status);
CREATE INDEX IF NOT EXISTS idx_policies_name   ON policies(name);

-- =============================================================================
-- 4. RULES TABLE
-- Reusable rule definitions with pass/fail/not-sure logic
-- =============================================================================
CREATE TABLE IF NOT EXISTS rules (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255) NOT NULL,
    expression      TEXT,
    pass_expression TEXT,
    fail_expression TEXT,
    description     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    policy_id       INTEGER REFERENCES policies(id) ON DELETE CASCADE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rules_policy ON rules(policy_id);
CREATE INDEX IF NOT EXISTS idx_rules_active ON rules(is_active);

COMMENT ON COLUMN rules.pass_expression IS 'Expression that must be TRUE for the Pass path';
COMMENT ON COLUMN rules.fail_expression IS 'Expression that must be TRUE for the Fail path';
COMMENT ON COLUMN rules.policy_id       IS 'Optional link to a specific policy. NULL = global rule';


-- =============================================================================
-- 5. RULE_ATTRIBUTES TABLE
-- Many-to-many link between rules and the attributes they reference
-- =============================================================================
CREATE TABLE IF NOT EXISTS rule_attributes (
    rule_id      INTEGER NOT NULL REFERENCES rules(id) ON DELETE CASCADE,
    attribute_id INTEGER NOT NULL REFERENCES attributes(id) ON DELETE CASCADE,
    policy_id    INTEGER REFERENCES policies(id) ON DELETE CASCADE,
    PRIMARY KEY (rule_id, attribute_id)
);

CREATE INDEX IF NOT EXISTS idx_rule_attrs_policy ON rule_attributes(policy_id);

-- =============================================================================
-- 6. POLICY_NODES TABLE
-- Nodes on the visual canvas (start, rule, end)
-- =============================================================================
CREATE TABLE IF NOT EXISTS policy_nodes (
    id              SERIAL PRIMARY KEY,
    policy_id       INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    node_id         VARCHAR(100) NOT NULL,
    node_type       VARCHAR(20)  NOT NULL CHECK (node_type IN ('start','rule','end')),
    name            VARCHAR(255) NOT NULL,
    expression      TEXT,
    pass_expression TEXT,
    fail_expression TEXT,
    description     TEXT,
    position_x      INTEGER NOT NULL DEFAULT 0,
    position_y      INTEGER NOT NULL DEFAULT 0,
    result_type     VARCHAR(50),
    rule_id         INTEGER REFERENCES rules(id) ON DELETE SET NULL,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (policy_id, node_id)
);

CREATE INDEX IF NOT EXISTS idx_policy_nodes_policy ON policy_nodes(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_nodes_type   ON policy_nodes(node_type);
CREATE INDEX IF NOT EXISTS idx_policy_nodes_rule   ON policy_nodes(rule_id);

COMMENT ON COLUMN policy_nodes.pass_expression IS 'Pass-path expression (TRUE -> green output)';
COMMENT ON COLUMN policy_nodes.fail_expression IS 'Fail-path expression (TRUE -> red output)';
COMMENT ON COLUMN policy_nodes.result_type     IS 'For end nodes: eligible / not-eligible / etc.';


-- =============================================================================
-- 7. POLICY_CONNECTIONS TABLE
-- Edges between nodes on the canvas (with pass / fail / not-sure handles)
-- =============================================================================
CREATE TABLE IF NOT EXISTS policy_connections (
    id              SERIAL PRIMARY KEY,
    policy_id       INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    connection_id   VARCHAR(100) NOT NULL,
    source_node_id  VARCHAR(100) NOT NULL,
    target_node_id  VARCHAR(100) NOT NULL,
    source_handle   VARCHAR(20),
    target_handle   VARCHAR(20),
    animated        BOOLEAN DEFAULT TRUE,
    stroke_color    VARCHAR(7) DEFAULT '#3b82f6',
    stroke_width    INTEGER    DEFAULT 2,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (policy_id, connection_id),
    FOREIGN KEY (policy_id, source_node_id)
        REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE,
    FOREIGN KEY (policy_id, target_node_id)
        REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_policy_conns_policy ON policy_connections(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_conns_source ON policy_connections(source_node_id);
CREATE INDEX IF NOT EXISTS idx_policy_conns_target ON policy_connections(target_node_id);

-- =============================================================================
-- 8. OUTPUT_PARAMETERS TABLE
-- Master list of available output parameters (status, score, message, etc.)
-- =============================================================================
CREATE TABLE IF NOT EXISTS output_parameters (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL UNIQUE,
    data_type   VARCHAR(50)  NOT NULL
                CHECK (data_type IN ('string','number','boolean','object','array')),
    description TEXT,
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_output_params_active ON output_parameters(is_active);
CREATE INDEX IF NOT EXISTS idx_output_params_name   ON output_parameters(name);


-- =============================================================================
-- 9. POLICY_OUTPUT_PARAMETERS TABLE
-- Links a policy to the output parameters it exposes
-- =============================================================================
CREATE TABLE IF NOT EXISTS policy_output_parameters (
    id                  SERIAL PRIMARY KEY,
    policy_id           INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    output_parameter_id INTEGER NOT NULL REFERENCES output_parameters(id) ON DELETE CASCADE,
    is_required         BOOLEAN DEFAULT FALSE,
    display_order       INTEGER DEFAULT 0,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (policy_id, output_parameter_id)
);

CREATE INDEX IF NOT EXISTS idx_policy_op_policy ON policy_output_parameters(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_op_param  ON policy_output_parameters(output_parameter_id);

-- =============================================================================
-- 10. OUTPUT_CONFIGURATIONS TABLE
-- Path-based output values for end nodes
-- (e.g., on rule-1=pass + rule-2=fail -> set status="approved")
-- =============================================================================
CREATE TABLE IF NOT EXISTS output_configurations (
    id              SERIAL PRIMARY KEY,
    policy_id       INTEGER NOT NULL,
    node_id         VARCHAR(255) NOT NULL,
    output_name     VARCHAR(255) NOT NULL,
    output_type     VARCHAR(20)  NOT NULL
                    CHECK (output_type IN ('static','dynamic','multiple')),
    output_value    TEXT,
    priority        INTEGER DEFAULT 999,
    execution_path  JSONB NOT NULL,
    description     TEXT,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE,
    FOREIGN KEY (policy_id, node_id) REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_output_configs_policy_node ON output_configurations(policy_id, node_id);
CREATE INDEX IF NOT EXISTS idx_output_configs_path        ON output_configurations USING GIN (execution_path);
CREATE INDEX IF NOT EXISTS idx_output_configs_priority    ON output_configurations(priority);

COMMENT ON COLUMN output_configurations.execution_path IS
    'JSON map of rule outcomes that trigger this output. e.g. {"rule_1":"pass","rule_2":"fail"}';


-- =============================================================================
-- 11. POLICY_EXECUTION_CACHE TABLE
-- Denormalized policy structure for sub-millisecond execution by the Rust BRE
-- =============================================================================
CREATE TABLE IF NOT EXISTS policy_execution_cache (
    id                  SERIAL PRIMARY KEY,
    policy_id           INTEGER NOT NULL UNIQUE REFERENCES policies(id) ON DELETE CASCADE,
    policy_name         VARCHAR(255) NOT NULL,
    policy_status       VARCHAR(50)  NOT NULL,
    execution_data      JSONB NOT NULL,

    -- Deployment tracking
    is_deployed         BOOLEAN DEFAULT FALSE,
    deployed_version    VARCHAR(50),
    deployed_at         TIMESTAMP WITH TIME ZONE,
    deployed_by         VARCHAR(255),
    deployment_status   VARCHAR(50) DEFAULT 'draft',

    -- API documentation
    url                 TEXT,
    api_endpoint        TEXT,
    request_format      JSONB,
    response_format     JSONB,
    api_key             TEXT,

    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pec_policy_id          ON policy_execution_cache(policy_id);
CREATE INDEX IF NOT EXISTS idx_pec_data               ON policy_execution_cache USING GIN (execution_data);
CREATE INDEX IF NOT EXISTS idx_pec_deployed           ON policy_execution_cache(is_deployed, deployment_status);
CREATE INDEX IF NOT EXISTS idx_pec_policy_deployed    ON policy_execution_cache(policy_id, is_deployed);

-- =============================================================================
-- 12. TRIGGERS - keep updated_at columns fresh
-- =============================================================================
CREATE OR REPLACE FUNCTION trg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t TEXT;
BEGIN
    FOR t IN SELECT unnest(ARRAY[
        'categories','attributes','policies','rules',
        'policy_nodes','output_parameters','output_configurations',
        'policy_execution_cache'
    ])
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS set_updated_at ON %I; '
            'CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I '
            'FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();', t, t);
    END LOOP;
END $$;


-- =============================================================================
-- 13. SEED DATA - Categories & Attributes
-- =============================================================================
INSERT INTO categories (id, name, description) VALUES
    (1, 'Applicant', 'Personal information about the loan applicant'),
    (2, 'Financial', 'Financial details and income information'),
    (3, 'Bureau',    'Credit bureau information'),
    (4, 'Property',  'Property and collateral details')
ON CONFLICT (id) DO NOTHING;

INSERT INTO attributes (id, category_id, name, data_type, description) VALUES
    (1, 1, 'Age',                  'number',  'Age of the applicant'),
    (2, 1, 'Employment Status',    'string',  'Current employment status'),
    (3, 2, 'Annual Income',        'number',  'Yearly income'),
    (4, 2, 'Debt to Income Ratio', 'number',  'DTI ratio as percentage'),
    (5, 3, 'Credit Score',         'number',  'FICO credit score'),
    (6, 3, 'Has Bankruptcy',       'boolean', 'Previous bankruptcy history'),
    (7, 4, 'Property Value',       'number',  'Estimated property value'),
    (8, 4, 'Loan Amount',          'number',  'Requested loan amount')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 14. SEED DATA - Output parameters
-- =============================================================================
INSERT INTO output_parameters (name, data_type, description) VALUES
    ('status',        'string',  'Execution status (success, error, warning)'),
    ('message',       'string',  'Human-readable message'),
    ('result',        'object',  'Main result data object'),
    ('error_code',    'string',  'Error code for failed executions'),
    ('error_message', 'string',  'Detailed error message'),
    ('data',          'object',  'Generic data output'),
    ('value',         'string',  'Generic value output'),
    ('approved',      'boolean', 'Approval status'),
    ('rejected',      'boolean', 'Rejection status'),
    ('score',         'number',  'Numeric score or rating'),
    ('category',      'string',  'Category classification'),
    ('priority',      'string',  'Priority level (high, medium, low)'),
    ('timestamp',     'string',  'Execution timestamp'),
    ('metadata',      'object',  'Additional metadata')
ON CONFLICT (name) DO NOTHING;


-- =============================================================================
-- 15. SEED DATA - Sample Rules
-- =============================================================================
INSERT INTO rules (id, name, expression, pass_expression, description, is_active) VALUES
    (1, 'Age Verification',     '[Applicant.Age] >= 18',                     '[Applicant.Age] >= 18',                     'Applicant must be at least 18',          TRUE),
    (2, 'Income Check',          '[Financial.Annual Income] >= 50000',        '[Financial.Annual Income] >= 50000',        'Minimum annual income requirement',      TRUE),
    (3, 'Credit Score Check',    '[Bureau.Credit Score] >= 650',              '[Bureau.Credit Score] >= 650',              'Minimum credit score requirement',       TRUE),
    (4, 'DTI Ratio Check',       '[Financial.Debt to Income Ratio] <= 43',    '[Financial.Debt to Income Ratio] <= 43',    'Maximum debt-to-income ratio',           TRUE),
    (5, 'Property Value Check',  '[Property.Property Value] >= 200000',       '[Property.Property Value] >= 200000',       'Minimum property value requirement',     TRUE),
    (6, 'Bankruptcy Check',      '[Bureau.Has Bankruptcy] == false',          '[Bureau.Has Bankruptcy] == false',          'No previous bankruptcy allowed',         TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO rule_attributes (rule_id, attribute_id) VALUES
    (1, 1), (2, 3), (3, 5), (4, 4), (5, 7), (6, 6)
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 16. SEED DATA - Sample Policy: Personal Loan Approval
-- =============================================================================
INSERT INTO policies (id, name, description, status) VALUES
    (1, 'Personal Loan Approval Policy',
        'Standard policy for personal loan applications up to $50,000',
        'Active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, pass_expression, position_x, position_y, result_type, rule_id) VALUES
    (1, 'start-1', 'start', 'Start Application',  NULL,                          NULL,                          100, 200, NULL,            NULL),
    (1, 'rule-1',  'rule',  'Age Verification',   '[Applicant.Age] >= 18',       '[Applicant.Age] >= 18',       300, 200, NULL,            1),
    (1, 'rule-2',  'rule',  'Income Check',       '[Financial.Annual Income] >= 50000', '[Financial.Annual Income] >= 50000', 500, 150, NULL, 2),
    (1, 'rule-3',  'rule',  'Credit Score Check', '[Bureau.Credit Score] >= 650', '[Bureau.Credit Score] >= 650', 500, 250, NULL,            3),
    (1, 'end-1',   'end',   'Approved',           NULL,                          NULL,                          700, 150, 'eligible',      NULL),
    (1, 'end-2',   'end',   'Rejected - Age',     NULL,                          NULL,                          500, 50,  'not-eligible',  NULL),
    (1, 'end-3',   'end',   'Rejected - Income',  NULL,                          NULL,                          700, 100, 'not-eligible',  NULL),
    (1, 'end-4',   'end',   'Rejected - Credit',  NULL,                          NULL,                          700, 300, 'not-eligible',  NULL)
ON CONFLICT (policy_id, node_id) DO NOTHING;

INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, stroke_color) VALUES
    (1, 'conn-1-1', 'start-1', 'rule-1', NULL,   '#3b82f6'),
    (1, 'conn-1-2', 'rule-1',  'rule-2', 'pass', '#10b981'),
    (1, 'conn-1-3', 'rule-1',  'end-2',  'fail', '#ef4444'),
    (1, 'conn-1-4', 'rule-2',  'rule-3', 'pass', '#10b981'),
    (1, 'conn-1-5', 'rule-2',  'end-3',  'fail', '#ef4444'),
    (1, 'conn-1-6', 'rule-3',  'end-1',  'pass', '#10b981'),
    (1, 'conn-1-7', 'rule-3',  'end-4',  'fail', '#ef4444')
ON CONFLICT (policy_id, connection_id) DO NOTHING;


-- =============================================================================
-- 17. KEEP ID SEQUENCES IN SYNC WITH SEED DATA
-- =============================================================================
SELECT setval('categories_id_seq',  COALESCE((SELECT MAX(id) FROM categories),  1), TRUE);
SELECT setval('attributes_id_seq',  COALESCE((SELECT MAX(id) FROM attributes),  1), TRUE);
SELECT setval('policies_id_seq',    COALESCE((SELECT MAX(id) FROM policies),    1), TRUE);
SELECT setval('rules_id_seq',       COALESCE((SELECT MAX(id) FROM rules),       1), TRUE);

-- =============================================================================
-- 18. POST-INSTALL VERIFICATION
-- =============================================================================
DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '================================================================';
    RAISE NOTICE 'Visual BRE Platform schema created successfully';
    RAISE NOTICE '================================================================';
    RAISE NOTICE 'Tables: categories, attributes, policies, rules, rule_attributes,';
    RAISE NOTICE '        policy_nodes, policy_connections, output_parameters,';
    RAISE NOTICE '        policy_output_parameters, output_configurations,';
    RAISE NOTICE '        policy_execution_cache';
    RAISE NOTICE 'Seed data: 4 categories, 8 attributes, 6 rules,';
    RAISE NOTICE '           14 output parameters, 1 sample policy';
    RAISE NOTICE '================================================================';
END $$;

-- Quick health check
SELECT 'categories'                AS table_name, COUNT(*)::TEXT AS rows FROM categories
UNION ALL SELECT 'attributes',                COUNT(*)::TEXT FROM attributes
UNION ALL SELECT 'policies',                  COUNT(*)::TEXT FROM policies
UNION ALL SELECT 'rules',                     COUNT(*)::TEXT FROM rules
UNION ALL SELECT 'rule_attributes',           COUNT(*)::TEXT FROM rule_attributes
UNION ALL SELECT 'policy_nodes',              COUNT(*)::TEXT FROM policy_nodes
UNION ALL SELECT 'policy_connections',        COUNT(*)::TEXT FROM policy_connections
UNION ALL SELECT 'output_parameters',         COUNT(*)::TEXT FROM output_parameters
UNION ALL SELECT 'policy_output_parameters',  COUNT(*)::TEXT FROM policy_output_parameters
UNION ALL SELECT 'output_configurations',     COUNT(*)::TEXT FROM output_configurations
UNION ALL SELECT 'policy_execution_cache',    COUNT(*)::TEXT FROM policy_execution_cache;
