# Complete Step-by-Step Guide: Running Your Rust BRE API

## Step 1: Install Rust (5 minutes)

### On Windows:
1. Download the installer from: https://rustup.rs/
2. Run `rustup-init.exe`
3. Press Enter to proceed with default installation
4. When it says "Rust is installed now. Great!", close and reopen your terminal
5. Verify installation:
   ```cmd
   rustc --version
   cargo --version
   ```
   You should see version numbers like `rustc 1.75.0` and `cargo 1.75.0`

### On macOS/Linux:
1. Open Terminal
2. Run this command:
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
3. Press `1` and Enter to proceed with standard installation
4. Run this to update your current terminal:
   ```bash
   source $HOME/.cargo/env
   ```
5. Verify installation:
   ```bash
   rustc --version
   cargo --version
   ```

---

## Step 2: Create Your Project (2 minutes)

1. **Open your terminal/command prompt**

2. **Navigate to where you want to create your project:**
   ```bash
   # Example: Navigate to Desktop
   cd Desktop
   
   # Or create a projects folder
   mkdir projects
   cd projects
   ```

3. **Create a new Rust project:**
   ```bash
   cargo new bre_execution_engine
   ```
   
   This creates a folder with this structure:
   ```
   bre_execution_engine/
   ├── Cargo.toml          (like package.json in Node)
   ├── src/
   │   └── main.rs         (your main code file)
   └── .gitignore
   ```

4. **Enter the project folder:**
   ```bash
   cd bre_execution_engine
   ```

---

## Step 3: Add Dependencies (2 minutes)

1. **Open the `Cargo.toml` file in any text editor** (VS Code, Notepad++, Sublime, etc.)

2. **Replace the entire contents** with this:

```toml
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
env_logger = "0.10"
log = "0.4"
```

3. **Save and close the file**

---

## Step 4: Add Your Main Code (3 minutes)

1. **Open `src/main.rs`** in your text editor

2. **Delete everything** in that file

3. **Copy the ENTIRE Rust code** from the artifact I provided earlier

4. **Find line 29** which says:
   ```rust
   const DATABASE_URL: &str = "postgresql://username:password@localhost:5432/database_name";
   ```

5. **Replace with YOUR database details:**
   ```rust
   const DATABASE_URL: &str = "postgresql://your_username:your_password@localhost:5432/your_database_name";
   ```
   
   Example:
   ```rust
   const DATABASE_URL: &str = "postgresql://postgres:mypassword@localhost:5432/bre_db";
   ```

6. **Save the file**

---

## Step 5: Build the Project (3-10 minutes, only first time)

This step downloads all dependencies and compiles your code.

1. **In your terminal, make sure you're in the project folder:**
   ```bash
   # You should see bre_execution_engine in your path
   pwd   # On Mac/Linux
   cd    # On Windows
   ```

2. **Build the project:**
   ```bash
   cargo build --release
   ```
   
   **What happens:**
   - Downloads all dependencies (this takes time the first time, ~3-10 minutes)
   - Compiles everything with maximum optimizations
   - Creates an executable file
   
   **You'll see output like:**
   ```
   Compiling libc v0.2.150
   Compiling cfg-if v1.0.0
   ...
   Compiling bre_execution_engine v0.1.0
   Finished release [optimized] target(s) in 5m 23s
   ```

3. **If you see errors**, read them carefully:
   - **Database connection error?** Check your DATABASE_URL
   - **Compilation error?** Make sure you copied the entire code correctly
   - **Missing dependency?** Run `cargo build --release` again

---

## Step 6: Run Your API (Instant)

1. **Start the server:**
   ```bash
   cargo run --release
   ```
   
   OR run the compiled binary directly:
   
   **On Windows:**
   ```cmd
   .\target\release\bre_execution_engine.exe
   ```
   
   **On Mac/Linux:**
   ```bash
   ./target/release/bre_execution_engine
   ```

2. **You should see:**
   ```
   ============================================================
   BRE Execution Engine API (Rust - Ultra Fast)
   ============================================================
   ✓ Database connection pool initialized
   Starting server on http://0.0.0.0:8080
   
   Endpoints:
     POST /execute-policy - Execute a policy
     GET  /health         - Health check
   ...
   ============================================================
   ```

3. **The server is now running!** Keep this terminal window open.

---

## Step 7: Test with Postman (2 minutes)

### Test 1: Health Check

