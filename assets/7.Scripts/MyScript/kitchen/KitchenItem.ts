import { _decorator, Component, Node, Tween, tween, UITransform, v3, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/**
 * Một item trên bàn bếp. Node gốc = vùng chạm (KitchenLayout đặt vị trí, kích thước), `visual` = ảnh.
 * Cả hai neo ở đáy (anchor 0.5, 0) để các item đứng thẳng hàng trên mặt bàn.
 * Chạm vào là báo onTap; KitchenGameManager quyết định cho nhảy vào nồi hay không.
 */
@ccclass('KitchenItem')
export class KitchenItem extends Component {

    @property(Node)
    visual: Node | null = null;

    @property({ group: 'Jump', min: 0.1, tooltip: 'Thời gian nhảy từ bàn tới miệng nồi' })
    jumpTime = 0.42;

    @property({ group: 'Jump', min: 0, tooltip: 'Độ cao của cú nhảy' })
    jumpHeight = 330;

    onTap: ((item: KitchenItem) => void) | null = null;

    /** Đã nằm trong nồi ở lượt này. */
    used = false;

    private readonly home = new Vec3();
    private table: Node | null = null;

    onLoad() {
        this.table = this.node.parent;
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    }

    onDestroy() {
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
    }

    private onTouchStart() {
        if (!this.used) this.onTap?.(this);
    }

    /** KitchenLayout gọi khi xếp bàn. (x, y) = đáy item, width x height = cỡ ảnh trên bàn. */
    setHome(x: number, y: number, width: number, height: number) {
        this.home.set(x, y, 0);
        // Vùng chạm rộng hơn ảnh một chút cho dễ bấm
        this.getComponent(UITransform)!.setContentSize(Math.abs(width) + 24, Math.abs(height) + 24);
        const ut = this.visual!.getComponent(UITransform)!;
        this.visual!.setScale(width / ut.width, height / ut.height, 1);
        if (!this.used) this.snapHome();
    }

    /** Về bàn ngay, sẵn sàng cho lượt mới. */
    resetToTable() {
        this.used = false;
        this.node.active = true;
        this.snapHome();
    }

    /** Nhảy vòng cung tới miệng nồi rồi chìm xuống trong `inside` (lớp nằm sau thành trước của nồi). */
    jumpInto(inside: Node, mouthWorld: Vec3, sinkDepth: number, onSplash: () => void): Promise<void> {
        this.used = true;
        const node = this.node;
        node.setSiblingIndex(node.parent!.children.length - 1);
        const from = node.worldPosition.clone();
        // Đưa giữa item (không phải đáy) tới phía trên miệng nồi
        const to = mouthWorld.clone();
        to.y += 130 - this.halfHeight;
        const pos = new Vec3();
        const jump = { t: 0 };
        return new Promise(resolve => {
            Tween.stopAllByTarget(node);
            tween(node)
                .to(0.07, { scale: new Vec3(1.15, 0.85, 1) }, { easing: 'quadOut' })
                .to(0.12, { scale: new Vec3(0.92, 1.12, 1) }, { easing: 'quadOut' })
                .to(this.jumpTime - 0.12, { scale: new Vec3(1, 1, 1) })
                .start();
            tween(jump)
                .delay(0.07)
                .to(this.jumpTime, { t: 1 }, {
                    onUpdate: () => {
                        const t = jump.t;
                        Vec3.lerp(pos, from, to, t);
                        pos.y += 4 * this.jumpHeight * t * (1 - t);
                        node.setWorldPosition(pos);
                    },
                })
                .call(() => {
                    node.setParent(inside, true);
                    const down = node.position.clone();
                    down.y -= sinkDepth;
                    tween(node)
                        .to(0.22, { position: down, angle: 20 })
                        .call(() => {
                            node.active = false;
                            node.setParent(this.table!, false);
                            node.angle = 0;
                            resolve();
                        })
                        .start();
                    this.scheduleOnce(onSplash, 0.06);
                })
                .start();
        });
    }

    /** Nửa chiều cao ảnh item (đơn vị world). */
    private get halfHeight(): number {
        const ut = this.visual!.getComponent(UITransform)!;
        const mid = ut.convertToWorldSpaceAR(v3(0, (0.5 - ut.anchorY) * ut.height, 0));
        return mid.y - this.node.worldPosition.y;
    }

    private snapHome() {
        Tween.stopAllByTarget(this.node);
        this.node.angle = 0;
        this.node.setScale(1, 1, 1);
        this.node.setPosition(this.home);
    }
}
