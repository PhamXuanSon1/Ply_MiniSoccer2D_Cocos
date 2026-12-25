import { _decorator, Component, Node, Tween, tween, Vec3 } from 'cc';
import { TugSide } from './TugTypes';
const { ccclass, property } = _decorator;

/** Hình endcard của một nhân vật user. Mỗi nhóm chứa các hình riêng, căn thẳng trong scene. */
@ccclass('TugEndcardSet')
export class TugEndcardSet {
    @property({ type: Node, tooltip: 'Nhóm hình khi thắng, các con hiện ra lần lượt' })
    win: Node | null = null;

    @property({ type: Node, tooltip: 'Nhóm hình khi thua' })
    lose: Node | null = null;
}

/** Bật đúng hình endcard theo nhân vật user. UI.onWin / onLose bật endcard và gắn chạm-là-ra-store. */
@ccclass('TugEndcard')
export class TugEndcard extends Component {

    @property({ type: TugEndcardSet, tooltip: 'User là Ronaldo' })
    ronaldo: TugEndcardSet = new TugEndcardSet();

    @property({ type: TugEndcardSet, tooltip: 'User là Messi' })
    messi: TugEndcardSet = new TugEndcardSet();

    @property({ type: [Node], tooltip: 'Nút NEXT, TRY AGAIN' })
    buttons: Node[] = [];

    prepare(user: TugSide, win: boolean) {
        const set = user === TugSide.Ronaldo ? this.ronaldo : this.messi;
        for (const { win: w, lose: l } of [this.ronaldo, this.messi]) w!.active = l!.active = false;
        const group = (win ? set.win : set.lose)!;
        group.active = true;
        group.children.forEach((n, i) => this.pop(n, i * 0.25));
        for (const b of this.buttons) this.pulse(b);
    }

    private pop(n: Node, delay: number) {
        const full = n.scale.clone();
        n.setScale(0, 0, 1);
        tween(n).delay(delay).to(0.4, { scale: full }, { easing: 'backOut' }).start();
    }

    private pulse(n: Node) {
        const full = n.scale.clone();
        Tween.stopAllByTarget(n);
        n.setScale(0, 0, 1);
        // Không nối bằng then(): Cocos nhảy thẳng tới cuối khi trong chuỗi có tween lặp vô hạn
        const beat = () => tween(n)
            .to(0.45, { scale: new Vec3(full.x * 1.08, full.y * 1.08, full.z) }, { easing: 'sineInOut' })
            .to(0.45, { scale: full }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        tween(n).delay(0.35).to(0.35, { scale: full }, { easing: 'backOut' }).call(beat).start();
    }
}
