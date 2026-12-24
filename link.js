// A tiny relay between the phone remote and the TV. Commands go through three free public message
// brokers at once, so one being down doesn't matter; repeats are dropped by id. Nothing personal is sent.
const TOPIC = 'press-play-m4t9/7c41e09ab2f3';
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

export function openLink(role, onMessage, onStatus = () => {}) {
  const custom = new URLSearchParams(location.search).get('broker');
  const [listen, talk] = role === 'tv' ? ['cmd', 'state'] : ['state', 'cmd'];
  const seen = new Set();
  const clients = (custom ? [custom] : BROKERS).map((url) => {
    const c = window.mqtt.connect(url, { reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 20, clean: true });
    c.on('connect', () => { c.subscribe(`${TOPIC}/${listen}`); status(); });
    c.on('close', status);
    c.on('error', () => {});
    c.on('message', (_, payload) => {
      let m;
      try { m = JSON.parse(payload.toString()); } catch { return; }
      if (!m || !m.id || seen.has(m.id)) return;
      seen.add(m.id);
      if (seen.size > 400) seen.delete(seen.values().next().value);
      onMessage(m);
    });
    return c;
  });
  function status() { onStatus(clients.filter((c) => c.connected).length); }
  return (m) => {
    const text = JSON.stringify({ ...m, id: Math.random().toString(36).slice(2) });
    clients.forEach((c) => { if (c.connected) c.publish(`${TOPIC}/${talk}`, text); });
  };
}
