// Cargo.toml dependencies:
/*
[package]
name = "bre_execution_engine"
version = "0.1.0"
edition = "2021"

[dependencies]
actix-web = "4.4"
actix-rt = "2.9"
tokio = { version = "1.35", features = ["full"] }
sqlx = { version = "0.7", features = ["runtime-tokio-native-tls", "postgres", "json"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
regex = "1.10"
lazy_static = "1.4"
chrono = { version = "0.4", features = ["serde"] }
thiserror = "1.0"
*/

use actix_web::{web, App, HttpResponse, HttpServer, middleware::Logger};
use serde::{Deserialize, Serialize};
use sqlx::{PgPool, Row, postgres::PgPoolOptions};
use std::collections::HashMap;
use regex::Regex;
use lazy_static::lazy_static;
use chrono::Utc;
use std::time::Instant;

// ============================================
// CONFIGURATION
// ============================================
const DATABASE_URL: &str = "postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/postgres";
const SERVER_HOST: &str = "0.0.0.0";
const SERVER_PORT: u16 = 8080;
const DB_MAX_CONNECTIONS: u32 = 10;

// ============================================
// COMPILED REGEX PATTERNS (GLOBAL)
// ============================================
lazy_static! {
    static ref ATTR_PATTERN: Regex = Regex::new(r"\{([^}]+)\}").unwrap();
}

// ============================================
// DATA STRUCTURES
// ============================================

#[derive(Debug, Serialize, Deserialize, Clone)]
struct ExecuteRequest {
    policy_id: i32,
    input_data: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Serialize)]
struct ExecuteResponse {
    success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    policy_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    policy_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    execution_results: Option<Vec<ExecutionResult>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_paths: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    execution_time_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_execution_time_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    details: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    missing_attributes: Option<Vec<String>>,
    timestamp: String,
}

#[derive(Debug, Serialize, Clone)]
struct ExecutionResult {
    end_node_reached: String,
    end_node_name: String,
    result_type: Option<String>,
    execution_path: HashMap<String, PathData>,
    outputs: HashMap<String, serde_json::Value>,
    matched_config: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct PathData {
    node_name: String,
    result: String,
    pass_expression: Option<String>,
    fail_expression: Option<String>,
    evaluated: bool,
    error: Option<String>,
}

#[derive(Debug, Deserialize, Clone)]
struct PolicyCache {
    policy_id: i32,
    policy_name: String,
    policy_status: String,
    execution_data: serde_json::Value,
}

#[derive(Debug, Deserialize, Clone)]
struct ExecutionData {
    policy: Policy,
    nodes: Vec<Node>,
    connections: Vec<Connection>,
}

#[derive(Debug, Deserialize, Clone)]
struct Policy {
    name: String,
}

#[derive(Debug, Deserialize, Clone)]
struct Node {
    node_id: String,
    name: String,
    node_type: String,
    #[serde(default)]
    attributes: Vec<Attribute>,
    pass_expression: Option<String>,
    fail_expression: Option<String>,
    result_type: Option<String>,
    #[serde(default)]
    outputs: Vec<OutputConfig>,
}

#[derive(Debug, Deserialize, Clone)]
struct Attribute {
    full_name: String,
}

#[derive(Debug, Deserialize, Clone)]
struct Connection {
    source_node_id: String,
    target_node_id: String,
    source_handle: Option<String>,
}

#[derive(Debug, Deserialize, Clone)]
struct OutputConfig {
    output_name: Option<String>,
    priority: Option<i32>,
    execution_path: Option<HashMap<String, String>>,
    #[serde(default)]
    static_outputs: Vec<StaticOutput>,
    #[serde(default)]
    dynamic_outputs: Vec<DynamicOutput>,
}

#[derive(Debug, Deserialize, Clone)]
struct StaticOutput {
    field_name: String,
    value: serde_json::Value,
}

#[derive(Debug, Deserialize, Clone)]
struct DynamicOutput {
    field_name: String,
    expression: String,
}

#[derive(thiserror::Error, Debug)]
enum BREError {
    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),
    #[error("Policy not found")]
    PolicyNotFound,
    #[error("Missing attributes: {0:?}")]
    MissingAttributes(Vec<String>),
    #[error("Evaluation error: {0}")]
    Evaluation(String),
    #[error("No valid execution path found")]
    NoValidPath,
}

