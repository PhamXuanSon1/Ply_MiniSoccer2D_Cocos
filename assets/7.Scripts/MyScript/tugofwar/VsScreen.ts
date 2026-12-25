import { _decorator, Color, Component, Graphics, Node, UIOpacity, Vec3, view } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { TugSide } from './TugTypes';
import { VsBackdrop } from './VsBackdrop';
const { ccclass, property } = _decorator;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Tiến độ 0..1 của t trong đoạn a..b. */
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const quadOut = (k: number) => 1 - (1 - k) * (1 - k);
const quadIn = (k: number) => k * k;
const backOut = (k: number) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);

const CLOSE = 0.22;
const SLAM_FROM = 0.26;
const SLAM = 0.42;
const SPLIT_TIME = 0.33;

/**
 * Chuyển cảnh sau khi chọn nhân vật: hai nửa đỏ, xanh lao vào, chữ VS đập xuống, rồi tách ra lộ sân kéo co.
 * Vị trí, scale các hình lấy theo chỗ đã căn trong scene.
 */
@ccclass('VsScreen')
export class VsScreen extends Component {

    @property(Node)
    redHalf: Node | null = null;

    @property(Node)
    blueHalf: Node | null = null;

    @property({ type: Node, tooltip: 'Ronaldo trong nửa đỏ' })
    ronaldo: Node | null = null;

    @property({ type: Node, tooltip: 'Messi trong nửa xanh' })
    messi: Node | null = null;

    @property(Node)
    bolt: Node | null = null;

    @property({ type: [Node], tooltip: 'Vệt sáng bắn từ tâm trong mỗi nửa, hiện khi hai nửa đã khép' })
    streaks: Node[] = [];

    @property(Node)
    vsText: Node | null = null;

    @property({ type: Node, tooltip: 'Chữ YOU, đặt ở bên Ronaldo; user là Messi thì tự sang bên kia' })
    youText: Node | null = null;

    @property({ type: Graphics, tooltip: 'Vòng sóng lúc chữ VS đập xuống' })
    ring: Graphics | null = null;

    @property({ min: 0, tooltip: 'Chữ VS đứng lại bao lâu trước khi tách ra (giây)' })
    holdTime = 0.55;

    @property({ min: 0, tooltip: 'Màn hình rung mạnh cỡ nào lúc chữ VS đập xuống' })
    shake = 34;

    private readonly homes = new Map<Node, { pos: Vec3; scale: Vec3 }>();
    private time = -1;
    private user = TugSide.Ronaldo;
    private events: { at: number; run: () => void }[] = [];

    onLoad() {
        for (const n of [this.ronaldo!, this.messi!, this.vsText!, this.youText!]) {
            this.homes.set(n, { pos: n.position.clone(), scale: n.scale.clone() });
        }
    }

    /**
     * onCovered: hai nửa vừa che kín màn hình, đổi cảnh phía sau được rồi.
     * onOpening: bắt đầu tách ra. Promise xong khi đã tách hết.
     */
    play(user: TugSide, onCovered: () => void, onOpening: () => void): Promise<void> {
        this.node.active = true;
        this.user = user;
        this.time = 0;
        const sound = Ply_SoundManager.Ins;
        return new Promise(resolve => {
            this.events = [
                { at: CLOSE, run: onCovered },
                { at: SLAM, run: () => { sound?.playFxOneShot(FxType.GoatSlam); } },
                { at: this.splitAt, run: () => { sound?.playFxOneShot(FxType.CardWhoosh); onOpening(); } },
                { at: this.splitAt + SPLIT_TIME, run: () => { this.time = -1; this.node.active = false; resolve(); } },
            ];
            sound?.playFxOneShot(FxType.CardWhoosh);
            this.draw(0);
        });
    }

    private get splitAt() {
        return SLAM + this.holdTime;
    }

    update(dt: number) {
        if (this.time < 0) return;
        this.time += Math.min(dt, 0.05);
        this.draw(this.time);
        while (this.events.length && this.time >= this.events[0].at) this.events.shift()!.run();
    }

    private draw(t: number) {
        const width = view.getVisibleSize().width, split = this.splitAt;
        const away = quadIn(span(t, split, split + SPLIT_TIME));
        const slide = (1 - quadOut(span(t, 0, CLOSE)) + away) * (width / 2 + VsBackdrop.SLANT + 80);
        // Màn rộng thì hai người đứng xa nhau hơn
        const spread = Math.min(1.9, Math.max(0.8, width / 1350));

        for (const side of [TugSide.Ronaldo, TugSide.Messi]) {
            const isRed = side === TugSide.Ronaldo;
            (isRed ? this.redHalf! : this.blueHalf!).setPosition(side * slide, 0);
            const n = isRed ? this.ronaldo! : this.messi!, { pos, scale } = this.homes.get(n)!;
            const enter = (1 - quadOut(span(t, 0.06, 0.34))) * 500, creep = -20 * span(t, 0.34, split);
            n.setPosition(pos.x * spread + side * (enter + creep), pos.y);
            const k = side === this.user ? 1.06 : 1;
            n.setScale(scale.x * k, scale.y * k, 1);
        }

        const textOut = span(t, split - 0.04, split + 0.13);
        const closed = t >= CLOSE - 0.02 && t < split;
        this.bolt!.active = closed;
        for (const n of this.streaks) n.active = closed;

        const drop = span(t, SLAM_FROM, SLAM);
        const throb = drop >= 1 ? Math.sin(t * 14) * 0.03 : 0;
        this.show(this.vsText!, (3.4 - 2.4 * quadIn(drop)) * (1 + 0.6 * textOut) + throb, clamp01(drop * 2.5) * (1 - textOut));

        const you = span(t, SLAM + 0.05, SLAM + 0.22);
        this.show(this.youText!, backOut(you) * (1 - textOut), you > 0 ? 1 : 0);
        const youHome = this.homes.get(this.youText!)!.pos;
        this.youText!.setPosition(Math.abs(youHome.x) * this.user * spread, youHome.y);

        this.drawRing(span(t, SLAM, SLAM + 0.35));
        const power = t > SLAM && t < split ? this.shake * Math.exp(-(t - SLAM) * 9) : 0;
        this.node.setPosition(Math.sin(t * 95) * power, Math.cos(t * 83) * power);
    }

    private show(n: Node, k: number, alpha: number) {
        const { scale } = this.homes.get(n)!;
        n.setScale(scale.x * k, scale.y * k, 1);
        (n.getComponent(UIOpacity) ?? n.addComponent(UIOpacity)).opacity = 255 * alpha;
    }

    private drawRing(k: number) {
        const g = this.ring!;
        g.clear();
        if (k <= 0 || k >= 1) return;
        const { x, y } = this.homes.get(this.vsText!)!.pos;
        g.lineWidth = 4 + 40 * (1 - k);
        g.strokeColor = new Color(255, 255, 255, 255 * (1 - k));
        g.circle(x, y, 120 + 820 * quadOut(k));
        g.stroke();
    }
}
