const { Pool } = require('pg');

// Database connection (from your db-proxy server)
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'postgres',
    password: 'YOUR_POSTGRES_PASSWORD',
    port: 5432,
});

async function checkDatabase() {
    try {
        console.log('=== POLICY_CONNECTIONS TABLE ===');
        const connectionsResult = await pool.query(`
      SELECT 
        id, policy_id, connection_id, source_node_id, target_node_id, 
        source_handle, animated, stroke_color, stroke_width, created_at
      FROM policy_connections 
      ORDER BY created_at DESC 
      LIMIT 20
    `);

        console.log('Total connections:', connectionsResult.rows.length);
        connectionsResult.rows.forEach((row, index) => {
            console.log(`\n${index + 1}. Connection ID: ${row.connection_id}`);
            console.log(`   Policy ID: ${row.policy_id}`);
            console.log(`   Source: ${row.source_node_id} -> Target: ${row.target_node_id}`);
            console.log(`   Source Handle: "${row.source_handle}"`);
            console.log(`   Color: ${row.stroke_color}, Animated: ${row.animated}`);
            console.log(`   Created: ${row.created_at}`);
        });

        console.log('\n\n=== POLICY_NODES TABLE ===');
        const nodesResult = await pool.query(`
      SELECT 
        id, policy_id, node_id, node_type, name, expression, 
        position_x, position_y, result_type, rule_id, created_at
      FROM policy_nodes 
      ORDER BY created_at DESC 
      LIMIT 15
    `);

        console.log('Total nodes:', nodesResult.rows.length);
        nodesResult.rows.forEach((row, index) => {
            console.log(`\n${index + 1}. Node ID: ${row.node_id}`);
            console.log(`   Policy ID: ${row.policy_id}`);
            console.log(`   Type: ${row.node_type}, Name: ${row.name}`);
            console.log(`   Position: (${row.position_x}, ${row.position_y})`);
            console.log(`   Result Type: "${row.result_type}"`);
            console.log(`   Rule ID: ${row.rule_id}`);
            if (row.expression) {
                console.log(`   Expression: ${row.expression}`);
            }
        });

        console.log('\n\n=== NOT_SURE CONNECTIONS ANALYSIS ===');
        const notSureConnections = await pool.query(`
      SELECT 
        connection_id, source_node_id, target_node_id, source_handle, 
        stroke_color, animated, created_at
      FROM policy_connections 
      WHERE source_handle = 'not_sure'
      ORDER BY created_at DESC
    `);

        console.log(`Found ${notSureConnections.rows.length} "not_sure" connections:`);
        notSureConnections.rows.forEach((row, index) => {
            console.log(`\n${index + 1}. ${row.source_node_id} --[not_sure]--> ${row.target_node_id}`);
            console.log(`   Color: ${row.stroke_color}, Animated: ${row.animated}`);
            console.log(`   Connection ID: ${row.connection_id}`);
        });

        console.log('\n\n=== COMPARISON: MANUAL vs AI CONNECTIONS ===');
        const allConnections = await pool.query(`
      SELECT 
        connection_id, source_handle, stroke_color, 
        CASE 
          WHEN connection_id LIKE 'conn_%' THEN 'AI Generated'
          ELSE 'Manual'
        END as connection_type
      FROM policy_connections 
      ORDER BY created_at DESC
    `);

        const aiConnections = allConnections.rows.filter(r => r.connection_type === 'AI Generated');
        const manualConnections = allConnections.rows.filter(r => r.connection_type === 'Manual');

        console.log(`AI Generated connections: ${aiConnections.length}`);
        console.log(`Manual connections: ${manualConnections.length}`);

        console.log('\nAI Connection handles:');
        const aiHandles = {};
        aiConnections.forEach(conn => {
            aiHandles[conn.source_handle || 'null'] = (aiHandles[conn.source_handle || 'null'] || 0) + 1;
        });
        Object.entries(aiHandles).forEach(([handle, count]) => {
            console.log(`  ${handle}: ${count} connections`);
        });

        console.log('\n\n=== FRONTEND COMPATIBILITY CHECK ===');
        const frontendConnections = await pool.query(`
      SELECT 
        connection_id, source_node_id, target_node_id, source_handle,
        stroke_color, animated
      FROM policy_connections 
      WHERE source_handle = 'not_sure'
      ORDER BY created_at DESC
      LIMIT 5
    `);

        console.log('Sample "not_sure" connections for frontend analysis:');
        frontendConnections.rows.forEach((row, index) => {
            console.log(`\n${index + 1}. Connection: ${row.connection_id}`);
            console.log(`   Source Handle: "${row.source_handle}" (type: ${typeof row.source_handle})`);
            console.log(`   Color: "${row.stroke_color}"`);
            console.log(`   Animated: ${row.animated}`);
            console.log(`   Expected frontend format:`);
            console.log(`   {`);
            console.log(`     id: "${row.connection_id}",`);
            console.log(`     source: "${row.source_node_id}",`);
            console.log(`     target: "${row.target_node_id}",`);
            console.log(`     sourceHandle: "${row.source_handle}",`);
            console.log(`     animated: ${row.animated},`);
            console.log(`     style: { stroke: "${row.stroke_color}", strokeWidth: 2 }`);
            console.log(`   }`);
        });

    } catch (error) {
        console.error('Database error:', error.message);
    } finally {
        await pool.end();
    }
}

checkDatabase();