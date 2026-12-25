import { _decorator, CCObject, Component, Node, Rect, Size, Sprite, SpriteFrame, UITransform, Vec2, Vec3 } from 'cc';
import { EDITOR_NOT_IN_PREVIEW } from 'cc/env';
import { TugSide } from './TugTypes';
const { ccclass, property, executeInEditMode, requireComponent } = _decorator;

const SUB_STEP = 1 / 120;
const ITERATIONS = 14;
/** Mỗi bước nhỏ, dây căng thu lại bấy nhiêu phần độ lệch so với đường thẳng. */
const TENSION = 0.1;
/** Mỗi khúc ảnh lấn sang khúc bên cạnh bấy nhiêu phần, để chỗ cong không hở. */
const OVERLAP = 0.14;

/**
 * Dây mềm liền một sợi (Verlet): nhiều mắt nối nhau, ghim ở 4 nắm tay, vật nặng treo ở giữa.
 * Hai người luôn kéo căng nên dây thẳng, chỉ rung nhẹ mỗi lần bị giật; buông tay thì rơi mềm xuống.
 * Đặt sau hai nhân vật để nắm tay che chỗ cầm. Toạ độ tính trong node này.
 */
@ccclass('TugRope')
@requireComponent(UITransform)
@executeInEditMode(true)
export class TugRope extends Component {

    @property({ type: [Node], tooltip: 'Từ trái sang phải: tay sau Ronaldo, tay trước Ronaldo, tay trước Messi, tay sau Messi' })
    pins: Node[] = [];

    @property({ type: SpriteFrame, tooltip: 'Ảnh cả sợi dây nằm ngang' })
    frame: SpriteFrame | null = null;

    @property({ min: 1 })
    thickness = 24;

    @property({ min: 8, max: 60, step: 1, tooltip: 'Số mắt dây: nhiều thì mềm và mịn hơn' })
    segments = 30;

    @property({ min: 0.9, max: 1.2, step: 0.001, tooltip: 'Độ dài dây so với khoảng cách hai người. Từ 1 trở xuống: căng thẳng (càng nhỏ càng căng). Lớn hơn 1: võng xuống' })
    slack = 0.97;

    @property({ min: 0, tooltip: 'Trọng lực khi dây đã buông tay. Lúc đang căng thì không làm võng dây' })
    gravity = 1500;

    @property({ min: 0, tooltip: 'Mỗi lần bị giật dây rung mạnh cỡ nào. 0 = luôn thẳng tuyệt đối' })
    vibration = 1;

    @property({ min: 0.1, tooltip: 'Dây co giãn về độ dài mới nhanh cỡ nào: nhỏ thì đàn hồi lâu hơn' })
    recover = 5;

    @property({ min: 1, tooltip: 'Vật treo ở giữa nặng gấp mấy lần một mắt dây' })
    load = 5;

    private x: number[] = [];
    private y: number[] = [];
    private lastX: number[] = [];
    private lastY: number[] = [];
    private slices: { node: Node; ut: UITransform }[] = [];
    private readonly hands = [new Vec3(), new Vec3(), new Vec3(), new Vec3()];
    /** Mắt dây nằm trong tay trước của mỗi người. */
    private left = 1;
    private right = 1;
    /** Độ dài lúc nghỉ của đoạn giữa hai người. */
    private rest = 0;
    private time = 0;
    private freeLeft = false;
    private freeRight = false;
    private editorKey = '';

    onEnable() {
        this.settle();
    }

    onDestroy() {
        for (const s of this.slices) if (s.node.isValid) s.node.destroy();
        this.slices = [];
    }

    update() {
        if (!EDITOR_NOT_IN_PREVIEW || this.pins.length < 4) return;
        const key = [this.thickness, this.segments, this.slack, ...this.pins.map(n => `${n?.worldPosition.x},${n?.worldPosition.y}`)].join();
        if (key === this.editorKey) return;
        this.editorKey = key;
        this.settle();
    }

