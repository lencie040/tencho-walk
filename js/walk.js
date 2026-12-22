// 歩いた距離の計算。GPSのふらつきと乗り物をのぞく（画面に依存しない）
import { distance } from './geo.js';
const WALK_MAX = 4.5;      // これより速いと乗り物とみなす (m/s)
const GAP_MAX = 2.3;       // 画面を閉じていた間は、ふつうに歩ける速さまで直線距離で足す
export class WalkMeter {
  constructor() { this.anchor = null; this.last = null; this.speed = 0; this.vehicle = false; }
  // fix: {lon, lat, acc, t}  戻り値: 今回足す歩行距離(m)
  push(fix) {
    if (!(fix.acc <= 45)) return 0;
    if (!this.anchor || fix.t <= this.anchor.t) { this.anchor = this.last = fix; return 0; }
    const dt = (fix.t - this.last.t) / 1000;
    if (dt > 0) {
      const v = distance(this.last, fix) / dt;
      this.speed = dt > 30 ? v : this.speed * 0.6 + v * 0.4;
      this.vehicle = this.speed > 7 || (this.vehicle && this.speed > 3.5);
    }
    this.last = fix;
    const d = distance(this.anchor, fix), sec = (fix.t - this.anchor.t) / 1000;
    if (d < Math.max(12, Math.min(fix.acc, this.anchor.acc) * 0.8)) return 0; // 立ち止まっているときのふらつき
    const v = d / sec, gap = sec > 90;
    this.anchor = fix;
    if (gap) return v <= GAP_MAX && sec < 3 * 3600 ? d : 0;
    return v <= WALK_MAX && !this.vehicle ? d : 0;
  }
}
