const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
const port = 3000;

// Database connection
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'YOUR_POSTGRES_PASSWORD',
  port: 5432,
});

// Middleware
app.use(cors());
app.use(express.json());

// Test database connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('Error connecting to database:', err);
  } else {
    console.log('✅ Connected to PostgreSQL database');
    release();
  }
});

// GET /policies - List all policies (lightweight)
app.get('/policies', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, status, updated_at as last_modified FROM policies ORDER BY updated_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policies:', err);
    res.status(500).json({ error: 'Failed to fetch policies' });
  }
});

// GET /policies/:id - Get single policy with full details including canvas data
app.get('/policies/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get policy basic info
    const policyResult = await pool.query('SELECT * FROM policies WHERE id = $1', [id]);
    
    if (policyResult.rows.length === 0) {
      return res.status(404).json({ error: 'Policy not found' });
    }
    
    const policy = policyResult.rows[0];
    
    // Get policy nodes with dual expressions
    const nodesResult = await pool.query(`
      SELECT pn.*, 
             r.name as rule_name, 
             r.pass_expression as rule_pass_expression, 
             r.fail_expression as rule_fail_expression,
             r.description as rule_description
      FROM policy_nodes pn
      LEFT JOIN rules r ON pn.rule_id = r.id
      WHERE pn.policy_id = $1
      ORDER BY pn.created_at
    `, [id]);
    
    // Get policy connections
    const connectionsResult = await pool.query(`
      SELECT * FROM policy_connections 
      WHERE policy_id = $1
      ORDER BY created_at
    `, [id]);
    
    // Transform nodes to canvas format with dual expressions
    const nodes = nodesResult.rows.map(node => ({
      id: node.node_id,
      type: node.node_type + 'Node', // Convert 'rule' to 'ruleNode', etc.
      position: { x: node.position_x, y: node.position_y },
      data: {
        label: node.name,
        passExpression: node.pass_expression || node.rule_pass_expression,
        failExpression: node.fail_expression || node.rule_fail_expression,
        // Backward compatibility
        expression: node.pass_expression || node.rule_pass_expression,
        description: node.description || node.rule_description,
        ruleId: node.rule_id,
        result: node.result_type,
        category: 'Custom Rule'
      }
    }));
    
    // Transform connections to canvas format
    const edges = connectionsResult.rows.map(conn => ({
      id: conn.connection_id,
      source: conn.source_node_id,
      target: conn.target_node_id,
      sourceHandle: conn.source_handle,
      targetHandle: conn.target_handle,
      animated: true,
      style: { stroke: '#3b82f6', strokeWidth: 2 },
      deletable: true
    }));
    
    // Add canvas_json for compatibility
    policy.canvas_json = {
      nodes: nodes,
      edges: edges
    };
    
    res.json(policy);
  } catch (err) {
    console.error('Error fetching policy:', err);
    res.status(500).json({ error: 'Failed to fetch policy' });
  }
});

// POST /policies - Create new policy
app.post('/policies', async (req, res) => {
  try {
    const { name, description, status, canvas_json } = req.body;
    const result = await pool.query(
      'INSERT INTO policies (name, description, status, canvas_json) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, description || null, status || 'Draft', canvas_json || { nodes: [], edges: [] }]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating policy:', err);
    res.status(500).json({ error: 'Failed to create policy' });
  }
});

