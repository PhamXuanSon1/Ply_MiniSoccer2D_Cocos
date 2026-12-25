import { _decorator, Component, Node, Tween, tween, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/** Một người kéo dây. Anchor (0.5, 0) ở chân. Hai node con đánh dấu hai nắm tay, TugRope ghim dây vào đó. */
@ccclass('TugPuller')
export class TugPuller extends Component {

    @property({ min: 0, tooltip: 'Mỗi nhịp giật lùi ra sau bao xa' })
    jerkDistance = 24;

    @property({ min: 0, tooltip: 'Mỗi nhịp giật ngả người bao nhiêu độ' })
    jerkTilt = 3.5;

    /** 1 = hướng lùi ra xa vạch giữa. Ronaldo -1, Messi 1. */
    private back = 1;
    private readonly home = new Vec3();
    private readonly base = new Vec3(1, 1, 1);
    private jerk = 0;
    private lean = 0;
    private dance = 0;
    private dancing = false;
    private time = Math.random() * 10;
    private posing = false;

    onLoad() {
        this.home.set(this.node.position);
        this.base.set(this.node.scale);
        this.back = Math.sign(this.home.x) || 1;
    }

    /** Giật một nhịp ra sau. */
    pull(strength = 1) {
        this.jerk = Math.min(1.4, this.jerk + 0.6 * strength);
    }

    setDancing(on: boolean) {
        this.dancing = on;
    }

    /** winning: -1..1, đang thắng thế thì ngả người ra sau nhiều hơn. */
    tick(dt: number, winning: number) {
        if (this.posing) return;
        this.time += dt;
        this.jerk *= Math.exp(-dt * 9);
        this.lean += (winning - this.lean) * (1 - Math.exp(-dt * 6));
        this.dance += ((this.dancing ? 1 : 0) - this.dance) * (1 - Math.exp(-dt * 8));

        const strain = Math.sin(this.time * 31) * 1.6 * (1 - this.dance);
        const beat = this.time * Math.PI * 2 * 1.9;
        const hop = Math.abs(Math.sin(beat / 2)) * 42 * this.dance;
        const sway = Math.sin(beat / 2) * 9 * this.dance;
        this.node.setPosition(this.home.x + this.back * this.jerk * this.jerkDistance + strain, this.home.y + hop);
        this.node.angle = -this.back * (this.lean * 3 + this.jerk * this.jerkTilt) + sway;
        const squash = Math.sin(beat) * 0.05 * this.dance;
        this.node.setScale(this.scaled(1 + squash + this.jerk * 0.05, 1 - squash - this.jerk * 0.06));
    }

    /** Ngã chúi về giữa, rơi xuống `to` (cùng cha). */
    fall(to: Vec3): Promise<void> {
        return this.leap(to, 0.42, 130, this.back * 75);
    }

    /** Nhảy tới `to` (cùng cha) rồi xong. */
    hop(to: Vec3): Promise<void> {
        return this.leap(to, 0.25, 60, 0);
    }

    private leap(to: Vec3, time: number, height: number, angle: number): Promise<void> {
        this.posing = true;
        Tween.stopAllByTarget(this.node);
        const from = this.node.position.clone(), startAngle = this.node.angle, s = { t: 0 };
        return new Promise(resolve => {
            tween(s).to(time, { t: 1 }, {
                easing: 'sineIn',
                onUpdate: () => {
                    const arc = 4 * height * s.t * (1 - s.t);
                    this.node.setPosition(from.x + (to.x - from.x) * s.t, from.y + (to.y - from.y) * s.t + arc);
                    this.node.angle = startAngle + (angle - startAngle) * s.t;
                },
            }).call(() => resolve()).start();
        });
    }

    /** Nhân với scale đã căn trong scene. */
    private scaled(x: number, y: number): Vec3 {
        return new Vec3(this.base.x * x, this.base.y * y, this.base.z);
    }
}
