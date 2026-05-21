-- Cleanup Script: Remove all existing output configurations
-- Use this to start fresh with the new path-based system

-- Delete all existing output configurations
DELETE FROM output_configurations;

-- Reset the sequence (optional - starts IDs from 1 again)
ALTER SEQUENCE output_configurations_id_seq RESTART WITH 1;

-- Verify cleanup
SELECT COUNT(*) as remaining_configs FROM output_configurations;

-- You should see: remaining_configs = 0
