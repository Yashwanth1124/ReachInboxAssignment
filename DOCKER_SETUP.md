# 🐳 **DOCKER SETUP GUIDE - Working Elasticsearch**

## 🔧 **Fixed Docker Configuration**

I've updated the configuration to use **Elasticsearch 7.17.0** which is more stable and compatible with Docker Desktop on Windows.

## 📋 **Step-by-Step Docker Setup**

### **Step 1: Clean Previous Docker Setup**
```bash
# Stop and remove any existing containers
docker-compose down

# Remove any existing volumes (optional, will lose data)
docker volume rm reachinbox_es_data

# Clean Docker system (optional)
docker system prune -f
```

### **Step 2: Start Elasticsearch with Fixed Configuration**
```bash
# Start Elasticsearch using the fixed docker-compose.yml
docker-compose up -d

# Check if it's running
docker ps
```

You should see:
```
CONTAINER ID   IMAGE                 COMMAND                  CREATED         STATUS         PORTS                                            NAMES
abc123def456   elasticsearch:7.17.0 "/usr/local/bin/dock…"   2 minutes ago   Up 2 minutes   0.0.0.0:9200->9200/tcp, 0.0.0.0:9300->9300/tcp   reachinbox-elasticsearch
```

### **Step 3: Wait for Elasticsearch to Start**
```bash
# Wait about 30-60 seconds for Elasticsearch to fully start
# Check the logs
docker logs reachinbox-elasticsearch
```

You should see:
```
[INFO ][o.e.n.Node               ] [abc123def456] started
[INFO ][o.e.l.LicenseService     ] [abc123def456] license [abc123def456] - valid
[INFO ][o.e.g.GatewayService     ] [abc123def456] recovered [0] indices into cluster_state
```

### **Step 4: Test Elasticsearch Connection**
```bash
# Test if Elasticsearch is responding
curl http://localhost:9200
```

You should see:
```json
{
  "name" : "abc123def456",
  "cluster_name" : "docker-cluster",
  "cluster_uuid" : "abc123def456",
  "version" : {
    "number" : "7.17.0",
    "build_flavor" : "default",
    "build_type" : "docker",
    "build_hash" : "abc123def456",
    "build_date" : "2022-01-01T00:00:00.000Z",
    "build_snapshot" : false,
    "lucene_version" : "8.11.1",
    "minimum_wire_compatibility_version" : "6.8.0",
    "minimum_index_compatibility_version" : "6.0.0-beta1"
  },
  "tagline" : "You Know, for Search"
}
```

### **Step 5: Install Dependencies**
```bash
# Clean previous installations
rm -rf node_modules package-lock.json
rm -rf frontend/node_modules frontend/package-lock.json

# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### **Step 6: Create Environment File**
Create `.env` file in the root directory:

```env
# IMAP Accounts Configuration
IMAP_ACCOUNTS='[{"host":"imap.gmail.com","port":993,"user":"your-email@gmail.com","pass":"your-app-password"},{"host":"imap.gmail.com","port":993,"user":"your-email2@gmail.com","pass":"your-app-password-2"}]'

# OpenRouter API Configuration (Much cheaper!)
OPENROUTER_API_KEY=sk-or-v1-your-openrouter-api-key-here

# Slack Integration (Optional)
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# Webhook.site for testing (Optional)
WEBHOOK_URL=https://webhook.site/your-unique-url

# Server Configuration
PORT=3001
NODE_ENV=development

# Elasticsearch Configuration
ES_HOST=http://localhost:9200

# Frontend Configuration
FRONTEND_URL=http://localhost:3000
```

### **Step 7: Start Backend Server**
```bash
# Start the backend API server
npm run dev
```

You should see:
```
🚀 Starting ReachInbox Email Onebox...
📊 Initializing Elasticsearch...
✅ Elasticsearch index created successfully
🧠 Initializing ChromaDB...
✅ ChromaDB initialized successfully
📧 Starting email sync service...
🔌 Connecting to your-email@gmail.com@imap.gmail.com...
✅ Connected to your-email@gmail.com
✅ Server running on port 3001
```

### **Step 8: Start Frontend (New Terminal)**
```bash
# Open a new terminal/command prompt
cd C:\Users\Hp\OneDrive\Desktop\ReachInbox

# Start the React frontend
npm run frontend
```

## 🧪 **Test the Complete Setup**

### **Test Elasticsearch:**
```bash
# Check cluster health
curl http://localhost:9200/_cluster/health

# Check indices
curl http://localhost:9200/_cat/indices
```

### **Test Backend API:**
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Test AI categorization
curl -X POST http://localhost:3001/api/categorize \
  -H "Content-Type: application/json" \
  -d '{"subject":"Interested in your services","body":"Hi, I am very interested in learning more about your product. Can we schedule a call?"}'
```

### **Test Frontend:**
1. Open http://localhost:3000
2. You should see the email interface
3. Try searching for emails
4. Use the filters

## 🚨 **Troubleshooting Docker Issues**

### **Issue 1: Port Already in Use**
```bash
# Check what's using port 9200
netstat -ano | findstr :9200

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F
```

### **Issue 2: Docker Desktop Not Running**
```bash
# Start Docker Desktop
# Or restart Docker service
net start com.docker.service
```

### **Issue 3: Memory Issues**
```bash
# Increase Docker memory limit in Docker Desktop settings
# Or use smaller Elasticsearch image
docker-compose down
# Edit docker-compose.yml to use: elasticsearch:7.17.0
docker-compose up -d
```

### **Issue 4: Elasticsearch Won't Start**
```bash
# Check Docker logs
docker logs reachinbox-elasticsearch

# Common solutions:
# 1. Increase Docker memory to 4GB+
# 2. Disable Windows Defender real-time protection temporarily
# 3. Run Docker Desktop as administrator
```

## 🔧 **Alternative Docker Images**

If Elasticsearch 7.17.0 still doesn't work, try these alternatives:

### **Option 1: Elasticsearch 7.16.0**
```yaml
# In docker-compose.yml
image: elasticsearch:7.16.0
```

### **Option 2: Elasticsearch 7.15.0**
```yaml
# In docker-compose.yml
image: elasticsearch:7.15.0
```

### **Option 3: OpenSearch (Elasticsearch Alternative)**
```yaml
# In docker-compose.yml
image: opensearchproject/opensearch:1.3.0
environment:
  - discovery.type=single-node
  - "DISABLE_INSTALL_DEMO_CONFIG=true"
  - "DISABLE_SECURITY_PLUGIN=true"
```

## 🎯 **Expected Results**

After successful setup:
1. ✅ **Docker container** running Elasticsearch 7.17.0
2. ✅ **Elasticsearch** responding at http://localhost:9200
3. ✅ **Backend server** running on port 3001
4. ✅ **Frontend** accessible at http://localhost:3000
5. ✅ **IMAP connections** established (check console logs)
6. ✅ **AI categorization** working (test with sample emails)
7. ✅ **Search and filters** functional in frontend

## 🚀 **Quick Commands**

```bash
# Complete Docker setup
docker-compose up -d
npm install
cd frontend && npm install && cd ..
npm run dev          # Terminal 1
npm run frontend     # Terminal 2

# Test everything
curl http://localhost:9200
curl http://localhost:3001/api/health

# Access frontend
# Open http://localhost:3000
```

## 💡 **Docker Benefits**

With Docker working:
- ✅ **Real Elasticsearch** with full search capabilities
- ✅ **Persistent data** storage
- ✅ **Production-ready** setup
- ✅ **Scalable** architecture
- ✅ **Professional** development environment

**The Docker setup is now fixed and should work properly!** 🐳
