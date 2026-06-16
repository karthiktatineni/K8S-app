# 🚀 Kubernetes Demo App

A complete, educational Kubernetes project that demonstrates all the core K8s resources and how they work together to run a containerized application.

---

## 📁 Project Structure

```
k8s-demo-app/
├── src/
│   └── app.js                  # Node.js Express application
├── k8s/
│   ├── namespaces/
│   │   └── namespace.yaml      # Namespace (resource isolation)
│   ├── app/
│   │   ├── configmap.yaml      # Non-sensitive config (env vars)
│   │   ├── secret.yaml         # Sensitive data (passwords, keys)
│   │   ├── deployment.yaml     # App pods (3 replicas)
│   │   ├── service.yaml        # ClusterIP Service (internal access)
│   │   ├── service-nodeport.yaml # NodePort Service (external access)
│   │   ├── ingress.yaml        # Ingress (HTTP routing)
│   │   └── hpa.yaml            # Horizontal Pod Autoscaler
│   └── database/
│       ├── pvc.yaml            # Persistent storage for DB
│       └── statefulset.yaml    # PostgreSQL StatefulSet + Services
├── Dockerfile                  # Multi-stage container build
├── .dockerignore               # Files to exclude from Docker
└── package.json                # Node.js dependencies
```

---

## 🧠 Understanding Kubernetes — The Big Picture

### What is Kubernetes?

Kubernetes (K8s) is a **container orchestration platform**. It automates the deployment, scaling, and management of containerized applications across a cluster of machines.

Think of it as a **robot operations team** that:
- Keeps your app running 24/7 (self-healing)
- Scales up when traffic increases (autoscaling)
- Deploys new versions without downtime (rolling updates)
- Manages networking, storage, and configuration

---

## 📦 Core Concepts Explained

### 1. Namespace — `k8s/namespaces/namespace.yaml`

```
┌─────────────────── Kubernetes Cluster ───────────────────┐
│                                                          │
│  ┌──── Namespace: demo ────┐  ┌── Namespace: prod ──┐   │
│  │  Pods, Services, etc.   │  │  Different apps...   │   │
│  └─────────────────────────┘  └──────────────────────┘   │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

A **Namespace** is a virtual cluster inside your Kubernetes cluster. It provides:
- **Isolation**: Resources in different namespaces don't collide
- **Organization**: Group related resources together
- **Access control**: Apply different permissions per namespace

Our project uses the `demo` namespace to keep everything organized.

---

### 2. ConfigMap — `k8s/app/configmap.yaml`

A **ConfigMap** stores **non-sensitive** configuration as key-value pairs.

```
ConfigMap: demo-app-config
┌────────────────────────────┐
│  APP_NAME    = k8s-demo-app│
│  APP_VERSION = 1.0.0       │
│  NODE_ENV    = production  │
│  LOG_LEVEL   = info        │
└────────────┬───────────────┘
             │ injected as env vars
             ▼
        ┌─────────┐
        │   Pod   │  ← process.env.APP_NAME = "k8s-demo-app"
        └─────────┘
```

**Why?** Decouple configuration from the container image. Change config without rebuilding your Docker image!

---

### 3. Secret — `k8s/app/secret.yaml`

A **Secret** is like a ConfigMap but for **sensitive data** (passwords, API keys, tokens).

```
Secret: demo-app-secret
┌──────────────────────────────────────────┐
│  DB_USER     = YWRtaW4= (base64: admin)  │
│  DB_PASSWORD = c3VwZXJzZ... (base64)      │
└──────────────┬───────────────────────────┘
               │ injected securely
               ▼
          ┌─────────┐
          │   Pod   │  ← process.env.DB_PASSWORD = "supersecretpassword"
          └─────────┘
```

> ⚠️ **Note**: Base64 is encoding, NOT encryption. Use tools like **Sealed Secrets** or **Vault** for production encryption.

---

### 4. Deployment — `k8s/app/deployment.yaml`

The **Deployment** is the most important resource. It manages your application pods.

```
                    Deployment: demo-app
                    ┌────────────────────┐
                    │  replicas: 3       │
                    │  strategy: Rolling │
                    └────────┬───────────┘
                             │ manages
                             ▼
                    ReplicaSet: demo-app-abc123
                    ┌────────────────────┐
                    │  desired: 3 pods   │
                    └────────┬───────────┘
                             │ creates
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │ Pod 1    │  │ Pod 2    │  │ Pod 3    │
        │ demo-app │  │ demo-app │  │ demo-app │
        │ :3000    │  │ :3000    │  │ :3000    │
        └──────────┘  └──────────┘  └──────────┘
