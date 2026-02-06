import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const characters = [
  { name: "Turbo Toad", speed: 6, handling: 8, boost: 5 },
  { name: "Neon Peach", speed: 7, handling: 7, boost: 6 },
  { name: "Circuit Luigi", speed: 8, handling: 6, boost: 7 },
  { name: "Shadow Bow", speed: 9, handling: 5, boost: 8 },
];

const vehicles = [
  { name: "Drift Sprinter", speed: 7, handling: 8, boost: 6 },
  { name: "Thunder Buggy", speed: 8, handling: 6, boost: 7 },
  { name: "Comet Kart", speed: 6, handling: 9, boost: 5 },
  { name: "Nova Bike", speed: 7, handling: 7, boost: 8 },
];

const items = [
  "Plasma Pilz",
  "Orbit Schild",
  "Kometen Blitz",
  "Drift Nitro",
  "Doppel Turbo",
];

const builtInTracks = [
  {
    id: "aurora",
    name: "Aurora Speedway",
    description: "Schnelle Kurven mit leuchtenden Eiswänden und Boost-Tunnels.",
    tags: ["Schnell", "Nacht", "Boost"],
    tiles: generateDemoTrack(12, 10, "ice"),
  },
  {
    id: "sunset",
    name: "Sunset Boulevard",
    description: "Weite Straßen, warme Farben und riskante Drift-Sektionen.",
    tags: ["Urban", "Drift"],
    tiles: generateDemoTrack(12, 10, "asphalt"),
  },
  {
    id: "jungle",
    name: "Jungle Spiral",
    description: "Enge Tunnel, Sprungpads und versteckte Abkürzungen.",
    tags: ["Wild", "Jump"],
    tiles: generateDemoTrack(12, 10, "jungle"),
  },
];

const tilePalette = [
  { id: "road", name: "Straße", color: "#5662ff" },
  { id: "boost", name: "Boost", color: "#f79bff" },
  { id: "jump", name: "Sprung", color: "#fbd96b" },
  { id: "rough", name: "Schotter", color: "#9e7f63" },
  { id: "wall", name: "Barriere", color: "#4a527a" },
  { id: "pit", name: "Abgrund", color: "#141525" },
];

const elements = {
  characterSelect: document.getElementById("character-select"),
  vehicleSelect: document.getElementById("vehicle-select"),
  itemSelect: document.getElementById("item-select"),
  speedStat: document.getElementById("speed-stat"),
  handlingStat: document.getElementById("handling-stat"),
  boostStat: document.getElementById("boost-stat"),
  trackSelect: document.getElementById("track-select"),
  trackName: document.getElementById("track-name"),
  trackDesc: document.getElementById("track-desc"),
  trackTags: document.getElementById("track-tags"),
  cpuCount: document.getElementById("cpu-count"),
  cpuLabel: document.getElementById("cpu-label"),
  startRace: document.getElementById("start-race"),
  openBuilder: document.getElementById("open-builder"),
  closeBuilder: document.getElementById("close-builder"),
  builder: document.getElementById("builder"),
  toolGrid: document.getElementById("tool-grid"),
  saveTrack: document.getElementById("save-track"),
  resetTrack: document.getElementById("reset-track"),
  customTrackName: document.getElementById("custom-track-name"),
  customTrackDesc: document.getElementById("custom-track-desc"),
  modeSelect: document.getElementById("mode-select"),
  roomName: document.getElementById("room-name"),
  hostRoom: document.getElementById("host-room"),
  joinRoom: document.getElementById("join-room"),
  lanStatus: document.getElementById("lan-status"),
  lanLog: document.getElementById("lan-log"),
};

const trackCanvas = document.getElementById("track-canvas");
const builderCanvas = document.getElementById("builder-canvas");

const customTracksKey = "tcart.customTracks";
let customTracks = loadCustomTracks();
let activeTile = tilePalette[0].id;
let builderGrid = createEmptyGrid(12, 10, "pit");

const previewScene = createScene(trackCanvas);
const builderScene = createScene(builderCanvas, { showGrid: true });

const lanState = {
  socket: null,
  connected: false,
  role: "none",
};

initUI();
renderTrackOptions();
updateStats();
updateTrackPreview();
setupLAN();

