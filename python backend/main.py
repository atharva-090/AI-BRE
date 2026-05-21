"""
Business Rule Engine (BRE) Backend - Python FastAPI Implementation

This application provides endpoints for:
1. Creating categories, attributes, rules, and policies
2. Fetching data from the database
3. Natural language processing for intent classification
4. AI-powered rule generation
"""

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import psycopg2
from psycopg2.extras import RealDictCursor
import google.generativeai as genai
import json
import re
from datetime import datetime

# ============================================================================
# CONFIGURATION
# ============================================================================

# Initialize FastAPI app
app = FastAPI(title="Business Rule Engine API")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database configuration
DB_CONFIG = {
    "host": "localhost",
    "database": "postgres",
    "user": "postgres",
    "password": "YOUR_POSTGRES_PASSWORD",
    "port": 5432
}

# Google Gemini API configuration
GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"
genai.configure(api_key=GEMINI_API_KEY)

# ============================================================================
# PYDANTIC MODELS (Request/Response schemas)
# ============================================================================

class ChatMessage(BaseModel):
    role: str
    content: str

class BRERequest(BaseModel):
    message: str
    step_status: int = 0
    chat_history: Optional[List[ChatMessage]] = []
    context: Optional[Dict[str, Any]] = None

class BREResponse(BaseModel):
    message: str
    display_status: int
    step_status: int
    data: Optional[str] = None
    options: Optional[str] = None
    canvas_action: Optional[Dict[str, Any]] = None

# ============================================================================
# DATABASE HELPER FUNCTIONS
# ============================================================================

def get_db_connection():
    """Create and return a database connection"""
    return psycopg2.connect(**DB_CONFIG)

def execute_query(query: str, fetch: bool = False) -> Optional[List[Dict]]:
    """
    Execute a SQL query and optionally fetch results
    
    Args:
        query: SQL query string
        fetch: Whether to fetch and return results
    
    Returns:
        List of dictionaries if fetch=True, None otherwise
    """
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(query)
            if fetch:
                results = cur.fetchall()
                return [dict(row) for row in results]
            conn.commit()
            return None
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()

# ============================================================================
# AI/LLM HELPER FUNCTIONS
# ============================================================================

def call_gemini(prompt: str, model_name: str = "gemini-2.0-flash-exp") -> str:
    """
    Call Google Gemini API with a prompt
    
    Args:
        prompt: The prompt to send to Gemini
        model_name: Gemini model to use
    
    Returns:
        The model's response text
    """
    try:
        model = genai.GenerativeModel(model_name)
        response = model.generate_content(prompt)
        return response.text
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {str(e)}")

def extract_json_from_response(text: str) -> Dict:
    """
    Extract JSON from markdown code blocks in AI response
    
    Args:
        text: Response text containing ```json...``` block
    
    Returns:
        Parsed JSON as dictionary
    """
    json_match = re.search(r'```json\s*([\s\S]*?)\s*```', text)
    if not json_match:
        raise HTTPException(status_code=500, detail="No JSON found in AI response")
    
    try:
        return json.loads(json_match.group(1))
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Invalid JSON in response: {str(e)}")

# ============================================================================
# CORE BUSINESS LOGIC FUNCTIONS
# ============================================================================

def classify_user_intent(message: str, chat_history: str = "") -> Dict:
    """
    Classify user intent using NLU (Natural Language Understanding)
    Determines if request is for data_fetching or data_creation
    
    Returns classification with:
    - is_valid: bool
    - invalid_reason: str
    - request_type: "data_fetching" | "data_creation"
    - creation_type: "category" | "attribute" | "rule" | "policy"
    - entities: dict with extracted names
    """
    prompt = f"""You are an expert NLU (Natural Language Understanding) system for a Business Rule Engine. Your task is to analyze the user's message and classify their intent into a structured JSON format.

The user can perform two main types of requests:
1. `data_fetching`: When the user is asking a question or wants to retrieve data.
2. `data_creation`: When the user wants to create a new category, attribute, rule or policy.

For `data_creation`, the `creation_type` can be one of: `category`, `attribute`, `rule` or `policy`.

You must also determine if the request is valid for this system. A request is invalid if it's unrelated to creating or querying rules, categories, attributes, or policies.

Finally, you must extract any entities, specifically the 'name' of the item being created.

**JSON OUTPUT SCHEMA:**
{{
  "is_valid": boolean,
  "invalid_reason": "string (only if not valid)",
  "request_type": "data_fetching" | "data_creation" | null,
  "creation_type": "category" | "attribute" | "rule" | "policy" | null,
  "entities": {{
    "name": "string (extracted name)" | null
  }}
}}

**DATABASE SCHEMA:**
- `categories` (columns: id, name, description)
- `attributes` (columns: id, category_id, name, data_type, description)
- `rules` (columns: id, name, expression, description, is_active)
- `rule_attributes` (linking table with rule_id, attribute_id)
- `policies` (columns: id, name, description, status, created_at, updated_at)
- `policy_nodes` (columns: id, policy_id, node_id, node_type, name, expression, description, position_x, position_y, result_type, rule_id, created_at, updated_at)
- `policy_connections` (columns: id, policy_id, connection_id, source_node_id, target_node_id, source_handle, animated, stroke_color, stroke_width, created_at)

For creation requests, if specific name for a rule or policy is not given, you can create a rule/policy name based on the info given (max 15 characters).

If the message is related to Category or Attribute, and if the specific category name or attribute name has not been provided, then consider is_valid as false.

**USER'S ACTUAL MESSAGE:**
{message}

**CHAT HISTORY:**
{chat_history}
"""
    
    response = call_gemini(prompt)
    return extract_json_from_response(response)

