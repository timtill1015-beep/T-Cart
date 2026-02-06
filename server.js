import { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 3000 });
const rooms = new Map();

function broadcast(room, message) {
  const clients = rooms.get(room) || new Set();
  clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(message));
    }
  });
}

wss.on("connection", (socket) => {
  socket.on("message", (data) => {
    const payload = JSON.parse(data.toString());
    const room = payload.room || "T-Cart Room";

    if (!rooms.has(room)) {
      rooms.set(room, new Set());
    }
    rooms.get(room).add(socket);

    if (payload.type === "host") {
      broadcast(room, { type: "log", message: `Host aktiv in ${room}.` });
    }
    if (payload.type === "join") {
      broadcast(room, { type: "log", message: `Spieler beigetreten: ${room}.` });
    }
  });

  socket.on("close", () => {
    rooms.forEach((clients) => clients.delete(socket));
  });
});

console.log("T-Cart LAN Server läuft auf ws://localhost:3000");
