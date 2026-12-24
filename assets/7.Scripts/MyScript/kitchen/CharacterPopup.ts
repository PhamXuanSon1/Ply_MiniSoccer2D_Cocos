import { _decorator, Component, Node, Sprite, SpriteFrame, Tween, tween, UITransform, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

/**
 * Nhân vật trồi lên / nhảy khỏi nồi. Anchor (0.5, 0), nằm trong lớp `inside` của PotView:
 * phần chưa trồi lên được thành nồi và mặt bàn che nên không cần Mask.
 */
@ccclass('CharacterPopup')
export class CharacterPopup extends Component {

    @property(Sprite)
    sprite: Sprite | null = null;

    @property({ type: Node, tooltip: 'Giữa mặt nước (cùng cha với lớp inside)' })
    mouth: Node | null = null;

    @property({ tooltip: 'Chiều cao nhân vật khi hiện' })
    height = 880;

    @property({ group: 'Timing' })
    riseTime = 0.45;

    @property({ group: 'Timing' })
    failHold = 1.2;

    @property({ group: 'Timing' })
    diveTime = 0.3;

    @property({ group: 'Timing' })
    jumpTime = 0.5;

    @property({ group: 'Timing' })
    winHold = 1.6;

    /** Chọn sai: trồi lên một phần, lắc nhẹ rồi lặn xuống. onTop gọi lúc vừa trồi lên xong. */
    playFail(frame: SpriteFrame, rise: number, onTop: () => void): Promise<void> {
        const n = this.show(frame);
        const top = this.waterY - this.height * (1 - rise);
        const swing = this.failHold / 4;
        return new Promise(resolve => {
            tween(n)
                .to(this.riseTime, { position: new Vec3(0, top, 0) }, { easing: 'backOut' })
                .call(onTop)
                .to(swing, { angle: 3 }, { easing: 'sineInOut' })
                .to(swing, { angle: -3 }, { easing: 'sineInOut' })
                .to(swing, { angle: 3 }, { easing: 'sineInOut' })
                .to(swing, { angle: 0 }, { easing: 'sineInOut' })
                .to(this.diveTime, { position: new Vec3(0, this.hiddenY, 0) }, { easing: 'backIn' })
                .call(() => { this.hide(); resolve(); })
                .start();
        });
    }

    /** Thắng: bật hẳn khỏi nồi, giữ dáng trên không rồi rơi lại vào nồi. onPeak gọi lúc vừa lên tới đỉnh. */
    playWin(frame: SpriteFrame, onPeak: () => void): Promise<void> {
        const n = this.show(frame);
        const peak = this.waterY + 230, rest = this.waterY + 70;
        const bob = (this.winHold - 0.25) / 4;
        return new Promise(resolve => {
            tween(n)
                .to(this.jumpTime, { position: new Vec3(0, peak, 0) }, { easing: 'cubicOut' })
                .call(onPeak)
                .to(0.25, { position: new Vec3(0, rest, 0) }, { easing: 'sineIn' })
                .to(bob, { position: new Vec3(0, rest + 35, 0) }, { easing: 'sineInOut' })
                .to(bob, { position: new Vec3(0, rest, 0) }, { easing: 'sineInOut' })
                .to(bob, { position: new Vec3(0, rest + 35, 0) }, { easing: 'sineInOut' })
                .to(bob, { position: new Vec3(0, rest, 0) }, { easing: 'sineInOut' })
                .to(this.diveTime, { position: new Vec3(0, this.hiddenY, 0) }, { easing: 'quadIn' })
                .call(() => { this.hide(); resolve(); })
                .start();
        });
    }

    hide() {
        if (this.sprite) this.sprite.node.active = false;
    }

    private get waterY() {
        return this.mouth ? this.mouth.position.y : 0;
    }

    /** Đỉnh đầu thấp hơn hẳn mép trước của nồi. */
    private get hiddenY() {
        return this.waterY - this.height - 110;
    }

    private show(frame: SpriteFrame): Node {
        const sp = this.sprite!, n = sp.node;
        Tween.stopAllByTarget(n);
        sp.spriteFrame = frame;
        const size = frame.originalSize;
        n.getComponent(UITransform)!.setContentSize(this.height * size.width / size.height, this.height);
        n.angle = 0;
        n.setPosition(0, this.hiddenY);
        n.active = true;
        return n;
    }
}
