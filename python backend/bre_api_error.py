"""
Business Rules Engine (BRE) Execution API - Optimized Version
A Flask-based REST API that executes policy rules against input data
"""

from flask import Flask, request, jsonify
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2 import pool
import json
from datetime import datetime
import time
import re
from functools import lru_cache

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

# Connection pooling for faster DB access
connection_pool = None

def init_db_pool():
    """Initialize database connection pool"""
    global connection_pool
    try:
        connection_pool = psycopg2.pool.SimpleConnectionPool(
            1, 10,  # min and max connections
            **DB_CONFIG
        )
        print("✓ Database connection pool initialized")
    except Exception as e:
        print(f"✗ Failed to initialize connection pool: {e}")
        raise

def get_db_connection():
    """Get a connection from the pool"""
    return connection_pool.getconn()

def return_db_connection(conn):
    """Return a connection to the pool"""
    connection_pool.putconn(conn)

def fetch_policy_cache(policy_id):
    """Fetch policy execution cache from database"""
    conn = None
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
        
        return dict(result) if result else None
        
    except Exception as e:
        raise Exception(f"Database error: {str(e)}")
    finally:
        if conn:
            return_db_connection(conn)

# ============================================
# OPTIMIZED HELPER FUNCTIONS
# ============================================

# Compile regex patterns once
ATTR_PATTERN = re.compile(r'\{([^}]+)\}')

def evaluate_expression(expression, input_data):
    """Optimized expression evaluation with attribute substitution"""
    if not expression:
        return False
    
    # Convert [attribute] to {attribute} - faster replace
    if '[' in expression:
        expression = expression.replace('[', '{').replace(']', '}')
    
    # Find and replace attributes
    def replacer(match):
        attr_name = match.group(1)
        value = input_data.get(attr_name)
        
        if value is None:
            raise ValueError(f"Missing attribute: {attr_name}")
        
        # Return appropriate representation
        if isinstance(value, str):
            return f'"{value}"'
        elif isinstance(value, bool):
            return 'True' if value else 'False'
        else:
            return str(value)
    
    try:
        evaluated_expr = ATTR_PATTERN.sub(replacer, expression)
        
        # Quick operator replacements using str.replace (faster than multiple replaces)
        if ' OR ' in evaluated_expr:
            evaluated_expr = evaluated_expr.replace(' OR ', ' or ')
        if ' AND ' in evaluated_expr:
            evaluated_expr = evaluated_expr.replace(' AND ', ' and ')
        if ' NOT ' in evaluated_expr:
            evaluated_expr = evaluated_expr.replace(' NOT ', ' not ')
        
        # Direct eval (already fast)
        return bool(eval(evaluated_expr, {"__builtins__": {}}, {}))
    except Exception as e:
        raise Exception(f"Expression evaluation failed: {expression} - {str(e)}")

def evaluate_dynamic_formula(formula, input_data):
    """Optimized formula evaluation"""
    if not formula:
        return None
    
    # Convert [attribute] to {attribute}
    if '[' in formula:
        formula = formula.replace('[', '{').replace(']', '}')
    
    # Replace attributes
    def replacer(match):
        attr_name = match.group(1)
        value = input_data.get(attr_name)
        
        if value is None:
            raise ValueError(f"Missing attribute in formula: {attr_name}")
        
        return str(value)
    
    try:
        evaluated_formula = ATTR_PATTERN.sub(replacer, formula)
        return eval(evaluated_formula, {"__builtins__": {}}, {})
    except Exception as e:
        raise Exception(f"Formula evaluation failed: {formula} - {str(e)}")

