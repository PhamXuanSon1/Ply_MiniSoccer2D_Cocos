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

    @property({ min: 1, tooltip: 'Lượt sau thiếu hình: các hình còn lại cách nhau gấp mấy lần lúc đủ hình' })
    fewerGap = 1.4;

    @property({ tooltip: 'Các hình nhún nhẹ trong lúc chờ chọn' })
    bounce = true;

    private resolvePick: ((index: number) => void) | null = null;
    /** Vị trí, scale đã căn trong scene. */
    private homes: Vec3[] = [];
    private scales: Vec3[] = [];
    private readonly titleScale = new Vec3(1, 1, 1);
    /** Các hình không hiện nữa (đã chọn ở lượt trước). */
    private readonly removed = new Set<number>();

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

    /** Từ lần mở sau, hình này không hiện nữa, các hình còn lại dồn vào giữa. */
    remove(index: number) {
        this.removed.add(index);
    }

    /** Hiện panel, xong khi người chơi đã chọn (và panel đã đóng nếu autoClose). Trả về thứ tự hình được chọn. */
    open(): Promise<number> {
        const left = this.show();
        return new Promise(resolve => {
            this.scheduleOnce(() => {
                this.resolvePick = resolve;
                this.hand?.tour(left);
            }, 0.35);
        });
    }

    /**
     * Hiện panel nhưng không chọn được hình nào: chạm đâu trong panel cũng gọi onTap, panel không tự đóng.
     * Trong `delay` giây đầu bỏ qua chạm, vì người chơi có thể còn đang tap dồn dập.
     */
    openAsButton(onTap: () => void, delay: number) {
        const left = this.show();
        this.scheduleOnce(() => {
            this.hand?.tour(left);
            // Bắt ở pha capture: nhận được chạm trước cả thẻ lẫn nền tối
            this.node.on(Node.EventType.TOUCH_START, onTap, this, true);
        }, delay);
    }

    /** Bật panel với các hình còn lại, trả về các hình đó. */
    private show(): Node[] {
        this.node.active = true;
        const op = this.opacity(this.node);
        Tween.stopAllByTarget(op);
        op.opacity = 0;
        tween(op).to(0.2, { opacity: 255 }).start();
        this.popTitle();
        const left = this.options.filter((_, i) => !this.removed.has(i));
        this.options.forEach((n, i) => {
            Tween.stopAllByTarget(n);
            const order = left.indexOf(n);
            n.active = order >= 0;
            if (order < 0) return;
            const home = this.spot(i, order, left.length);
            this.opacity(n).opacity = 255;
            n.setPosition(home.x, home.y - 300);
            n.setScale(this.scaled(this.scales[i], 0.5));
            tween(n).delay(0.08 * order)
                .to(0.32, { position: home, scale: this.scales[i] }, { easing: 'backOut' })
                .call(() => { if (this.bounce) this.pulse(n, i); })
                .start();
        });
        return left;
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

    /** Đủ hình thì đúng chỗ căn trong scene. Thiếu thì dồn vào giữa, giãn ra theo fewerGap. */
    private spot(i: number, order: number, count: number): Vec3 {
        const { homes } = this, last = homes.length - 1;
        if (count === homes.length || last < 1) return homes[i];
        const middle = (homes[0].x + homes[last].x) / 2, gap = (homes[last].x - homes[0].x) / last * this.fewerGap;
        return new Vec3(middle + (order - (count - 1) / 2) * gap, homes[i].y, homes[i].z);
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
