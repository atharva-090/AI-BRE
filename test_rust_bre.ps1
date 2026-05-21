# Test script for Rust BRE API
# Stop any running instance first, then rebuild and test

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Rust BRE API - Test Script" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Build
Write-Host "📦 Building Rust BRE API..." -ForegroundColor Yellow
Set-Location "Rust BRE API/bre_execution_engine"
cargo build --release

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Build successful!" -ForegroundColor Green
Write-Host ""

# Step 2: Start server in background
Write-Host "🚀 Starting Rust BRE API server..." -ForegroundColor Yellow
$process = Start-Process -FilePath ".\target\release\bre_execution_engine.exe" -PassThru -NoNewWindow
Start-Sleep -Seconds 2

Write-Host "✅ Server started (PID: $($process.Id))" -ForegroundColor Green
Write-Host ""

# Step 3: Test with your data
Write-Host "🧪 Testing with policy 53..." -ForegroundColor Yellow
Write-Host ""

$body = @{
    policy_id = 53
    input_data = @{
        "Bureau.Credit Score" = 800
        "Property.Loan Amount" = 100
        "Bureau.Has Bankruptcy" = $false
        "Financial.Annual Income" = 500000
        "Property.Property Value" = 200
        "Applicant.Employment Status" = "Employed"
        "Financial.Debt to Income Ratio" = 0.2
    }
} | ConvertTo-Json -Depth 10

try {
    $response = Invoke-RestMethod -Uri "http://localhost:8080/execute-policy" -Method Post -Body $body -ContentType "application/json"
    Write-Host "📊 Response:" -ForegroundColor Cyan
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "❌ Request failed: $_" -ForegroundColor Red
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Check the server console output for debug logs" -ForegroundColor Yellow
Write-Host "Press any key to stop the server..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

# Stop server
Stop-Process -Id $process.Id -Force
Write-Host "✅ Server stopped" -ForegroundColor Green