function initUI() {
  characters.forEach((char) => addOption(elements.characterSelect, char.name));
  vehicles.forEach((vehicle) => addOption(elements.vehicleSelect, vehicle.name));
  items.forEach((item) => addOption(elements.itemSelect, item));

  elements.characterSelect.addEventListener("change", updateStats);
  elements.vehicleSelect.addEventListener("change", updateStats);
  elements.trackSelect.addEventListener("change", updateTrackPreview);

  elements.cpuCount.addEventListener("input", () => {
    elements.cpuLabel.textContent = `${elements.cpuCount.value} COM`;
  });

  elements.startRace.addEventListener("click", () => {
    logLan(`Starte Rennen auf ${elements.trackSelect.value} mit ${elements.cpuCount.value} COM.`);
  });

  elements.openBuilder.addEventListener("click", () => {
    elements.builder.classList.add("open");
    builderScene.render();
  });

  elements.closeBuilder.addEventListener("click", () => {
    elements.builder.classList.remove("open");
  });

  tilePalette.forEach((tile) => {
    const button = document.createElement("button");
    button.className = "tool";
    button.textContent = tile.name;
    button.style.background = tile.color;
    if (tile.id === activeTile) {
      button.classList.add("active");
    }
    button.addEventListener("click", () => {
      activeTile = tile.id;
      document.querySelectorAll(".tool").forEach((tool) => tool.classList.remove("active"));
      button.classList.add("active");
    });
    elements.toolGrid.appendChild(button);
  });

  builderCanvas.addEventListener("pointerdown", (event) => {
    paintTile(event, true);
  });
  builderCanvas.addEventListener("pointermove", (event) => {
    if (event.buttons === 1) {
      paintTile(event, false);
    }
  });

  elements.saveTrack.addEventListener("click", saveCustomTrack);
  elements.resetTrack.addEventListener("click", () => {
    builderGrid = createEmptyGrid(12, 10, "pit");
    builderScene.setGrid(builderGrid);
  });

  window.addEventListener("resize", () => {
    previewScene.resize();
    builderScene.resize();
  });

  builderScene.setGrid(builderGrid);
}

function updateStats() {
  const char = characters[elements.characterSelect.selectedIndex];
  const vehicle = vehicles[elements.vehicleSelect.selectedIndex];
  const speed = Math.round((char.speed + vehicle.speed) / 2);
  const handling = Math.round((char.handling + vehicle.handling) / 2);
  const boost = Math.round((char.boost + vehicle.boost) / 2);

  elements.speedStat.textContent = speed;
  elements.handlingStat.textContent = handling;
  elements.boostStat.textContent = boost;
}

function renderTrackOptions() {
  const tracks = [...builtInTracks, ...customTracks];
  elements.trackSelect.innerHTML = "";
  tracks.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.name;
    elements.trackSelect.appendChild(option);
  });
}

function updateTrackPreview() {
  const tracks = [...builtInTracks, ...customTracks];
  const current = tracks.find((track) => track.id === elements.trackSelect.value) || tracks[0];
  if (!current) {
    return;
  }
  elements.trackName.textContent = current.name;
  elements.trackDesc.textContent = current.description;
  elements.trackTags.innerHTML = "";
  current.tags.forEach((tag) => {
    const pill = document.createElement("span");
    pill.textContent = tag;
    elements.trackTags.appendChild(pill);
  });
  previewScene.setGrid(current.tiles);
}

function saveCustomTrack() {
  const name = elements.customTrackName.value.trim() || "Custom Track";
  const description = elements.customTrackDesc.value.trim() || "Eine handgebaute Strecke.";
  const id = `custom-${Date.now()}`;
  const newTrack = {
    id,
    name,
    description,
    tags: ["Custom", "LAN"],
    tiles: builderGrid.map((row) => [...row]),
  };
  customTracks = [...customTracks, newTrack];
  localStorage.setItem(customTracksKey, JSON.stringify(customTracks));
  renderTrackOptions();
  elements.trackSelect.value = id;
  updateTrackPreview();
  logLan(`Custom Strecke gespeichert: ${name}`);
}

