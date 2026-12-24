import { _decorator, Component, Node, Tween, tween, UIOpacity, Vec3 } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
const { ccclass, property } = _decorator;

/**
 * Màn mở đầu "COOK THE GOAT!" trên thẻ order:
 *  thẻ rơi xuống đung đưa -> COOK THE bật ra -> GOAT! đập xuống (thẻ rung, onImpact) -> bóng cầu thủ phóng to.
 * end() dừng ở bất kỳ nhịp nào: chữ biến mất, thẻ và bóng thu về tư thế chơi, xong mới hiện các ô trống. Vị trí hai chữ lấy theo scene.
 */
@ccclass('OrderHook')
export class OrderHook extends Component {

    @property({ type: Node, tooltip: 'Phần thẻ được animate (OrderCard.body)' })
    body: Node | null = null;

    @property(Node)
    silhouette: Node | null = null;

    @property({ type: Node, tooltip: 'Node cha của các ô trống' })
    slots: Node | null = null;

    @property({ type: Node, tooltip: 'Node cha của hai chữ' })
    text: Node | null = null;

    @property({ type: Node, tooltip: 'Chữ COOK THE' })
    cook: Node | null = null;

    @property({ type: Node, tooltip: 'Chữ GOAT!' })
    goat: Node | null = null;

    @property({ tooltip: 'Thẻ phóng to bao nhiêu lần lúc hook' })
    cardScale = 1.35;

    @property({ tooltip: 'Thẻ dịch xuống bao nhiêu lúc hook' })
    cardOffsetY = -150;

    @property({ group: 'Silhouette' })
    silhouetteY = -118;

    @property({ group: 'Silhouette' })
    silhouetteScale = 0.95;

    private readonly silhouetteHome = new Vec3();

    onLoad() {
        this.silhouetteHome.set(this.silhouette!.position);
    }

    /** Giấu thẻ phía trên màn hình, chờ play(). */
    prepare() {
        const { body, silhouette, slots, text, cook, goat } = this;
        const s = this.cardScale;
        body!.setPosition(0, 1300);
        body!.setScale(s, s, 1);
        body!.angle = -9;
        text!.active = true;
        cook!.setScale(0, 0, 1);
        const fade = goat!.getComponent(UIOpacity) ?? goat!.addComponent(UIOpacity);
        fade.opacity = 0;
        goat!.setScale(3, 3, 1);
        goat!.angle = 10;
        silhouette!.setPosition(this.silhouetteHome.x, this.silhouetteY);
        silhouette!.setScale(0, 0, 1);
        slots!.setScale(0, 0, 1);
    }

    play(onImpact: () => void) {
        this.prepare();
        const { body, silhouette, cook, goat } = this;
        const s = this.cardScale, y = this.cardOffsetY;
        const one = () => new Vec3(1, 1, 1);

        // 1. Thẻ rơi từ trên xuống, đung đưa rồi đứng yên
        Ply_SoundManager.Ins?.playFxIfUnlocked(FxType.CardWhoosh);
        tween(body!).to(0.4, { position: new Vec3(0, y, 0) }, { easing: 'backOut' }).start();
        tween(body!)
            .to(0.28, { angle: 6 }, { easing: 'sineInOut' })
            .to(0.18, { angle: -3 }, { easing: 'sineInOut' })
            .to(0.14, { angle: 0 }, { easing: 'sineInOut' })
            .start();

        // 2. COOK THE bật ra
        const cookPos = cook!.position.clone();
        tween(cook!)
            .delay(0.36)
            .call(() => Ply_SoundManager.Ins?.playFxIfUnlocked(FxType.TextPop))
            .to(0.14, { scale: new Vec3(1.2, 1.2, 1) }, { easing: 'quadOut' })
            .to(0.1, { scale: one() })
            .start();

        // 3. GOAT! từ to đập xuống
        tween(goat!.getComponent(UIOpacity)!).delay(0.62).to(0.08, { opacity: 255 }).start();
        tween(goat!)
            .delay(0.62)
            .to(0.14, { scale: new Vec3(0.9, 0.9, 1), angle: 0 }, { easing: 'quadIn' })
            .call(() => {
                Ply_SoundManager.Ins?.playFxIfUnlocked(FxType.GoatSlam);
                this.jolt(s, y);
                tween(cook!)
                    .to(0.08, { position: new Vec3(cookPos.x, cookPos.y + 16, 0) }, { easing: 'quadOut' })
                    .to(0.12, { position: cookPos }, { easing: 'quadIn' })
                    .start();
                onImpact();
            })
            .to(0.07, { scale: new Vec3(1.14, 1.06, 1) })
            .to(0.09, { scale: one() })
            .delay(0.15)
            .call(() => this.cheer())
            .start();

        // 4. Bóng cầu thủ chiếm cả phần dưới thẻ; các ô trống chờ tới end()
        const k = this.silhouetteScale;
        tween(silhouette!).delay(0.84).to(0.3, { scale: new Vec3(k, k, 1) }, { easing: 'backOut' }).start();
    }