def generate_sql_query(message: str) -> str:
    """
    Generate SQL SELECT query from natural language question
    Used for data_fetching requests
    """
    prompt = f"""You are an expert SQL analyst. Your only task is to convert a user's question into a valid, read-only SQL query for a PostgreSQL database.

**DATABASE SCHEMA:**
- `categories` (columns: id, name, description)
- `attributes` (columns: id, category_id, name, data_type, description)
- `rules` (columns: id, name, expression, description, is_active)
- `rule_attributes` (linking table with rule_id, attribute_id)

**IMPORTANT RULES:**
1. You are ONLY allowed to generate `SELECT` statements.
2. NEVER generate `UPDATE`, `INSERT`, `DELETE`, or `DROP` statements.
3. Do not add any explanations or conversational text.
4. Your entire response MUST be a single JSON object with one key: "sql_query".

**EXAMPLE:**
User's Question: "how many categories are there"
Your JSON Output:
{{
  "sql_query": "SELECT COUNT(*) FROM categories;"
}}

**USER'S ACTUAL QUESTION:**
{message}
"""
    
    response = call_gemini(prompt)
    data = extract_json_from_response(response)
    return data['sql_query']

def extract_attribute_info(message: str, chat_history: str) -> Dict:
    """
    Extract attribute_name and category_name from user message
    Used for attribute creation
    """
    prompt = f"""You are an NLU system. Your task is to extract the `attribute_name` and `category_name` from the user's message.

- The `attribute_name` is mandatory.
- The `category_name` might be missing. If it is missing, return `null` for its value. Please check in the previous conversation flow, if the user intends to create the attribute in the category he mentioned previously. Analyse the chat history carefully.
- Clean the names by removing words like "category", "attribute", "called", etc.

Respond ONLY with a valid JSON object in the following format:
{{
  "attribute_name": "string",
  "category_name": "string" | null
}}

**USER'S ACTUAL MESSAGE:**
{message}

**USER'S PREVIOUS CONVERSATION:**
{chat_history}
"""
    
    response = call_gemini(prompt)
    return extract_json_from_response(response)

def extract_attribute_from_history(chat_history: str, user_choice: str) -> Dict:
    """
    Extract the attribute name from chat history when user provides category choice
    """
    prompt = f"""You are a text analysis system. Your task is to analyze the provided chat history and identify the name of the attribute the user wanted to create.

Respond ONLY with a JSON object with one key: "attribute_name".

**CHAT HISTORY:**
{chat_history}

**USER'S CHOICE:**
{user_choice}
"""
    
    response = call_gemini(prompt)
    return extract_json_from_response(response)

def get_database_schema() -> str:
    """
    Fetch all categories and attributes to build a schema string for AI
    """
    query = """
    SELECT
      c.name AS category_name,
      a.name AS attribute_name
    FROM attributes a
    JOIN categories c ON a.category_id = c.id
    ORDER BY c.name, a.name;
    """
    
    results = execute_query(query, fetch=True)
    
    schema = {}
    for row in results:
        category = row['category_name']
        attribute = row['attribute_name']
        if category not in schema:
            schema[category] = []
        schema[category].append(attribute)
    
    schema_string = "AVAILABLE ATTRIBUTES:\n"
    for category, attributes in schema.items():
        attr_list = ', '.join([f'"{attr}"' for attr in attributes])
        schema_string += f'Category "{category}": [{attr_list}]\n'
    
    return schema_string