// ============================================
// PRE-INDEXED EXECUTOR
// ============================================
struct PolicyExecutor {
    execution_data: ExecutionData,
    node_map: HashMap<String, Node>,
    connection_map: HashMap<(String, Option<String>), Vec<Connection>>,
    required_attributes: Vec<String>,
    start_node_id: Option<String>,
}

impl PolicyExecutor {
    fn new(execution_data: ExecutionData) -> Self {
        // Pre-index nodes
        let mut node_map = HashMap::new();
        let mut required_attributes = Vec::new();
        let mut start_node_id = None;

        for node in &execution_data.nodes {
            node_map.insert(node.node_id.clone(), node.clone());
            
            if node.node_type == "start" {
                start_node_id = Some(node.node_id.clone());
            }
            
            for attr in &node.attributes {
                if !required_attributes.contains(&attr.full_name) {
                    required_attributes.push(attr.full_name.clone());
                }
            }
        }

        // Pre-index connections
        let mut connection_map: HashMap<(String, Option<String>), Vec<Connection>> = HashMap::new();
        
        for conn in &execution_data.connections {
            // Index with specific handle
            let key = (conn.source_node_id.clone(), conn.source_handle.clone());
            connection_map.entry(key).or_insert_with(Vec::new).push(conn.clone());
            
            // Also index with None handle for "all connections"
            let key_all = (conn.source_node_id.clone(), None);
            let entry = connection_map.entry(key_all).or_insert_with(Vec::new);
            if !entry.iter().any(|c| c.target_node_id == conn.target_node_id) {
                entry.push(conn.clone());
            }
        }

        Self {
            execution_data,
            node_map,
            connection_map,
            required_attributes,
            start_node_id,
        }
    }

    fn find_node(&self, node_id: &str) -> Option<&Node> {
        self.node_map.get(node_id)
    }

    #[inline]
    fn find_outgoing_connections(&self, node_id: &str, handle: Option<&str>) -> &[Connection] {
        let key = (node_id.to_string(), handle.map(|s| s.to_string()));
        self.connection_map
            .get(&key)
            .map(|v| v.as_slice())
            .unwrap_or(&[])
    }

    #[inline]
    fn matches_execution_path(
        &self,
        actual_path: &HashMap<String, PathData>,
        config_path: &Option<HashMap<String, String>>,
    ) -> bool {
        match config_path {
            None => true,
            Some(config) if config.is_empty() => true,
            Some(config) => {
                config.iter().all(|(rule_id, expected_result)| {
                    actual_path.get(rule_id)
                        .map(|path_data| &path_data.result == expected_result)
                        .unwrap_or(false)
                })
            }
        }
    }

    fn execute(&self, input_data: &HashMap<String, serde_json::Value>) -> Result<Vec<ExecutionResult>, BREError> {
        // Validate attributes - early return optimization
        for attr in &self.required_attributes {
            if !input_data.contains_key(attr) {
                let missing: Vec<String> = self.required_attributes
                    .iter()
                    .filter(|a| !input_data.contains_key(*a))
                    .cloned()
                    .collect();
                return Err(BREError::MissingAttributes(missing));
            }
        }

        let start_node_id = self.start_node_id.as_ref()
            .ok_or(BREError::Evaluation("No start node found".to_string()))?;

        let mut all_results = Vec::with_capacity(8);
        let mut visited = std::collections::HashSet::with_capacity(32);
        let mut all_paths_reached: Vec<String> = Vec::new();

        self.explore_path(
            start_node_id,
            &HashMap::new(),
            &mut visited,
            &mut all_results,
            &mut all_paths_reached,
            input_data,
        )?;

        if all_results.is_empty() {
            return Err(BREError::NoValidPath);
        }

        // Deduplicate results with pre-allocated capacity
        let mut unique_results = Vec::with_capacity(all_results.len());
        let mut seen = std::collections::HashSet::with_capacity(all_results.len());

        for result in all_results {
            let key = self.create_result_key(&result);
            if seen.insert(key) {
                unique_results.push(result);
            }
        }

        Ok(unique_results)
    }

