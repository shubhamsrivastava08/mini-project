const colors = [
    '#667eea', '#764ba2', '#f093fb', '#f5576c',
    '#4facfe', '#00f2fe', '#43e97b', '#38f9d7',
    '#fa709a', '#fee140', '#30cfd0', '#330867'
];

function getColorForProcess(pid) {
    const index = parseInt(pid.substring(1)) - 1;
    return colors[index % colors.length];
}

function getProcesses() {
    let rows = document.querySelectorAll("#inputTable tbody tr");
    let procs = [];

    rows.forEach((row, idx) => {
        let cells = row.querySelectorAll("input");
        let at = Number(cells[0].value);
        let bt = Number(cells[1].value);
        let pr = Number(cells[2].value);

        if (!isNaN(at) && !isNaN(bt) && !isNaN(pr)) {
            procs.push({
                pid: "P" + (idx + 1),
                at: at,
                bt: bt,
                pr: pr,
                rt: bt
            });
        }
    });

    return procs;
}

function drawGantt(data, containerId) {
    let g = document.getElementById(containerId);
    g.innerHTML = "";

    if (data.length === 0) {
        g.innerHTML = '<div class="no-data">No data to display</div>';
        return;
    }

    let maxTime = Math.max(...data.map(p => p.end));

    // Draw time units
    let timeContainer = document.createElement("div");
    timeContainer.style.display = "flex";
    timeContainer.style.position = "relative";
    timeContainer.style.marginBottom = "5px";

    for (let t = 0; t <= maxTime; t++) {
        let timeUnit = document.createElement("div");
        timeUnit.className = "time-unit";
        timeUnit.style.width = 40 + "px";
        timeUnit.textContent = t;
        timeContainer.appendChild(timeUnit);
    }
    g.appendChild(timeContainer);

    // Draw gantt blocks
    let ganttContainer = document.createElement("div");
    ganttContainer.className = "gantt";

    data.forEach(p => {
        let d = document.createElement("div");
        d.className = "block";
        d.style.width = (p.end - p.start) * 40 + "px";
        d.style.backgroundColor = getColorForProcess(p.pid);
        d.textContent = p.pid;
        ganttContainer.appendChild(d);
    });

    g.appendChild(ganttContainer);
}

function updateLegend(procs) {
    let legend = document.getElementById("legend");
    legend.innerHTML = "";

    procs.forEach((p, idx) => {
        let item = document.createElement("div");
        item.className = "legend-item";

        let color = document.createElement("div");
        color.className = "legend-color";
        color.style.backgroundColor = getColorForProcess(p.pid);

        let label = document.createElement("span");
        label.textContent = p.pid;

        item.appendChild(color);
        item.appendChild(label);
        legend.appendChild(item);
    });
}

function showMetrics(procs, containerId) {
    let container = document.getElementById(containerId);
    container.innerHTML = "";

    if (procs.length === 0) return;

    let avgCT = procs.reduce((sum, p) => sum + p.ct, 0) / procs.length;
    let avgTAT = procs.reduce((sum, p) => sum + p.tat, 0) / procs.length;
    let avgWT = procs.reduce((sum, p) => sum + p.wt, 0) / procs.length;

    container.innerHTML = `
        <div class="metric-card">
            <div class="metric-label">Average CT</div>
            <div class="metric-value">${avgCT.toFixed(2)}</div>
        </div>
        <div class="metric-card">
            <div class="metric-label">Average TAT</div>
            <div class="metric-value">${avgTAT.toFixed(2)}</div>
        </div>
        <div class="metric-card">
            <div class="metric-label">Average WT</div>
            <div class="metric-value">${avgWT.toFixed(2)}</div>
        </div>
    `;
}

function showResult(procs, tableId) {
    let table = document.getElementById(tableId);
    let tbody = table.querySelector("tbody");
    tbody.innerHTML = "";

    if (procs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="no-data">No results</td></tr>';
        return;
    }

    procs.forEach(p => {
        let row = document.createElement("tr");
        row.innerHTML = `
            <td><strong>${p.pid}</strong></td>
            <td>${p.ct}</td>
            <td>${p.tat}</td>
            <td>${p.wt}</td>
        `;
        tbody.appendChild(row);
    });
}

function runNP() {
    let procs = getProcesses();
    if (procs.length === 0) {
        alert("Please enter at least one process");
        return;
    }

    let time = 0;
    let gantt = [];
    let done = [];
    let remaining = [...procs];

    while (remaining.length > 0) {
        let avail = remaining.filter(p => p.at <= time);

        if (avail.length === 0) {
            time++;
            continue;
        }

        let cur = avail.reduce((a, b) => a.pr > b.pr ? a : b);
        gantt.push({ pid: cur.pid, start: time, end: time + cur.bt });
        time += cur.bt;

        cur.ct = time;
        cur.tat = cur.ct - cur.at;
        cur.wt = cur.tat - cur.bt;

        done.push(cur);
        remaining = remaining.filter(p => p.pid !== cur.pid);
    }

    drawGantt(gantt, "ganttNP");
    showResult(done, "resultNP");
    showMetrics(done, "metricsNP");
    updateLegend(procs);
}

function runP() {
    let procs = getProcesses();
    if (procs.length === 0) {
        alert("Please enter at least one process");
        return;
    }

    let time = 0;
    let gantt = [];
    let done = [];

    while (procs.some(p => p.rt > 0)) {
        let avail = procs.filter(p => p.at <= time && p.rt > 0);

        if (avail.length === 0) {
            time++;
            continue;
        }

        let cur = avail.reduce((a, b) => a.pr > b.pr ? a : b);
        let start = time;
        cur.rt--;
        time++;

        if (gantt.length && gantt[gantt.length - 1].pid === cur.pid) {
            gantt[gantt.length - 1].end = time;
        } else {
            gantt.push({ pid: cur.pid, start, end: time });
        }

        if (cur.rt === 0) {
            cur.ct = time;
            cur.tat = cur.ct - cur.at;
            cur.wt = cur.tat - cur.bt;
            done.push(cur);
        }
    }

    drawGantt(gantt, "ganttP");
    showResult(done, "resultP");
    showMetrics(done, "metricsP");
    updateLegend(procs);
}

function addProcess() {
    let table = document.querySelector("#inputTable tbody");
    let rowCount = table.rows.length + 1;

    let row = table.insertRow();
    row.innerHTML = `
        <td>P${rowCount}</td>
        <td><input type="number" value="0"></td>
        <td><input type="number" value="1"></td>
        <td><input type="number" value="1"></td>
        <td><button class="delete-btn" onclick="deleteRow(this)">Delete</button></td>
    `;
}

function deleteRow(btn) {
    let row = btn.parentElement.parentElement;
    row.remove();
}

function resetTable() {
    document.querySelectorAll("#inputTable tbody tr").forEach((row, idx) => {
        let cells = row.querySelectorAll("input");
        cells[0].value = idx;
        cells[1].value = 1;
        cells[2].value = 1;
    });

    document.getElementById("ganttNP").innerHTML = '<div class="no-data">Run Non-Preemptive to see results</div>';
    document.getElementById("ganttP").innerHTML = '<div class="no-data">Run Preemptive to see results</div>';
    document.getElementById("resultNP").querySelector("tbody").innerHTML = '<tr><td colspan="4" class="no-data">Run Non-Preemptive to see results</td></tr>';
    document.getElementById("resultP").querySelector("tbody").innerHTML = '<tr><td colspan="4" class="no-data">Run Preemptive to see results</td></tr>';
    document.getElementById("metricsNP").innerHTML = "";
    document.getElementById("metricsP").innerHTML = "";
}
