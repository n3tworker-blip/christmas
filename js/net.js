// The only file that knows about PeerJS. The host's browser is the game server;
// phones connect straight to it. To move to a hosted backend later, replace this file.

const PREFIX = 'holiday-movie-trivia-';
const PING_MS = 3000;
const TIMEOUT_MS = 12000;

/**
 * callbacks: onReady(), onMessage(clientId, message), onLeave(clientId), onProblem(text)
 */
export function createHost(room, { onReady, onMessage, onLeave, onProblem }) {
  const clients = new Map();
  let nextId = 1;
  let peer;

  function drop(id) {
    const client = clients.get(id);
    if (!client) return;
    clients.delete(id);
    client.conn.close();
    onLeave(id);
  }

  function open() {
    peer = new Peer(PREFIX + room);
    peer.on('open', () => onReady());
    peer.on('connection', (conn) => {
      const id = nextId++;
      clients.set(id, { conn, lastSeen: Date.now() });
      conn.on('data', (message) => {
        const client = clients.get(id);
        if (!client || !message || typeof message !== 'object') return;
        client.lastSeen = Date.now();
        if (message.type === 'ping') conn.send({ type: 'pong' });
        else onMessage(id, message);
      });
      conn.on('close', () => drop(id));
      conn.on('error', () => drop(id));
    });
    peer.on('disconnected', () => {
      // Existing phones stay connected; this lets new ones join again.
      setTimeout(() => {
        if (!peer.destroyed && peer.disconnected) peer.reconnect();
      }, 2000);
    });
    peer.on('error', (error) => {
      if (error.type === 'unavailable-id') {
        // Normal for a few seconds after the host refreshes the page.
        onProblem('Reopening the room…');
        peer.destroy();
        setTimeout(open, 3000);
      } else if (error.type === 'browser-incompatible') {
        onProblem('This browser cannot host the game. Try Chrome, Edge, or Safari.');
      } else {
        onProblem('Connection trouble. Retrying…');
        if (peer.destroyed) setTimeout(open, 3000);
      }
    });
  }

  setInterval(() => {
    const now = Date.now();
    for (const [id, client] of clients) {
      if (now - client.lastSeen > TIMEOUT_MS) drop(id);
    }
  }, PING_MS);

  open();
  return {
    send(id, message) {
      const client = clients.get(id);
      if (client && client.conn.open) client.conn.send(message);
    },
  };
}

/**
 * Keeps trying until stopped.
 * callbacks: onOpen(), onMessage(message), onLost(reason) where reason is 'no-room' or 'lost'
 */
export function createClient(room, { onOpen, onMessage, onLost }) {
  let peer = null;
  let conn = null;
  let stopped = false;
  let lastSeen = 0;
  let retry = null;

  function lost(reason) {
    if (stopped || retry) return;
    conn = null;
    if (peer) peer.destroy();
    onLost(reason);
    retry = setTimeout(connect, 2000);
  }

  function connect() {
    retry = null;
    lastSeen = Date.now();
    const thisPeer = new Peer();
    peer = thisPeer;
    const ifCurrent = (fn) => (...args) => { if (peer === thisPeer) fn(...args); };

    thisPeer.on('open', ifCurrent(() => {
      const thisConn = thisPeer.connect(PREFIX + room, { reliable: true });
      thisConn.on('open', ifCurrent(() => {
        conn = thisConn;
        lastSeen = Date.now();
        onOpen();
      }));
      thisConn.on('data', ifCurrent((message) => {
        lastSeen = Date.now();
        if (message && message.type !== 'pong') onMessage(message);
      }));
      thisConn.on('close', ifCurrent(() => lost('lost')));
      thisConn.on('error', ifCurrent(() => lost('lost')));
    }));
    thisPeer.on('error', ifCurrent((error) => {
      lost(error.type === 'peer-unavailable' ? 'no-room' : 'lost');
    }));
  }

  setInterval(() => {
    if (stopped || retry) return;
    if (Date.now() - lastSeen > TIMEOUT_MS) lost('lost');
    else if (conn && conn.open) conn.send({ type: 'ping' });
  }, PING_MS);

  connect();
  return {
    send(message) {
      if (!conn || !conn.open) return false;
      conn.send(message);
      return true;
    },
    stop() {
      stopped = true;
      clearTimeout(retry);
      if (peer) peer.destroy();
    },
  };
}
