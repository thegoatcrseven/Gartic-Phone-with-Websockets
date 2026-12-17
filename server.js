const express = require('express')
const http = require('http')
const { WebSocketServer, WebSocket } = require('ws')

const app = express()
app.use(express.static('public'))

const server = http.createServer(app)
const wss = new WebSocketServer({ server })

wss.on('connection', (socket) => {
  console.log('Un navigateur est connecté')

  socket.on('message', (message) => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message.toString())
      }
    }
  })

  socket.on('close', () => {
    console.log('Un navigateur s’est déconnecté')
  })
})

server.listen(3000, () => {
  console.log('Ouvre http://localhost:3000')
})