def generate_rule_from_text(message: str, context: Optional[Dict] = None) -> Dict:
    """
    Generate a structured rule from natural language
    Returns rule_name, expression, and attributes_used
    """
    schema_string = get_database_schema()
    
    prompt = f"""You are an expert system that converts natural language into a structured Business Rule Engine (BRE) expression.

Your task is to:
1. Extract the `rule_name`.
2. Create a machine-readable `expression` using the format `[Category.Attribute]`.
3. Identify all the `attributes` used in the rule as an array of objects.

You MUST use ONLY the attributes provided in the schema below. Do not invent new ones.
The valid operators are: ==, !=, >, <, >=, <=, AND, OR.

**SCHEMA OF AVAILABLE ATTRIBUTES:**
{schema_string}

**JSON OUTPUT FORMAT:**
{{
  "rule_name": "string",
  "expression": "string",
  "attributes_used": [
    {{ "category": "string", "attribute": "string" }}
  ]
}}

**EXAMPLE:**
User's Request: "Create a rule called Prime Applicant where the Bureau Credit Score is over 720 and their Stated Income from the applicant is more than 100000"
Your JSON Output:
{{
  "rule_name": "Prime Applicant",
  "expression": "[Bureau.Credit Score] > 720 AND [Applicant.Stated Income] > 100000",
  "attributes_used": [
    {{ "category": "Bureau", "attribute": "Credit Score" }},
    {{ "category": "Applicant", "attribute": "Stated Income" }}
  ]
}}

Only give me JSON output only, do not give me anything else.

**USER'S ACTUAL REQUEST:**
{message}
"""
    
    response = call_gemini(prompt)
    rule_data = extract_json_from_response(response)
    
    # Calculate position if context provided
    if context and context.get('rightmost_node'):
        rightmost = context['rightmost_node']
        position = {
            'x': rightmost.get('position', {}).get('x', 300) + 500,
            'y': rightmost.get('position', {}).get('y', 200) + 150
        }
    else:
        position = {'x': 300, 'y': 200}
    
    # Generate unique node ID
    node_id = f"rule-{int(datetime.now().timestamp() * 1000)}"
    
    rule_data['canvas_data'] = {
        'node_id': node_id,
        'position': position,
        'policy_id': context.get('policy_id') if context else None
    }
    
    return rule_data

def generate_policy_from_text(message: str) -> Dict:
    """
    Generate a complete policy with multiple rules from natural language
    """
    schema_string = get_database_schema()
    
    # Step 1: Generate rules
    rules_prompt = f"""You are a Business Rule Engine expert. Your task is to analyze a policy request and generate ALL the individual rules needed for that policy.

**AVAILABLE SCHEMA:**
{schema_string}

**USER REQUEST:**
{message}

Generate a comprehensive set of rules for this policy. Think step by step:
1. What conditions need to be checked?
2. What are the decision points?
3. What rules would a business analyst create?

**OUTPUT FORMAT (JSON ONLY):**
{{
  "policy_name": "string (max 50 chars)",
  "policy_description": "string",
  "rules": [
    {{
      "rule_name": "string (max 30 chars)",
      "expression": "string (using [Category.Attribute] format)",
      "description": "string",
      "rule_type": "condition|decision|validation",
      "attributes_used": [
        {{"category": "string", "attribute": "string"}}
      ]
    }}
  ]
}}

Generate 3-7 relevant rules. Use ONLY attributes from the provided schema.
"""
    
    rules_response = call_gemini(rules_prompt, model_name="gemini-2.0-flash-exp")
    rules_data = extract_json_from_response(rules_response)
    
    # Step 2: Generate canvas layout
    canvas_prompt = f"""You are an expert Canvas Layout Designer for Business Rule Engines. Your task is to create a sophisticated policy canvas with proper rule flow logic.

**RULES DATA:**
{json.dumps(rules_data, indent=2)}

**CANVAS DESIGN PRINCIPLES:**
1. Each RULE node has 3 output handles: "pass", "fail", "not-sure"
2. Rules can connect to other rules OR end nodes
3. Complex decision trees with multiple paths
4. Proper spacing and visual hierarchy
5. Logical flow from start → rules → end states

**NODE TYPES & HANDLES:**
- START node: 1 output handle ("default")
- RULE node: 3 output handles ("pass", "fail", "not-sure") 
- END node: 1 input handle ("default")

**LAYOUT STRATEGY:**
- Start at (100, 100)
- Primary rule path: vertical flow with 300px spacing
- Secondary paths: branch horizontally with 400px spacing
- End nodes: spread at bottom level

**OUTPUT FORMAT (JSON ONLY):**
{{
  "policy": {{
    "name": "string",
    "description": "string"
  }},
  "canvas": {{
    "nodes": [
      {{
        "id": "string",
        "type": "start|rule|end",
        "position": {{"x": number, "y": number}},
        "data": {{
          "label": "string",
          "expression": "string (for rule nodes only)",
          "result_type": "eligible|not-eligible (for end nodes only)",
          "category": "string (for rule nodes)",
          "ruleId": "string (for rule nodes)"
        }}
      }}
    ],
    "connections": [
      {{
        "connection_id": "string (unique)",
        "source_node_id": "string",
        "target_node_id": "string",
        "source_handle": "pass|fail|not-sure|default",
        "animated": true,
        "stroke_color": "#10b981|#ef4444|#f59e0b",
        "stroke_width": 2
      }}
    ]
  }}
}}

**CONNECTION COLORS:**
- pass: "#10b981" (green)
- fail: "#ef4444" (red)  
- not-sure: "#3b82f6" (blue)
- default: "#6b7280" (gray)

Create a sophisticated canvas layout with proper rule flow logic.
"""
    
    canvas_response = call_gemini(canvas_prompt, model_name="gemini-2.0-flash-exp")
    canvas_data = extract_json_from_response(canvas_response)
    
    return {
        'rules_data': rules_data,
        'canvas_data': canvas_data
    }

