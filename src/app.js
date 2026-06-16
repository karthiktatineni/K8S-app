const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

if (!isMainThread) {
  // We are in the worker thread. Burn CPU here so we don't freeze the main web server!
  const duration = workerData.duration;
  const start = Date.now();
  while (Date.now() - start < duration * 1000) {
    Math.random() * Math.random();
  }
  parentPort.postMessage('done');
  process.exit(0);
}

const express = require('express');
const os = require('os');
const path = require('path');
const k8s = require('@kubernetes/client-node');
const http = require('http');

const app = express();
const port = 3000;

// Initialize Kubernetes client
const kc = new k8s.KubeConfig();
try {
  kc.loadFromCluster();
} catch (e) {
  console.log('Not running in cluster, fallback to default config');
  kc.loadFromDefault();
}
const k8sApi = kc.makeApiClient(k8s.CoreV1Api);
const autoscalingApi = kc.makeApiClient(k8s.AutoscalingV2Api);

// Serve static files for the dashboard
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// New endpoint: fetch Kubernetes status (Pods + HPA)
app.get('/api/k8s/status', async (req, res) => {
  try {
    const namespace = 'demo'; // Hardcoded for this demo

    // Fetch Pods
    const podsRes = await k8sApi.listNamespacedPod(namespace);
    const pods = (podsRes.body ? podsRes.body.items : podsRes.items).map(pod => ({
      name: pod.metadata.name,
      status: pod.status.phase,
      node: pod.spec.nodeName,
      startTime: pod.status.startTime
    }));

    // Fetch HPA
    const hpaRes = await autoscalingApi.listNamespacedHorizontalPodAutoscaler(namespace);
    const hpaItems = hpaRes.body ? hpaRes.body.items : hpaRes.items;
    let hpaInfo = null;
    if (hpaItems.length > 0) {
      const hpa = hpaItems[0];
      const cpuMetric = hpa.status.currentMetrics?.find(m => m.resource?.name === 'cpu');
      hpaInfo = {
        name: hpa.metadata.name,
        minPods: hpa.spec.minReplicas,
        maxPods: hpa.spec.maxReplicas,
        currentReplicas: hpa.status.currentReplicas,
        desiredReplicas: hpa.status.desiredReplicas,
        currentCpu: cpuMetric?.resource?.current?.averageUtilization || 0,
        targetCpu: hpa.spec.metrics.find(m => m.resource?.name === 'cpu')?.resource?.target?.averageUtilization || 70
      };
    }

    res.json({ pods, hpa: hpaInfo });
  } catch (error) {
    console.error('Error fetching K8s status:', error);
    res.status(500).json({ error: 'Failed to fetch Kubernetes status' });
  }
});

app.get('/healthz', (req, res) => {
  res.status(200).send('OK');
});

app.get('/readyz', (req, res) => {
  res.status(200).send('Ready');
});

app.get('/api/start-stress', (req, res) => {
  // Fire requests to the internal Kubernetes Service to load balance across ALL pods
  for (let i = 0; i < 5; i++) {
    http.get('http://demo-app-service.demo.svc.cluster.local/stress?seconds=3').on('error', () => {});
  }
  res.json({ message: 'Distributed load sent to cluster' });
});

// Stress test endpoint — useful for testing HPA (Horizontal Pod Autoscaler)
app.get('/stress', (req, res) => {
  const duration = parseInt(req.query.seconds) || 5;
  // Spawn a worker thread to consume CPU so we don't freeze the main Express server
  const worker = new Worker(__filename, { workerData: { duration } });
  
  // We don't wait for it to finish, just immediately respond
  res.json({ message: `Stressed CPU for ${duration} seconds on pod: ${os.hostname()} via worker thread` });
});

app.listen(port, () => {
  console.log(`🚀 k8s-demo-app v1.0.0 listening on port ${port}`);
  console.log(`   Hostname: ${os.hostname()}`);
  console.log(`   Health:   http://localhost:${port}/healthz`);
  console.log(`   Ready:    http://localhost:${port}/readyz`);
});