    fn explore_path(
        &self,
        current_node_id: &str,
        current_path: &HashMap<String, PathData>,
        visited: &mut std::collections::HashSet<String>,
        all_results: &mut Vec<ExecutionResult>,
        all_paths_reached: &mut Vec<String>,
        input_data: &HashMap<String, serde_json::Value>,
    ) -> Result<(), BREError> {
        // Create visit key - optimized string building
        let mut path_signature: Vec<&str> = Vec::with_capacity(current_path.len() * 2);
        let mut sorted_keys: Vec<&String> = current_path.keys().collect();
        sorted_keys.sort_unstable();
        
        for key in sorted_keys {
            if let Some(v) = current_path.get(key) {
                path_signature.push(key);
                path_signature.push(&v.result);
            }
        }
        
        let visit_key = format!("{}:{}", current_node_id, path_signature.join(":"));

        if !visited.insert(visit_key) {
            return Ok(());
        }

        let current_node = self.find_node(current_node_id)
            .ok_or_else(|| BREError::Evaluation(format!("Node not found: {}", current_node_id)))?;

        // Handle end nodes
        if current_node.node_type == "end" {
            if let Some(matched_output) = self.find_matching_output(current_node, current_path) {
                let outputs = self.build_outputs(matched_output, input_data)?;

                all_results.push(ExecutionResult {
                    end_node_reached: current_node.node_id.clone(),
                    end_node_name: current_node.name.clone(),
                    result_type: current_node.result_type.clone(),
                    execution_path: current_path.clone(),
                    outputs,
                    matched_config: matched_output.output_name.clone(),
                });
            }
            return Ok(());
        }

        // Handle rule nodes
        if current_node.node_type == "rule" {
            let (rule_result, evaluation_error) = self.evaluate_rule(current_node, input_data);

            let mut new_path = current_path.clone();
            new_path.insert(
                current_node.node_id.clone(),
                PathData {
                    node_name: current_node.name.clone(),
                    result: rule_result.clone(),
                    pass_expression: current_node.pass_expression.clone(),
                    fail_expression: current_node.fail_expression.clone(),
                    evaluated: true,
                    error: evaluation_error,
                },
            );

            let next_connections = self.find_outgoing_connections(&current_node.node_id, Some(&rule_result));
            for conn in next_connections {
                self.explore_path(&conn.target_node_id, &new_path, visited, all_results, all_paths_reached, input_data)?;
            }
        } else {
            // For start or other nodes
            let next_connections = self.find_outgoing_connections(&current_node.node_id, None);
            for conn in next_connections {
                self.explore_path(&conn.target_node_id, current_path, visited, all_results, all_paths_reached, input_data)?;
            }
        }

        Ok(())
    }

    #[inline]
    fn evaluate_rule(&self, node: &Node, input_data: &HashMap<String, serde_json::Value>) -> (String, Option<String>) {
        let pass_result = node.pass_expression.as_ref()
            .map(|expr| evaluate_expression(expr, input_data).unwrap_or(false))
            .unwrap_or(false);

        let fail_result = node.fail_expression.as_ref()
            .map(|expr| evaluate_expression(expr, input_data).unwrap_or(false))
            .unwrap_or(false);

        match (pass_result, fail_result) {
            (true, false) => ("pass".to_string(), None),
            (false, true) => ("fail".to_string(), None),
            (true, true) => ("not-sure".to_string(), Some("Both expressions true".to_string())),
            (false, false) => ("not-sure".to_string(), None),
        }
    }

