// assets/script.js

let records = []; // loaded CSV rows
let map, markersLayer, speciesChart;

document.addEventListener("DOMContentLoaded", () => {
  initMap();
  loadCSV();
  setupHandlers();
});

function initMap() {
  // Kerala center
  map = L.map('map').setView([9.85, 76.27], 8);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom: 18, attribution: '© OpenStreetMap'
  }).addTo(map);
  markersLayer = L.layerGroup().addTo(map);
}

function loadCSV() {
  Papa.parse('data/marine_data.csv', {
    download: true,
    header: true,
    dynamicTyping: true,
    complete: function(results){
      records = results.data.filter(r => r && r.scientificName); // clean
      populateTable();
      populateMap();
      renderChart();
    },
    error: function(err){ console.error(err); alert("CSV load error"); }
  });
}

function populateMap() {
  markersLayer.clearLayers();
  records.forEach(r => {
    if (r.latitude && r.longitude) {
      const popup = `<strong>${r.commonName}</strong><br>${r.scientificName}<br>Count: ${r.count}<br>Threat: ${r.threatLevel}`;
      L.circleMarker([r.latitude, r.longitude], {radius:6, color: '#1f77b4'}).bindPopup(popup).addTo(markersLayer);
    }
  });
}

function populateTable() {
  const tbody = document.querySelector("#speciesTable tbody");
  tbody.innerHTML = "";
  records.forEach(r => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.scientificName}</td>
      <td>${r.commonName}</td>
      <td>${r.latitude}</td><td>${r.longitude}</td>
      <td>${r.count}</td><td>${r.threatLevel}</td><td>${r.year}</td>`;
    tbody.appendChild(tr);
  });
}

function renderChart() {
  // group counts by commonName
  const counts = {};
  records.forEach(r => {
    const name = r.commonName || r.scientificName;
    counts[name] = (counts[name] || 0) + (Number(r.count) || 0);
  });
  const labels = Object.keys(counts);
  const data = Object.values(counts);
  const ctx = document.getElementById('speciesChart');
  if (speciesChart) speciesChart.destroy();
  speciesChart = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Total count', data }] },
    options: { responsive: true, plugins: { legend: { display: false } } }
  });
}

function setupHandlers() {
  // Catch predictor
  document.getElementById("checkCatch").addEventListener("click", () => {
    const proposed = Number(document.getElementById("catchInput").value) || 0;
    // using a simple total fishing limit from CSV (sum of fishingLimit)
    const totalLimit = records.reduce((s,r) => s + (Number(r.fishingLimit) || 0), 0);
    const msgEl = document.getElementById("catchResult");
    if (proposed <= totalLimit) {
      msgEl.innerHTML = `<div class="alert alert-success">✅ Safe. Proposed catch is within demo sustainable limit (${totalLimit} kg).</div>`;
    } else {
      msgEl.innerHTML = `<div class="alert alert-warning">⚠️ Risk: Proposed catch exceeds demo sustainable limit (${totalLimit} kg). Consider reducing catch.</div>`;
    }
  });

  // Image upload (fake-match)
  document.getElementById("imageUpload").addEventListener("change", ev => {
    const file = ev.target.files[0];
    const out = document.getElementById("imageResult");
    out.innerHTML = "";
    if (!file) return;
    const name = file.name.toLowerCase();
    // simple keyword matching
    const match = records.find(r => name.includes(r.commonName?.toLowerCase().split('_')[0]) || name.includes(r.scientificName?.toLowerCase().split('_')[0]));
    if (match) {
      out.innerHTML = `<div class="p-2 border"><strong>Match found:</strong><br>${match.commonName} (${match.scientificName})<br>Count: ${match.count} | Threat: ${match.threatLevel}</div>`;
    } else {
      out.innerHTML = `<div class="p-2 border">No direct match found in demo data. Try naming file like "tuna.jpg" or use AI Query.</div>`;
    }
  });

  // Fake AI query
  document.getElementById("aiAsk").addEventListener("click", () => {
    const q = document.getElementById("aiInput").value.trim().toLowerCase();
    const out = document.getElementById("aiAnswer");
    if (!q) { out.innerText = "Type a question about Kerala species (e.g. 'most common species in Kerala')"; return; }
    // Simple rules
    if (q.includes("most common") || q.includes("common") || q.includes("which species")) {
      // top 3 by count
      const top = Object.entries(records.reduce((acc,r)=>{ const k=r.commonName||r.scientificName; acc[k]=(acc[k]||0)+(Number(r.count)||0); return acc; },{}))
        .sort((a,b)=>b[1]-a[1]).slice(0,3);
      out.innerHTML = `<strong>Top species (demo):</strong><br>${top.map(t=>`${t[0]} — ${t[1]}`).join('<br>')}`;
      return;
    }
    if (q.includes("threat") || q.includes("endanger")) {
      const critical = records.filter(r=> (r.threatLevel||'').toLowerCase().includes('critical'));
      if (critical.length) {
        out.innerHTML = `<strong>Critical species (demo):</strong><br>${critical.map(c=>c.commonName+' ('+c.scientificName+')').join('<br>')}`;
      } else out.innerText = "No critical species in demo sample.";
      return;
    }
    // fallback summary
    out.innerHTML = `Demo summary: Kerala demo dataset has ${records.length} records across ${[...new Set(records.map(r=>r.commonName))].length} species. Use queries like 'most common' or 'threat'.`;
  });
}
