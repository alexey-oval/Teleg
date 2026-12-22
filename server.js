const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }})
});

const db = new sqlite3.Database('./chat.db');
db.serialize(() => {
  db.run(CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT UNIQUE,
    name TEXT,
    username TEXT,
    stars INTEGER DEFAULT 0
  ));

  db.run(CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT,
    sender TEXT,
    text TEXT,
    time TEXT
  ));
});

app.post('/api/login', (req, res) => {
  const { phone, name, username } = req.body;
  if (!phone) return res.status(400).json({ error: 'Нужен номер' });

  db.get('SELECT * FROM users WHERE phone = ?', [phone], (err, row) => {
    if (row) return res.json(row);
    db.run(
      'INSERT INTO users (phone, name, username) VALUES (?, ?, ?)',
      [phone, name  'Пользователь', username  ('user_' + Date.now().toString().slice(-4))],
      function () {
        res.json({ id: this.lastID, phone, name: name || 'Пользователь', stars: 0 });
      }
    );
  });
});

app.get('/api/find', (req, res) => {
  const phone = req.query.phone || '';
  db.get('SELECT id, phone, name, username FROM users WHERE phone = ?', [phone], (err, row) => {
    if (!row) return res.status(404).json({ error: 'Не найден' });
    res.json(row);
  });
});

app.get('/api/messages/:room', (req, res) => {
  db.all(
    'SELECT * FROM messages WHERE room = ? ORDER BY id ASC LIMIT 200',
    [req.params.room],
    (err, rows) => {
      res.json(rows || []);
    }
  );
});

io.on('connection', (socket) => {
  socket.on('join', (room) => {
    socket.join(room);
  });

  socket.on('send_message', (data) => {
    const { room, sender, text } = data;
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    db.run(
      'INSERT INTO messages (room, sender, text, time) VALUES (?, ?, ?, ?)',
      [room, sender, text, time],
      function () {
        const msg = { id: this.lastID, room, sender, text, time };
        io.to(room).emit('new_message', msg);
      }
    );
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'telegram.html'));
});

const PORT = process.env.PORT//3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(Сервер запущен на http://localhost:${PORT});
});
