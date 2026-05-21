const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'YOUR_POSTGRES_PASSWORD',
  port: 5432,
});

async function query() {
  try {
    // First check if columns exist
    const columns = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'policy_execution_cache'
      ORDER BY ordinal_position
    `);
    
    console.log('Columns in policy_execution_cache:');
    columns.rows.forEach(r => console.log('  -', r.column_name));
    
    // Now query policy 47
    console.log('\n--- Policy 47 Data ---');
    const result = await pool.query(`
      SELECT * FROM policy_execution_cache WHERE policy_id = 47
    `);
    
    if (result.rows.length === 0) {
      console.log('No data found for policy 47');
    } else {
      console.log('Found', result.rows.length, 'row(s)');
      console.log(JSON.stringify(result.rows[0], null, 2));
    }
    
    await pool.end();
  } catch (err) {
    console.error('Error:', err);
    await pool.end();
  }
}

query();