# ============================================================================
# DATABASE OPERATIONS
# ============================================================================

def create_category(name: str) -> Dict:
    """Create a new category in the database"""
    # Check if category exists
    check_query = f"SELECT name FROM categories WHERE LOWER(name) = LOWER('{name}');"
    existing = execute_query(check_query, fetch=True)
    
    if existing:
        return {
            "message": f"The category {name} already exists.",
            "display_status": 0,
            "step_status": 0
        }
    
    # Insert new category
    insert_query = f"INSERT INTO categories (name) VALUES ('{name}');"
    execute_query(insert_query)
    
    return {
        "message": f"The category {name} has been successfully created.",
        "display_status": 0,
        "step_status": 0
    }

def create_attribute(attribute_name: str, category_name: str) -> Dict:
    """Create a new attribute in a category"""
    # Check if attribute already exists
    check_query = f"""
    SELECT a.id
    FROM attributes a
    JOIN categories c ON a.category_id = c.id
    WHERE LOWER(c.name) = LOWER('{category_name}')
      AND LOWER(a.name) = LOWER('{attribute_name}');
    """
    existing = execute_query(check_query, fetch=True)
    
    if existing:
        return {
            "message": f"Attribute {attribute_name} already exists in the category {category_name}.",
            "display_status": 0,
            "step_status": 0
        }
    
    # Insert new attribute
    insert_query = f"""
    INSERT INTO attributes (name, data_type, category_id)
    VALUES (
      '{attribute_name}',
      'string',
      (SELECT id FROM categories WHERE LOWER(name) = LOWER('{category_name}'))
    );
    """
    execute_query(insert_query)
    
    return {
        "message": f"Attribute: {attribute_name} has been successfully created in the Category: {category_name}.",
        "display_status": 0,
        "step_status": 0
    }