```

**Key features in our Deployment:**
- **3 replicas**: Always keeps 3 copies of the app running
- **Rolling updates**: Deploys new versions with zero downtime
- **Liveness probe**: Checks `/healthz` — restarts container if unhealthy
- **Readiness probe**: Checks `/readyz` — removes from traffic if not ready
- **Resource limits**: CPU (250m max) and memory (256Mi max) per pod
- **Config injection**: Pulls env vars from ConfigMap and Secret

---

### 5. Service — `k8s/app/service.yaml` & `service-nodeport.yaml`

A **Service** provides a stable network endpoint for pods (since pod IPs change constantly).

```
                        External Traffic
                             │
                             ▼
                    ┌──────────────────┐
                    │  NodePort: 30080 │  ← service-nodeport.yaml
                    └────────┬─────────┘
                             │
                    ┌────────┴─────────┐
                    │  ClusterIP: :80  │  ← service.yaml
                    └────────┬─────────┘
                             │ load balances
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │ Pod :3000│  │ Pod :3000│  │ Pod :3000│
        └──────────┘  └──────────┘  └──────────┘
```

**Service Types:**

| Type | Access | Use Case |
|------|--------|----------|
| **ClusterIP** | Internal only | Pod-to-pod communication |
| **NodePort** | `<NodeIP>:30080` | Local dev / testing |
| **LoadBalancer** | Cloud LB → external IP | Production in cloud |

---

### 6. Ingress — `k8s/app/ingress.yaml`

An **Ingress** manages external HTTP/HTTPS access with smart routing.

```
        Internet
           │
           ▼
    ┌─────────────────────────────────────┐
    │         Ingress Controller          │
    │           (NGINX)                   │
    ├─────────────────────────────────────┤
    │  demo.local/     → demo-app-service │
    │  api.local/      → api-service      │
    │  admin.local/    → admin-service    │
    └─────────────────────────────────────┘
```

**Features**: URL routing, host-based routing, TLS termination, load balancing.

> Requires an **Ingress Controller** (like NGINX) to be installed in the cluster.

---

### 7. HPA (Horizontal Pod Autoscaler) — `k8s/app/hpa.yaml`

The **HPA** automatically scales pods based on resource usage.

```
    CPU Usage: 20%          CPU Usage: 85%          CPU Usage: 40%
    ┌───┐ ┌───┐            ┌───┐ ┌───┐ ┌───┐      ┌───┐ ┌───┐
    │ P1│ │ P2│     →      │ P1│ │ P2│ │ P3│  →   │ P1│ │ P2│
    └───┘ └───┘    SCALE   └───┘ └───┘ └───┘      └───┘ └───┘
    2 pods          UP!     3 pods         SCALE    2 pods
                                            DOWN!
    
    Config: min=2, max=10, CPU target=70%, Memory target=80%
```

Use the `/stress` endpoint to trigger autoscaling: `GET /stress?seconds=30`

---

### 8. PersistentVolumeClaim — `k8s/database/pvc.yaml`

A **PVC** requests durable storage that survives pod restarts.

```
    Pod dies                      Pod restarts
    ┌──────────┐                  ┌──────────┐
    │ postgres │                  │ postgres │
    │   💀     │                  │   ✅     │
    └─────┬────┘                  └─────┬────┘
          │                             │
          ▼                             ▼
    ┌──────────────┐              ┌──────────────┐
    │   PVC: 1Gi   │  ────────→   │   PVC: 1Gi   │  DATA SURVIVES!
    │  (your data) │              │  (your data)  │
    └──────────────┘              └──────────────┘
```

---

### 9. StatefulSet — `k8s/database/statefulset.yaml`

A **StatefulSet** is for stateful apps (databases) that need:

| Feature | Deployment | StatefulSet |
|---------|-----------|-------------|
| Pod names | Random (`app-abc123`) | Ordered (`db-0`, `db-1`) |
| Scaling | Parallel | Sequential |
| Storage | Shared/ephemeral | Dedicated per pod |
| Network ID | Random | Stable DNS name |

Our StatefulSet runs **PostgreSQL** with a headless Service for DNS resolution.

---

## 🔄 How Everything Connects

```
                        ┌─── Internet ───┐
                        │                │
                        ▼                │
                  ┌──────────┐           │
                  │ Ingress  │           │
                  └─────┬────┘           │
                        │                │
                        ▼                │
              ┌──────────────────┐       │
              │  Service (CIP)   │       │
              │  port 80→3000    │       │
              └────────┬─────────┘       │
                       │                 │
         ┌─────────────┼────────────┐    │
         ▼             ▼            ▼    │
    ┌─────────┐  ┌─────────┐  ┌─────────┐
    │  Pod 1  │  │  Pod 2  │  │  Pod 3  │
    │         │  │         │  │         │
    │ ConfigMap  │ ConfigMap│  │ConfigMap│  ← env vars
    │ + Secret│  │+ Secret │  │+ Secret │  ← credentials
    └─────┬───┘  └────┬────┘  └────┬────┘
          │           │            │
          └───────────┼────────────┘
                      │
                      ▼
            ┌──────────────────┐
            │  DB Service      │
            │  (ClusterIP)     │
            └────────┬─────────┘
                     │
                     ▼
            ┌──────────────────┐
            │  StatefulSet     │
            │  (PostgreSQL)    │
            │  demo-db-0       │
            └────────┬─────────┘
                     │
                     ▼
            ┌──────────────────┐
            │  PVC (1Gi)       │
            │  Persistent Data │
            └──────────────────┘
