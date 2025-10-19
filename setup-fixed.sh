#!/bin/bash

# ReachInbox Email Onebox - Corrected Setup Script
# This script fixes the dependency issues and sets up the project

echo "🚀 ReachInbox Email Onebox - Corrected Setup"
echo "============================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo -e "${BLUE}🔍 Checking prerequisites...${NC}"

if ! command_exists node; then
    echo -e "${RED}❌ Node.js is not installed. Please install Node.js 18+ from https://nodejs.org${NC}"
    exit 1
fi

if ! command_exists npm; then
    echo -e "${RED}❌ npm is not installed. Please install npm${NC}"
    exit 1
fi

if ! command_exists docker; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker from https://docker.com${NC}"
    exit 1
fi

echo -e "${GREEN}✅ All prerequisites found${NC}"

# Clean previous installations
echo -e "\n${BLUE}🧹 Cleaning previous installations...${NC}"
if [ -d "node_modules" ]; then
    rm -rf node_modules
    echo "Removed backend node_modules"
fi

if [ -f "package-lock.json" ]; then
    rm package-lock.json
    echo "Removed package-lock.json"
fi

if [ -d "frontend/node_modules" ]; then
    rm -rf frontend/node_modules
    echo "Removed frontend node_modules"
fi

if [ -f "frontend/package-lock.json" ]; then
    rm frontend/package-lock.json
    echo "Removed frontend package-lock.json"
fi

# Install backend dependencies
echo -e "\n${BLUE}📦 Installing backend dependencies...${NC}"
npm install

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Backend dependencies installed${NC}"
else
    echo -e "${RED}❌ Failed to install backend dependencies${NC}"
    exit 1
fi

# Install frontend dependencies
echo -e "\n${BLUE}📦 Installing frontend dependencies...${NC}"
cd frontend
npm install

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Frontend dependencies installed${NC}"
else
    echo -e "${RED}❌ Failed to install frontend dependencies${NC}"
    exit 1
fi

cd ..

# Start Elasticsearch
echo -e "\n${BLUE}🐳 Starting Elasticsearch...${NC}"
docker-compose up -d

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Elasticsearch started${NC}"
else
    echo -e "${RED}❌ Failed to start Elasticsearch${NC}"
    exit 1
fi

# Wait for Elasticsearch to be ready
echo -e "\n${BLUE}⏳ Waiting for Elasticsearch to be ready...${NC}"
sleep 15

# Check if Elasticsearch is responding
for i in {1..30}; do
    if curl -s http://localhost:9200 > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Elasticsearch is ready${NC}"
        break
    fi
    echo -e "${YELLOW}⏳ Waiting for Elasticsearch... (attempt $i/30)${NC}"
    sleep 2
done

# Build TypeScript
echo -e "\n${BLUE}🔨 Building TypeScript...${NC}"
npm run build

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ TypeScript build successful${NC}"
else
    echo -e "${RED}❌ TypeScript build failed${NC}"
    echo -e "${YELLOW}⚠️  This is normal if there are TypeScript errors. The project will still run with ts-node.${NC}"
fi

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo -e "\n${BLUE}📝 Creating .env file...${NC}"
    cat > .env << 'EOF'
# IMAP Accounts Configuration (JSON array format)
# Create Gmail app passwords: https://support.google.com/mail/answer/185833
IMAP_ACCOUNTS='[{"host":"imap.gmail.com","port":993,"user":"test1@gmail.com","pass":"your-app-password-1"},{"host":"imap.gmail.com","port":993,"user":"test2@gmail.com","pass":"your-app-password-2"}]'

# OpenRouter API Configuration (Much cheaper than OpenAI!)
# Get your API key: https://openrouter.ai/keys
OPENROUTER_API_KEY=sk-or-v1-your-openrouter-api-key-here

# Slack Integration (Optional)
# Create webhook: https://api.slack.com/messaging/webhooks
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# Webhook.site for testing external integrations (Optional)
# Get URL: https://webhook.site
WEBHOOK_URL=https://webhook.site/your-unique-url

# Server Configuration
PORT=3001
NODE_ENV=development

# Elasticsearch Configuration
ES_HOST=http://localhost:9200
ES_USERNAME=
ES_PASSWORD=

# Frontend Configuration
FRONTEND_URL=http://localhost:3000
EOF
    echo -e "${GREEN}✅ .env file created${NC}"
    echo -e "${YELLOW}⚠️  Please update .env with your actual credentials${NC}"
fi

# Final instructions
echo -e "\n${GREEN}🎉 Setup Complete!${NC}"
echo -e "\n${BLUE}📋 Next Steps:${NC}"
echo "1. Update .env file with your credentials:"
echo "   - Gmail app passwords for IMAP_ACCOUNTS"
echo "   - OpenRouter API key (much cheaper than OpenAI!)"
echo "   - Slack webhook URL (optional)"
echo "   - Webhook.site URL (optional)"
echo ""
echo "2. Start the application:"
echo "   - Backend: npm run dev"
echo "   - Frontend: npm run frontend"
echo ""
echo "3. Access the application:"
echo "   - Frontend: http://localhost:3000"
echo "   - Backend API: http://localhost:3001"
echo "   - Elasticsearch: http://localhost:9200"
echo ""
echo "4. Test the features:"
echo "   - Import postman_collection.json into Postman"
echo "   - Run demo script: bash demo.sh"
echo "   - Send test emails to configured accounts"
echo ""
echo -e "${GREEN}🚀 Ready to process emails!${NC}"
