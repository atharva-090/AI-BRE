-- Sample Data for Visual BRE Platform
-- This script creates complete sample data for 2 policies with nodes and connections

-- First, let's create the new tables (run these if not already created)
CREATE TABLE IF NOT EXISTS policy_nodes (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    node_id VARCHAR(50) NOT NULL,
    node_type VARCHAR(20) NOT NULL,
    name VARCHAR(255) NOT NULL,
    expression TEXT,
    description TEXT,
    position_x INTEGER NOT NULL,
    position_y INTEGER NOT NULL,
    result_type VARCHAR(50),
    rule_id INTEGER REFERENCES rules(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(policy_id, node_id)
);

CREATE TABLE IF NOT EXISTS policy_connections (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    connection_id VARCHAR(50) NOT NULL,
    source_node_id VARCHAR(50) NOT NULL,
    target_node_id VARCHAR(50) NOT NULL,
    source_handle VARCHAR(20),
    animated BOOLEAN DEFAULT true,
    stroke_color VARCHAR(7),
    stroke_width INTEGER DEFAULT 2,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (policy_id, source_node_id) REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE,
    FOREIGN KEY (policy_id, target_node_id) REFERENCES policy_nodes(policy_id, node_id) ON DELETE CASCADE,
    UNIQUE(policy_id, connection_id)
);

-- Remove canvas_json column if it exists
ALTER TABLE policies DROP COLUMN IF EXISTS canvas_json;

-- Insert sample categories and attributes (if not already present)
INSERT INTO categories (id, name, description) VALUES 
(1, 'Applicant', 'Personal information about the loan applicant'),
(2, 'Financial', 'Financial details and income information'),
(3, 'Bureau', 'Credit bureau information'),
(4, 'Property', 'Property and collateral details')
ON CONFLICT (id) DO NOTHING;

INSERT INTO attributes (id, category_id, name, data_type, description) VALUES 
(1, 1, 'Age', 'number', 'Age of the applicant'),
(2, 1, 'Employment Status', 'string', 'Current employment status'),
(3, 2, 'Annual Income', 'number', 'Yearly income in dollars'),
(4, 2, 'Debt to Income Ratio', 'number', 'DTI ratio as percentage'),
(5, 3, 'Credit Score', 'number', 'FICO credit score'),
(6, 3, 'Has Bankruptcy', 'boolean', 'Previous bankruptcy history'),
(7, 4, 'Property Value', 'number', 'Estimated property value'),
(8, 4, 'Loan Amount', 'number', 'Requested loan amount')
ON CONFLICT (id) DO NOTHING;

-- Insert sample rules
INSERT INTO rules (id, name, expression, description, is_active) VALUES 
(1, 'Age Verification', '[Applicant.Age] >= 18', 'Applicant must be at least 18 years old', true),
(2, 'Income Check', '[Financial.Annual Income] >= 50000', 'Minimum annual income requirement', true),
(3, 'Credit Score Check', '[Bureau.Credit Score] >= 650', 'Minimum credit score requirement', true),
(4, 'DTI Ratio Check', '[Financial.Debt to Income Ratio] <= 43', 'Maximum debt-to-income ratio', true),
(5, 'Property Value Check', '[Property.Property Value] >= 200000', 'Minimum property value requirement', true),
(6, 'Bankruptcy Check', '[Bureau.Has Bankruptcy] == false', 'No previous bankruptcy allowed', true)
ON CONFLICT (id) DO NOTHING;

-- Link rules to attributes
INSERT INTO rule_attributes (rule_id, attribute_id) VALUES 
(1, 1), -- Age Verification uses Age
(2, 3), -- Income Check uses Annual Income
(3, 5), -- Credit Score Check uses Credit Score
(4, 4), -- DTI Ratio Check uses Debt to Income Ratio
(5, 7), -- Property Value Check uses Property Value
(6, 6)  -- Bankruptcy Check uses Has Bankruptcy
ON CONFLICT DO NOTHING;

-- ========================================
-- POLICY 1: Personal Loan Approval Policy
-- ========================================

-- Insert Policy 1
INSERT INTO policies (id, name, description, status) VALUES 
(1, 'Personal Loan Approval Policy', 'Standard policy for personal loan applications up to $50,000', 'Active')
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status;

-- Policy 1 Nodes
INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, position_x, position_y, result_type, rule_id) VALUES 
-- Start Node
(1, 'start-1', 'start', 'Start Application', NULL, 100, 200, NULL, NULL),

