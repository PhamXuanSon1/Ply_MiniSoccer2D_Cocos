import { _decorator, Component, Node, Tween, tween, UIOpacity, Vec3 } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { TugHand } from './TugHand';
const { ccclass, property } = _decorator;

/** Màn chọn 1 trong nhiều hình: dùng cho CHOOSE YOUR PLAYER và CALL FOR HELP. */
@ccclass('PickPanel')
export class PickPanel extends Component {

    @property({ type: Node, tooltip: 'Tiêu đề' })
    title: Node | null = null;

    @property({ type: [Node], tooltip: 'Các hình chọn được, theo thứ tự' })
    options: Node[] = [];

    @property({ type: TugHand, tooltip: 'Tay nhấp đúp từng hình rồi lướt sang hình kế, lặp lại' })
    hand: TugHand | null = null;

    @property({ tooltip: 'Bật: chọn xong thì panel tự diễn và đóng. Tắt: báo kết quả ngay, nơi gọi tự chuyển cảnh rồi gọi close()' })
    autoClose = true;

    private resolvePick: ((index: number) => void) | null = null;
    /** Vị trí, scale đã căn trong scene. */
    private homes: Vec3[] = [];
    private scales: Vec3[] = [];
    private readonly titleScale = new Vec3(1, 1, 1);

    onLoad() {
        if (this.title) this.titleScale.set(this.title.scale);
        this.options.forEach((n, i) => {
            this.homes.push(n.position.clone());
            this.scales.push(n.scale.clone());
            n.on(Node.EventType.TOUCH_START, () => this.pick(i), this);
        });
    }

    close() {
        this.options.forEach(n => Tween.stopAllByTarget(n));
        this.node.active = false;
    }

    /** Hiện panel, xong khi người chơi đã chọn (và panel đã đóng nếu autoClose). Trả về thứ tự hình được chọn. */
    open(): Promise<number> {
        this.node.active = true;
        const op = this.opacity(this.node);
        Tween.stopAllByTarget(op);
        op.opacity = 0;
        tween(op).to(0.2, { opacity: 255 }).start();
        this.popTitle();
        this.options.forEach((n, i) => {
            Tween.stopAllByTarget(n);
            this.opacity(n).opacity = 255;
            n.setPosition(this.homes[i].x, this.homes[i].y - 300);
            n.setScale(this.scaled(this.scales[i], 0.5));
            tween(n).delay(0.08 * i)
                .to(0.32, { position: this.homes[i], scale: this.scales[i] }, { easing: 'backOut' })
                .call(() => this.pulse(n, i))
                .start();
        });
        return new Promise(resolve => {
            this.scheduleOnce(() => {
                this.resolvePick = resolve;
                this.hand?.tour(this.options);
            }, 0.35);
        });
    }

    private pick(index: number) {
        const resolve = this.resolvePick;
        if (!resolve) return;
        this.resolvePick = null;
        this.hand?.stop();
        Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemClick);
        if (!this.autoClose) {
            resolve(index);
            return;
        }
        this.options.forEach((n, i) => {
            Tween.stopAllByTarget(n);
            const picked = i === index;
            tween(n).to(0.22, { scale: this.scaled(this.scales[i], picked ? 1.16 : 0.8) }, { easing: picked ? 'backOut' : 'sineOut' }).start();
            if (!picked) tween(this.opacity(n)).to(0.22, { opacity: 90 }).start();
        });
        tween(this.opacity(this.node)).delay(0.4).to(0.2, { opacity: 0 })
            .call(() => {
                this.node.active = false;
                resolve(index);
            })
            .start();
    }

    private popTitle() {
        if (!this.title) return;
        Tween.stopAllByTarget(this.title);
        this.title.setScale(this.scaled(this.titleScale, 0.3));
        tween(this.title).to(0.35, { scale: this.titleScale }, { easing: 'backOut' }).start();
        Ply_SoundManager.Ins?.playFxOneShot(FxType.TextPop);
    }

    private pulse(n: Node, i: number) {
        // Không nối bằng then(): Cocos nhảy thẳng tới cuối khi trong chuỗi có tween lặp vô hạn
        const beat = () => tween(n)
            .to(0.45, { scale: this.scaled(this.scales[i], 1.04) }, { easing: 'sineInOut' })
            .to(0.45, { scale: this.scales[i] }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        tween(n).delay(i * 0.2).call(beat).start();
    }

    private scaled(base: Vec3, k: number): Vec3 {
        return new Vec3(base.x * k, base.y * k, base.z);
    }

    private opacity(n: Node): UIOpacity {
        return n.getComponent(UIOpacity) ?? n.addComponent(UIOpacity);
    }
}
