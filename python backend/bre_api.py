"""
Business Rules Engine (BRE) Execution API
A Flask-based REST API that executes policy rules against input data
"""

from flask import Flask, request, jsonify
import psycopg2
from psycopg2.extras import RealDictCursor
import json
from datetime import datetime
import time

# ============================================
# CONFIGURATION - UPDATE THESE VALUES
# ============================================
DB_CONFIG = {
    'host': 'localhost',
    'port': 5432,
    'database': 'postgres',
    'user': 'postgres',
    'password': 'YOUR_POSTGRES_PASSWORD'
}

API_PORT = 5000
API_HOST = '0.0.0.0'  # Use '127.0.0.1' for localhost only

# ============================================
# FLASK APP SETUP
# ============================================
app = Flask(__name__)

# ============================================
# DATABASE CONNECTION
# ============================================
def get_db_connection():
    """Create and return a database connection"""
    return psycopg2.connect(**DB_CONFIG)

def fetch_policy_cache(policy_id):
    """Fetch policy execution cache from database"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT 
                policy_id,
                policy_name,
                policy_status,
                execution_data
            FROM policy_execution_cache
            WHERE policy_id = %s;
        """
        
        cursor.execute(query, (policy_id,))
        result = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        return dict(result) if result else None
        
    except Exception as e:
        raise Exception(f"Database error: {str(e)}")

# ============================================
# HELPER FUNCTIONS
# ============================================
def evaluate_expression(expression, input_data):
    """Evaluate a boolean expression with attribute substitution"""
    if not expression:
        return False
    
    evaluated_expr = expression
    
    # Convert [attribute] to {attribute}
    evaluated_expr = evaluated_expr.replace('[', '{').replace(']', '}')
    
    # Replace attribute placeholders with actual values
    import re
    attribute_matches = re.findall(r'\{([^}]+)\}', evaluated_expr)
    
    for attr_name in attribute_matches:
        value = input_data.get(attr_name)
        
        if value is None:
            raise ValueError(f"Missing attribute: {attr_name}")
        
        # Handle different value types
        if isinstance(value, str):
            replacement = f'"{value}"'
        elif isinstance(value, bool):
            replacement = str(value).lower()
        else:
            replacement = str(value)
        
        evaluated_expr = evaluated_expr.replace(f'{{{attr_name}}}', replacement)
    
    # Replace Python/SQL style operators with Python operators
    evaluated_expr = evaluated_expr.replace(' OR ', ' or ')
    evaluated_expr = evaluated_expr.replace(' AND ', ' and ')
    evaluated_expr = evaluated_expr.replace(' NOT ', ' not ')
    evaluated_expr = evaluated_expr.replace('True', 'True')
    evaluated_expr = evaluated_expr.replace('False', 'False')
    
    try:
        result = eval(evaluated_expr)
        return bool(result)
    except Exception as e:
        raise Exception(f"Expression evaluation failed: {evaluated_expr} - {str(e)}")

def evaluate_dynamic_formula(formula, input_data):
    """Evaluate a dynamic formula with attribute substitution"""
    if not formula:
        return None
    
    evaluated_formula = formula
    
    # Convert [attribute] to {attribute}
    evaluated_formula = evaluated_formula.replace('[', '{').replace(']', '}')
    
    # Replace attribute placeholders with actual values
    import re
    attribute_matches = re.findall(r'\{([^}]+)\}', evaluated_formula)
    
    for attr_name in attribute_matches:
        value = input_data.get(attr_name)
        
        if value is None:
            raise ValueError(f"Missing attribute in formula: {attr_name}")
        
        evaluated_formula = evaluated_formula.replace(f'{{{attr_name}}}', str(value))
    
    try:
        result = eval(evaluated_formula)
        return result
    except Exception as e:
        raise Exception(f"Formula evaluation failed: {evaluated_formula} - {str(e)}")

