// Test the sync-to-n8n endpoint
// Run with: node db-proxy/test_sync_endpoint.js

const testRuleData = {
  node_id: "test-node-123",
  rule_name: "Test Credit Score Check",
  pass_expression: "[Applicant.credit_score] >= 700",
  fail_expression: "[Applicant.credit_score] < 700",
  attributes: [
    {
      attribute_id: 1,
      category_id: 1,
      attribute_name: "credit_score",
      category_name: "Applicant",
      full_name: "Applicant.credit_score"
    }
  ],
  timestamp: new Date().toISOString()
};

console.log('🧪 Testing sync-to-n8n endpoint...\n');
console.log('📤 Sending data:', JSON.stringify(testRuleData, null, 2));
console.log('\n');

fetch('http://localhost:3000/rules/sync-to-n8n', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ ruleData: testRuleData })
})
  .then(async response => {
    console.log('📥 Response status:', response.status);
    const data = await response.json();
    console.log('📥 Response data:', JSON.stringify(data, null, 2));
    
    if (response.ok) {
      console.log('\n✅ SUCCESS: Rule data sent to n8n!');
    } else {
      console.log('\n❌ ERROR: Failed to send rule data');
    }
  })
  .catch(error => {
    console.error('\n❌ FETCH ERROR:', error.message);
    console.error('\nPossible issues:');
    console.error('  1. db-proxy server not running (start with: node db-proxy/server.js)');
    console.error('  2. Wrong port (check if server is on port 3000)');
    console.error('  3. Network/firewall issue');
  });