# Pre-index nodes and connections for O(1) lookup
class PolicyExecutor:
    """Optimized policy executor with pre-indexed data structures"""
    
    def __init__(self, execution_data):
        self.execution_data = execution_data
        self.nodes = execution_data['nodes']
        self.connections = execution_data['connections']
        
        # Pre-index nodes by ID for O(1) lookup
        self.node_map = {node['node_id']: node for node in self.nodes}
        
        # Pre-index connections by source for O(1) lookup
        self.connection_map = {}
        for conn in self.connections:
            key = (conn['source_node_id'], conn.get('source_handle'))
            if key not in self.connection_map:
                self.connection_map[key] = []
            self.connection_map[key].append(conn)
        
        # Also index connections without handle for "all connections" lookup
        for conn in self.connections:
            key = (conn['source_node_id'], None)
            if key not in self.connection_map:
                self.connection_map[key] = []
            if conn not in self.connection_map[key]:
                self.connection_map[key].append(conn)
        
        # Cache start node
        self.start_node = next((n for n in self.nodes if n['node_type'] == 'start'), None)
        
        # Pre-collect required attributes
        self.required_attributes = set()
        for node in self.nodes:
            if node.get('attributes'):
                for attr in node['attributes']:
                    self.required_attributes.add(attr['full_name'])
    
    def find_node(self, node_id):
        """O(1) node lookup"""
        return self.node_map.get(node_id)
    
    def find_outgoing_connections(self, node_id, handle=None):
        """O(1) connection lookup"""
        return self.connection_map.get((node_id, handle), [])
    
    def matches_execution_path(self, actual_path, config_path):
        """Optimized path matching"""
        if not config_path:
            return True
        
        # Direct comparison without creating intermediate dict
        for rule_id, expected_result in config_path.items():
            path_data = actual_path.get(rule_id)
            if not path_data:
                return False
            actual_result = path_data.get('result') if isinstance(path_data, dict) else path_data
            if actual_result != expected_result:
                return False
        
        return True
    
    def execute(self, input_data):
        """Execute policy with optimizations"""
        # Validate attributes
        missing_attributes = [attr for attr in self.required_attributes 
                             if attr not in input_data or input_data[attr] is None]
        
        if missing_attributes:
            return {
                'success': False,
                'error': 'Missing required attributes',
                'missing_attributes': missing_attributes
            }
        
        if not self.start_node:
            return {
                'success': False,
                'error': 'No start node found in policy'
            }
        
        all_results = []
        all_paths_reached = []
        
        def explore_path(current_node_id, current_path, visited):
            """Recursively explore execution paths - optimized"""
            # Create visit key using string representation (current_path contains dicts as values)
            path_signature = '|'.join(sorted(f"{k}:{v['result']}" for k, v in current_path.items()))
            visit_key = f"{current_node_id}:{path_signature}"
            
            if visit_key in visited:
                return
            visited.add(visit_key)
            
            current_node = self.find_node(current_node_id)
            if not current_node:
                return
            
            # Handle end nodes
            if current_node['node_type'] == 'end':
                matched_output = None
                outputs_list = current_node.get('outputs')
                
                if outputs_list:
                    # Sort once if needed
                    if len(outputs_list) > 1:
                        sorted_outputs = sorted(
                            outputs_list,
                            key=lambda x: (-len(x.get('execution_path', {})), x.get('priority', 0))
                        )
                    else:
                        sorted_outputs = outputs_list
                    
                    for output_config in sorted_outputs:
                        if self.matches_execution_path(current_path, output_config.get('execution_path', {})):
                            matched_output = output_config
                            break
                
                if not matched_output:
                    return
                
                # Build outputs efficiently
                final_outputs = {}
                
                if matched_output.get('static_outputs'):
                    for output in matched_output['static_outputs']:
                        final_outputs[output['field_name']] = output['value']
                
                if matched_output.get('dynamic_outputs'):
                    for output in matched_output['dynamic_outputs']:
                        try:
                            final_outputs[output['field_name']] = evaluate_dynamic_formula(
                                output['expression'], input_data
                            )
                        except Exception as e:
                            raise Exception(f"Error in dynamic output '{output['field_name']}': {str(e)}")
                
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
                    pass_expr = current_node.get('pass_expression')
                    fail_expr = current_node.get('fail_expression')
                    
                    pass_result = evaluate_expression(pass_expr, input_data) if pass_expr else False
                    fail_result = evaluate_expression(fail_expr, input_data) if fail_expr else False
                    
                    if pass_result and not fail_result:
                        rule_result = 'pass'
                    elif not pass_result and fail_result:
                        rule_result = 'fail'
                    elif pass_result and fail_result:
                        rule_result = 'not-sure'
                        evaluation_error = 'Both pass and fail expressions evaluated to true'
                        
                except Exception as e:
                    rule_result = 'not-sure'
                    evaluation_error = str(e)
                
                # Create new path (shallow copy is faster)
                new_path = current_path.copy()
                new_path[current_node['node_id']] = {
                    'node_name': current_node['name'],
                    'result': rule_result,
                    'pass_expression': current_node.get('pass_expression'),
                    'fail_expression': current_node.get('fail_expression'),
                    'evaluated': True,
                    'error': evaluation_error
                }
                
                # Find and explore next connections
                next_connections = self.find_outgoing_connections(current_node['node_id'], rule_result)
                for conn in next_connections:
                    explore_path(conn['target_node_id'], new_path, visited)
            
            else:
                # For start or other nodes
                next_connections = self.find_outgoing_connections(current_node['node_id'], None)
                for conn in next_connections:
                    explore_path(conn['target_node_id'], current_path, visited)
        
        # Start exploration
        explore_path(self.start_node['node_id'], {}, set())
        
        if not all_results:
            return {
                'success': False,
                'error': 'No valid execution path found'
            }
        
        # Optimized deduplication using set with string keys
        unique_results = []
        seen = set()
        
        for result in all_results:
            # Create hashable key using string representation
            path_str = '|'.join(sorted(f"{k}:{result['execution_path'][k]['result']}" 
                                      for k in result['execution_path']))
            output_str = '|'.join(sorted(f"{k}:{json.dumps(v)}" 
                                        for k, v in result['outputs'].items()))
            path_key = f"{result['end_node_reached']}::{path_str}::{output_str}"
            
            if path_key not in seen:
                seen.add(path_key)
                unique_results.append(result)
        
        return {
            'success': True,
            'execution_results': unique_results,
            'total_paths': len(unique_results)
        }

