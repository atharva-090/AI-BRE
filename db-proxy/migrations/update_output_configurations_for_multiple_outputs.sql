-- Migration: Update output_configurations to support multiple outputs
-- Description: Make output_value nullable to support storing multiple static/dynamic outputs as JSON

-- Step 1: Make output_value nullable
ALTER TABLE output_configurations 
ALTER COLUMN output_value DROP NOT NULL;

-- Step 2: Update output_type constraint to include 'multiple' type
ALTER TABLE output_configurations 
DROP CONSTRAINT IF EXISTS output_configurations_output_type_check;

ALTER TABLE output_configurations 
ADD CONSTRAINT output_configurations_output_type_check 
CHECK (output_type::text = ANY (ARRAY['static'::character varying, 'dynamic'::character varying, 'multiple'::character varying]::text[]));

-- Step 3: Migrate existing data to JSON format
-- This wraps existing plain text values in a JSON structure
UPDATE output_configurations 
SET output_value = json_build_object(
  'static', json_build_array(
    json_build_object('field_name', 'value', 'value', output_value)
  ),
  'dynamic', json_build_array()
)::text
WHERE output_type IN ('static', 'dynamic') 
  AND output_value IS NOT NULL
  AND output_value !~ '^\s*\{.*\}\s*$'; -- Only update if not already JSON

-- Step 4: Add comment to explain the new structure
COMMENT ON COLUMN output_configurations.output_value IS 
'JSON structure: {"static": [{"field_name": "...", "value": "..."}], "dynamic": [{"field_name": "...", "expression": "..."}]}';

-- Step 5: Add index for better JSON querying (only after data is migrated)
CREATE INDEX IF NOT EXISTS idx_output_configs_value_json 
ON output_configurations USING gin ((output_value::jsonb))
WHERE output_value IS NOT NULL;

-- Migration completed successfully
-- Note: Existing plain text values have been wrapped in JSON structure
