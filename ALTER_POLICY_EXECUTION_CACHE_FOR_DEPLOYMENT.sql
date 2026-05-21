-- Add deployment tracking columns to policy_execution_cache table

ALTER TABLE policy_execution_cache 
ADD COLUMN IF NOT EXISTS is_deployed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS deployed_version VARCHAR(50),
ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS deployed_by VARCHAR(255),
ADD COLUMN IF NOT EXISTS deployment_status VARCHAR(50) DEFAULT 'draft';

-- Create index for deployed policies
CREATE INDEX IF NOT EXISTS idx_policy_execution_cache_deployed 
ON policy_execution_cache(is_deployed, deployment_status);

-- Create index for policy_id + deployed
CREATE INDEX IF NOT EXISTS idx_policy_execution_cache_policy_deployed 
ON policy_execution_cache(policy_id, is_deployed);

COMMENT ON COLUMN policy_execution_cache.is_deployed IS 'Whether this policy version is currently deployed';
COMMENT ON COLUMN policy_execution_cache.deployed_version IS 'Version number of deployment (e.g., "1", "2", "3")';
COMMENT ON COLUMN policy_execution_cache.deployed_at IS 'Timestamp when policy was deployed';
COMMENT ON COLUMN policy_execution_cache.deployed_by IS 'User who deployed the policy';
COMMENT ON COLUMN policy_execution_cache.deployment_status IS 'Status: draft, active, inactive';
