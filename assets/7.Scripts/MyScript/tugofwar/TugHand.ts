import { _decorator, Component, Node, UITransform, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/** Tay hướng dẫn ở màn chọn: nhấp đúp từng chỗ rồi lướt sang chỗ kế, lặp mãi. */
@ccclass('TugHand')
export class TugHand extends Component {

    @property({ type: Node, tooltip: 'Node Hand (con của Tut)' })
    hand: Node | null = null;

    @property({ group: 'Tour', tooltip: 'Một cú nhấp dài bao lâu (giây), mỗi chỗ nhấp 2 cú' })
    tapTime = 0.32;

    @property({ group: 'Tour', tooltip: 'Nghỉ sau khi nhấp xong, trước khi lướt đi (giây)' })
    restTime = 0.2;

    @property({ group: 'Tour', tooltip: 'Lướt sang chỗ kế mất bao lâu (giây)' })
    glideTime = 0.4;

    @property({ group: 'Tour', range: [0, 0.5, 0.01], slide: true, tooltip: 'Nhấn xuống thì tay nhỏ lại bao nhiêu' })
    pressDepth = 0.22;

    private targets: Node[] = [];
    private time = 0;
    private readonly baseScale = new Vec3();
    private readonly from = new Vec3();
    private readonly to = new Vec3();

    onLoad() {
        this.baseScale.set(this.hand!.scale);
        this.stop();
    }

    tour(targets: Node[]) {
        this.targets = targets;
        this.time = 0;
        this.hand!.active = true;
        this.update(0);
    }

    stop() {
        this.targets = [];
        this.hand!.active = false;
    }

    update(dt: number) {
        const n = this.targets.length;
        if (!n) return;
        this.centerOf(this.targets[0], this.from);
        let press = 0;
        if (n > 1) {
            this.time += dt;
            const tapping = this.tapTime * 2, moveAt = tapping + this.restTime, cycle = moveAt + this.glideTime;
            const index = Math.floor(this.time / cycle), t = this.time - index * cycle;
            if (t < tapping) press = Math.sin(Math.PI * (t % this.tapTime) / this.tapTime);
            const k = Math.max(0, (t - moveAt) / this.glideTime);
            this.centerOf(this.targets[index % n], this.from);
            this.centerOf(this.targets[(index + 1) % n], this.to);
            Vec3.lerp(this.from, this.from, this.to, k * k * (3 - 2 * k));
        }
        this.hand!.setWorldPosition(this.from);
        const s = 1 - this.pressDepth * press;
        this.hand!.setScale(this.baseScale.x * s, this.baseScale.y * s, this.baseScale.z);
    }

    private centerOf(node: Node, out: Vec3) {
        const ut = node.getComponent(UITransform)!;
        out.set((0.5 - ut.anchorX) * ut.width, (0.5 - ut.anchorY) * ut.height, 0);
        ut.convertToWorldSpaceAR(out, out);
    }
}
