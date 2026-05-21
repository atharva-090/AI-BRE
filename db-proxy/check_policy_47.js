const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'YOUR_POSTGRES_PASSWORD',
  port: 5432,
});

async function checkPolicy47() {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        policy_id,
        policy_name,
        is_deployed,
        url,
        api_endpoint,
        request_format,
        response_format,
        api_key
      FROM policy_execution_cache 
      WHERE policy_id = 47
    `);
    
    console.log('Found rows:', result.rows.length);
    result.rows.forEach(row => {
      console.log('\n--- Row ---');
      console.log('ID:', row.id);
      console.log('Policy ID:', row.policy_id);
      console.log('Policy Name:', row.policy_name);
      console.log('Is Deployed:', row.is_deployed);
      console.log('URL:', row.url);
      console.log('API Endpoint:', row.api_endpoint);
      console.log('Request Format:', row.request_format);
      console.log('Response Format:', row.response_format);
      console.log('API Key:', row.api_key);
    });
    
    await pool.end();
  } catch (err) {
    console.error('Error:', err.message);
    await pool.end();
  }
}

checkPolicy47();