-- Rule Nodes
(1, 'rule-1', 'rule', 'Age Verification', '[Applicant.Age] >= 18', 300, 200, NULL, 1),
(1, 'rule-2', 'rule', 'Income Check', '[Financial.Annual Income] >= 50000', 500, 150, NULL, 2),
(1, 'rule-3', 'rule', 'Credit Score Check', '[Bureau.Credit Score] >= 650', 500, 250, NULL, 3),

-- End Nodes
(1, 'end-1', 'end', 'Approved', NULL, 700, 150, 'eligible', NULL),
(1, 'end-2', 'end', 'Rejected - Age', NULL, 500, 50, 'not-eligible', NULL),
(1, 'end-3', 'end', 'Rejected - Income', NULL, 700, 100, 'not-eligible', NULL),
(1, 'end-4', 'end', 'Rejected - Credit', NULL, 700, 300, 'not-eligible', NULL)
ON CONFLICT (policy_id, node_id) DO UPDATE SET 
    name = EXCLUDED.name,
    expression = EXCLUDED.expression,
    position_x = EXCLUDED.position_x,
    position_y = EXCLUDED.position_y;

-- Policy 1 Connections
INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, stroke_color, stroke_width) VALUES 
-- Start to Age Check
(1, 'conn-1-1', 'start-1', 'rule-1', NULL, '#3b82f6', 2),

-- Age Check outcomes
(1, 'conn-1-2', 'rule-1', 'rule-2', 'pass', '#10b981', 2),
(1, 'conn-1-3', 'rule-1', 'end-2', 'fail', '#ef4444', 2),

-- Income Check outcomes
(1, 'conn-1-4', 'rule-2', 'rule-3', 'pass', '#10b981', 2),
(1, 'conn-1-5', 'rule-2', 'end-3', 'fail', '#ef4444', 2),

-- Credit Score outcomes
(1, 'conn-1-6', 'rule-3', 'end-1', 'pass', '#10b981', 2),
(1, 'conn-1-7', 'rule-3', 'end-4', 'fail', '#ef4444', 2)
ON CONFLICT (policy_id, connection_id) DO UPDATE SET 
    source_node_id = EXCLUDED.source_node_id,
    target_node_id = EXCLUDED.target_node_id,
    source_handle = EXCLUDED.source_handle,
    stroke_color = EXCLUDED.stroke_color;

-- ========================================
-- POLICY 2: Mortgage Loan Approval Policy
-- ========================================

-- Insert Policy 2
INSERT INTO policies (id, name, description, status) VALUES 
(2, 'Mortgage Loan Approval Policy', 'Comprehensive policy for mortgage loan applications', 'Active')
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status;

-- Policy 2 Nodes
INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, position_x, position_y, result_type, rule_id) VALUES 
-- Start Node
(2, 'start-2', 'start', 'Start Mortgage Application', NULL, 50, 300, NULL, NULL),

-- Rule Nodes
(2, 'rule-2-1', 'rule', 'Age & Employment Check', '[Applicant.Age] >= 21 AND [Applicant.Employment Status] == "Employed"', 250, 300, NULL, NULL),
(2, 'rule-2-2', 'rule', 'Income Verification', '[Financial.Annual Income] >= 75000', 450, 200, NULL, 2),
(2, 'rule-2-3', 'rule', 'DTI Ratio Check', '[Financial.Debt to Income Ratio] <= 43', 450, 350, NULL, 4),
(2, 'rule-2-4', 'rule', 'Credit & Bankruptcy Check', '[Bureau.Credit Score] >= 650 AND [Bureau.Has Bankruptcy] == false', 650, 250, NULL, NULL),
(2, 'rule-2-5', 'rule', 'Property Value Check', '[Property.Property Value] >= 200000', 850, 250, NULL, 5),