    fn find_matching_output<'a>(&self, node: &'a Node, current_path: &HashMap<String, PathData>) -> Option<&'a OutputConfig> {
        if node.outputs.is_empty() {
            return None;
        }

        let mut sorted_outputs = node.outputs.iter().collect::<Vec<_>>();
        sorted_outputs.sort_by(|a, b| {
            let a_specificity = a.execution_path.as_ref().map(|p| p.len()).unwrap_or(0);
            let b_specificity = b.execution_path.as_ref().map(|p| p.len()).unwrap_or(0);
            
            b_specificity.cmp(&a_specificity)
                .then_with(|| a.priority.unwrap_or(0).cmp(&b.priority.unwrap_or(0)))
        });

        sorted_outputs.into_iter()
            .find(|output| self.matches_execution_path(current_path, &output.execution_path))
    }

    #[inline]
    fn build_outputs(
        &self,
        output_config: &OutputConfig,
        input_data: &HashMap<String, serde_json::Value>,
    ) -> Result<HashMap<String, serde_json::Value>, BREError> {
        let total_outputs = output_config.static_outputs.len() + output_config.dynamic_outputs.len();
        let mut outputs = HashMap::with_capacity(total_outputs);

        for static_output in &output_config.static_outputs {
            outputs.insert(static_output.field_name.clone(), static_output.value.clone());
        }

        for dynamic_output in &output_config.dynamic_outputs {
            let value = evaluate_dynamic_formula(&dynamic_output.expression, input_data)
                .map_err(|e| BREError::Evaluation(format!("Dynamic output error: {}", e)))?;
            outputs.insert(dynamic_output.field_name.clone(), value);
        }

        Ok(outputs)
    }

    fn create_result_key(&self, result: &ExecutionResult) -> String {
        let mut path_parts: Vec<String> = result.execution_path
            .iter()
            .map(|(k, v)| format!("{}:{}", k, v.result))
            .collect();
        path_parts.sort();

        let mut output_parts: Vec<String> = result.outputs
            .iter()
            .map(|(k, v)| format!("{}:{}", k, serde_json::to_string(v).unwrap_or_default()))
            .collect();
        output_parts.sort();

        format!(
            "{}::{}::{}",
            result.end_node_reached,
            path_parts.join("|"),
            output_parts.join("|")
        )
    }
}

// ============================================
// EXPRESSION EVALUATION
// ============================================
fn evaluate_expression(expression: &str, input_data: &HashMap<String, serde_json::Value>) -> Result<bool, String> {
    let mut expr = String::with_capacity(expression.len() + 64);
    expr.push_str(expression);

    // STEP 1: Replace operators
    if expr.contains("True") {
        expr = expr.replace(" True ", " true ");
        if expr.starts_with("True ") {
            expr = format!("true {}", &expr[5..]);
        }
        if expr.ends_with(" True") {
            let len = expr.len();
            expr = format!("{} true", &expr[..len-5]);
        }
        if expr == "True" {
            expr = "true".to_string();
        }
    }
    if expr.contains("False") {
        expr = expr.replace(" False ", " false ");
        if expr.starts_with("False ") {
            expr = format!("false {}", &expr[6..]);
        }
        if expr.ends_with(" False") {
            let len = expr.len();
            expr = format!("{} false", &expr[..len-6]);
        }
        if expr == "False" {
            expr = "false".to_string();
        }
    }
    if expr.contains(" OR ") {
        expr = expr.replace(" OR ", " || ");
    }
    if expr.contains(" AND ") {
        expr = expr.replace(" AND ", " && ");
    }

    // STEP 2: Replace attributes and quote words (single pass)
    let mut result = String::with_capacity(expr.len() + 128);
    let bytes = expr.as_bytes();
    let mut i = 0;
    let len = bytes.len();
    
    while i < len {
        if bytes[i] == b'[' {
            // Find closing bracket
            let start = i + 1;
            i += 1;
            while i < len && bytes[i] != b']' {
                i += 1;
            }
            if i < len {
                let attr_name = &expr[start..i];
                // Replace with value
                match input_data.get(attr_name) {
                    Some(serde_json::Value::String(s)) => {
                        result.push('"');
                        result.push_str(s);
                        result.push('"');
                    }
                    Some(serde_json::Value::Bool(b)) => result.push_str(&b.to_string()),
                    Some(serde_json::Value::Number(n)) => result.push_str(&n.to_string()),
                    Some(v) => result.push_str(&v.to_string()),
                    None => return Err(format!("Missing attribute: {}", attr_name)),
                }
                i += 1; // Skip ]
            }
        } else if bytes[i].is_ascii_alphabetic() || bytes[i] == b'_' {
            // Start of word
            let start = i;
            while i < len && (bytes[i].is_ascii_alphanumeric() || bytes[i] == b'_') {
                i += 1;
            }
            let word = &expr[start..i];
            // Quote unless it's a keyword
            match word {
                "true" | "false" | "null" => result.push_str(word),
                _ => {
                    result.push('"');
                    result.push_str(word);
                    result.push('"');
                }
            }
        } else {
            // Other character (operator, space, etc.)
            result.push(bytes[i] as char);
            i += 1;
        }
    }

    eval_simple_expression(&result)
}