// PATCH /policies/:id - Update policy
app.patch('/policies/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Build dynamic update query
    const setClause = Object.keys(updates)
      .map((key, index) => `${key} = $${index + 2}`)
      .join(', ');
    
    const values = [id, ...Object.values(updates)];
    
    const result = await pool.query(
      `UPDATE policies SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Policy not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating policy:', err);
    res.status(500).json({ error: 'Failed to update policy' });
  }
});

// DELETE /policies/:id - Delete policy
app.delete('/policies/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM policies WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Policy not found' });
    }
    
    res.status(204).send();
  } catch (err) {
    console.error('Error deleting policy:', err);
    res.status(500).json({ error: 'Failed to delete policy' });
  }
});

// GET /rules - List all rules
app.get('/rules', async (req, res) => {
  try {
    const { active } = req.query;
    let query = 'SELECT * FROM rules';
    let params = [];
    
    if (active === 'true') {
      query += ' WHERE is_active = true';
    }
    
    query += ' ORDER BY created_at DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching rules:', err);
    res.status(500).json({ error: 'Failed to fetch rules' });
  }
});

// GET /rules/:id - Get a specific rule by ID
app.get('/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM rules WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rule not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching rule:', err);
    res.status(500).json({ error: 'Failed to fetch rule' });
  }
});

// DELETE /rules/:id - Delete a rule
app.delete('/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if rule is being used in any policy_nodes
    const usageCheck = await pool.query(
      'SELECT COUNT(*) as count FROM policy_nodes WHERE rule_id = $1',
      [id]
    );
    
    if (parseInt(usageCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete rule',
        message: 'This rule is currently being used in one or more policies'
      });
    }
    
    // Delete rule_attributes first (foreign key constraint)
    await pool.query('DELETE FROM rule_attributes WHERE rule_id = $1', [id]);
    
    // Delete the rule
    const result = await pool.query('DELETE FROM rules WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rule not found' });
    }
    
    res.status(204).send();
  } catch (err) {
    console.error('Error deleting rule:', err);
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

// POST /rules/sync-to-n8n - Send rule data to n8n webhook for processing
app.post('/rules/sync-to-n8n', async (req, res) => {
  try {
    const { ruleData } = req.body;
    
    if (!ruleData) {
      return res.status(400).json({ error: 'ruleData is required' });
    }
    
    // Send to n8n webhook
    const n8nWebhookUrl = 'http://localhost:5678/webhook-test/ec303ac4-a06a-43fc-a0b8-1445fd19eebe';
    
    const response = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(ruleData)
    });
    
    if (!response.ok) {
      throw new Error(`n8n webhook returned ${response.status}: ${response.statusText}`);
    }
    
    const n8nResponse = await response.json();
    
    res.json({
      success: true,
      message: 'Rule data sent to n8n successfully',
      n8nResponse: n8nResponse
    });
  } catch (err) {
    console.error('Error syncing rule to n8n:', err);
    res.status(500).json({ 
      error: 'Failed to sync rule to n8n',
      details: err.message 
    });
  }
});

// GET /categories - List all categories
app.get('/categories', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// GET /attributes - List all attributes with category names
app.get('/attributes', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT a.*, c.name as category_name 
      FROM attributes a 
      JOIN categories c ON a.category_id = c.id 
      ORDER BY c.name, a.name
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching attributes:', err);
    res.status(500).json({ error: 'Failed to fetch attributes' });
  }
});

// GET /categories/:id/attributes - Get attributes for specific category
app.get('/categories/:id/attributes', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT a.*, c.name as category_name 
      FROM attributes a 
      JOIN categories c ON a.category_id = c.id 
      WHERE a.category_id = $1 
      ORDER BY a.name
    `, [id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching category attributes:', err);
    res.status(500).json({ error: 'Failed to fetch category attributes' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Database proxy is running' });
});

// Debug endpoint to check tables
app.get('/debug/tables', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching tables:', err);
    res.status(500).json({ error: 'Failed to fetch tables' });
  }
});

// Debug endpoint to check policy_nodes table
app.get('/debug/policy-nodes', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM policy_nodes LIMIT 10');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy_nodes:', err);
    res.status(500).json({ error: 'Failed to fetch policy_nodes: ' + err.message });
  }
});

// Debug endpoint to check policy_connections table
app.get('/debug/policy-connections', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM policy_connections LIMIT 10');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy_connections:', err);
    res.status(500).json({ error: 'Failed to fetch policy_connections: ' + err.message });
  }
});

