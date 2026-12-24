import { _decorator, Component, Node, UITransform, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/** Tay hướng dẫn nhấp vào một node (item đúng, hoặc tapPoint ở lượt cuối). Bám theo node nên xoay màn hình vẫn đúng. */
@ccclass('KitchenHand')
export class KitchenHand extends Component {

    @property({ type: Node, tooltip: 'Node Hand (con của Tut), tự chạy animation nhấp' })
    hand: Node | null = null;

    private target: Node | null = null;
    private readonly point = new Vec3();

    onLoad() {
        this.stop();
    }

    tap(target: Node) {
        this.target = target;
        if (this.hand) this.hand.active = true;
        this.update();
    }

    stop() {
        this.target = null;
        if (this.hand) this.hand.active = false;
    }

    update() {
        if (this.hand && this.target) this.hand.setWorldPosition(this.centerOf(this.target));
    }

    /** Item neo ở đáy nên phải lấy giữa ảnh chứ không lấy gốc node. */
    private centerOf(node: Node): Vec3 {
        const ut = node.getComponent(UITransform)!;
        this.point.set((0.5 - ut.anchorX) * ut.width, (0.5 - ut.anchorY) * ut.height, 0);
        return ut.convertToWorldSpaceAR(this.point, this.point);
    }
}