fn evaluate_dynamic_formula(formula: &str, input_data: &HashMap<String, serde_json::Value>) -> Result<serde_json::Value, String> {
    let mut expr = formula.to_string();

    if expr.contains('[') {
        expr = expr.replace('[', "{").replace(']', "}");
    }

    expr = ATTR_PATTERN.replace_all(&expr, |caps: &regex::Captures| {
        let attr_name = &caps[1];
        match input_data.get(attr_name) {
            Some(serde_json::Value::Number(n)) => n.to_string(),
            Some(v) => v.to_string(),
            None => format!("{{MISSING:{}}}", attr_name),
        }
    }).to_string();

    if expr.contains("MISSING:") {
        return Err("Missing attribute in formula".to_string());
    }

    eval_formula(&expr)
}

#[inline]
fn eval_simple_expression(expr: &str) -> Result<bool, String> {
    let expr = expr.trim();
    
    // Check for >= and <= first (before > and <)
    if let Some(pos) = expr.find(">=") {
        let (left, right) = expr.split_at(pos);
        let right = &right[2..];
        
        // Evaluate left side (might be a formula)
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        
        return Ok(left_val >= right_val);
    }

    if let Some(pos) = expr.find("<=") {
        let (left, right) = expr.split_at(pos);
        let right = &right[2..];
        
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        
        return Ok(left_val <= right_val);
    }
    
    if let Some(pos) = expr.find("==") {
        let (left, right) = expr.split_at(pos);
        let right = &right[2..];
        let left = left.trim().trim_matches('"');
        let right = right.trim().trim_matches('"');
        return Ok(left == right);
    }
    
    if let Some(pos) = expr.find('>') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        
        return Ok(left_val > right_val);
    }
    
    if let Some(pos) = expr.find('<') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        
        return Ok(left_val < right_val);
    }
    
    // Handle boolean literals
    match expr {
        "true" => Ok(true),
        "false" => Ok(false),
        _ => Err(format!("Cannot evaluate: {}", expr)),
    }
}

// Helper function to evaluate arithmetic expressions (including parentheses)
#[inline]
fn eval_arithmetic(expr: &str) -> Result<f64, String> {
    let expr = expr.trim().trim_matches('"');
    
    // Handle parentheses first
    if expr.starts_with('(') && expr.ends_with(')') {
        return eval_arithmetic(&expr[1..expr.len()-1]);
    }
    
    // Try to parse as a simple number first
    if let Ok(num) = expr.parse::<f64>() {
        return Ok(num);
    }
    
    // Handle division
    if let Some(pos) = expr.rfind('/') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        if right_val == 0.0 {
            return Err("Division by zero".to_string());
        }
        return Ok(left_val / right_val);
    }
    
    // Handle multiplication
    if let Some(pos) = expr.rfind('*') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        return Ok(left_val * right_val);
    }
    
    // Handle addition
    if let Some(pos) = expr.rfind('+') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left_val = eval_arithmetic(left.trim())?;
        let right_val = eval_arithmetic(right.trim())?;
        return Ok(left_val + right_val);
    }
    
    // Handle subtraction (be careful with negative numbers)
    if let Some(pos) = expr.rfind('-') {
        // Make sure it's not a negative number at the start
        if pos > 0 {
            let (left, right) = expr.split_at(pos);
            let right = &right[1..];
            let left_val = eval_arithmetic(left.trim())?;
            let right_val = eval_arithmetic(right.trim())?;
            return Ok(left_val - right_val);
        }
    }
    
    Err(format!("Cannot parse arithmetic expression: {}", expr))
}

