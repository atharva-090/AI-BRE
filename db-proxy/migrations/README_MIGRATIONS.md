# Database Migrations Guide

## Overview
This directory contains SQL migration scripts for the Visual BRE Platform database schema updates.

## Migration Files

### 1. `add_pass_fail_expressions.sql`
**Purpose**: Add dual-condition support to policy_nodes table
**Changes**:
- Adds `pass_expression` column to `policy_nodes`
- Adds `fail_expression` column to `policy_nodes`
- Migrates existing `expression` data to `pass_expression`

**Run Order**: 1st

### 2. `update_rules_for_dual_expressions.sql`
**Purpose**: Update rules and rule_attributes tables for policy-specific rules
**Changes**:
- Adds `pass_expression` and `fail_expression` to `rules` table
- Adds `policy_id` to `rules` table (links rules to policies)
- Adds `policy_id` to `rule_attributes` table (optional tracking)
- Creates indexes for performance
- Migrates existing data

**Run Order**: 2nd

### 3. `rollback_rules_dual_expressions.sql`
**Purpose**: Rollback script for migration #2
**Use**: Only if you need to undo the changes from migration #2

---

## How to Run Migrations

### Option 1: Using psql (Command Line)
```bash
# Connect to your database
psql -U postgres -d your_database_name

# Run migration 1
\i db-proxy/migrations/add_pass_fail_expressions.sql

# Run migration 2
\i db-proxy/migrations/update_rules_for_dual_expressions.sql
```

### Option 2: Using pgAdmin
1. Open pgAdmin
2. Connect to your database
3. Open Query Tool
4. Copy and paste the SQL from each migration file
5. Execute in order (1, then 2)

### Option 3: Using Node.js Script
```javascript
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'your_database_name',
  password: 'your_password',
  port: 5432,
});

async function runMigration(filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  await pool.query(sql);
  console.log(`✅ Migration ${filePath} completed`);
}

async function runAllMigrations() {
  try {
    await runMigration('db-proxy/migrations/add_pass_fail_expressions.sql');
    await runMigration('db-proxy/migrations/update_rules_for_dual_expressions.sql');
    console.log('✅ All migrations completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    await pool.end();
  }
}

runAllMigrations();
```

---

## Database Schema Changes Summary

### Before Migration
```sql
-- rules table
CREATE TABLE rules (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) UNIQUE NOT NULL,
  expression TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- rule_attributes table
CREATE TABLE rule_attributes (
  rule_id INTEGER NOT NULL,
  attribute_id INTEGER NOT NULL,
  PRIMARY KEY (rule_id, attribute_id)
);
```

### After Migration
```sql
-- rules table
CREATE TABLE rules (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) UNIQUE NOT NULL,
  expression TEXT NOT NULL,
  pass_expression TEXT,              -- NEW
  fail_expression TEXT,              -- NEW
  policy_id INTEGER,                 -- NEW
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE
);

-- rule_attributes table
CREATE TABLE rule_attributes (
  rule_id INTEGER NOT NULL,
  attribute_id INTEGER NOT NULL,
  policy_id INTEGER,                 -- NEW (optional)
  PRIMARY KEY (rule_id, attribute_id),
  FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE
);
```

---

## Rollback Instructions

If you need to undo migration #2:
```bash
psql -U postgres -d your_database_name -f db-proxy/migrations/rollback_rules_dual_expressions.sql
```

**⚠️ Warning**: Rollback will delete the `pass_expression`, `fail_expression`, and `policy_id` columns and all their data!

---

## Verification Queries

After running migrations, verify the changes:

```sql
-- Check rules table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'rules' 
ORDER BY ordinal_position;

-- Check rule_attributes table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'rule_attributes' 
ORDER BY ordinal_position;

-- Check policy_nodes table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'policy_nodes' 
ORDER BY ordinal_position;

-- View rules with policy links
SELECT r.id, r.name, r.policy_id, p.name as policy_name, 
       r.pass_expression, r.fail_expression
FROM rules r
LEFT JOIN policies p ON r.policy_id = p.id;
```

---

## Notes

1. **Backward Compatibility**: Existing `expression` column data is automatically migrated to `pass_expression`
2. **Policy Linking**: `policy_id` can be NULL for global/reusable rules
3. **Indexes**: Indexes are created for `policy_id` columns to improve query performance
4. **Cascading Deletes**: When a policy is deleted, associated rules and rule_attributes are also deleted
5. **Optional Tracking**: The `policy_id` in `rule_attributes` is optional and helps track which attributes are used in which policies

---

## Troubleshooting

### Error: Column already exists
If you see "column already exists" errors, the migration has already been run. You can safely ignore these errors or comment out those specific ALTER TABLE statements.

### Error: Foreign key constraint fails
Make sure the `policies` table exists before running these migrations.

### Performance Issues
If you have a large number of rules, the data migration might take some time. Consider running during off-peak hours.

---

## Support

For issues or questions, refer to the main project documentation or contact the development team.
