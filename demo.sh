#!/bin/bash

# ReachInbox Email Onebox - Demo Script
# This script demonstrates all features of the email aggregator

echo "🚀 ReachInbox Email Onebox - Feature Demo"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# API Base URL
API_URL="http://localhost:3001"

# Function to make API calls
api_call() {
    local method=$1
    local endpoint=$2
    local data=$3
    
    if [ -n "$data" ]; then
        curl -s -X $method "$API_URL$endpoint" \
             -H "Content-Type: application/json" \
             -d "$data"
    else
        curl -s -X $method "$API_URL$endpoint"
    fi
}

# Function to check if server is running
check_server() {
    echo -e "${BLUE}🔍 Checking if server is running...${NC}"
    response=$(api_call "GET" "/api/health")
    
    if echo "$response" | grep -q "success.*true"; then
        echo -e "${GREEN}✅ Server is running!${NC}"
        return 0
    else
        echo -e "${RED}❌ Server is not running. Please start it with: npm run dev${NC}"
        return 1
    fi
}

# Function to test health endpoint
test_health() {
    echo -e "\n${YELLOW}📊 Testing Health Check${NC}"
    echo "GET /api/health"
    response=$(api_call "GET" "/api/health")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test email sync
test_sync() {
    echo -e "\n${YELLOW}📧 Testing Email Sync${NC}"
    echo "POST /api/sync"
    response=$(api_call "POST" "/api/sync")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
    
    echo -e "\nGET /api/sync/status"
    response=$(api_call "GET" "/api/sync/status")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test email search
test_search() {
    echo -e "\n${YELLOW}🔍 Testing Email Search${NC}"
    echo "GET /api/emails?q=interested&limit=5"
    response=$(api_call "GET" "/api/emails?q=interested&limit=5")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
    
    echo -e "\nGET /api/emails/stats"
    response=$(api_call "GET" "/api/emails/stats")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test AI categorization
test_ai_categorization() {
    echo -e "\n${YELLOW}🤖 Testing AI Categorization${NC}"
    
    # Test with interested email
    echo "POST /api/categorize (Interested email)"
    data='{
        "subject": "Interested in your services",
        "body": "Hi, I saw your website and I am very interested in learning more about your product. Can we schedule a call?"
    }'
    response=$(api_call "POST" "/api/categorize" "$data")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
    
    # Test with spam email
    echo -e "\nPOST /api/categorize (Spam email)"
    data='{
        "subject": "URGENT! Click here now!",
        "body": "LIMITED TIME OFFER! Click here to claim your free gift! Don'\''t miss this amazing opportunity!"
    }'
    response=$(api_call "POST" "/api/categorize" "$data")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test reply suggestions
test_reply_suggestions() {
    echo -e "\n${YELLOW}💡 Testing AI Reply Suggestions${NC}"
    echo "POST /api/suggest-reply"
    
    data='{
        "subject": "Your resume has been shortlisted",
        "body": "Hi, Your resume has been shortlisted. When will be a good time for you to attend the technical interview?"
    }'
    response=$(api_call "POST" "/api/suggest-reply" "$data")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test notifications
test_notifications() {
    echo -e "\n${YELLOW}📢 Testing Notifications${NC}"
    echo "POST /api/test/notifications"
    response=$(api_call "POST" "/api/test/notifications")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to test folders and accounts
test_metadata() {
    echo -e "\n${YELLOW}📁 Testing Metadata Endpoints${NC}"
    
    echo "GET /api/folders"
    response=$(api_call "GET" "/api/folders")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
    
    echo -e "\nGET /api/accounts"
    response=$(api_call "GET" "/api/accounts")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Function to run comprehensive categorization test
test_comprehensive_categorization() {
    echo -e "\n${YELLOW}🧪 Running Comprehensive Categorization Test${NC}"
    echo "POST /api/test/categorization"
    response=$(api_call "POST" "/api/test/categorization")
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
}

# Main demo function
run_demo() {
    echo -e "${GREEN}Starting comprehensive feature demo...${NC}"
    
    # Check if server is running
    if ! check_server; then
        exit 1
    fi
    
    # Run all tests
    test_health
    test_sync
    test_search
    test_ai_categorization
    test_reply_suggestions
    test_notifications
    test_metadata
    test_comprehensive_categorization
    
    echo -e "\n${GREEN}🎉 Demo completed!${NC}"
    echo -e "\n${BLUE}Next steps:${NC}"
    echo "1. Open http://localhost:3000 to see the frontend"
    echo "2. Send test emails to your configured IMAP accounts"
    echo "3. Watch real-time sync and AI categorization in action"
    echo "4. Check Slack/webhook.site for notifications"
}

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  jq is not installed. Install it for better JSON formatting:${NC}"
    echo "   Windows: choco install jq"
    echo "   macOS: brew install jq"
    echo "   Linux: sudo apt-get install jq"
    echo ""
fi

# Run the demo
run_demo
