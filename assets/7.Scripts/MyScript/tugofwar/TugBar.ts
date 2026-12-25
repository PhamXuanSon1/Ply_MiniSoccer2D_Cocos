import { _decorator, Component, Node, Sprite, UITransform, Vec3 } from 'cc';
import { TugSpark } from './TugSpark';
const { ccclass, property } = _decorator;

/** Thanh lực kéo: hai găng đấm (đỏ Ronaldo, xanh Messi) đẩy nhau, điểm chạm là thế trận hiện tại. */
@ccclass('TugBar')
export class TugBar extends Component {

    @property({ type: UITransform, tooltip: 'Khung thanh' })
    track: UITransform | null = null;

    @property({ type: [UITransform], tooltip: 'Nằm lọt trong khung nên dài ngắn theo khung: hai nửa màu, mask cánh tay' })
    inner: UITransform[] = [];

    @property({ type: [Node], tooltip: 'Bám hai đầu khung' })
    avatars: Node[] = [];

    @property({ type: Sprite, tooltip: 'Nửa đỏ, Sprite kiểu FILLED ngang' })
    red: Sprite | null = null;

    @property({ type: Node, tooltip: 'Chứa hai găng và tia lửa, trượt theo điểm chạm' })
    clash: Node | null = null;

    @property(Node)
    redGlove: Node | null = null;

    @property(Node)
    blueGlove: Node | null = null;

    @property({ type: Node, tooltip: 'Cánh tay đỏ, nằm trong Mask của khung' })
    redArm: Node | null = null;

    @property({ type: Node, tooltip: 'Cánh tay xanh, nằm trong Mask của khung' })
    blueArm: Node | null = null;

    @property(TugSpark)
    spark: TugSpark | null = null;

    /** Sát mép quá thì cánh tay thò ra ngoài avatar. */
    private static readonly MIN = 0.26;

    @property({ range: [0, 1, 0.01], slide: true, tooltip: 'Mỗi cú giật dây thì găng bên đó phóng to thêm bao nhiêu' })
    punchScale = 0.4;

    private value = 0.5;
    private redBump = 0;
    private blueBump = 0;
    /** Vị trí đã căn trong scene, lúc điểm chạm ở giữa. */
    private readonly homes = new Map<Node, Vec3>();
    private readonly redScale = new Vec3(1, 1, 1);
    private readonly blueScale = new Vec3(1, 1, 1);

    onLoad() {
        for (const n of [this.redGlove!, this.blueGlove!, this.redArm!, this.blueArm!]) this.homes.set(n, n.position.clone());
        this.redScale.set(this.redGlove!.scale);
        this.blueScale.set(this.blueGlove!.scale);
    }

    get trackWidth() {
        return this.track!.width * this.track!.node.scale.x;
    }

    /** Đổi độ dài khung: màu, mask co giãn theo, avatar dời theo hai đầu. Găng và cánh tay giữ nguyên cỡ. */
    set trackWidth(width: number) {
        const change = width - this.trackWidth;
        if (Math.abs(change) < 0.5) return;
        this.track!.width += change / this.track!.node.scale.x;
        for (const ut of this.inner) ut.width += change;
        for (const n of this.avatars) {
            const { x, y } = n.position;
            n.setPosition(x + Math.sign(x) * change / 2, y);
        }
    }

    /** Một bên vừa giật dây: găng bên đó phóng to. */
    punch(red: boolean) {
        if (red) this.redBump = 1;
        else this.blueBump = 1;
        this.spark!.hit(red);
    }

    /** Phóng to quanh mũi găng: mũi vẫn chạm đúng điểm giằng co, phần cổ tay nở ra phía sau. */
    private swell(glove: Node, base: Vec3, bump: number, back: number) {
        const k = 1 + this.punchScale * bump, w = glove.getComponent(UITransform)!.width * base.x;
        glove.setScale(base.x * k, base.y * k, base.z);
        this.shift(glove, back * w * (k - 1) / 2);
    }

    private shift(n: Node, dx: number) {
        const home = this.homes.get(n)!;
        n.setPosition(home.x + dx, home.y);
    }

    /** ratio 0..1: phần của Ronaldo. */
    set(ratio: number, dt: number) {
        const r = Math.max(0, Math.min(1, ratio));
        this.value += (r - this.value) * (1 - Math.exp(-dt * 14));
        const shown = TugBar.MIN + this.value * (1 - 2 * TugBar.MIN);
        this.red!.fillRange = shown;
        const w = this.red!.getComponent(UITransform)!.width;
        const meet = (shown - 0.5) * w;
        this.clash!.setPosition(meet, 0);

        const k = Math.exp(-dt * 11);
        this.redBump *= k;
        this.blueBump *= k;
        this.swell(this.redGlove!, this.redScale, this.redBump, -1);
        this.swell(this.blueGlove!, this.blueScale, this.blueBump, 1);
        this.shift(this.redArm!, meet);
        this.shift(this.blueArm!, meet);
    }
}
