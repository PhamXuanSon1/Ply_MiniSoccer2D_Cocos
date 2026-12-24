import { _decorator, Component, Node, Sprite, SpriteFrame, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/** Nồi nước dùng: lặng cho tới startBoil(), sau đó nước sôi + khói (prefab SmokeFX trong nồi). Gốc node = giữa đáy nồi. */
@ccclass('PotView')
export class PotView extends Component {

    @property({ type: Node, tooltip: 'Lớp chứa item / nhân vật, nằm giữa nước và thành trước của nồi' })
    inside: Node | null = null;

    @property({ type: Node, tooltip: 'Giữa mặt nước' })
    mouth: Node | null = null;

    @property(Sprite)
    soup: Sprite | null = null;

    @property({ type: Sprite, tooltip: 'Nửa dưới mặt nước, che chân nhân vật' })
    soupFront: Sprite | null = null;

    @property({ type: SpriteFrame, tooltip: 'Mặt nước lặng, dùng khi nồi chưa sôi' })
    calmFrame: SpriteFrame | null = null;

    @property({ type: Node, tooltip: 'Khói bốc liên tục khi nồi sôi (SmokeFX)' })
    smoke: Node | null = null;

    @property([SpriteFrame])
    soupFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    soupFrontFrames: SpriteFrame[] = [];

    @property({ type: Node, tooltip: 'Lớp vẽ giọt nước và cụm khói, nằm trên cùng của nồi' })
    fxLayer: Node | null = null;

    @property(SpriteFrame)
    dropFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    puffFrame: SpriteFrame | null = null;

    @property({ min: 1, tooltip: 'Số frame nước sôi mỗi giây' })
    boilFps = 6;

    private boiling = false;
    private time = 0;
    private frame = -1;
    /** Còn bao lâu sôi mạnh. */
    private boost = 0;
    private readonly pool: Node[] = [];
    private readonly baseScale = new Vec3(1, 1, 1);

    onLoad() {
        if (this.smoke) this.smoke.active = false;
        if (this.soupFront) this.soupFront.node.active = false;
        if (this.soup && this.calmFrame) this.soup.spriteFrame = this.calmFrame;
    }

    /** Bắt đầu sôi và bốc khói. */
    startBoil() {
        this.boiling = true;
        if (this.smoke) this.smoke.active = true;
        if (this.soupFront) this.soupFront.node.active = true;
    }

    update(dt: number) {
        if (!this.boiling) return;
        this.boost = Math.max(0, this.boost - dt);
        this.time += dt * this.boilFps * (this.boost > 0 ? 2.5 : 1);
        const f = Math.floor(this.time);
        if (f === this.frame) return;
        this.frame = f;
        const pick = (frames: SpriteFrame[], i: number) => frames[i % frames.length];
        if (this.soup && this.soupFrames.length) this.soup.spriteFrame = pick(this.soupFrames, f);
        if (this.soupFront && this.soupFrontFrames.length) this.soupFront.spriteFrame = pick(this.soupFrontFrames, f);
    }

    /** KitchenLayout đặt scale gốc để hiệu ứng rung không làm lệch. */
    setBaseScale(s: number) {
        Tween.stopAllByTarget(this.node);
        this.baseScale.set(s, s, 1);
        this.node.setScale(this.baseScale);
    }

    /** Nước bắn + khói + nồi nảy. power 1 = thả item, 2 = nhân vật nhảy lên. */
    splash(power = 1) {
        this.boost = Math.max(this.boost, 0.5 * power);
        this.nudge();
        const drops = Math.round(10 * power);
        for (let i = 0; i < drops; i++) this.spawnDrop(power);
        for (let i = 0; i < 4 + power * 2; i++) this.spawnPuff(i * 0.04);
    }

    /** Nồi nảy nhẹ. */
    nudge() {
        const s = this.baseScale;
        Tween.stopAllByTarget(this.node);
        this.node.setScale(s);
        tween(this.node)
            .to(0.08, { scale: new Vec3(s.x * 1.05, s.y * 0.94, 1) })
            .to(0.1, { scale: new Vec3(s.x * 0.97, s.y * 1.04, 1) })
            .to(0.12, { scale: s.clone() })
            .start();
    }

    private rand(a: number, b: number) {
        return a + Math.random() * (b - a);
    }

    private spawnDrop(power: number) {
        const n = this.take(this.dropFrame);
        if (!n || !this.mouth) return;
        const o = this.mouth.position;
        const x0 = o.x + this.rand(-190, 190), y0 = o.y;
        const vx = (x0 - o.x) * 1.2 + this.rand(-160, 160);
        const vy = this.rand(520, 900) * (0.75 + power * 0.25);
        const size = this.rand(0.45, 1.1);
        const life = (2 * vy) / 2200 + 0.05;
        const p = { t: 0 };
        n.setScale(size, size, 1);
        n.setPosition(x0, y0);
        tween(p).to(life, { t: life }, {
            onUpdate: () => n.setPosition(x0 + vx * p.t, y0 + vy * p.t - 1100 * p.t * p.t),
        }).call(() => this.give(n)).start();
    }

    private spawnPuff(delay: number) {
        const n = this.take(this.puffFrame);
        if (!n || !this.mouth) return;
        const o = this.mouth.position;
        const op = n.getComponent(UIOpacity)!;
        op.opacity = 0;
        const x = o.x + this.rand(-230, 230), s = this.rand(1, 1.7);
        n.setPosition(x, o.y + 20);
        n.setScale(s * 0.5, s * 0.5, 1);
        tween(op).delay(delay).to(0.12, { opacity: 190 }).to(0.65, { opacity: 0 }).start();
        tween(n).delay(delay)
            .to(0.77, { position: new Vec3(x + this.rand(-60, 60), o.y + this.rand(200, 340), 0), scale: new Vec3(s * 1.5, s * 1.5, 1) }, { easing: 'quadOut' })
            .call(() => this.give(n))
            .start();
    }

    private take(frame: SpriteFrame | null): Node | null {
        if (!frame || !this.fxLayer) return null;
        let n = this.pool.pop();
        if (!n) {
            n = new Node('Fx');
            n.layer = this.fxLayer.layer;
            n.addComponent(UITransform);
            n.addComponent(Sprite);
            n.addComponent(UIOpacity);
            n.setParent(this.fxLayer);
        }
        n.getComponent(Sprite)!.spriteFrame = frame;
        n.getComponent(UIOpacity)!.opacity = 255;
        n.active = true;
        return n;
    }

    private give(n: Node) {
        n.active = false;
        this.pool.push(n);
    }
}