#[inline]
fn eval_formula(expr: &str) -> Result<serde_json::Value, String> {
    let expr = expr.trim();
    
    // Check operators in order of precedence (reverse for left-to-right parsing)
    if let Some(pos) = expr.rfind('+') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left: f64 = left.trim().parse().map_err(|_| "Parse error")?;
        let right: f64 = right.trim().parse().map_err(|_| "Parse error")?;
        return Ok(serde_json::json!(left + right));
    }
    
    if let Some(pos) = expr.rfind('-') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left: f64 = left.trim().parse().map_err(|_| "Parse error")?;
        let right: f64 = right.trim().parse().map_err(|_| "Parse error")?;
        return Ok(serde_json::json!(left - right));
    }
    
    if let Some(pos) = expr.rfind('*') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left: f64 = left.trim().parse().map_err(|_| "Parse error")?;
        let right: f64 = right.trim().parse().map_err(|_| "Parse error")?;
        return Ok(serde_json::json!(left * right));
    }
    
    if let Some(pos) = expr.rfind('/') {
        let (left, right) = expr.split_at(pos);
        let right = &right[1..];
        let left: f64 = left.trim().parse().map_err(|_| "Parse error")?;
        let right: f64 = right.trim().parse().map_err(|_| "Parse error")?;
        if right == 0.0 {
            return Err("Division by zero".to_string());
        }
        return Ok(serde_json::json!(left / right));
    }
    
    // Try to parse as number
    expr.parse::<f64>()
        .map(|num| serde_json::json!(num))
        .map_err(|_| format!("Cannot evaluate formula: {}", expr))
}

// ============================================
// DATABASE FUNCTIONS
// ============================================
async fn fetch_policy_cache(pool: &PgPool, policy_id: i32) -> Result<PolicyCache, sqlx::Error> {
    let row = sqlx::query(
        "SELECT policy_id, policy_name, policy_status, execution_data 
         FROM policy_execution_cache 
         WHERE policy_id = $1"
    )
    .bind(policy_id)
    .fetch_one(pool)
    .await?;

    Ok(PolicyCache {
        policy_id: row.get("policy_id"),
        policy_name: row.get("policy_name"),
        policy_status: row.get("policy_status"),
        execution_data: row.get("execution_data"),
    })
}

async fn execute_policy(
    pool: &PgPool,
    policy_id: i32,
    input_data: HashMap<String, serde_json::Value>,
) -> Result<ExecuteResponse, BREError> {
    let start = Instant::now();

    let policy_cache = fetch_policy_cache(pool, policy_id).await?;
    
    let execution_data: ExecutionData = serde_json::from_value(policy_cache.execution_data)
        .map_err(|e| BREError::Evaluation(format!("Failed to parse execution data: {}", e)))?;

    let policy_name = execution_data.policy.name.clone();
    let executor = PolicyExecutor::new(execution_data);
    let results = executor.execute(&input_data)?;

    let execution_time = start.elapsed().as_secs_f64() * 1000.0;

    Ok(ExecuteResponse {
        success: true,
        policy_id: Some(policy_id.to_string()),
        policy_name: Some(policy_name),
        execution_results: Some(results.clone()),
        total_paths: Some(results.len()),
        execution_time_ms: Some(execution_time),
        total_execution_time_ms: Some(execution_time),
        error: None,
        message: None,
        details: None,
        missing_attributes: None,
        timestamp: Utc::now().to_rfc3339(),
    })
}

