-- Add API documentation columns to policy_execution_cache table

ALTER TABLE public.policy_execution_cache
ADD COLUMN IF NOT EXISTS url TEXT,
ADD COLUMN IF NOT EXISTS api_endpoint TEXT,
ADD COLUMN IF NOT EXISTS request_format JSONB,
ADD COLUMN IF NOT EXISTS response_format JSONB,
ADD COLUMN IF NOT EXISTS api_key TEXT;

COMMENT ON COLUMN public.policy_execution_cache.url
IS 'Base URL of the deployed policy or service';

COMMENT ON COLUMN public.policy_execution_cache.api_endpoint
IS 'Specific API endpoint for policy execution or testing';

COMMENT ON COLUMN public.policy_execution_cache.request_format
IS 'JSON schema or example representing the expected input/request payload format';

COMMENT ON COLUMN public.policy_execution_cache.response_format
IS 'JSON schema or example representing the expected output/response structure';

COMMENT ON COLUMN public.policy_execution_cache.api_key
IS 'API key for accessing the deployed policy endpoint';
