-- Migration: Update output_configurations to support multiple outputs (CLEAN VERSION)
-- Description: Make output_value nullable and clear existing data
-- WARNING: This will DELETE all existing output configurations!

-- Step 1: Clear existing data (safer for development)
TRUNCATE TABLE output_configurations CASCADE;

-- Step 2: Make output_value nullable
ALTER TABLE output_configurations 
ALTER COLUMN output_value DROP NOT NULL;

-- Step 3: Update output_type constraint to include 'multiple' type
ALTER TABLE output_configurations 
DROP CONSTRAINT IF EXISTS output_configurations_output_type_check;

ALTER TABLE output_configurations 
ADD CONSTRAINT output_configurations_output_type_check 
CHECK (output_type::text = ANY (ARRAY['static'::character varying, 'dynamic'::character varying, 'multiple'::character varying]::text[]));

-- Step 4: Add comment to explain the new structure
COMMENT ON COLUMN output_configurations.output_value IS 
'JSON structure: {"static": [{"field_name": "...", "value": "..."}], "dynamic": [{"field_name": "...", "expression": "..."}]}';

-- Step 5: Add index for better JSON querying
CREATE INDEX IF NOT EXISTS idx_output_configs_value_json 
ON output_configurations USING gin ((output_value::jsonb))
WHERE output_value IS NOT NULL;

-- Migration completed successfully
-- Note: All existing output configurations have been cleared