    /** Đặt dây về dáng võng đứng yên giữa hai người. */
    settle() {
        if (!this.frame || this.pins.length < 4 || this.pins.some(n => !n)) return;
        this.readHands();
        const h = this.hands, count = this.segments;
        const inner = Vec3.distance(h[0], h[1]), span = Vec3.distance(h[1], h[2]), outer = Vec3.distance(h[2], h[3]), total = inner + span + outer;
        this.left = Math.max(1, Math.round(count * inner / total));
        this.right = count - Math.max(1, Math.round(count * outer / total));
        this.rest = span * this.slack;
        const sag = span * Math.sqrt(Math.max(0, this.slack - 1) * 3 / 8);
        for (let i = 0; i <= count; i++) {
            const [a, b, from, to] = i <= this.left ? [h[0], h[1], 0, this.left] : i <= this.right ? [h[1], h[2], this.left, this.right] : [h[2], h[3], this.right, count];
            const t = (i - from) / (to - from), drop = a === h[1] ? sag * 4 * t * (1 - t) : 0;
            this.x[i] = this.lastX[i] = a.x + (b.x - a.x) * t;
            this.y[i] = this.lastY[i] = a.y + (b.y - a.y) * t - drop;
        }
        this.freeLeft = this.freeRight = false;
        this.render();
    }

    step(dt: number) {
        if (!this.x.length) this.settle();
        const [, { x: ax, y: ay }, { x: bx, y: by }] = this.hands;
        this.readHands();
        if (this.taut) this.carry(this.hands[1].x - ax, this.hands[1].y - ay, this.hands[2].x - bx, this.hands[2].y - by);
        const span = Vec3.distance(this.hands[1], this.hands[2]);
        if (!this.freeLeft && !this.freeRight) {
            this.rest += (span * this.slack - this.rest) * (1 - Math.exp(-dt * this.recover));
            // Căng dây thì không lúc nào dài hơn khoảng cách hai tay, kể cả khi hai người vừa xích lại gần
            this.rest = Math.min(span * Math.max(1, this.slack), Math.max(span * 0.9, this.rest));
        }
        this.time = Math.min(this.time + dt, 0.05);
        for (; this.time >= SUB_STEP; this.time -= SUB_STEP) this.simulate();
        this.render();
    }

    /** Đang bị hai người kéo căng: không võng, không trễ theo tay. */
    private get taut() {
        return !this.freeLeft && !this.freeRight && this.slack <= 1;
    }

    /** Hai tay dời đi thì cả đoạn giữa dời theo ngay, nên dây vẫn thẳng dù hai người nhún nhảy hay giật mạnh. */
    private carry(dxA: number, dyA: number, dxB: number, dyB: number) {
        for (let i = this.left; i <= this.right; i++) {
            const t = (i - this.left) / (this.right - this.left), dx = dxA + (dxB - dxA) * t, dy = dyA + (dyB - dyA) * t;
            this.x[i] += dx;
            this.lastX[i] += dx;
            this.y[i] += dy;
            this.lastY[i] += dy;
        }
    }

    /** Gảy dây ở phía một người: tạo sóng chạy dọc dây. */
    pluck(side: TugSide, strength: number) {
        const dir = side === TugSide.Ronaldo ? 1 : -1, start = dir > 0 ? this.left : this.right;
        for (let k = 1; k <= 6; k++) {
            const i = start + dir * k;
            this.lastY[i] -= Math.sin(Math.PI * k / 7) * 3.2 * strength * this.vibration;
        }
    }

    /** Một người buông tay: đầu dây phía đó rơi tự do. */
    release(side: TugSide) {
        if (side === TugSide.Ronaldo) this.freeLeft = true;
        else this.freeRight = true;
    }

    /** Điểm giữa đoạn dây giữa hai người, chỗ treo bóng vàng. */
    middle(out: Vec3): Vec3 {
        const i = this.middleIndex;
        return out.set(this.x[i], this.y[i], 0);
    }

    private get middleIndex() {
        return Math.round((this.left + this.right) / 2);
    }

    private readHands() {
        const ut = this.getComponent(UITransform)!;
        this.pins.forEach((n, i) => ut.convertToNodeSpaceAR(n.worldPosition, this.hands[i]));
    }

    /** Độ nhẹ của mắt dây: 0 = bị tay giữ, 1 = bình thường, nhỏ hơn 1 = nặng. */
    private lightness(i: number): number {
        if (!this.freeLeft && i <= this.left) return 0;
        if (!this.freeRight && i >= this.right) return 0;
        return i === this.middleIndex && !this.freeLeft && !this.freeRight ? 1 / this.load : 1;
    }