def find_node(nodes, node_id):
    """Find a node by its ID"""
    for node in nodes:
        if node['node_id'] == node_id:
            return node
    return None

def find_outgoing_connections(connections, node_id, handle=None):
    """Find all outgoing connections from a node"""
    results = []
    for conn in connections:
        if conn['source_node_id'] != node_id:
            continue
        
        # If handle is None, return ALL connections from this node
        if handle is None:
            results.append(conn)
        # Otherwise, match the specific handle
        elif conn.get('source_handle') == handle:
            results.append(conn)
    
    return results

def matches_execution_path(actual_path, config_path):
    """Check if actual execution path matches configuration path"""
    if not config_path:
        return True  # Empty config matches any path
    
    # Extract just the results from actual_path
    actual_results = {}
    for rule_id, path_data in actual_path.items():
        if isinstance(path_data, dict):
            actual_results[rule_id] = path_data.get('result', path_data)
        else:
            actual_results[rule_id] = path_data
    
    # SUBSET MATCH: All rules in config_path must exist in actual_path
    for rule_id, expected_result in config_path.items():
        if actual_results.get(rule_id) != expected_result:
            return False
    
    return True

# ============================================
# BRE EXECUTION ENGINE
# ============================================
def execute_policy(policy_id, input_data):
    """Main BRE execution engine"""
    start_time = time.time()
    
    # Fetch policy from cache
    policy_cache = fetch_policy_cache(policy_id)
    
    if not policy_cache or not policy_cache.get('execution_data'):
        return {
            'success': False,
            'error': 'Policy not found or not cached',
            'message': 'Please save the policy first to populate the execution cache',
            'policy_id': policy_id,
            'timestamp': datetime.utcnow().isoformat()
        }
    
    # Parse execution data
    execution_data = policy_cache['execution_data']
    if isinstance(execution_data, str):
        execution_data = json.loads(execution_data)
    
    nodes = execution_data['nodes']
    connections = execution_data['connections']
    
    # Validate required attributes
    required_attributes = set()
    for node in nodes:
        if node.get('attributes'):
            for attr in node['attributes']:
                required_attributes.add(attr['full_name'])
    
    missing_attributes = [attr for attr in required_attributes 
                         if attr not in input_data or input_data[attr] is None]
    
    if missing_attributes:
        return {
            'success': False,
            'error': 'Missing required attributes',
            'missing_attributes': missing_attributes,
            'policy_id': policy_id,
            'timestamp': datetime.utcnow().isoformat()
        }
    
    # Find start node
    start_node = None
    for node in nodes:
        if node['node_type'] == 'start':
            start_node = node
            break
    
    if not start_node:
        return {
            'success': False,
            'error': 'No start node found in policy',
            'policy_id': policy_id,
            'timestamp': datetime.utcnow().isoformat()
        }
    
    # Execute policy
    all_results = []
    all_paths_reached = []
    
    def explore_path(current_node_id, current_path, visited):
        """Recursively explore all execution paths"""
        # Create visit key to prevent infinite loops
        sorted_path_keys = sorted(current_path.keys())
        path_signature = '|'.join([f"{k}:{current_path[k]['result']}" 
                                   for k in sorted_path_keys])
        visit_key = f"{current_node_id}:{path_signature}"
        
        if visit_key in visited:
            return
        visited.add(visit_key)
        
        current_node = find_node(nodes, current_node_id)
        if not current_node:
            raise Exception(f"Node not found: {current_node_id}")
        
        # Handle end nodes
        if current_node['node_type'] == 'end':
            matched_output = None
            
            # Track this path for debugging
            all_paths_reached.append({
                'end_node_id': current_node['node_id'],
                'end_node_name': current_node['name'],
                'execution_path': dict(current_path),
                'has_output_configs': bool(current_node.get('outputs')),
                'output_configs_count': len(current_node.get('outputs', []))
            })
            
            if current_node.get('outputs'):
                # Sort by specificity then priority
                sorted_outputs = sorted(
                    current_node['outputs'],
                    key=lambda x: (
                        -len(x.get('execution_path', {})),  # More specific first
                        x.get('priority', 0)  # Lower priority first
                    )
                )
                
                for output_config in sorted_outputs:
                    if matches_execution_path(current_path, 
                                             output_config.get('execution_path', {})):
                        matched_output = output_config
                        break
            
            if not matched_output:
                return  # Skip paths without matching output config
            
            # Build final outputs
            final_outputs = {}
            
            if matched_output.get('static_outputs'):
                for output in matched_output['static_outputs']:
                    final_outputs[output['field_name']] = output['value']
            
            if matched_output.get('dynamic_outputs'):
                for output in matched_output['dynamic_outputs']:
                    try:
                        calculated_value = evaluate_dynamic_formula(
                            output['expression'], input_data
                        )
                        final_outputs[output['field_name']] = calculated_value
                    except Exception as e:
                        raise Exception(
                            f"Error in dynamic output '{output['field_name']}': {str(e)}"
                        )
            
            # Store result
            all_results.append({
                'end_node_reached': current_node['node_id'],
                'end_node_name': current_node['name'],
                'result_type': current_node.get('result_type'),
                'execution_path': dict(current_path),
                'outputs': final_outputs,
                'matched_config': matched_output.get('output_name')
            })
            
            return
        
        # Handle rule nodes
        if current_node['node_type'] == 'rule':
            rule_result = 'not-sure'
            evaluation_error = None
            
            try:
                pass_result = False
                fail_result = False
                
                if current_node.get('pass_expression'):
                    try:
                        pass_result = evaluate_expression(
                            current_node['pass_expression'], input_data
                        )
                    except Exception as e:
                        pass_result = False
                        evaluation_error = f"Pass expression error: {str(e)}"
                
                if current_node.get('fail_expression'):
                    try:
                        fail_result = evaluate_expression(
                            current_node['fail_expression'], input_data
                        )
                    except Exception as e:
                        fail_result = False
                        if evaluation_error:
                            evaluation_error += f" | Fail expression error: {str(e)}"
                        else:
                            evaluation_error = f"Fail expression error: {str(e)}"
                
                if pass_result and not fail_result:
                    rule_result = 'pass'
                elif not pass_result and fail_result:
                    rule_result = 'fail'
                elif pass_result and fail_result:
                    rule_result = 'not-sure'
                    evaluation_error = 'Both pass and fail expressions evaluated to true'
                else:
                    rule_result = 'not-sure'
                    
            except Exception as e:
                rule_result = 'not-sure'
                evaluation_error = str(e)
            
            # Add to path
            new_path = dict(current_path)
            new_path[current_node['node_id']] = {
                'node_name': current_node['name'],
                'result': rule_result,
                'pass_expression': current_node.get('pass_expression'),
                'fail_expression': current_node.get('fail_expression'),
                'evaluated': True,
                'error': evaluation_error
            }
            
            # Find next connections
            next_connections = find_outgoing_connections(
                connections, current_node['node_id'], rule_result
            )
            
            for conn in next_connections:
                explore_path(conn['target_node_id'], new_path, visited)
        
        else:
            # For start or other nodes, follow all connections
            next_connections = find_outgoing_connections(
                connections, current_node['node_id']
            )
            
            for conn in next_connections:
                explore_path(conn['target_node_id'], current_path, visited)
    
    # Start exploration
    try:
        explore_path(start_node['node_id'], {}, set())
    except Exception as e:
        return {
            'success': False,
            'error': 'Execution error',
            'details': str(e),
            'policy_id': policy_id,
            'timestamp': datetime.utcnow().isoformat()
        }
    
    if not all_results:
        return {
            'success': False,
            'error': 'No valid execution path found',
            'policy_id': policy_id,
            'debug_info': {
                'message': 'No output configurations matched the execution paths',
                'hint': 'Check that your output configurations match the actual rule evaluation results',
                'paths_reached': all_paths_reached,
                'total_end_nodes_reached': len(all_paths_reached)
            },
            'timestamp': datetime.utcnow().isoformat()
        }
    
    # Deduplicate results
    unique_results = []
    seen_paths = set()
    
    for result in all_results:
        sorted_path_keys = sorted(result['execution_path'].keys())
        path_string = '|'.join([
            f"{k}:{result['execution_path'][k]['result']}" 
            for k in sorted_path_keys
        ])
        
        sorted_output_keys = sorted(result['outputs'].keys())
        output_string = '|'.join([
            f"{k}:{json.dumps(result['outputs'][k])}" 
            for k in sorted_output_keys
        ])
        
        path_key = f"{result['end_node_reached']}::{path_string}::{output_string}"
        
        if path_key not in seen_paths:
            seen_paths.add(path_key)
            unique_results.append(result)
    
    execution_time = (time.time() - start_time) * 1000  # Convert to milliseconds
    
    return {
        'success': True,
        'policy_id': policy_id,
        'policy_name': execution_data['policy']['name'],
        'execution_results': unique_results,
        'total_paths': len(unique_results),
        'execution_time_ms': execution_time,
        'timestamp': datetime.utcnow().isoformat()
    }

