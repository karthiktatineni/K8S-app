let stressInterval = null;

const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const loadStatus = document.getElementById('load-status');
const podGrid = document.getElementById('pod-grid');
const podCount = document.getElementById('pod-count');
const cpuValue = document.getElementById('cpu-value');
const replicasValue = document.getElementById('replicas-value');

// Generate background load
function startStress() {
    if (stressInterval) return;
    
    startBtn.disabled = true;
    stopBtn.disabled = false;
    loadStatus.className = 'status active';
    loadStatus.textContent = 'Generating heavy load...';

    // Send a 3-second stress request every 1.5 seconds to ensure concurrency
    stressInterval = setInterval(() => {
        fetch('/api/start-stress').catch(() => {});
    }, 1500);
}

function stopStress() {
    if (stressInterval) {
        clearInterval(stressInterval);
        stressInterval = null;
    }
    
    startBtn.disabled = false;
    stopBtn.disabled = true;
    loadStatus.className = 'status idle';
    loadStatus.textContent = 'Idle';
}

startBtn.addEventListener('click', startStress);
stopBtn.addEventListener('click', stopStress);

// Fetch cluster status
async function updateDashboard() {
    try {
        const response = await fetch('/api/k8s/status');
        const data = await response.json();
        
        if (data.error) {
            console.error(data.error, data.details);
            return;
        }

        // Update HPA
        if (data.hpa) {
            cpuValue.textContent = `${data.hpa.currentCpu}% / ${data.hpa.targetCpu}%`;
            replicasValue.textContent = `${data.hpa.currentReplicas} / ${data.hpa.maxPods}`;
        } else {
            cpuValue.textContent = 'N/A';
            replicasValue.textContent = 'N/A';
        }

        // Filter out non-demo app pods if we only want to show the app
        const appPods = data.pods.filter(p => p.name.includes('demo-app'));
        
        // Update Pods Grid
        podCount.textContent = `${appPods.length} Pods`;
        
        // Simple DOM update (re-render)
        // In a real app we'd use a framework or diff the DOM to keep animations clean
        podGrid.innerHTML = '';
        appPods.sort((a,b) => a.name.localeCompare(b.name)).forEach(pod => {
            const card = document.createElement('div');
            card.className = `pod-card ${pod.status}`;
            card.innerHTML = `
                <div class="pod-name" title="${pod.name}">${pod.name}</div>
                <div class="pod-status">
                    <span style="color: ${pod.status === 'Running' ? '#10b981' : (pod.status === 'Pending' ? '#f59e0b' : '#94a3b8')}">●</span> 
                    ${pod.status}
                </div>
            `;
            podGrid.appendChild(card);
        });

    } catch (err) {
        console.error('Failed to fetch status:', err);
    }
}

// Initial fetch and poll
updateDashboard();
setInterval(updateDashboard, 2000);