function paintTile(event, reset) {
  const rect = builderCanvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * builderGrid[0].length);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * builderGrid.length);
  if (builderGrid[y] && builderGrid[y][x]) {
    builderGrid[y][x] = activeTile;
    builderScene.setGrid(builderGrid);
    if (reset) {
      builderCanvas.setPointerCapture(event.pointerId);
    }
  }
}

function setupLAN() {
  try {
    const socket = new WebSocket("ws://localhost:3000");
    lanState.socket = socket;

    socket.addEventListener("open", () => {
      lanState.connected = true;
      elements.lanStatus.textContent = "LAN bereit";
      elements.lanStatus.style.background = "#21465b";
      logLan("LAN-Server verbunden.");
    });

    socket.addEventListener("message", (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type === "log") {
        logLan(payload.message);
      }
    });

    socket.addEventListener("close", () => {
      elements.lanStatus.textContent = "LAN offline";
      elements.lanStatus.style.background = "#5b2d2d";
      logLan("LAN-Server getrennt.");
    });
  } catch (error) {
    elements.lanStatus.textContent = "LAN offline";
    elements.lanStatus.style.background = "#5b2d2d";
    logLan("LAN-Server nicht erreichbar.");
  }

  elements.hostRoom.addEventListener("click", () => {
    sendLan({ type: "host", room: elements.roomName.value || "T-Cart Room" });
  });

  elements.joinRoom.addEventListener("click", () => {
    sendLan({ type: "join", room: elements.roomName.value || "T-Cart Room" });
  });
}

function sendLan(payload) {
  if (!lanState.socket || lanState.socket.readyState !== WebSocket.OPEN) {
    logLan("LAN ist nicht verbunden.");
    return;
  }
  lanState.socket.send(JSON.stringify(payload));
}

function logLan(message) {
  const item = document.createElement("li");
  item.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  elements.lanLog.prepend(item);
}

function addOption(select, label) {
  const option = document.createElement("option");
  option.value = label;
  option.textContent = label;
  select.appendChild(option);
}

function loadCustomTracks() {
  const saved = localStorage.getItem(customTracksKey);
  if (!saved) {
    return [];
  }
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function generateDemoTrack(width, height, variant) {
  const grid = createEmptyGrid(height, width, "pit");
  for (let y = 2; y < height - 2; y += 1) {
    for (let x = 2; x < width - 2; x += 1) {
      grid[y][x] = "road";
    }
  }
  grid[4][2] = "boost";
  grid[4][3] = "boost";
  grid[6][width - 3] = "jump";
  if (variant === "ice") {
    grid[2][4] = "rough";
  }
  if (variant === "jungle") {
    grid[7][5] = "rough";
    grid[3][7] = "boost";
  }
  return grid;
}

function createEmptyGrid(rows, columns, fill) {
  return Array.from({ length: rows }, () => Array.from({ length: columns }, () => fill));
}

function createScene(canvas, { showGrid } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b0f22");

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(8, 10, 14);
  camera.lookAt(0, 0, 0);

  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(10, 12, 8);
  scene.add(ambient, dir);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: "#10152f" })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.6;
  scene.add(floor);

  const gridHelper = new THREE.GridHelper(20, 20, "#2b315b", "#1c2244");
  if (showGrid) {
    scene.add(gridHelper);
  }

  const tileGroup = new THREE.Group();
  scene.add(tileGroup);

  const kart = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: "#f5a623" })
  );
  kart.position.set(-3, 0.2, 2);
  scene.add(kart);

  const results = {
    setGrid(grid) {
      tileGroup.clear();
      const rows = grid.length;
      const cols = grid[0]?.length || 0;
      const offsetX = (cols / 2) * -1;
      const offsetZ = (rows / 2) * -1;
      grid.forEach((row, y) => {
        row.forEach((tile, x) => {
          const palette = tilePalette.find((item) => item.id === tile);
          const color = palette?.color || "#2b315b";
          const height = tile === "wall" ? 0.6 : 0.1;
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, height, 0.9),
            new THREE.MeshStandardMaterial({ color })
          );
          mesh.position.set(offsetX + x, height / 2 - 0.5, offsetZ + y);
          tileGroup.add(mesh);
        });
      });
      results.render();
    },
    resize() {
      const { width, height } = canvas.getBoundingClientRect();
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      results.render();
    },
    render() {
      renderer.render(scene, camera);
    },
  };

  results.resize();

  return results;
}
