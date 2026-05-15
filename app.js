let thermalChart = null;
let countdownInterval = null;

document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('start-btn');
    startBtn.addEventListener('click', runSimulation);

    // Inicializar gráfica vacía
    initChart([], [], [], []);
});

function runSimulation() {
    // 1. Obtener valores del UI
    const Tm = parseFloat(document.getElementById('Tm').value);
    const T0 = parseFloat(document.getElementById('T0').value);
    const t1 = parseFloat(document.getElementById('t1').value);
    const T1 = parseFloat(document.getElementById('T1').value);
    const Tcrit = parseFloat(document.getElementById('Tcrit').value);

    // Validación básica
    if (isNaN(Tm) || isNaN(T0) || isNaN(t1) || isNaN(T1) || isNaN(Tcrit)) {
        alert("Por favor ingrese valores numéricos válidos en todos los campos.");
        return;
    }

    if (T0 <= Tm || T1 <= Tm) {
        alert("Para este escenario de calentamiento, T0 y T1 deben ser mayores que la temperatura ambiente Tm.");
        return;
    }

    // 2. Motor Matemático (Resolver el PVI)
    // Paso 1: Hallar C
    const C = T0 - Tm;

    // Paso 2: Hallar k
    // T1 = Tm + C * e^(-k*t1) -> (T1 - Tm)/C = e^(-k*t1) -> ln((T1 - Tm)/C) = -k*t1
    const k = -(1 / t1) * Math.log((T1 - Tm) / C);

    // Paso 3: Calcular tiempo crítico para llegar a Tcrit
    // Tcrit = Tm + C * e^(-k*tcrit) -> ln((Tcrit - Tm)/C) = -k * tcrit
    const tcrit = -(1 / k) * Math.log((Tcrit - Tm) / C);

    // 3. Actualizar UI (Panel Matemático)
    const kSign = k < 0 ? `+ ${Math.abs(k).toFixed(4)}` : `- ${k.toFixed(4)}`;
    
    if (window.katex) {
        katex.render(`${C.toFixed(2)}`, document.getElementById('val-C'), { throwOnError: false });
        katex.render(`${k.toFixed(5)}`, document.getElementById('val-k'), { throwOnError: false });
        const eqString = `T(t) = ${Tm} + ${C.toFixed(2)} e^{${kSign}t}`;
        katex.render(eqString, document.getElementById('val-eq'), { throwOnError: false, displayMode: true });
    } else {
        document.getElementById('val-C').textContent = C.toFixed(2);
        document.getElementById('val-k').textContent = k.toFixed(5);
        document.getElementById('val-eq').textContent = `T(t) = ${Tm} + ${C.toFixed(2)} * e^(${kSign}t)`;
    }

    // 4. Iniciar Temporizador de Alerta
    // El tiempo restante es tcrit - t1 (asumiendo que estamos en el instante t1)
    const timeRemainingMinutes = tcrit - t1;
    startCountdown(timeRemainingMinutes);

    // 5. Generar Puntos para la Gráfica
    generateChartData(Tm, C, k, t1, tcrit, T0, T1, Tcrit);
}

function startCountdown(remainingMinutes) {
    if (countdownInterval) clearInterval(countdownInterval);

    const alertContainer = document.getElementById('alert-container');
    const alertMsg = document.getElementById('alert-msg');
    const countdownDisplay = document.getElementById('countdown');

    if (remainingMinutes <= 0 || isNaN(remainingMinutes)) {
        countdownDisplay.textContent = "00:00";
        alertContainer.classList.add('critical');
        alertMsg.textContent = "¡COLAPSO TÉRMICO ALCANZADO!";
        return;
    }

    alertContainer.classList.add('critical');
    alertMsg.textContent = "¡MIGRACIÓN DE EMERGENCIA REQUERIDA!";

    let totalSeconds = Math.floor(remainingMinutes * 60);

    const tick = () => {
        if (totalSeconds <= 0) {
            clearInterval(countdownInterval);
            countdownDisplay.textContent = "00:00";
            alertMsg.textContent = "¡COLAPSO TÉRMICO ALCANZADO!";
            return;
        }

        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        
        countdownDisplay.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        totalSeconds--;
    };

    tick();
    countdownInterval = setInterval(tick, 1000);
}

function generateChartData(Tm, C, k, t1, tcrit, T0, T1, Tcrit) {
    const labels = [];
    const dataPoints = [];
    const pointsOfInterest = [];

    // Graficamos desde t=0 hasta tcrit + un margen
    const maxTime = Math.max(tcrit * 1.1, t1 * 2);
    const steps = 50;
    const dt = maxTime / steps;

    for (let i = 0; i <= steps; i++) {
        const t = i * dt;
        const T = Tm + C * Math.exp(-k * t);
        
        labels.push(t.toFixed(1));
        dataPoints.push(T);

        // Puntos de interés para marcadores
        let poi = null;
        if (Math.abs(t - 0) < dt/2) poi = T0; // T0
        if (Math.abs(t - t1) < dt/2) poi = T1; // T1
        if (Math.abs(t - tcrit) < dt/2) poi = Tcrit; // Tcrit
        
        pointsOfInterest.push(poi);
    }

    // Agregar la línea de temperatura crítica constante
    const critLine = new Array(labels.length).fill(Tcrit);

    initChart(labels, dataPoints, pointsOfInterest, critLine);
}

function initChart(labels, data, points, critLine) {
    const ctx = document.getElementById('thermalChart').getContext('2d');
    
    if (thermalChart) {
        thermalChart.destroy();
    }

    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Inter', sans-serif";

    thermalChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Proyección Térmica (T)',
                    data: data,
                    borderColor: '#f97316',
                    backgroundColor: 'rgba(249, 115, 22, 0.1)',
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 0
                },
                {
                    label: 'Puntos de Control (T0, T1, Tcrit)',
                    data: points,
                    borderColor: '#06b6d4',
                    backgroundColor: '#06b6d4',
                    pointStyle: 'circle',
                    pointRadius: 8,
                    pointBorderWidth: 2,
                    showLine: false
                },
                {
                    label: 'Límite Fusión (Tcrit)',
                    data: critLine,
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        boxWidth: 8
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#06b6d4',
                    bodyColor: '#f8fafc',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                        drawBorder: false
                    },
                    title: {
                        display: true,
                        text: 'Tiempo (minutos)',
                        color: '#94a3b8'
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                        drawBorder: false
                    },
                    title: {
                        display: true,
                        text: 'Temperatura (°C)',
                        color: '#94a3b8'
                    }
                }
            }
        }
    });
}
