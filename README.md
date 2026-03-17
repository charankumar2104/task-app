# 📋 CRM Application

A full-stack **Customer Relationship Management (CRM)** web application built with **Node.js**, containerized using **Docker**, and deployable on AWS via **ECS (Fargate)** or **EKS (Kubernetes)** — backed by **Amazon RDS MySQL**.

---

## 📁 Project Structure

```
task-app/
├── Dockerfile                        # Docker image build instructions
├── docker-compose.yml                # Local multi-container setup
├── README.md                         # Project documentation
│
├── k8s/                              # Kubernetes manifests
│   ├── deployment.yaml               # K8s Deployment (pods, replicas, env vars)
│   └── service.yaml                  # K8s LoadBalancer Service
│
├── public/                           # Static frontend assets
│   ├── index.html                    # Main HTML page
│   ├── css/
│   │   └── style.css                 # Application styles
│   └── js/
│       └── app.js                    # Frontend JavaScript logic
│
├── src/                              # Backend Node.js source code
│   ├── server.js                     # Express app entry point
│   ├── config/
│   │   └── db.js                     # MySQL database connection config
│   ├── controllers/
│   │   └── customerController.js     # Business logic for customer CRUD
│   └── routes/
│       └── customers.js              # API route definitions
│
└── package.json                      # Node.js dependencies and scripts
```

---

## 🧰 Prerequisites

Ensure the following tools are installed before you begin:

