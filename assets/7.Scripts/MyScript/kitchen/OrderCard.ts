import { _decorator, Component, Node, Sprite, SpriteFrame, Tween, tween, UITransform, Vec3 } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
const { ccclass, property } = _decorator;

/** Thẻ order: bóng cầu thủ, các ô trống / tick / X. Màn mở đầu nằm ở OrderHook. KitchenLayout đặt node này, mọi animation chạy trên `body`. */
@ccclass('OrderCard')
export class OrderCard extends Component {

    @property({ type: Node, tooltip: 'Phần thẻ được animate' })
    body: Node | null = null;

    @property(Sprite)
    silhouette: Sprite | null = null;

    @property([Sprite])
    slots: Sprite[] = [];

    @property(SpriteFrame)
    emptyFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    tickFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    crossFrame: SpriteFrame | null = null;

    @property
    slotSize = 115;

    @property
    slotSpacing = 135;

    private static readonly SIL_HEIGHT = 320;

    private slotCount = 0;

    setRound(silhouette: SpriteFrame | null, slotCount: number) {
        this.slotCount = Math.min(slotCount, this.slots.length);
        const sp = this.silhouette;
        if (sp && silhouette) {
            sp.spriteFrame = silhouette;
            const { width, height } = silhouette.originalSize;
            const k = Math.min(OrderCard.SIL_HEIGHT / height, 380 / width);
            sp.node.getComponent(UITransform)!.setContentSize(width * k, height * k);
        }
        this.slots.forEach((slot, i) => {
            slot.node.active = i < this.slotCount;
            slot.node.setPosition((i - (this.slotCount - 1) / 2) * this.slotSpacing, slot.node.position.y);
        });
        this.clearSlots();
    }

    clearSlots() {
        for (const slot of this.slots) this.setSlot(slot, this.emptyFrame);
    }

    mark(index: number, correct: boolean) {
        const slot = this.slots[index];
        if (!slot) return;
        this.setSlot(slot, correct ? this.tickFrame : this.crossFrame);
        slot.node.setScale(0, 0, 1);
        tween(slot.node)
            .to(0.16, { scale: new Vec3(1.35, 1.35, 1) }, { easing: 'quadOut' })
            .to(0.12, { scale: new Vec3(1, 1, 1) })
            .start();
        if (!correct && this.body) {
            const x = this.body.position.x, y = this.body.position.y;
            const t = tween(this.body);
            for (const dx of [-16, 14, -10, 6, 0]) t.to(0.05, { position: new Vec3(x + dx, y, 0) });
            t.start();
        }
    }

    /** Kéo thẻ cũ lên, đổi nội dung ngoài màn hình, thả thẻ mới xuống. */
    swapRound(silhouette: SpriteFrame | null, slotCount: number): Promise<void> {
        const body = this.body!;
        return new Promise(resolve => {
            Tween.stopAllByTarget(body);
            tween(body)
                .to(0.25, { position: new Vec3(0, 1300, 0) }, { easing: 'backIn' })
                .call(() => {
                    this.setRound(silhouette, slotCount);
                    Ply_SoundManager.Ins?.playFxOneShot(FxType.CardWhoosh);
                })
                .to(0.4, { position: new Vec3() }, { easing: 'backOut' })
                .call(() => resolve())
                .start();
        });
    }

    private setSlot(slot: Sprite, frame: SpriteFrame | null) {
        Tween.stopAllByTarget(slot.node);
        slot.node.setScale(1, 1, 1);
        slot.spriteFrame = frame;
        slot.node.getComponent(UITransform)!.setContentSize(this.slotSize, this.slotSize);
    }
}
