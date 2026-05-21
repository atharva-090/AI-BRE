# Setup Guide: Output Configuration Feature

## Quick Start

Follow these steps to set up the output configuration feature:

### 1. Run Database Migration

Open your terminal and run:

```bash
cd db-proxy
psql -U postgres -d postgres -f migrations/create_output_configurations.sql
```

Expected output:
```
CREATE TABLE
CREATE TABLE
CREATE INDEX
CREATE INDEX
CREATE INDEX
CREATE FUNCTION
CREATE TRIGGER
NOTICE:  Output configuration tables created successfully
```

### 2. Restart Backend Server

If your backend server is running, restart it:

```bash
# Stop the current server (Ctrl+C)
# Then start it again
cd db-proxy
node server.js
```

You should see:
```
✅ Connected to PostgreSQL database
🚀 Database proxy server running on http://localhost:3000
📊 Health check: http://localhost:3000/health
```

### 3. Verify API Endpoints

Test the new endpoints:

```bash
# Test incoming connections endpoint (replace IDs with actual values)
curl http://localhost:3000/policies/1/nodes/end-1/incoming-connections

# Test get outputs endpoint
curl http://localhost:3000/policies/1/nodes/end-1/outputs
```

### 4. Start Frontend (if not running)

```bash
cd visual-bre-platform
npm run dev
```

### 5. Test the Feature

1. Open your browser to `http://localhost:5173`
2. Navigate to a policy editor
3. Add an end node to the canvas (or select an existing one)
4. Connect some rule nodes to the end node
5. Click the **settings icon** (⚙️) on the end node
6. The Output Configuration panel should open
7. Configure your outputs:
   - Add output sets
   - Choose static or dynamic type
   - Select which connections trigger each output
   - Set priorities
8. Click "Save Configuration"

## Troubleshooting

### Issue: Settings icon not showing on end node
**Solution:** Make sure the policy has been saved and has a valid `policyId`. The settings icon only appears when `policyId` is available.

### Issue: "Cannot find module '@/components/ui/checkbox'"
**Solution:** This is a TypeScript caching issue. Try:
1. Restart your dev server
2. Or run: `npm run build` to rebuild TypeScript

### Issue: API returns 500 error
**Solution:** Check that:
1. Database migration ran successfully
2. PostgreSQL is running
3. Backend server restarted after migration
4. Check server logs for detailed error messages

### Issue: No incoming connections showing
**Solution:** Make sure you have:
1. Connected rule nodes to the end node
2. Saved the policy (connections must be persisted)
3. The policy is loaded correctly

## Rollback

If you need to remove this feature:

```bash
cd db-proxy
psql -U postgres -d postgres -f migrations/rollback_output_configurations.sql
```

## Next Steps

After setup, you can:
1. Configure multiple outputs for different rule paths
2. Use static outputs for fixed values (e.g., "APPROVED", "REJECTED")
3. Use dynamic outputs for calculated values (e.g., "applicant_income / 10")
4. Set priorities to control which output is used when multiple match

## Files Reference

- **Database Migration:** `db-proxy/migrations/create_output_configurations.sql`
- **API Endpoints:** `db-proxy/server.js` (lines with OUTPUT CONFIGURATION)
- **UI Component:** `visual-bre-platform/src/components/canvas/OutputConfigPanel.tsx`
- **End Node:** `visual-bre-platform/src/components/canvas/nodes/EndNode.tsx`
- **Documentation:** `OUTPUT_CONFIGURATION_IMPLEMENTATION.md`

## Support

For detailed implementation information, see `OUTPUT_CONFIGURATION_IMPLEMENTATION.md`