```

---

## 🚀 How to Deploy

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed
- [kubectl](https://kubernetes.io/docs/tasks/tools/) installed
- A Kubernetes cluster running (Minikube, Kind, Docker Desktop, etc.)

### Step 1: Build the Docker Image

```bash
docker build -t k8s-demo-app:1.0.0 .
```

> If using **Minikube**, load the image into Minikube's Docker daemon:
> ```bash
> minikube image load k8s-demo-app:1.0.0
> ```

### Step 2: Deploy to Kubernetes (in order)

```bash
# 1. Create the namespace first
kubectl apply -f k8s/namespaces/namespace.yaml

# 2. Create config and secrets
kubectl apply -f k8s/app/configmap.yaml
kubectl apply -f k8s/app/secret.yaml

# 3. Deploy the database
kubectl apply -f k8s/database/pvc.yaml
kubectl apply -f k8s/database/statefulset.yaml

# 4. Deploy the application
kubectl apply -f k8s/app/deployment.yaml

# 5. Expose the application
kubectl apply -f k8s/app/service.yaml
kubectl apply -f k8s/app/service-nodeport.yaml

# 6. (Optional) Set up ingress and autoscaling
kubectl apply -f k8s/app/ingress.yaml
kubectl apply -f k8s/app/hpa.yaml
```

### Step 3: Access the Application

```bash
# Via NodePort (works with any local cluster)
# Open: http://localhost:30080

# If using Minikube:
minikube service demo-app-nodeport -n demo

# Via port-forwarding (always works):
kubectl port-forward svc/demo-app-service -n demo 8080:80
# Open: http://localhost:8080
```

---

## 🧪 Application Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /` | Main endpoint — shows pod info and greeting |
| `GET /healthz` | Health check (used by K8s liveness probe) |
| `GET /readyz` | Readiness check (used by K8s readiness probe) |
| `GET /info` | Detailed environment and system information |
| `GET /stress?seconds=N` | CPU stress test (triggers HPA scaling) |

---

## 🛠️ Useful kubectl Commands

```bash
# ---- Viewing Resources ----
kubectl get all -n demo                    # List all resources
kubectl get pods -n demo                   # List pods
kubectl get svc -n demo                    # List services
kubectl get deployments -n demo            # List deployments

# ---- Pod Details ----
kubectl describe pod <pod-name> -n demo    # Detailed pod info
kubectl logs <pod-name> -n demo            # View pod logs
kubectl logs <pod-name> -n demo -f         # Stream logs live

# ---- Scaling ----
kubectl scale deployment demo-app --replicas=5 -n demo

# ---- Rolling Updates ----
kubectl set image deployment/demo-app demo-app=k8s-demo-app:2.0.0 -n demo
kubectl rollout status deployment/demo-app -n demo
kubectl rollout undo deployment/demo-app -n demo    # Rollback!

# ---- Debugging ----
kubectl exec -it <pod-name> -n demo -- sh           # Shell into a pod
kubectl top pods -n demo                             # Resource usage

# ---- Cleanup ----
kubectl delete namespace demo              # Delete everything!
```

---

## 📚 Learning Path

After understanding this project, explore these topics next:

1. **Network Policies** — Control pod-to-pod communication
2. **RBAC** (Role-Based Access Control) — Manage permissions
3. **Helm Charts** — Package and template K8s manifests
4. **Operators** — Automate complex application management
5. **Service Mesh** (Istio/Linkerd) — Advanced traffic management
6. **GitOps** (ArgoCD/Flux) — Automated deployments from Git

---

## 📝 License

This is an educational project. Use it freely to learn Kubernetes! 🎓