    private simulate() {
        const { x, y, lastX, lastY, hands: h, left, right } = this, count = this.segments;
        const fall = this.taut ? 0 : this.gravity * SUB_STEP * SUB_STEP;
        for (let i = 0; i <= count; i++) {
            if (!this.lightness(i)) continue;
            const vx = (x[i] - lastX[i]) * 0.985, vy = (y[i] - lastY[i]) * 0.985;
            lastX[i] = x[i];
            lastY[i] = y[i];
            x[i] += vx;
            y[i] += vy - fall;
        }
        if (!this.freeLeft) for (let i = 0; i <= left; i++) this.hold(i, h[0], h[1], i / left);
        if (!this.freeRight) for (let i = right; i <= count; i++) this.hold(i, h[2], h[3], (i - right) / (count - right));

        const link = this.rest / (right - left);
        for (let n = 0; n < ITERATIONS; n++) {
            for (let i = 0; i < count; i++) {
                const wa = this.lightness(i), wb = this.lightness(i + 1);
                if (!(wa + wb)) continue;
                const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], d = Math.hypot(dx, dy) || 1e-4;
                const k = (d - link) / d / (wa + wb);
                x[i] += dx * k * wa;
                y[i] += dy * k * wa;
                x[i + 1] -= dx * k * wb;
                y[i + 1] -= dy * k * wb;
            }
        }
        if (this.taut) this.straighten();
        // Dây đã buông thì nằm lại trên mặt đất
        const ground = this.thickness / 2;
        for (let i = 0; i <= count; i++) if (y[i] < ground) { y[i] = ground; lastX[i] += (x[i] - lastX[i]) * 0.5; }
    }

    /** Sức căng kéo mọi mắt dây về đường thẳng nối hai tay, dao động tắt nhanh. */
    private straighten() {
        const { x, y, left, right } = this, slope = (y[right] - y[left]) / (x[right] - x[left] || 1);
        for (let i = left + 1; i < right; i++) y[i] += (y[left] + slope * (x[i] - x[left]) - y[i]) * TENSION;
    }

    private hold(i: number, a: Vec3, b: Vec3, t: number) {
        this.x[i] = this.lastX[i] = a.x + (b.x - a.x) * t;
        this.y[i] = this.lastY[i] = a.y + (b.y - a.y) * t;
    }

    private render() {
        if (this.slices.length !== this.segments) this.build();
        const link = this.rest / (this.right - this.left);
        this.slices.forEach(({ node, ut }, i) => {
            const dx = this.x[i + 1] - this.x[i], dy = this.y[i + 1] - this.y[i], d = Math.hypot(dx, dy);
            // Dây giãn dài thì mảnh lại một chút
            const thin = Math.min(1.08, Math.max(0.8, Math.sqrt(link / Math.max(1, d))));
            node.setPosition((this.x[i] + this.x[i + 1]) / 2, (this.y[i] + this.y[i + 1]) / 2);
            node.angle = Math.atan2(dy, dx) * 180 / Math.PI;
            ut.setContentSize(d * (1 + 2 * OVERLAP), this.thickness * thin);
        });
    }

    /** Cắt ảnh dây thành từng khúc liên tiếp nhau, vân dây chạy liền từ đầu tới cuối. */
    private build() {
        this.onDestroy();
        const base = this.frame!, { x, y, width, height } = base.rect, w = width / this.segments;
        for (let i = 0; i < this.segments; i++) {
            const from = Math.max(0, (i - OVERLAP) * w), to = Math.min(width, (i + 1 + OVERLAP) * w);
            const slice = new SpriteFrame();
            slice.reset({ texture: base.texture, rect: new Rect(x + from, y, to - from, height), originalSize: new Size(to - from, height), offset: new Vec2() });
            slice.packable = false;
            const node = new Node('Slice');
            node.hideFlags |= CCObject.Flags.DontSave | CCObject.Flags.HideInHierarchy;
            node.layer = this.node.layer;
            node.setParent(this.node);
            const ut = node.addComponent(UITransform), sprite = node.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.trim = false;
            sprite.spriteFrame = slice;
            this.slices.push({ node, ut });
        }
    }
}