# ============================================
# API ENDPOINTS
# ============================================
@app.route('/execute-policy', methods=['POST'])
def execute_policy_endpoint():
    """POST endpoint to execute a policy"""
    try:
        # Validate request
        if not request.json:
            return jsonify({
                'success': False,
                'error': 'Invalid request',
                'message': 'Request body must be JSON'
            }), 400
        
        # Extract policy_id and input_data
        policy_id = request.json.get('policy_id')
        input_data = request.json.get('input_data')
        
        if not policy_id:
            return jsonify({
                'success': False,
                'error': 'Missing policy_id',
                'message': 'Request must include policy_id field'
            }), 400
        
        if not input_data:
            return jsonify({
                'success': False,
                'error': 'Missing input_data',
                'message': 'Request must include input_data field'
            }), 400
        
        # Track total execution time (Python code execution)
        execution_start = time.time()
        
        # Execute policy
        result = execute_policy(policy_id, input_data)
        
        # Calculate total Python execution time
        total_execution_time = (time.time() - execution_start) * 1000  # Convert to ms
        
        # Add total execution time to response
        result['total_execution_time_ms'] = round(total_execution_time, 2)
        
        # Return result with appropriate status code
        status_code = 200 if result['success'] else 400
        return jsonify(result), status_code
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': 'Server error',
            'details': str(e),
            'timestamp': datetime.utcnow().isoformat()
        }), 500

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    try:
        # Test database connection
        conn = get_db_connection()
        conn.close()
        
        return jsonify({
            'status': 'healthy',
            'database': 'connected',
            'timestamp': datetime.utcnow().isoformat()
        }), 200
    except Exception as e:
        return jsonify({
            'status': 'unhealthy',
            'database': 'disconnected',
            'error': str(e),
            'timestamp': datetime.utcnow().isoformat()
        }), 503

# ============================================
# MAIN
# ============================================
if __name__ == '__main__':
    print("=" * 60)
    print("BRE Execution Engine API")
    print("=" * 60)
    print(f"Starting server on http://{API_HOST}:{API_PORT}")
    print(f"\nEndpoints:")
    print(f"  POST /execute-policy - Execute a policy")
    print(f"  GET  /health        - Health check")
    print("\nExample request:")
    print('''
curl -X POST http://localhost:5000/execute-policy \\
  -H "Content-Type: application/json" \\
  -d '{
    "policy_id": "your-policy-id",
    "input_data": {
      "attribute1": "value1",
      "attribute2": 123
    }
  }'
    ''')
    print("=" * 60)
    
    app.run(host=API_HOST, port=API_PORT, debug=True)