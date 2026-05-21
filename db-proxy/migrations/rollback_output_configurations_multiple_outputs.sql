-- Rollback: Revert output_configurations changes for multiple outputs
-- Description: Restore output_value to NOT NULL and remove 'multiple' type

-- Remove the JSON index
DROP INDEX IF EXISTS idx_output_configs_value_json;

-- Restore original output_type constraint
ALTER TABLE output_configurations 
DROP CONSTRAINT IF EXISTS output_configurations_output_type_check;

ALTER TABLE output_configurations 
ADD CONSTRAINT output_configurations_output_type_check 
CHECK (output_type::text = ANY (ARRAY['static'::character varying, 'dynamic'::character varying]::text[]));

-- Remove comment
COMMENT ON COLUMN output_configurations.output_value IS NULL;

-- Make output_value NOT NULL again (only if all values are non-null)
-- WARNING: This will fail if there are NULL values in output_value
-- You may need to update NULL values first
ALTER TABLE output_configurations 
ALTER COLUMN output_value SET NOT NULL;

-- Rollback completed
