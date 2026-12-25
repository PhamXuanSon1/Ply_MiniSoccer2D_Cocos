/**
 * Lực kéo co, không phụ thuộc engine. Nhịp giống GOAT Race (ver 33): xu hướng theo thời gian
 * + nhiễu ngẫu nhiên + cú hích, tới đoạn cuối mới thả cho phân thắng bại.
 *
 * `pos`: -1 (user ngã) .. 0 (vạch giữa) .. 1 (đối thủ ngã).
 */
export interface TugConfig {
    /** Số tap / giây được tính là kéo hết sức. */
    fullTapRate: number;
    /** Nửa đầu: user nhỉnh hơn sẵn bao nhiêu. */
    earlyLead: number;
    /** Giây đối thủ bắt đầu dồn lực. */
    lateStart: number;
    /** Nửa cuối: đối thủ lấn bao nhiêu. */
    lateLag: number;
    /** Nửa cuối: dây giật qua lại quanh vạch giữa mạnh cỡ nào. */
    swing: number;
    swingPeriod: number;
    /** Giây bắt đầu phân thắng bại. */
    decideStart: number;
    /** Phần sức (0..1 của fullTapRate) phải giữ được ở đoạn cuối để thắng. */
    winEffort: number;
}

export const DEFAULT_TUG: TugConfig = {
    fullTapRate: 7,
    earlyLead: 0.16,
    lateStart: 9,
    lateLag: 0.14,
    swing: 0.32,
    swingPeriod: 1.7,
    decideStart: 15,
    winEffort: 0.45,
};

const TAP_WINDOW = 0.6;
const SMOOTH_TIME = 0.28;
const TAP_KICK = 0.12;
/** Chưa tới đoạn cuối thì không bên nào ngã được. */
const HOLD_LIMIT = 0.72;
const DECIDE_SPEED = 0.55;
/** Ngưỡng thắng hạ dần để trận không giằng co mãi. */
const EFFORT_EASE = 0.03;
const DECIDE_MAX = 8;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};

export class TugSim {
    pos = 0;
    vel = 0;
    clock = 0;

    private rate = 0;
    private wander = 0;
    private wanderTarget = 0;
    private wanderTimer = 0;
    private boost = 0;
    private boostAmount = 0;
    private boostTime = 0;
    private luck = 0;
    private drift = 0;

    constructor(private readonly cfg: TugConfig = DEFAULT_TUG, private readonly random: () => number = Math.random) {}

    /** Sức kéo hiện tại của user, 0..1. */
    get effort() {
        return clamp(this.rate / this.cfg.fullTapRate, 0, 1);
    }

    get deciding() {
        return this.clock >= this.cfg.decideStart;
    }

    /** 1 = user thắng, -1 = user thua, 0 = chưa xong. */
    get result(): -1 | 0 | 1 {
        return this.pos >= 1 ? 1 : this.pos <= -1 ? -1 : 0;
    }

    tap() {
        this.rate += 1 / TAP_WINDOW;
        this.vel += TAP_KICK;
    }

    /** Thẻ trợ giúp: lệch thêm `amount` trong `seconds` giây, và đổi ngưỡng thắng cuối trận một chút (`luck`). */
    applyBoost(amount: number, seconds: number, luck: number) {
        this.boostAmount = amount;
        this.boostTime = seconds;
        this.luck += luck;
    }

    step(dt: number) {
        const c = this.cfg;
        this.clock += dt;
        this.rate *= Math.exp(-dt / TAP_WINDOW);
        this.boostTime -= dt;
        const boostTarget = this.boostTime > 0 ? this.boostAmount : 0;
        this.boost += (boostTarget - this.boost) * (1 - Math.exp(-dt * 4));
        this.stepWander(dt);

        const t = this.clock, u = this.effort;
        const early = c.earlyLead + (u - 0.4) * 0.6;
        const w = 2 * Math.PI / c.swingPeriod;
        const swing = c.swing * (Math.sin(t * w) + 0.35 * Math.sin(t * w * 2.3));
        const late = -c.lateLag + (u - 0.5) * 0.5 + swing;
        let target = early + (late - early) * smoothstep(c.lateStart, c.lateStart + 1.5, t) + this.boost + this.wander;

        if (this.deciding) {
            const over = t - c.decideStart;
            const need = c.winEffort - this.luck - EFFORT_EASE * over;
            const push = over > DECIDE_MAX ? Math.sign(u - need) || 1 : clamp((u - need) * 3, -1, 1);
            this.drift += push * DECIDE_SPEED * dt;
            target = clamp(target + this.drift, -1.3, 1.3);
        } else {
            target = clamp(target, -HOLD_LIMIT, HOLD_LIMIT);
        }
        this.follow(target, dt);
        if (!this.deciding) this.pos = clamp(this.pos, -0.85, 0.85);
    }

    private stepWander(dt: number) {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
            this.wanderTarget = (this.random() * 2 - 1) * 0.1;
            this.wanderTimer = 0.5 + this.random() * 0.6;
        }
        this.wander += (this.wanderTarget - this.wander) * (1 - Math.exp(-dt * 2));
    }

    /** SmoothDamp về target. */
    private follow(target: number, dt: number) {
        const omega = 2 / SMOOTH_TIME, x = omega * dt;
        const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
        const change = this.pos - target;
        const temp = (this.vel + omega * change) * dt;
        this.vel = (this.vel - omega * temp) * exp;
        this.pos = target + (change + temp) * exp;
    }
}