| Tool            | Purpose                              | Install Guide |
|-----------------|--------------------------------------|---------------|
| Git             | Clone the repository                 | [git-scm.com](https://git-scm.com) |
| Docker          | Build and run containers             | [docs.docker.com](https://docs.docker.com/get-docker/) |
| Docker Compose  | Run multi-container local setup      | Included with Docker Desktop |
| AWS CLI         | Interact with AWS services           | [aws.amazon.com/cli](https://aws.amazon.com/cli/) |
| kubectl         | Manage Kubernetes clusters           | [kubernetes.io](https://kubernetes.io/docs/tasks/tools/) |
| eksctl          | Create and manage EKS clusters       | [eksctl.io](https://eksctl.io) |

---

## 🗄️ Step 1: Set Up Amazon RDS (MySQL)

The application stores all customer data in a **MySQL database on Amazon RDS**.

### 1. Create the RDS Instance

Navigate to **AWS Console → RDS → Create Database** and use the following settings:

| Setting          | Value           |
|------------------|-----------------|
| Engine           | MySQL           |
| Instance Class   | db.t3.micro     |
| DB Instance Name | crm-db          |
| Username         | admin           |
| Password         | admin123        |
| Public Access    | Yes (for setup) |

> ⚠️ Make sure the RDS **security group** allows inbound traffic on port **3306** from your application's IP or security group.

### 2. Create the Database Schema

Connect to your RDS instance using a MySQL client and run:

```sql
-- Create the database
CREATE DATABASE IF NOT EXISTS crm_db;
USE crm_db;

-- Create the customers table
CREATE TABLE IF NOT EXISTS customers (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100)  NOT NULL,
  email       VARCHAR(150)  NOT NULL UNIQUE,
  phone       VARCHAR(25),
  company     VARCHAR(120),
  status      ENUM('Lead', 'Active', 'Inactive') DEFAULT 'Lead',
  deal_value  DECIMAL(14,2) DEFAULT 0.00,
  source      VARCHAR(60),
  notes       TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

> 📝 Copy the **RDS Endpoint** from the AWS Console — you'll use it as `DB_HOST` in all deployment steps below.

---

## 📥 Step 2: Clone the Repository

```bash
git clone https://github.com/charankumar2104/task-app.git
cd task-app
```

---

## 🔧 Environment Variables

The application reads database connection details from the following environment variables:

| Variable    | Description                  | Example Value                                       |
|-------------|------------------------------|-----------------------------------------------------|
| PORT        | Port the app listens on      | `3000`                                              |
| DB_HOST     | RDS instance endpoint        | `database-1.xxx.us-east-1.rds.amazonaws.com`        |
| DB_PORT     | MySQL port                   | `3306`                                              |
| DB_USER     | Database username            | `admin`                                             |
| DB_PASSWORD | Database password            | `admin123`                                          |
| DB_NAME     | Database name                | `crm_db`                                            |

---

## 🐳 Deployment Option 1: Docker (Local / EC2)

The quickest way to run the application — build the image and run it directly with Docker.

### 1. Build the Docker Image

```bash
docker build -t crm-app:1.0 .
```

### 2. Run with Docker Run

```bash
docker run -d \
  -p 80:3000 \
  -e PORT=3000 \
  -e DB_HOST=<RDS-Endpoint> \
  -e DB_PORT=3306 \
  -e DB_USER=admin \
  -e DB_PASSWORD=admin123 \
  -e DB_NAME=crm_db \
  --name crm-app \
  crm-app:1.0
```

### 3. (Alternative) Run with Docker Compose

The project includes a `docker-compose.yml` for a simpler local setup. Update the environment variables inside it with your RDS details, then run:

```bash
docker compose up -d
```

To stop the containers:

```bash
docker compose down
```

### 4. Access the Application

```
http://localhost        # if running locally
http://<EC2-PUBLIC-IP>  # if running on EC2
```

### Useful Docker Commands

```bash
# View running containers
docker ps

# View application logs
docker logs crm-app

# Stop the container
docker stop crm-app

# Remove the container
docker rm crm-app
```

---

## ☁️ Deployment Option 2: AWS ECS with Fargate

Deploy the application as a **serverless container** on AWS — no EC2 instances to manage.

### Step 1: Create an ECR Repository

```
AWS Console → ECR → Create Repository
```

Set the repository name to: `crm-app-repo`

### Step 2: Build and Push the Image to ECR

**Authenticate Docker with ECR:**

```bash
aws ecr get-login-password --region us-east-1 \
  | docker login --username AWS --password-stdin \
  <account-id>.dkr.ecr.us-east-1.amazonaws.com
```

**Build, tag, and push:**

```bash
# Build the image
docker build -t crm-app:1.0 .

# Tag for ECR
docker tag crm-app:1.0 \
  <account-id>.dkr.ecr.us-east-1.amazonaws.com/crm-app-repo:1.0

# Push to ECR
docker push \
  <account-id>.dkr.ecr.us-east-1.amazonaws.com/crm-app-repo:1.0
```

### Step 3: Create an ECS Cluster

```
AWS Console → ECS → Clusters → Create Cluster
```

- Select **AWS Fargate (serverless)**
- Name your cluster: `crm-cluster`

### Step 4: Create a Task Definition

```
ECS → Task Definitions → Create New Task Definition
```

| Setting         | Value                                                                   |
|-----------------|-------------------------------------------------------------------------|
| Launch Type     | AWS Fargate                                                             |
| Task CPU        | 256 (.25 vCPU)                                                          |
| Task Memory     | 512 MB                                                                  |
| Container Name  | crm-app                                                                 |
| Container Image | `<account-id>.dkr.ecr.us-east-1.amazonaws.com/crm-app-repo:1.0`        |
| Container Port  | 3000                                                                    |

Under **Environment Variables**, add:

| Key         | Value             |
|-------------|-------------------|
| PORT        | 3000              |
| DB_HOST     | `<RDS-Endpoint>`  |
| DB_PORT     | 3306              |
| DB_USER     | admin             |
| DB_PASSWORD | admin123          |
| DB_NAME     | crm_db            |

### Step 5: Create an ECS Service

```
Cluster → Services → Create Service
```

| Setting         | Value                    |
|-----------------|--------------------------|
| Launch Type     | Fargate                  |
| Task Definition | crm-app (created above)  |
| Desired Tasks   | 1                        |
| Public IP       | Enabled                  |

> ⚠️ Make sure the ECS service is deployed in the **same VPC and subnets as RDS**, and that the security group allows port **3306** from the ECS task.

### Step 6: Access the Application

Once the task is in **RUNNING** state, get the public IP from the task details:

```
AWS Console → ECS → Clusters → crm-cluster → Tasks → <task-id> → Public IP
```

Open in browser:

```
http://<ECS-Task-Public-IP>:3000
```

---

## ☸️ Deployment Option 3: AWS EKS (Kubernetes)

Deploy the application on a fully managed **Kubernetes cluster** on AWS.

### Step 1: Set Up an EC2 Management Instance

Launch an EC2 instance (Amazon Linux 2) to use as your cluster management host.

**Install AWS CLI:**

```bash
sudo yum install aws-cli -y
aws configure   # Enter your Access Key, Secret Key, and Region
```

**Install kubectl:**

```bash
curl -LO "https://storage.googleapis.com/kubernetes-release/release/$(curl -s \
  https://storage.googleapis.com/kubernetes-release/release/stable.txt)/bin/linux/amd64/kubectl"

chmod +x kubectl
sudo mv kubectl /usr/local/bin/
kubectl version --client
```

**Install eksctl:**

```bash
curl --silent --location \
  "https://github.com/weaveworks/eksctl/releases/latest/download/eksctl_Linux_amd64.tar.gz" \
  | tar xz -C /tmp

sudo mv /tmp/eksctl /usr/local/bin
eksctl version
```

### Step 2: Create the EKS Cluster

```bash
eksctl create cluster \
  --name crm-cluster \
  --region us-east-1 \
  --node-type t3.medium \
  --nodes 2
```

> ⏳ Cluster creation takes approximately **10–15 minutes**. Once done, `eksctl` automatically updates your `kubeconfig`.

Verify the cluster is ready:

```bash
kubectl get nodes
```

### Step 3: Push the Image to ECR

Follow **ECS Steps 1–2** above to push your Docker image to ECR.

Then open `k8s/deployment.yaml` and update the `image` field:

```yaml
containers:
  - name: crm-app
    image: <account-id>.dkr.ecr.us-east-1.amazonaws.com/crm-app-repo:1.0
```

Also update the environment variables in `k8s/deployment.yaml` with your actual RDS endpoint:

```yaml
env:
  - name: PORT
    value: "3000"
  - name: DB_HOST
    value: "<your-rds-endpoint>"
  - name: DB_PORT
    value: "3306"
  - name: DB_USER
    value: "admin"
  - name: DB_PASSWORD
    value: "admin123"
  - name: DB_NAME
    value: "crm_db"
```

### Step 4: Deploy to Kubernetes

```bash
# Apply the Deployment
kubectl apply -f k8s/deployment.yaml

# Apply the LoadBalancer Service
kubectl apply -f k8s/service.yaml
```

### Step 5: Verify the Deployment

```bash
# Check pods are running
kubectl get pods

# Check service and get external endpoint
kubectl get svc
```

Wait until the `EXTERNAL-IP` column for `crm-app-service` shows a DNS hostname. This may take **1–2 minutes**.

```
NAME               TYPE           CLUSTER-IP    EXTERNAL-IP                          PORT(S)
crm-app-service    LoadBalancer   10.100.x.x    abc123.us-east-1.elb.amazonaws.com   80:32xxx/TCP
```

### Step 6: Access the Application

```
http://<EXTERNAL-IP>
```

### Useful kubectl Commands

```bash
# View pod logs
kubectl logs <pod-name>

# Describe a pod (for debugging)
kubectl describe pod <pod-name>

# Scale the deployment
kubectl scale deployment crm-app --replicas=3

# Delete all resources
kubectl delete -f k8s/deployment.yaml
kubectl delete -f k8s/service.yaml
```

### Step 7: Clean Up (Avoid AWS Charges)

```bash
# Delete the EKS cluster and all associated resources
eksctl delete cluster --name crm-cluster --region us-east-1
```

---

## 🏗️ Architecture Overview

```
              User
                │
                ▼
          Load Balancer
                │
      ┌─────────┴──────────┐
      ▼                    ▼
 ECS (Fargate)        EKS Cluster
      │                    │
      ▼                    ▼
Docker Container     Docker Container
            │
            ▼
      Amazon RDS (MySQL)
           crm_db
```

---

## 📊 Deployment Options — Comparison

| Feature              | Docker (Local/EC2)  | ECS Fargate          | EKS Kubernetes           |
|----------------------|---------------------|----------------------|--------------------------|
| Setup Complexity     | ⭐ Low              | ⭐⭐ Medium          | ⭐⭐⭐ High              |
| Server Management    | Manual              | None (Serverless)    | Managed Nodes            |
| Auto Scaling         | ❌ Manual           | ✅ Built-in          | ✅ Built-in              |
| Best For             | Dev / Testing       | Simple AWS deploys   | Production / Multi-cloud |
| Kubernetes Features  | ❌                  | ❌                   | ✅ Full                  |
| Cost                 | Low                 | Pay per task         | Pay per node             |

---

## 🔍 API Endpoints

| Method | Endpoint              | Description             |
|--------|-----------------------|-------------------------|
| GET    | `/api/health`         | Health check            |
| GET    | `/api/customers`      | Fetch all customers     |
| POST   | `/api/customers`      | Create a new customer   |
| PUT    | `/api/customers/:id`  | Update a customer       |
| DELETE | `/api/customers/:id`  | Delete a customer       |

---

## ☁️ AWS Services Used

| Service      | Purpose                              |
|--------------|--------------------------------------|
| Amazon ECR   | Container image repository           |
| Amazon ECS   | Serverless container orchestration   |
| Amazon EKS   | Managed Kubernetes orchestration     |
| Amazon RDS   | Managed MySQL database               |
| EC2          | EKS node workers / management host   |
| IAM          | Secure access control                |

---

## 🛠️ Troubleshooting

**Container exits immediately:**
```bash
docker logs crm-app
# Check for DB_HOST connection errors or missing env variables
```

**Cannot connect to RDS:**
- Verify the RDS security group allows inbound on port `3306` from your container or node IP
- Confirm `DB_HOST` is the full RDS endpoint, not `localhost`
- Check that the database and table schema have been created

**EKS pods stuck in `Pending`:**
```bash
kubectl describe pod <pod-name>
# Usually indicates insufficient node resources — try scaling up nodes
```

**ECS task keeps stopping:**
- Check **CloudWatch Logs** for the ECS task
- Verify all environment variables are correctly set in the Task Definition
- Ensure the ECS task security group can reach RDS on port `3306`

---

## 📄 License

This project is for educational and lab purposes.