-- End Nodes
(2, 'end-2-1', 'end', 'Mortgage Approved', NULL, 1050, 200, 'eligible', NULL),
(2, 'end-2-2', 'end', 'Rejected - Eligibility', NULL, 450, 100, 'not-eligible', NULL),
(2, 'end-2-3', 'end', 'Rejected - Income', NULL, 650, 150, 'not-eligible', NULL),
(2, 'end-2-4', 'end', 'Rejected - DTI', NULL, 650, 400, 'not-eligible', NULL),
(2, 'end-2-5', 'end', 'Rejected - Credit/Bankruptcy', NULL, 850, 350, 'not-eligible', NULL),
(2, 'end-2-6', 'end', 'Rejected - Property Value', NULL, 1050, 300, 'not-eligible', NULL)
ON CONFLICT (policy_id, node_id) DO UPDATE SET 
    name = EXCLUDED.name,
    expression = EXCLUDED.expression,
    position_x = EXCLUDED.position_x,
    position_y = EXCLUDED.position_y;

-- Policy 2 Connections
INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, stroke_color, stroke_width) VALUES 
-- Start to Age & Employment Check
(2, 'conn-2-1', 'start-2', 'rule-2-1', NULL, '#3b82f6', 2),

-- Age & Employment Check outcomes
(2, 'conn-2-2', 'rule-2-1', 'rule-2-2', 'pass', '#10b981', 2),
(2, 'conn-2-3', 'rule-2-1', 'rule-2-3', 'not-sure', '#f59e0b', 2),
(2, 'conn-2-4', 'rule-2-1', 'end-2-2', 'fail', '#ef4444', 2),

-- Income Verification outcomes
(2, 'conn-2-5', 'rule-2-2', 'rule-2-4', 'pass', '#10b981', 2),
(2, 'conn-2-6', 'rule-2-2', 'end-2-3', 'fail', '#ef4444', 2),

-- DTI Ratio Check outcomes
(2, 'conn-2-7', 'rule-2-3', 'rule-2-4', 'pass', '#10b981', 2),
(2, 'conn-2-8', 'rule-2-3', 'end-2-4', 'fail', '#ef4444', 2),

-- Credit & Bankruptcy Check outcomes
(2, 'conn-2-9', 'rule-2-4', 'rule-2-5', 'pass', '#10b981', 2),
(2, 'conn-2-10', 'rule-2-4', 'end-2-5', 'fail', '#ef4444', 2),

-- Property Value Check outcomes
(2, 'conn-2-11', 'rule-2-5', 'end-2-1', 'pass', '#10b981', 2),
(2, 'conn-2-12', 'rule-2-5', 'end-2-6', 'fail', '#ef4444', 2)
ON CONFLICT (policy_id, connection_id) DO UPDATE SET 
    source_node_id = EXCLUDED.source_node_id,
    target_node_id = EXCLUDED.target_node_id,
    source_handle = EXCLUDED.source_handle,
    stroke_color = EXCLUDED.stroke_color;

-- Update sequence values to avoid conflicts
SELECT setval('policies_id_seq', (SELECT MAX(id) FROM policies));
SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));
SELECT setval('attributes_id_seq', (SELECT MAX(id) FROM attributes));
SELECT setval('rules_id_seq', (SELECT MAX(id) FROM rules));

-- Verification queries (uncomment to run)
/*
-- Check the created policies
SELECT p.id, p.name, p.status, 
       COUNT(pn.id) as node_count, 
       COUNT(pc.id) as connection_count
FROM policies p
LEFT JOIN policy_nodes pn ON p.id = pn.policy_id
LEFT JOIN policy_connections pc ON p.id = pc.policy_id
WHERE p.id IN (1, 2)
GROUP BY p.id, p.name, p.status
ORDER BY p.id;

-- Check nodes for each policy
SELECT policy_id, node_type, COUNT(*) as count
FROM policy_nodes 
WHERE policy_id IN (1, 2)
GROUP BY policy_id, node_type
ORDER BY policy_id, node_type;

-- Check connections for each policy
SELECT policy_id, source_handle, COUNT(*) as count
FROM policy_connections 
WHERE policy_id IN (1, 2)
GROUP BY policy_id, source_handle
ORDER BY policy_id, source_handle;
*/