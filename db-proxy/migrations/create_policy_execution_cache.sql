-- ============================================
-- POLICY EXECUTION CACHE TABLE
-- ============================================
-- This table stores a denormalized, execution-ready version of each policy
-- for fast BRE testing without multiple table joins

CREATE TABLE IF NOT EXISTS policy_execution_cache (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL UNIQUE REFERENCES policies(id) ON DELETE CASCADE,
    policy_name VARCHAR(255) NOT NULL,
    policy_status VARCHAR(50) NOT NULL,
    
    -- Complete execution-ready JSON structure
    execution_data JSONB NOT NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Index for fast lookups
    CONSTRAINT unique_policy_execution UNIQUE (policy_id)
);

-- Index for fast policy_id lookups
CREATE INDEX IF NOT EXISTS idx_policy_execution_cache_policy_id ON policy_execution_cache(policy_id);

-- Index for JSONB queries (if needed)
CREATE INDEX IF NOT EXISTS idx_policy_execution_cache_data ON policy_execution_cache USING GIN (execution_data);

-- Comments
COMMENT ON TABLE policy_execution_cache IS 'Denormalized execution-ready policy data for fast BRE testing';
COMMENT ON COLUMN policy_execution_cache.execution_data IS 'Complete policy structure including nodes, connections, rules, attributes, and outputs in execution-ready format';

-- ============================================
-- EXECUTION DATA JSON STRUCTURE
-- ============================================
/*
{
  "policy": {
    "id": 1,
    "name": "Loan Approval Policy",
    "status": "Active"
  },
  "nodes": [
    {
      "node_id": "start-1",
      "node_type": "start",
      "name": "Start"
    },
    {
      "node_id": "rule-1",
      "node_type": "rule",
      "name": "Income Check",
      "pass_expression": "annual_income >= 50000",
      "fail_expression": "annual_income < 50000",
      "attributes": [
        {
          "name": "annual_income",
          "full_name": "Customer.annual_income",
          "data_type": "number"
        }
      ]
    },
    {
      "node_id": "end-1",
      "node_type": "end",
      "name": "Approved",
      "result_type": "approved",
      "outputs": [
        {
          "priority": 1,
          "execution_path": {
            "rule-1": "pass",
            "rule-2": "pass"
          },
          "static_outputs": [
            {
              "field_name": "approved",
              "value": "true"
            }
          ],
          "dynamic_outputs": [
            {
              "field_name": "loan_amount",
              "expression": "{Customer.annual_income} * 0.3"
            }
          ]
        }
      ]
    }
  ],
  "connections": [
    {
      "source_node_id": "start-1",
      "target_node_id": "rule-1",
      "source_handle": null
    },
    {
      "source_node_id": "rule-1",
      "target_node_id": "end-1",
      "source_handle": "pass"
    }
  ],
  "attributes": [
    {
      "name": "annual_income",
      "full_name": "Customer.annual_income",
      "category": "Customer",
      "data_type": "number"
    }
  ]
}
*/