    /** Chữ thu lại, thẻ về vị trí chơi. Xong khi các ô trống đã hiện hết. */
    end(): Promise<void> {
        const { body, silhouette, slots, text, cook, goat } = this;
        const fade = goat!.getComponent(UIOpacity);
        for (const target of [body, silhouette, slots, cook, goat, fade]) if (target) Tween.stopAllByTarget(target);

        const one = new Vec3(1, 1, 1), zero = new Vec3(0, 0, 1);
        tween(cook!).to(0.16, { scale: zero }, { easing: 'backIn' }).start();
        tween(goat!)
            .delay(0.05)
            .to(0.18, { scale: zero }, { easing: 'backIn' })
            .call(() => text!.active = false)
            .start();
        tween(body!)
            .delay(0.12)
            .call(() => Ply_SoundManager.Ins?.playFxIfUnlocked(FxType.CardWhoosh))
            .to(0.36, { position: new Vec3(), scale: one, angle: 0 }, { easing: 'backOut' })
            .start();
        tween(silhouette!).delay(0.12).to(0.32, { position: this.silhouetteHome.clone(), scale: one }, { easing: 'quadOut' }).start();
        return new Promise(resolve => {
            tween(slots!)
                .delay(0.44)
                .call(() => Ply_SoundManager.Ins?.playFxIfUnlocked(FxType.TextPop))
                .to(0.22, { scale: one }, { easing: 'backOut' })
                .call(() => resolve())
                .start();
        });
    }

    /** Thẻ nén xuống rồi rung khi GOAT! đập vào. */
    private jolt(s: number, y: number) {
        const body = this.body!;
        tween(body)
            .to(0.05, { scale: new Vec3(s * 1.05, s * 0.93, 1) })
            .to(0.08, { scale: new Vec3(s * 0.98, s * 1.03, 1) })
            .to(0.08, { scale: new Vec3(s, s, 1) })
            .start();
        const shake = tween(body);
        for (const [dx, dy] of [[-14, -22], [12, 8], [-8, -6], [5, 3], [0, 0]]) {
            shake.to(0.04, { position: new Vec3(dx, y + dy, 0) });
        }
        shake.start();
    }

    /** GOAT! lắc theo nhịp cho tới khi hết hook. */
    private cheer() {
        const beat = (k: number, angle: number) => ({ scale: new Vec3(k, k, 1), angle });
        tween(this.goat!)
            .to(0.16, beat(1.1, 3), { easing: 'sineOut' })
            .to(0.16, beat(1, 0), { easing: 'sineIn' })
            .to(0.16, beat(1.1, -3), { easing: 'sineOut' })
            .to(0.16, beat(1, 0), { easing: 'sineIn' })
            .union()
            .repeatForever()
            .start();
    }
}