# ============================================
# MAIN EXECUTION FUNCTION
# ============================================
def execute_policy(policy_id, input_data):
    """Main BRE execution with optimizations"""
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
    
    # Parse execution data once
    execution_data = policy_cache['execution_data']
    if isinstance(execution_data, str):
        execution_data = json.loads(execution_data)
    
    try:
        # Create optimized executor
        executor = PolicyExecutor(execution_data)
        
        # Execute policy
        result = executor.execute(input_data)
        
        # Add metadata
        result['policy_id'] = policy_id
        result['policy_name'] = execution_data['policy']['name']
        result['execution_time_ms'] = round((time.time() - start_time) * 1000, 2)
        result['timestamp'] = datetime.utcnow().isoformat()
        
        return result
        
    except Exception as e:
        return {
            'success': False,
            'error': 'Execution error',
            'details': str(e),
            'policy_id': policy_id,
            'timestamp': datetime.utcnow().isoformat()
        }

# ============================================
# API ENDPOINTS
# ============================================
@app.route('/execute-policy', methods=['POST'])
def execute_policy_endpoint():
    """POST endpoint to execute a policy"""
    try:
        # Fast validation
        if not request.json:
            return jsonify({
                'success': False,
                'error': 'Invalid request',
                'message': 'Request body must be JSON'
            }), 400
        
        policy_id = request.json.get('policy_id')
        input_data = request.json.get('input_data')
        
        if not policy_id:
            return jsonify({
                'success': False,
                'error': 'Missing policy_id'
            }), 400
        
        if not input_data:
            return jsonify({
                'success': False,
                'error': 'Missing input_data'
            }), 400
        
        # Track total execution time
        execution_start = time.time()
        
        # Execute policy
        result = execute_policy(policy_id, input_data)
        
        # Add total execution time
        result['total_execution_time_ms'] = round((time.time() - execution_start) * 1000, 2)
        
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
        conn = get_db_connection()
        return_db_connection(conn)
        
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
    print("BRE Execution Engine API (Optimized)")
    print("=" * 60)
    
    # Initialize connection pool
    init_db_pool()
    
    print(f"Starting server on http://{API_HOST}:{API_PORT}")
    print(f"\nEndpoints:")
    print(f"  POST /execute-policy - Execute a policy")
    print(f"  GET  /health        - Health check")
    print("\nOptimizations enabled:")
    print("  ✓ Database connection pooling")
    print("  ✓ Pre-indexed nodes and connections (O(1) lookup)")
    print("  ✓ Compiled regex patterns")
    print("  ✓ Optimized path matching and deduplication")
    print("  ✓ Reduced memory allocations")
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
    
    app.run(host=API_HOST, port=API_PORT, debug=False)  # debug=False for production