1. **Open Postman**
2. Create a **GET** request
3. URL: `http://localhost:8080/health`
4. Click **Send**
5. You should see:
   ```json
   {
       "status": "healthy",
       "database": "connected",
       "timestamp": "2025-11-04T17:30:00.000Z"
   }
   ```

### Test 2: Execute Policy

1. Create a **POST** request
2. URL: `http://localhost:8080/execute-policy`
3. Headers: `Content-Type: application/json`
4. Body (raw JSON):
   ```json
   {
       "policy_id": "49",
       "input_data": {
           "customer_age": 25,
           "credit_score": 750,
           "loan_amount": 50000
       }
   }
   ```
5. Click **Send**
6. Check the response - you should see **execution_time_ms** under 1ms! 🚀

---

## Troubleshooting Common Issues

### Issue 1: "cargo: command not found"
**Solution:** Rust is not installed or not in PATH
- Restart your terminal after installing Rust
- Run: `source $HOME/.cargo/env` (Mac/Linux) or reopen terminal (Windows)

### Issue 2: "failed to connect to database"
**Solution:** Database URL is incorrect or PostgreSQL is not running
- Check your DATABASE_URL in `main.rs` line 29
- Verify PostgreSQL is running: `pg_isready` (if you have PostgreSQL client tools)
- Test connection with: `psql -h localhost -U your_username -d your_database`

### Issue 3: "Compiling takes forever"
**Solution:** This is normal for the first build
- Rust compiles everything from source
- First build: 3-10 minutes depending on your computer
- Subsequent builds: 5-30 seconds (only changed files)
- Downloads are cached, so it won't re-download

### Issue 4: "Address already in use"
**Solution:** Port 8080 is occupied
- Change line 31 in `main.rs`:
  ```rust
  const SERVER_PORT: u16 = 3000;  // or any other port
  ```
- Rebuild and run again

### Issue 5: Build errors with code
**Solution:** 
- Make sure you copied the ENTIRE code from the artifact
- Check that `Cargo.toml` has all dependencies
- Try: `cargo clean` then `cargo build --release`

---

## Development Workflow

### Making Changes to Code

1. **Edit `src/main.rs`** with your changes
2. **Save the file**
3. **Stop the running server** (Ctrl+C in terminal)
4. **Rebuild and run:**
   ```bash
   cargo run --release
   ```
   Or for faster development (less optimized but faster compile):
   ```bash
   cargo run
   ```

### Checking for Errors

```bash
# Check if code compiles without running
cargo check

# Run tests (if you add any)
cargo test

# Format your code
cargo fmt

# Check for common mistakes
cargo clippy
```

---

## Performance Comparison

Once running, compare your execution times:

| Implementation | Your Results |
|---------------|--------------|
| Python Original | ~40ms |
| Python Optimized | ~4ms |
| **Rust** | **~0.3-0.8ms** ⚡ |

---

## Next Steps

### 1. Run in Background (Production)
**Linux/Mac:**
```bash
nohup ./target/release/bre_execution_engine > output.log 2>&1 &
```

**Windows:**
Use a service manager or run in a separate terminal

### 2. Auto-restart on crashes
Install `cargo-watch`:
```bash
cargo install cargo-watch
cargo watch -x 'run --release'
```

### 3. Monitor Performance
Add logging to see each request:
- Already included with `env_logger`
- Set environment variable: `RUST_LOG=info`

---

## Quick Reference Commands

```bash
# Build (development, faster compile)
cargo build

# Build (production, optimized)
cargo build --release

# Run (development)
cargo run

# Run (production)
cargo run --release

# Clean build artifacts (if having issues)
cargo clean

# Update dependencies
cargo update

# Check code without building
cargo check
```

---

## File Structure Summary

```
bre_execution_engine/
├── Cargo.toml              ← Dependencies configuration
├── Cargo.lock              ← Locked dependency versions (auto-generated)
├── src/
│   └── main.rs             ← Your entire BRE code
└── target/
    ├── debug/              ← Development builds
    └── release/            ← Production builds
        └── bre_execution_engine  ← Your final executable
```

---

## Need Help?

1. **Rust errors?** The Rust compiler gives very helpful error messages - read them!
2. **Database issues?** Test your connection string separately first
3. **Performance not as expected?** Make sure you're using `--release` flag
4. **Still stuck?** Check the Rust documentation: https://doc.rust-lang.org/book/

---

🎉 **Congratulations!** You now have a blazing-fast Rust BRE API running!