// Debug endpoint to check table schema
app.get('/debug/schema/:table', async (req, res) => {
  try {
    const { table } = req.params;
    const result = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = $1 AND table_schema = 'public'
      ORDER BY ordinal_position
    `, [table]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching table schema:', err);
    res.status(500).json({ error: 'Failed to fetch table schema: ' + err.message });
  }
});

// GET /policies/:id/nodes - Get policy nodes
app.get('/policies/:id/nodes', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT pn.*, r.name as rule_name, r.expression as rule_expression, r.description as rule_description
      FROM policy_nodes pn
      LEFT JOIN rules r ON pn.rule_id = r.id
      WHERE pn.policy_id = $1
      ORDER BY pn.created_at
    `, [id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy nodes:', err);
    res.status(500).json({ error: 'Failed to fetch policy nodes' });
  }
});

// GET /policies/:id/connections - Get policy connections
app.get('/policies/:id/connections', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT * FROM policy_connections 
      WHERE policy_id = $1
      ORDER BY created_at
    `, [id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy connections:', err);
    res.status(500).json({ error: 'Failed to fetch policy connections' });
  }
});

// POST /policies/:id/nodes - Add node to policy
app.post('/policies/:id/nodes', async (req, res) => {
  try {
    const { id } = req.params;
    const { node_id, node_type, name, expression, description, position_x, position_y, result_type, rule_id } = req.body;
    
    const result = await pool.query(`
      INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, description, position_x, position_y, result_type, rule_id, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (policy_id, node_id) DO UPDATE SET
        position_x = EXCLUDED.position_x,
        position_y = EXCLUDED.position_y,
        name = EXCLUDED.name,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [id, node_id, node_type, name, expression, description, position_x, position_y, result_type, rule_id]);
    
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating policy node:', err);
    res.status(500).json({ error: 'Failed to create policy node', details: err.message });
  }
});