def create_rule(rule_data: Dict) -> Dict:
    """Create a new rule with attributes and optional policy linking"""
    rule_name = rule_data['rule_name'].replace("'", "''")
    expression = rule_data['expression'].replace("'", "''")
    attributes = rule_data.get('attributes_used', [])
    canvas_data = rule_data.get('canvas_data', {})
    
    timestamp = int(datetime.now().timestamp() * 1000)
    node_id = canvas_data.get('node_id', f'rule-{timestamp}')
    position_x = canvas_data.get('position', {}).get('x', 300)
    position_y = canvas_data.get('position', {}).get('y', 200)
    policy_id = canvas_data.get('policy_id')
    
    # Build SQL query
    sql_parts = []
    
    # Insert rule
    sql_parts.append(f"""
    WITH new_rule AS (
      INSERT INTO rules (name, expression)
      VALUES ('{rule_name}', '{expression}')
      RETURNING id
    )
    """)
    
    # Link attributes if provided
    if attributes:
        conditions = []
        for attr in attributes:
            cat = attr['category'].replace("'", "''")
            att = attr['attribute'].replace("'", "''")
            conditions.append(f"(c.name = '{cat}' AND a.name = '{att}')")
        
        where_clause = ' OR '.join(conditions)
        sql_parts.append(f"""
    , rule_attributes_insert AS (
      INSERT INTO rule_attributes (rule_id, attribute_id)
      SELECT
        (SELECT id FROM new_rule),
        a.id
      FROM attributes a
      JOIN categories c ON a.category_id = c.id
      WHERE {where_clause}
      RETURNING rule_id
    )
        """)
    
    # Link to policy if policy_id provided
    if policy_id:
        sql_parts.append(f"""
    , policy_node_insert AS (
      INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, position_x, position_y, rule_id)
      SELECT 
        {policy_id},
        '{node_id}',
        'rule',
        '{rule_name}',
        '{expression}',
        {position_x},
        {position_y},
        (SELECT id FROM new_rule)
      WHERE EXISTS (SELECT 1 FROM policies WHERE id = {policy_id})
      RETURNING rule_id
    )
        """)
    
    sql_parts.append("SELECT id as rule_id FROM new_rule;")
    
    final_query = '\n'.join(sql_parts)
    result = execute_query(final_query, fetch=True)
    
    response_data = {
        "message": f"Rule '{rule_name}' has been created successfully!",
        "display_status": 3 if policy_id else 0,
        "step_status": 0
    }
    
    if policy_id:
        response_data["canvas_action"] = {
            "type": "add_node",
            "node": {
                "id": node_id,
                "type": "rule",
                "position": {"x": position_x, "y": position_y},
                "data": {
                    "label": rule_name,
                    "expression": expression,
                    "category": "AI Generated",
                    "ruleId": result[0]['rule_id'] if result else None
                }
            },
            "animation": {
                "type": "slide_in_from_bottom",
                "duration": 800,
                "highlight": True,
                "highlight_duration": 2000
            }
        }
    
    return response_data

