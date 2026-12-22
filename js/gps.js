// 現在地。本物のGPSと、家やPCでためせる「おためし散歩」の2つ
import { move } from './geo.js';
export class Gps {
  constructor(onFix, onError) { this.onFix = onFix; this.onError = onError; this.id = null; }
  start() {
    if (!navigator.geolocation) { this.onError('nogps'); return; }
    this.stop();
    this.id = navigator.geolocation.watchPosition(
      (p) => this.onFix({ lon: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading, t: p.timestamp > 1e12 ? p.timestamp : Date.now() }),
      (e) => this.onError(e.code === 1 ? 'denied' : e.code === 2 ? 'unavailable' : 'timeout'),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  stop() { if (this.id != null) navigator.geolocation.clearWatch(this.id); this.id = null; }
}
export class Stroll {
  constructor(onFix, start) { this.onFix = onFix; this.pos = { ...start }; this.vec = { x: 0, y: 0 }; this.bearing = 0; this.last = 0; }
  start() { this.send(); this.timer = setInterval(() => this.step(), 100); }
  stop() { clearInterval(this.timer); }
  jump(pos) { this.pos = { lon: pos.lon, lat: pos.lat }; this.send(); }
  step() {
    const len = Math.min(1, Math.hypot(this.vec.x, this.vec.y)); if (len < 0.1) return;
    const deg = this.bearing + (Math.atan2(this.vec.x, this.vec.y) * 180) / Math.PI;
    this.pos = move(this.pos, deg, 4.2 * len * 0.1 * (this.fast ? 6 : 1));
    if (Date.now() - this.last > 500) this.send();
  }
  send() { this.last = Date.now(); this.onFix({ ...this.pos, acc: 5, t: Date.now(), demo: true }); }
}