// POST /policies/:id/connections - Add connection to policy
app.post('/policies/:id/connections', async (req, res) => {
  try {
    const { id } = req.params;
    const { connection_id, source_node_id, target_node_id, source_handle, target_handle } = req.body;
    
    const result = await pool.query(`
      INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, target_handle)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [id, connection_id, source_node_id, target_node_id, source_handle, target_handle]);
    
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating policy connection:', err);
    res.status(500).json({ error: 'Failed to create policy connection' });
  }
});

// POST /debug/create-sample-data - Create sample policy data
app.post('/debug/create-sample-data', async (req, res) => {
  try {
    const policyId = req.body.policyId || 1;
    
    // Clear existing data for this policy
    await pool.query('DELETE FROM policy_connections WHERE policy_id = $1', [policyId]);
    await pool.query('DELETE FROM policy_nodes WHERE policy_id = $1', [policyId]);
    
    // Create sample nodes
    const nodes = [
      {
        node_id: 'start-1',
        node_type: 'start',
        name: 'Start Application',
        position_x: 50,
        position_y: 200
      },
      {
        node_id: 'rule-1',
        node_type: 'rule',
        name: 'Income Check',
        expression: 'annual_income >= 50000',
        description: 'Check if applicant meets minimum income requirement',
        position_x: 300,
        position_y: 200,
        rule_id: 1
      },
      {
        node_id: 'rule-2',
        node_type: 'rule',
        name: 'Credit Score Check',
        expression: 'credit_score >= 650',
        description: 'Verify minimum credit score',
        position_x: 600,
        position_y: 100,
        rule_id: 2
      },
      {
        node_id: 'rule-3',
        node_type: 'rule',
        name: 'Property Value Check',
        expression: 'property_value >= 200000',
        description: 'Ensure property meets minimum value',
        position_x: 600,
        position_y: 300,
        rule_id: 3
      },
      {
        node_id: 'end-approved',
        node_type: 'end',
        name: 'Approved',
        description: 'Loan application approved',
        position_x: 900,
        position_y: 100,
        result_type: 'approved'
      },
      {
        node_id: 'end-rejected',
        node_type: 'end',
        name: 'Rejected',
        description: 'Application does not meet requirements',
        position_x: 900,
        position_y: 300,
        result_type: 'rejected'
      }
    ];
    
    // Insert nodes
    for (const node of nodes) {
      await pool.query(`
        INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, description, position_x, position_y, result_type, rule_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [policyId, node.node_id, node.node_type, node.name, node.expression || null, node.description || null, node.position_x, node.position_y, node.result_type || null, node.rule_id || null]);
    }
    
    // Create sample connections
    const connections = [
      {
        connection_id: 'e1-2',
        source_node_id: 'start-1',
        target_node_id: 'rule-1',
        source_handle: null,
        target_handle: null
      },
      {
        connection_id: 'e2-3',
        source_node_id: 'rule-1',
        target_node_id: 'rule-2',
        source_handle: 'pass',
        target_handle: null
      },
      {
        connection_id: 'e2-4',
        source_node_id: 'rule-1',
        target_node_id: 'rule-3',
        source_handle: 'fail',
        target_handle: null
      },
      {
        connection_id: 'e3-5',
        source_node_id: 'rule-2',
        target_node_id: 'end-approved',
        source_handle: 'pass',
        target_handle: null
      },
      {
        connection_id: 'e3-6',
        source_node_id: 'rule-2',
        target_node_id: 'end-rejected',
        source_handle: 'fail',
        target_handle: null
      },
      {
        connection_id: 'e4-6',
        source_node_id: 'rule-3',
        target_node_id: 'end-rejected',
        source_handle: 'fail',
        target_handle: null
      }
    ];
    
    // Insert connections
    for (const conn of connections) {
      await pool.query(`
        INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, target_handle)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [policyId, conn.connection_id, conn.source_node_id, conn.target_node_id, conn.source_handle, conn.target_handle]);
    }
    
    res.json({ message: 'Sample data created successfully', policyId, nodesCreated: nodes.length, connectionsCreated: connections.length });
  } catch (err) {
    console.error('Error creating sample data:', err);
    res.status(500).json({ error: 'Failed to create sample data: ' + err.message });
  }
});

// ============================================
// OUTPUT PARAMETERS ENDPOINTS
// ============================================

// GET /policies/:policyId/attributes - Get all attributes used in policy
app.get('/policies/:policyId/attributes', async (req, res) => {
  try {
    const { policyId } = req.params;
    
    const result = await pool.query(`
      SELECT DISTINCT 
        a.id,
        a.name,
        a.data_type,
        c.name as category_name,
        CONCAT(c.name, '.', a.name) as full_name
      FROM policy_nodes pn
      JOIN rules r ON pn.rule_id = r.id
      JOIN rule_attributes ra ON ra.rule_id = r.id
      JOIN attributes a ON ra.attribute_id = a.id
      JOIN categories c ON a.category_id = c.id
      WHERE pn.policy_id = $1
      ORDER BY c.name, a.name
    `, [policyId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy attributes:', err);
    res.status(500).json({ error: 'Failed to fetch policy attributes' });
  }
});

// ============================================
// OUTPUT PARAMETERS ENDPOINTS
// ============================================

// GET /output-parameters - Get all output parameters
app.get('/output-parameters', async (req, res) => {
  try {
    const { is_active } = req.query;
    let query = 'SELECT * FROM output_parameters';
    
    if (is_active === 'true') {
      query += ' WHERE is_active = true';
    }
    
    query += ' ORDER BY name ASC';
    
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching output parameters:', err);
    res.status(500).json({ error: 'Failed to fetch output parameters' });
  }
});

// GET /policies/:policyId/output-parameters - Get policy's selected output parameters
app.get('/policies/:policyId/output-parameters', async (req, res) => {
  try {
    const { policyId } = req.params;
    
    const result = await pool.query(`
      SELECT 
        pop.id,
        pop.policy_id,
        pop.output_parameter_id,
        pop.is_required,
        pop.display_order,
        pop.created_at,
        op.name as parameter_name,
        op.data_type,
        op.description,
        op.is_active
      FROM policy_output_parameters pop
      JOIN output_parameters op ON pop.output_parameter_id = op.id
      WHERE pop.policy_id = $1
      ORDER BY pop.display_order ASC
    `, [policyId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching policy output parameters:', err);
    res.status(500).json({ error: 'Failed to fetch policy output parameters' });
  }
});

// GET /policies/:policyId/used-output-parameters - Get output parameters actually used in end node configurations
app.get('/policies/:policyId/used-output-parameters', async (req, res) => {
  try {
    const { policyId } = req.params;
    
    // Query output_configurations table to find which parameters are actually used
    // output_type contains the actual parameter name (e.g., "data", "error_code")
    const result = await pool.query(`
      SELECT DISTINCT output_type
      FROM output_configurations
      WHERE policy_id = $1 AND output_type IS NOT NULL
      ORDER BY output_type
    `, [policyId]);
    
    // Return array of parameter names
    const parameterNames = result.rows.map(row => row.output_type);
    res.json(parameterNames);
  } catch (err) {
    console.error('Error fetching used output parameters:', err);
    res.status(500).json({ error: 'Failed to fetch used output parameters' });
  }
});

// ============================================
// OUTPUT CONFIGURATION ENDPOINTS
// ============================================

// GET /policies/:policyId/nodes/:nodeId/outputs - Get output configurations for a node
app.get('/policies/:policyId/nodes/:nodeId/outputs', async (req, res) => {
  try {
    const { policyId, nodeId } = req.params;
    
    // Get all output configurations for this node (V2 with execution_path)
    const outputsResult = await pool.query(`
      SELECT * FROM output_configurations 
      WHERE policy_id = $1 AND node_id = $2
      ORDER BY priority ASC
    `, [policyId, nodeId]);
    
    res.json(outputsResult.rows);
  } catch (err) {
    console.error('Error fetching output configurations:', err);
    res.status(500).json({ error: 'Failed to fetch output configurations' });
  }
});

// POST /policies/:policyId/nodes/:nodeId/outputs - Save output configurations for a node (V2 with execution paths)
app.post('/policies/:policyId/nodes/:nodeId/outputs', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { policyId, nodeId } = req.params;
    const { outputs } = req.body; // Array of output configurations with execution_path
    
    await client.query('BEGIN');
    
    // Delete existing output configurations for this node
    await client.query(`
      DELETE FROM output_configurations 
      WHERE policy_id = $1 AND node_id = $2
    `, [policyId, nodeId]);
    
    // Insert new output configurations with execution paths
    const createdOutputs = [];
    for (const output of outputs) {
      const outputResult = await client.query(`
        INSERT INTO output_configurations 
        (policy_id, node_id, output_name, output_type, output_value, priority, execution_path, description)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `, [
        policyId,
        nodeId,
        output.output_name,
        output.output_type,
        output.output_value,
        output.priority || 999,
        JSON.stringify(output.execution_path || {}),
        output.description || null
      ]);
      
      createdOutputs.push(outputResult.rows[0]);
    }
    
    await client.query('COMMIT');
    res.status(201).json(createdOutputs);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error saving output configurations:', err);
    res.status(500).json({ error: 'Failed to save output configurations' });
  } finally {
    client.release();
  }
});

// GET /policies/:policyId/nodes/:nodeId/incoming-connections - Get incoming connections for a node
app.get('/policies/:policyId/nodes/:nodeId/incoming-connections', async (req, res) => {
  try {
    const { policyId, nodeId } = req.params;
    
    const result = await pool.query(`
      SELECT 
        pc.connection_id,
        pc.source_node_id,
        pc.source_handle,
        pn.name as source_node_name,
        pn.node_type as source_node_type
      FROM policy_connections pc
      JOIN policy_nodes pn ON pc.source_node_id = pn.node_id AND pc.policy_id = pn.policy_id
      WHERE pc.policy_id = $1 AND pc.target_node_id = $2
      ORDER BY pc.created_at
    `, [policyId, nodeId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching incoming connections:', err);
    res.status(500).json({ error: 'Failed to fetch incoming connections' });
  }
});

// GET /policies/:policyId/nodes/:nodeId/rule-paths - Get all rule nodes that can reach this end node
app.get('/policies/:policyId/nodes/:nodeId/rule-paths', async (req, res) => {
  try {
    const { policyId, nodeId } = req.params;
    
    // Get all rule nodes in this policy
    const rulesResult = await pool.query(`
      SELECT node_id, name, pass_expression, fail_expression
      FROM policy_nodes
      WHERE policy_id = $1 AND node_type = 'rule'
      ORDER BY created_at
    `, [policyId]);
    
    res.json(rulesResult.rows);
  } catch (err) {
    console.error('Error fetching rule paths:', err);
    res.status(500).json({ error: 'Failed to fetch rule paths' });
  }
});

// GET /policies/:policyId/connections - Get all connections in a policy
app.get('/policies/:policyId/connections', async (req, res) => {
  try {
    const { policyId } = req.params;
    
    const result = await pool.query(`
      SELECT connection_id, source_node_id, target_node_id, source_handle
      FROM policy_connections
      WHERE policy_id = $1
      ORDER BY created_at
    `, [policyId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching connections:', err);
    res.status(500).json({ error: 'Failed to fetch connections' });
  }
});

// ============================================
// DEPLOYMENT ENDPOINTS
// ============================================

// GET /deployed-policies - Get all deployed policies
app.get('/deployed-policies', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        policy_id,
        policy_name,
        deployed_version as version,
        deployed_at,
        deployed_by,
        deployment_status as status
      FROM policy_execution_cache
      WHERE is_deployed = TRUE
      ORDER BY deployed_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching deployed policies:', err);
    res.status(500).json({ error: 'Failed to fetch deployed policies' });
  }
});

// GET /policies/:id/validate-deployment - Validate if policy can be deployed
app.get('/policies/:id/validate-deployment', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get policy details
    const policyResult = await pool.query('SELECT * FROM policies WHERE id = $1', [id]);
    if (policyResult.rows.length === 0) {
      return res.status(404).json({ error: 'Policy not found' });
    }
    const policy = policyResult.rows[0];
    
    // Get input parameters
    const inputParamsResult = await pool.query(`
      SELECT DISTINCT CONCAT(c.name, '.', a.name) as param_name
      FROM policy_nodes pn
      JOIN rules r ON pn.rule_id = r.id
      JOIN rule_attributes ra ON ra.rule_id = r.id
      JOIN attributes a ON ra.attribute_id = a.id
      JOIN categories c ON a.category_id = c.id
      WHERE pn.policy_id = $1
      ORDER BY param_name
    `, [id]);
    const inputParameters = inputParamsResult.rows.map(r => r.param_name);
    
    // Get output parameters
    const outputParamsResult = await pool.query(`
      SELECT DISTINCT op.name
      FROM policy_output_parameters pop
      JOIN output_parameters op ON pop.output_parameter_id = op.id
      WHERE pop.policy_id = $1
      ORDER BY op.name
    `, [id]);
    const outputParameters = outputParamsResult.rows.map(r => r.name);
    
    // Get execution cache
    const cacheResult = await pool.query(`
      SELECT execution_data FROM policy_execution_cache WHERE policy_id = $1
    `, [id]);
    
    if (cacheResult.rows.length === 0) {
      return res.status(400).json({ 
        error: 'Policy execution cache not found. Please save the policy first.' 
      });
    }
    
    const executionData = cacheResult.rows[0].execution_data;
    const nodes = executionData.nodes || [];
    const endNodes = nodes.filter(n => n.node_type === 'end');
    
    // Calculate unconfigured paths
    const unconfiguredPaths = [];
    let totalPaths = 0;
    
    endNodes.forEach(endNode => {
      if (endNode.outputs && Array.isArray(endNode.outputs)) {
        endNode.outputs.forEach(output => {
          totalPaths++;
          
          // Check if this path has any output configuration
          const hasStaticOutputs = output.static_outputs && Array.isArray(output.static_outputs) && output.static_outputs.length > 0;
          const hasDynamicOutputs = output.dynamic_outputs && Array.isArray(output.dynamic_outputs) && output.dynamic_outputs.length > 0;
          const isConfigured = hasStaticOutputs || hasDynamicOutputs;
          
          if (!isConfigured) {
            unconfiguredPaths.push({
              end_node_id: endNode.node_id,
              end_node_label: endNode.name,
              execution_path: output.execution_path || {},
              path_hash: JSON.stringify(output.execution_path)
            });
          }
        });
      }
    });
    
    res.json({
      policy: {
        id: policy.id,
        name: policy.name,
        description: policy.description,
        status: policy.status
      },
      input_parameters: inputParameters,
      output_parameters: outputParameters,
      unconfigured_paths: unconfiguredPaths,
      total_paths: totalPaths,
      configured_paths: totalPaths - unconfiguredPaths.length,
      can_deploy: true  // Always allow deployment
    });
  } catch (err) {
    console.error('Error validating deployment:', err);
    res.status(500).json({ error: 'Failed to validate deployment' });
  }
});

// GET /deployed-policies/:id/docs - Get API documentation for deployed policy
app.get('/deployed-policies/:id/docs', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(`
      SELECT 
        id,
        policy_id,
        policy_name,
        url,
        api_endpoint,
        request_format,
        response_format,
        deployed_version,
        deployed_at
      FROM policy_execution_cache
      WHERE id = $1 AND is_deployed = TRUE
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Deployed policy not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching policy docs:', err);
    res.status(500).json({ error: 'Failed to fetch policy documentation' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Database proxy is running' });
});

app.listen(port, () => {
  console.log(`🚀 Database proxy server running on http://localhost:${port}`);
  console.log(`📊 Health check: http://localhost:${port}/health`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down database proxy...');
  pool.end(() => {
    console.log('✅ Database connections closed');
    process.exit(0);
  });
});