def create_policy(policy_data: Dict) -> Dict:
    """Create a complete policy with rules, nodes, and connections"""
    rules_data = policy_data['rules_data']
    canvas_data = policy_data['canvas_data']
    
    policy_name = canvas_data['policy']['name'].replace("'", "''")
    policy_desc = canvas_data['policy']['description'].replace("'", "''")
    
    timestamp = int(datetime.now().timestamp())
    
    # Get the policy ID after insertion (we'll need to fetch it)
    policy_id_query = f"SELECT id FROM policies WHERE name = '{policy_name}' ORDER BY created_at DESC LIMIT 1;"
    
    # Build comprehensive SQL
    sql_parts = []
    
    # 1. Insert Policy
    sql_parts.append(f"""
    INSERT INTO policies (name, description, created_at)
    VALUES ('{policy_name}', '{policy_desc}', CURRENT_TIMESTAMP);
    """)
    
    # 2. Insert Rules
    inserted_expressions = set()
    for rule in rules_data['rules']:
        expr = rule['expression'].replace("'", "''")
        if expr not in inserted_expressions:
            inserted_expressions.add(expr)
            rule_name = rule['rule_name'].replace("'", "''")
            rule_desc = rule.get('description', '').replace("'", "''")
            sql_parts.append(f"""
    INSERT INTO rules (name, expression, description, is_active, created_at)
    VALUES ('{rule_name}', '{expr}', '{rule_desc}', true, CURRENT_TIMESTAMP);
            """)
    
    # 3. Insert Policy Nodes
    for node in canvas_data['canvas']['nodes']:
        node_id = node['id'].replace("'", "''")
        node_type = node['type']
        label = node['data']['label'].replace("'", "''")
        expr = node['data'].get('expression', '').replace("'", "''") if node['data'].get('expression') else 'NULL'
        pos_x = node['position']['x']
        pos_y = node['position']['y']
        result_type = node['data'].get('result_type') or node['data'].get('result-type')
        
        rule_id_query = 'NULL'
        if node_type == 'rule' and node['data'].get('expression'):
            rule_id_query = f"(SELECT id FROM rules WHERE expression = '{expr}' ORDER BY created_at DESC LIMIT 1)"
        
        result_type_sql = f"'{result_type}'" if result_type else 'NULL'
        expr_sql = f"'{expr}'" if expr != 'NULL' else 'NULL'
        
        sql_parts.append(f"""
    INSERT INTO policy_nodes (policy_id, node_id, node_type, name, expression, position_x, position_y, rule_id, result_type, created_at)
    VALUES (
      (SELECT id FROM policies WHERE name = '{policy_name}' ORDER BY created_at DESC LIMIT 1),
      '{node_id}',
      '{node_type}',
      '{label}',
      {expr_sql},
      {pos_x},
      {pos_y},
      {rule_id_query},
      {result_type_sql},
      CURRENT_TIMESTAMP
    );
        """)
    
    # 4. Insert Policy Connections
    for conn in canvas_data['canvas']['connections']:
        conn_id = conn['connection_id'].replace("'", "''")
        source = conn['source_node_id'].replace("'", "''")
        target = conn['target_node_id'].replace("'", "''")
        handle = conn.get('source_handle', 'default').replace("'", "''")
        animated = conn.get('animated', True)
        color = conn.get('stroke_color', '#6b7280')
        width = conn.get('stroke_width', 2)
        
        sql_parts.append(f"""
    INSERT INTO policy_connections (policy_id, connection_id, source_node_id, target_node_id, source_handle, animated, stroke_color, stroke_width, created_at)
    VALUES (
      (SELECT id FROM policies WHERE name = '{policy_name}' ORDER BY created_at DESC LIMIT 1),
      '{conn_id}',
      '{source}',
      '{target}',
      '{handle}',
      {animated},
      '{color}',
      {width},
      CURRENT_TIMESTAMP
    );
        """)
    
    # 5. Insert Rule Attributes
    inserted_rule_attrs = set()
    for rule in rules_data['rules']:
        expr = rule['expression'].replace("'", "''")
        for attr in rule.get('attributes_used', []):
            cat = attr['category'].replace("'", "''")
            att = attr['attribute'].replace("'", "''")
            key = f"{expr}|{cat}|{att}"
            
            if key not in inserted_rule_attrs:
                inserted_rule_attrs.add(key)
                sql_parts.append(f"""
    INSERT INTO rule_attributes (rule_id, attribute_id)
    SELECT 
      (SELECT id FROM rules WHERE expression = '{expr}' ORDER BY created_at DESC LIMIT 1),
      a.id
    FROM attributes a
    JOIN categories c ON a.category_id = c.id
    WHERE c.name = '{cat}' AND a.name = '{att}'
    AND NOT EXISTS (
      SELECT 1 FROM rule_attributes ra2 
      WHERE ra2.rule_id = (SELECT id FROM rules WHERE expression = '{expr}' ORDER BY created_at DESC LIMIT 1)
      AND ra2.attribute_id = a.id
    );
                """)
    
    # Execute all SQL
    final_sql = '\n'.join(sql_parts)
    execute_query(final_sql)
    
    # Fetch the created policy ID
    policy_result = execute_query(policy_id_query, fetch=True)
    created_policy_id = policy_result[0]['id'] if policy_result else None
    
    # Prepare response with new display_status = 4 for policy navigation
    return {
        "message": f"Policy \"{canvas_data['policy']['name']}\" created successfully with {len(rules_data['rules'])} rules!",
        "policy_id": created_policy_id,
        "policy_name": canvas_data['policy']['name'],
        "display_status": 4,  # New status for policy navigation button
        "step_status": 0
    }

# ============================================================================
# API ENDPOINTS
# ============================================================================

