import { _decorator, Color, Component, Node, Sprite, SpriteFrame, tween, UIOpacity, UITransform, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/**
 * Va chạm giữa hai găng.
 *  - Lúc giằng co: khối nổ rung nhẹ, quầng sáng thở, hạt lửa bay lên.
 *  - Mỗi cú đấm: khối nổ phồng lên, vòng sóng bung ra, vệt lửa màu của bên đấm văng về phía bên kia.
 */
@ccclass('TugSpark')
export class TugSpark extends Component {

    @property({ type: Sprite, tooltip: 'Khối nổ' })
    core: Sprite | null = null;

    @property({ type: Node, tooltip: 'Quầng sáng, đặt sau hai găng' })
    glow: Node | null = null;

    @property({ type: [SpriteFrame], tooltip: 'Các dáng khối nổ, đổi ngẫu nhiên' })
    frames: SpriteFrame[] = [];

    @property(SpriteFrame)
    ringFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    streakFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    dotFrame: SpriteFrame | null = null;

    @property({ tooltip: 'Vệt lửa khi Ronaldo đấm' })
    redColor = new Color(255, 150, 40);

    @property({ tooltip: 'Vệt lửa khi Messi đấm' })
    blueColor = new Color(120, 235, 255);

    @property({ min: 0.02, tooltip: 'Mỗi dáng khối nổ hiện bao lâu (giây)' })
    frameTime = 0.07;

    @property({ range: [0.2, 1.5, 0.05], slide: true, tooltip: 'Cỡ khối nổ lúc giằng co' })
    idleScale = 0.62;

    @property({ range: [0, 1.5, 0.05], slide: true, tooltip: 'Mỗi cú đấm phồng thêm bao nhiêu' })
    hitScale = 0.5;

    @property({ min: 0, step: 1, tooltip: 'Số vệt lửa mỗi cú đấm' })
    streaks = 4;

    private time = 0;
    private frame = 0;
    private frameTimer = 0;
    private emberTimer = 0;
    private ringTimer = 0;
    /** 0..1, độ mạnh còn lại của cú đấm gần nhất. */
    private power = 0;
    private readonly coreBase = new Vec3(1, 1, 1);
    private readonly glowBase = new Vec3(1, 1, 1);
    private glowOpacity: UIOpacity | null = null;

    onLoad() {
        this.coreBase.set(this.core!.node.scale);
        this.glowBase.set(this.glow!.scale);
        this.glowOpacity = this.glow!.getComponent(UIOpacity) ?? this.glow!.addComponent(UIOpacity);
    }

    /** red = Ronaldo (găng bên trái) vừa đấm. */
    hit(red: boolean) {
        this.power = 1;
        this.nextFrame();
        if (this.ringTimer <= 0) {
            this.ringTimer = 0.14;
            this.ring();
        }
        const dir = red ? 1 : -1, color = red ? this.redColor : this.blueColor;
        for (let i = 0; i < this.streaks; i++) this.streak(dir, color);
    }

    update(dt: number) {
        this.time += dt;
        this.power *= Math.exp(-dt * 9);
        this.ringTimer -= dt;
        this.frameTimer -= dt;
        if (this.frameTimer <= 0) this.nextFrame();
        this.emberTimer -= dt;
        if (this.emberTimer <= 0) {
            this.emberTimer = 0.16 + Math.random() * 0.16;
            this.ember();
        }

        const breathe = Math.sin(this.time * 9) * 0.03;
        const s = this.idleScale + breathe + this.hitScale * this.power;
        this.core!.node.setScale(this.coreBase.x * s, this.coreBase.y * s, 1);
        const g = 0.85 + breathe * 2 + this.power * 0.35;
        this.glow!.setScale(this.glowBase.x * g, this.glowBase.y * g, 1);
        this.glowOpacity!.opacity = 150 + 105 * this.power;
    }

    private nextFrame() {
        this.frameTimer = this.frameTime;
        // Không lặp lại dáng vừa hiện
        this.frame = (this.frame + 1 + Math.floor(Math.random() * (this.frames.length - 1))) % this.frames.length;
        this.core!.spriteFrame = this.frames[this.frame];
        this.core!.node.angle = (Math.random() - 0.5) * 14;
    }

    // ------------------------------------------------------------ hạt

    private ring() {
        const n = this.spawn(this.ringFrame, Color.WHITE, 200, 200, 0);
        this.animate(n, 0.26, t => {
            const k = 0.25 + 0.75 * (1 - (1 - t) * (1 - t));
            n.setScale(k * 0.85, k, 1);
            return 230 * (1 - t);
        });
    }

    private streak(dir: number, color: Color) {
        const angle = (Math.random() - 0.5) * 150, rad = angle * Math.PI / 180;
        const dx = Math.cos(rad) * dir, dy = Math.sin(rad);
        const from = 22 + Math.random() * 14, reach = 75 + Math.random() * 65;
        const length = 52 + Math.random() * 34;
        const n = this.spawn(this.streakFrame, color, length, length * 0.24, this.node.children.length);
        n.angle = Math.atan2(dy, dx) * 180 / Math.PI;
        this.animate(n, 0.22 + Math.random() * 0.12, t => {
            const d = from + reach * (1 - (1 - t) * (1 - t));
            n.setPosition(dx * d, dy * d);
            n.setScale(1 - t * 0.75, 1 - t * 0.4, 1);
            return 255 * Math.min(1, (1 - t) * 2);
        });
    }

    private ember() {
        const size = 8 + Math.random() * 9;
        const n = this.spawn(this.dotFrame, new Color(255, 190 + Math.random() * 50, 60), size, size, 0);
        const x = (Math.random() - 0.5) * 40, drift = (Math.random() - 0.5) * 60, rise = 70 + Math.random() * 60;
        this.animate(n, 0.55 + Math.random() * 0.3, t => {
            n.setPosition(x + drift * t + Math.sin(t * 9) * 5, 20 + rise * t);
            n.setScale(1 - t * 0.6, 1 - t * 0.6, 1);
            return 255 * (1 - t * t);
        });
    }

    private spawn(frame: SpriteFrame | null, color: Color, w: number, h: number, index: number): Node {
        const n = new Node('Fx');
        n.layer = this.node.layer;
        n.setParent(this.node);
        n.setSiblingIndex(index);
        const ut = n.addComponent(UITransform);
        const sprite = n.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = frame;
        sprite.color = color;
        ut.setContentSize(w, h);
        return n;
    }

    /** Chạy step(0..1) rồi huỷ node. step trả về độ đậm 0..255. */
    private animate(n: Node, life: number, step: (t: number) => number) {
        const op = n.addComponent(UIOpacity), s = { t: 0 };
        const apply = () => { if (n.isValid) op.opacity = step(s.t); };
        apply();
        tween(s).to(life, { t: 1 }, { onUpdate: apply }).call(() => { if (n.isValid) n.destroy(); }).start();
    }
}
