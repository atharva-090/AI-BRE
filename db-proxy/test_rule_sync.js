// Test script for syncing rule data to n8n webhook
// Run with: node db-proxy/test_rule_sync.js

const ruleData = {
  rule_id: 123,
  rule_name: "Credit Score Check",
  pass_expression: "credit_score >= 700",
  fail_expression: "credit_score < 700",
  description: "Verify applicant has good credit score",
  attributes: [
    {
      attribute_id: 1,
      attribute_name: "credit_score",
      full_name: "Applicant.credit_score",
      data_type: "number"
    }
  ],
  policy_nodes: [
    {
      policy_id: 50,
      node_id: "rule-abc123",
      node_type: "rule",
      name: "Credit Score Check",
      position_x: 300,
      position_y: 200
    }
  ],
  connections: [
    {
      policy_id: 50,
      connection_id: "conn-1",
      source_node_id: "start-1",
      target_node_id: "rule-abc123",
      source_handle: null,
      target_handle: null
    },
    {
      policy_id: 50,
      connection_id: "conn-2",
      source_node_id: "rule-abc123",
      target_node_id: "end-approved",
      source_handle: "pass",
      target_handle: null
    }
  ]
};

// Send to the API
fetch('http://localhost:3000/rules/sync-to-n8n', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ ruleData })
})
  .then(response => response.json())
  .then(data => {
    console.log('✅ Success:', data);
  })
  .catch(error => {
    console.error('❌ Error:', error);
  });