@app.post("/api/bre", response_model=BREResponse)
async def process_bre_request(request: Request):
    """
    Main endpoint for processing Business Rule Engine requests
    
    Handles both:
    - Direct JSON requests (from Swagger, Postman, curl)
    - n8n wrapped requests (with body field)
    
    Supports:
    - Data fetching (SQL queries)
    - Category creation
    - Attribute creation
    - Rule creation
    - Policy creation
    """
    try:
        # Parse the raw JSON body
        raw_body = await request.json()
        
        # Check if it's n8n format (has 'body' field)
        if 'body' in raw_body and isinstance(raw_body['body'], dict):
            request_data = raw_body['body']
        else:
            request_data = raw_body
            
        # Convert to BRERequest for validation
        bre_request = BRERequest(**request_data)
        
        # Convert chat history to string format
        chat_history_str = ", ".join([f"{msg.role}: {msg.content}" for msg in bre_request.chat_history])
        
        # Step 1: Check if this is a follow-up response (step_status = 1)
        if bre_request.step_status == 1:
            # User is responding to a category selection prompt
            attribute_data = extract_attribute_from_history(chat_history_str, bre_request.message)
            category_name = bre_request.message
            attribute_name = attribute_data['attribute_name']
            result = create_attribute(attribute_name, category_name)
            return BREResponse(**result)
        
        # Step 2: Classify user intent
        classification = classify_user_intent(bre_request.message, chat_history_str)
        
        # Step 3: Check if request is valid
        if not classification['is_valid']:
            return BREResponse(
                message=classification['invalid_reason'],
                display_status=0,
                step_status=0
            )
        
        # Step 4: Handle based on request type
        request_type = classification['request_type']
        
        # ============================================================
        # DATA FETCHING REQUESTS
        # ============================================================
        if request_type == 'data_fetching':
            # Generate and execute SQL query
            sql_query = generate_sql_query(bre_request.message)
            results = execute_query(sql_query, fetch=True)
            
            if not results:
                return BREResponse(
                    message="No results found for your query.",
                    display_status=0,
                    step_status=0
                )
            
            # Check if single result or multiple
            if len(results) == 1:
                result = results[0]
                keys = list(result.keys())
                
                # Single value result (like COUNT)
                if len(keys) == 1:
                    key = keys[0]
                    value = result[key]
                    message = f"The result for '{key.replace('_', ' ')}' is: {value}."
                    return BREResponse(
                        message=message,
                        display_status=0,
                        step_status=0
                    )
                
                # Full row with multiple columns
                else:
                    message = "I found one result with the following details:\n"
                    for key, value in result.items():
                        formatted_key = key.replace('_', ' ').title()
                        message += f"- {formatted_key}: {value}\n"
                    return BREResponse(
                        message=message.strip(),
                        display_status=0,
                        step_status=0
                    )
            
            # Multiple results - format as comma-separated list
            else:
                # Assuming results have 'name' field for categories/attributes
                if 'name' in results[0]:
                    names_list = ','.join([r['name'] for r in results])
                    return BREResponse(
                        message="Here are the available items:",
                        data=names_list,
                        display_status=2,
                        step_status=0
                    )
                else:
                    # Generic handling for other multi-row results
                    return BREResponse(
                        message=f"Found {len(results)} results.",
                        data=str(results),
                        display_status=0,
                        step_status=0
                    )
        
        # ============================================================
        # DATA CREATION REQUESTS
        # ============================================================
        elif request_type == 'data_creation':
            creation_type = classification['creation_type']
            
            # ---------------------------------------------
            # CATEGORY CREATION
            # ---------------------------------------------
            if creation_type == 'category':
                category_name = classification['entities']['name']
                result = create_category(category_name)
                return BREResponse(**result)
            
            # ---------------------------------------------
            # ATTRIBUTE CREATION
            # ---------------------------------------------
            elif creation_type == 'attribute':
                attr_info = extract_attribute_info(bre_request.message, chat_history_str)
                attribute_name = attr_info['attribute_name']
                category_name = attr_info['category_name']
                
                # If category not specified, ask user to choose
                if not category_name:
                    # Get all available categories
                    categories_query = "SELECT name FROM categories;"
                    categories = execute_query(categories_query, fetch=True)
                    category_names = [c['name'] for c in categories]
                    category_list = ', '.join(category_names)
                    
                    return BREResponse(
                        message=f"I can create the attribute {attribute_name}, but which category should it belong to? Please choose from the following:",
                        options=category_list,
                        display_status=1,
                        step_status=1
                    )
                
                # Category specified, create attribute
                result = create_attribute(attribute_name, category_name)
                return BREResponse(**result)
            
            # ---------------------------------------------
            # RULE CREATION
            # ---------------------------------------------
            elif creation_type == 'rule':
                rule_data = generate_rule_from_text(bre_request.message, bre_request.context)
                result = create_rule(rule_data)
                return BREResponse(**result)
            
            # ---------------------------------------------
            # POLICY CREATION
            # ---------------------------------------------
            elif creation_type == 'policy':
                policy_data = generate_policy_from_text(bre_request.message)
                result = create_policy(policy_data)
                return BREResponse(**result)
        
        # Fallback response
        return BREResponse(
            message="I couldn't process your request. Please try rephrasing.",
            display_status=0,
            step_status=0
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================================================
# N8N SPECIFIC ENDPOINT (for compatibility)
# ============================================================================

@app.post("/api/n8n/bre")
async def process_n8n_bre_request(request: Request):
    """
    Dedicated endpoint for n8n HTTP nodes
    Automatically unwraps the 'body' field from n8n requests
    """
    try:
        raw_body = await request.json()
        
        # Extract body if it exists (n8n format)
        if 'body' in raw_body and isinstance(raw_body['body'], dict):
            request_data = raw_body['body']
        else:
            request_data = raw_body
        
        # Convert to BRERequest and process
        bre_request = BRERequest(**request_data)
        
        # Reuse the main processing logic by calling the main endpoint
        return await process_bre_request(request)
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================================================
# ADDITIONAL UTILITY ENDPOINTS
# ============================================================================

@app.get("/api/categories")
async def get_all_categories():
    """Get all categories"""
    query = "SELECT * FROM categories ORDER BY name;"
    results = execute_query(query, fetch=True)
    return {"categories": results}

@app.get("/api/attributes")
async def get_all_attributes():
    """Get all attributes with their categories"""
    query = """
    SELECT 
        a.id,
        a.name as attribute_name,
        a.data_type,
        c.name as category_name,
        c.id as category_id
    FROM attributes a
    JOIN categories c ON a.category_id = c.id
    ORDER BY c.name, a.name;
    """
    results = execute_query(query, fetch=True)
    return {"attributes": results}

@app.get("/api/rules")
async def get_all_rules():
    """Get all rules"""
    query = "SELECT * FROM rules ORDER BY name;"
    results = execute_query(query, fetch=True)
    return {"rules": results}

@app.get("/api/rules/{rule_id}/attributes")
async def get_rule_attributes(rule_id: int):
    """Get all attributes linked to a specific rule"""
    query = f"""
    SELECT 
        a.id,
        a.name as attribute_name,
        c.name as category_name
    FROM rule_attributes ra
    JOIN attributes a ON ra.attribute_id = a.id
    JOIN categories c ON a.category_id = c.id
    WHERE ra.rule_id = {rule_id}
    ORDER BY c.name, a.name;
    """
    results = execute_query(query, fetch=True)
    return {"attributes": results}

@app.get("/api/policies")
async def get_all_policies():
    """Get all policies"""
    query = "SELECT * FROM policies ORDER BY created_at DESC;"
    results = execute_query(query, fetch=True)
    return {"policies": results}

@app.get("/api/policies/{policy_id}/canvas")
async def get_policy_canvas(policy_id: int):
    """Get complete canvas data for a policy (nodes + connections)"""
    # Get nodes
    nodes_query = f"""
    SELECT * FROM policy_nodes
    WHERE policy_id = {policy_id}
    ORDER BY created_at;
    """
    nodes = execute_query(nodes_query, fetch=True)
    
    # Get connections
    connections_query = f"""
    SELECT * FROM policy_connections
    WHERE policy_id = {policy_id}
    ORDER BY created_at;
    """
    connections = execute_query(connections_query, fetch=True)
    
    return {
        "nodes": nodes,
        "connections": connections
    }

@app.get("/api/schema")
async def get_schema():
    """Get the complete database schema as formatted text"""
    schema_string = get_database_schema()
    return {"schema": schema_string}

@app.delete("/api/categories/{category_id}")
async def delete_category(category_id: int):
    """Delete a category"""
    query = f"DELETE FROM categories WHERE id = {category_id};"
    execute_query(query)
    return {"message": "Category deleted successfully"}

@app.delete("/api/attributes/{attribute_id}")
async def delete_attribute(attribute_id: int):
    """Delete an attribute"""
    query = f"DELETE FROM attributes WHERE id = {attribute_id};"
    execute_query(query)
    return {"message": "Attribute deleted successfully"}

@app.delete("/api/rules/{rule_id}")
async def delete_rule(rule_id: int):
    """Delete a rule"""
    query = f"DELETE FROM rules WHERE id = {rule_id};"
    execute_query(query)
    return {"message": "Rule deleted successfully"}

@app.delete("/api/policies/{policy_id}")
async def delete_policy(policy_id: int):
    """Delete a policy and all its nodes/connections"""
    queries = [
        f"DELETE FROM policy_connections WHERE policy_id = {policy_id};",
        f"DELETE FROM policy_nodes WHERE policy_id = {policy_id};",
        f"DELETE FROM policies WHERE id = {policy_id};"
    ]
    for query in queries:
        execute_query(query)
    return {"message": "Policy deleted successfully"}

# ============================================================================
# HEALTH CHECK
# ============================================================================

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    try:
        # Test database connection
        execute_query("SELECT 1;", fetch=True)
        return {
            "status": "healthy",
            "database": "connected",
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }

@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "name": "Business Rule Engine API",
        "version": "1.0.0",
        "status": "running",
        "documentation": "/docs",
        "health_check": "/health"
    }

# ============================================================================
# MAIN ENTRY POINT
# ============================================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)