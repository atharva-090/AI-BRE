const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'YOUR_POSTGRES_PASSWORD',
  port: 5432,
});

async function checkExecutionData() {
  try {
    const result = await pool.query(`
      SELECT policy_id, policy_name, execution_data->'nodes' as nodes
      FROM policy_execution_cache 
      WHERE policy_id = 49
    `);
    
    if (result.rows.length > 0) {
      const data = result.rows[0];
      console.log('Policy:', data.policy_name);
      
      const nodes = data.nodes;
      const endNodes = nodes.filter(n => n.node_type === 'end');
      
      console.log('\nEnd Nodes:', endNodes.length);
      
      endNodes.forEach((endNode, idx) => {
        console.log(`\n--- End Node ${idx + 1}: ${endNode.name} ---`);
        console.log('Has outputs:', !!endNode.outputs);
        console.log('Outputs count:', endNode.outputs?.length || 0);
        
        if (endNode.outputs) {
          endNode.outputs.forEach((output, outIdx) => {
            console.log(`\n  Output ${outIdx + 1}:`);
            console.log('    static_outputs:', output.static_outputs);
            console.log('    dynamic_outputs:', output.dynamic_outputs);
            console.log('    execution_path:', output.execution_path);
          });
        }
      });
    }
    
    await pool.end();
  } catch (err) {
    console.error('Error:', err);
    await pool.end();
  }
}

checkExecutionData();