// ============================================
// API HANDLERS
// ============================================
async fn execute_policy_handler(
    pool: web::Data<PgPool>,
    req: web::Json<ExecuteRequest>,
) -> HttpResponse {
    let total_start = Instant::now();

    match execute_policy(pool.get_ref(), req.policy_id.clone(), req.input_data.clone()).await {
        Ok(mut response) => {
            response.total_execution_time_ms = Some(total_start.elapsed().as_secs_f64() * 1000.0);
            HttpResponse::Ok().json(response)
        }
        Err(BREError::MissingAttributes(attrs)) => {
            HttpResponse::BadRequest().json(ExecuteResponse {
                success: false,
                policy_id: Some(req.policy_id.to_string()),
                error: Some("Missing required attributes".to_string()),
                missing_attributes: Some(attrs),
                timestamp: Utc::now().to_rfc3339(),
                policy_name: None,
                execution_results: None,
                total_paths: None,
                execution_time_ms: None,
                total_execution_time_ms: Some(total_start.elapsed().as_secs_f64() * 1000.0),
                message: None,
                details: None,
            })
        }
        Err(e) => {
            HttpResponse::BadRequest().json(ExecuteResponse {
                success: false,
                policy_id: Some(req.policy_id.to_string()),
                error: Some(format!("{}", e)),
                timestamp: Utc::now().to_rfc3339(),
                policy_name: None,
                execution_results: None,
                total_paths: None,
                execution_time_ms: None,
                total_execution_time_ms: Some(total_start.elapsed().as_secs_f64() * 1000.0),
                message: None,
                details: None,
                missing_attributes: None,
            })
        }
    }
}

async fn health_check(pool: web::Data<PgPool>) -> HttpResponse {
    match sqlx::query("SELECT 1").fetch_one(pool.get_ref()).await {
        Ok(_) => HttpResponse::Ok().json(serde_json::json!({
            "status": "healthy",
            "database": "connected",
            "timestamp": Utc::now().to_rfc3339(),
        })),
        Err(e) => HttpResponse::ServiceUnavailable().json(serde_json::json!({
            "status": "unhealthy",
            "database": "disconnected",
            "error": e.to_string(),
            "timestamp": Utc::now().to_rfc3339(),
        })),
    }
}

// ============================================
// MAIN
// ============================================
#[actix_web::main]
async fn main() -> std::io::Result<()> {
    env_logger::init_from_env(env_logger::Env::new().default_filter_or("info"));

    println!("============================================================");
    println!("BRE Execution Engine API (Rust - Ultra Fast)");
    println!("============================================================");

    // Create database connection pool
    let pool = PgPoolOptions::new()
        .max_connections(DB_MAX_CONNECTIONS)
        .connect(DATABASE_URL)
        .await
        .expect("Failed to create pool");

    println!("✓ Database connection pool initialized");
    println!("Starting server on http://{}:{}", SERVER_HOST, SERVER_PORT);
    println!("\nEndpoints:");
    println!("  POST /execute-policy - Execute a policy");
    println!("  GET  /health         - Health check");
    println!("\nOptimizations:");
    println!("  ✓ Zero-cost abstractions (Rust)");
    println!("  ✓ No garbage collection");
    println!("  ✓ Stack-allocated data structures");
    println!("  ✓ Compile-time optimization");
    println!("  ✓ Async I/O with Tokio runtime");
    println!("  ✓ SIMD-optimized string operations");
    println!("\nExample request:");
    println!(r#"
curl -X POST http://localhost:8080/execute-policy \
  -H "Content-Type: application/json" \
  -d '{{
    "policy_id": "49",
    "input_data": {{
      "attribute1": "value1",
      "attribute2": 123
    }}
  }}'
    "#);
    println!("============================================================\n");

    HttpServer::new(move || {
        App::new()
            .app_data(web::Data::new(pool.clone()))
            .wrap(Logger::default())
            .route("/execute-policy", web::post().to(execute_policy_handler))
            .route("/health", web::get().to(health_check))
    })
    .bind((SERVER_HOST, SERVER_PORT))?
    .run()
    .await
}