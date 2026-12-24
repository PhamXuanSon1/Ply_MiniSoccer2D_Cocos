import { _decorator, Component, input, Input, Node } from 'cc';
import { World } from '../../Manager/World';
import { AppLovinAnalytics } from '../../Tool/AppLovinAnalytics';
import { gc } from '../../Tool/GameController';
import { IntroLogo } from '../../Intro/IntroLogo';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { CharacterPopup } from './CharacterPopup';
import { KitchenHand } from './KitchenHand';
import { KitchenItem } from './KitchenItem';
import { KitchenLayout } from './KitchenLayout';
import { KitchenRound, KitchenState } from './KitchenTypes';
import { OrderCard } from './OrderCard';
import { OrderHook } from './OrderHook';
import { PotView } from './PotView';
const { ccclass, property } = _decorator;

/**
 * GOAT Kitchen: chạm item để nó nhảy vào nồi để nấu ra cầu thủ trên thẻ order.
 *  - Đủ item đúng (không cần thứ tự) -> cầu thủ nhảy khỏi nồi -> lượt kế.
 *  - Một item sai -> nhân vật tương ứng trồi lên -> reset cả lượt.
 *  - Mỗi lượt được chơi lại `maxReplays` lần, sai thêm nữa -> tay chỉ item đúng, chạm bất kỳ đâu mở store.
 *  - Lượt `storeOnly` -> chạm bất kỳ đâu mở store.
 */
@ccclass('KitchenGameManager')
export class KitchenGameManager extends Component {

    @property([KitchenRound])
    rounds: KitchenRound[] = [];

    @property(OrderCard)
    card: OrderCard | null = null;

    @property(OrderHook)
    hook: OrderHook | null = null;

    @property({ type: IntroLogo, tooltip: 'Logo bay vào lúc mở game: xong thì hook mới chạy. Trống = hook chạy ngay' })
    introLogo: IntroLogo | null = null;

    @property(PotView)
    pot: PotView | null = null;

    @property(CharacterPopup)
    character: CharacterPopup | null = null;

    @property(KitchenLayout)
    layout: KitchenLayout | null = null;

    @property(KitchenHand)
    hand: KitchenHand | null = null;

    @property({ type: Node, tooltip: 'Pháo giấy bật lúc thắng' })
    winFx: Node | null = null;

    @property({ type: Node, tooltip: 'Node tay nhấp vào ở lượt cuối (Visual của một item)' })
    tapPoint: Node | null = null;

    @property({ min: 0, tooltip: 'Chữ hook hiện bao lâu (giây)' })
    hookTime = 2;

    @property({ min: 0, step: 1, tooltip: 'Mỗi lượt được chơi lại mấy lần sau khi sai. Hết số lần này mà sai nữa thì hiện tay chỉ + chạm là ra store. 0 = sai lần đầu là ra store' })
    maxReplays = 1;

    private state = KitchenState.Intro;
    private roundIndex = 0;
    private fails = 0;
    private placed: KitchenItem[] = [];
    private touched = false;
    private readonly sent = new Set<string>();

    private get round() {
        return this.rounds[this.roundIndex];
    }

    onLoad() {
        // Mọi item của mọi lượt dùng chung một bộ node, lượt nào cần thì bật
        for (const item of this.allItems()) item.onTap = this.onTap;
        // Các nhóm vị trí chỉ để căn chỉnh trong editor
        for (const { itemLayout } of this.rounds) if (itemLayout) itemLayout.active = false;
        input.on(Input.EventType.TOUCH_START, this.onFirstTouch, this);
        input.on(Input.EventType.MOUSE_DOWN, this.onFirstTouch, this);
    }

    onDestroy() {
        this.offFirstTouch();
    }

    start() {
        if (this.winFx) this.winFx.active = false;
        this.character?.hide();
        this.card!.setRound(this.round.silhouette, this.round.slotCount);
        this.putItemsOnTable();
        if (this.introLogo?.IsPending) {
            this.hook!.prepare();
            this.introLogo.node.once('intro-logo-finished', this.playHook, this);
        } else {
            this.playHook();
        }
    }

    private playHook() {
        if (!this.isValid) return;
        this.hook!.play(() => this.pot!.nudge());
        this.scheduleOnce(this.endIntro, this.hookTime);
    }

    // ------------------------------------------------------------ thao tác

    private onFirstTouch() {
        if (this.touched) return;
        this.touched = true;
        this.offFirstTouch();
        AppLovinAnalytics.challengeStarted();
    }

    private offFirstTouch() {
        input.off(Input.EventType.TOUCH_START, this.onFirstTouch, this);
        input.off(Input.EventType.MOUSE_DOWN, this.onFirstTouch, this);
    }

    /** Hook thu lại xong thì nồi mới sôi, bốc khói và item mới nhận chạm. */
    private async endIntro() {
        await this.hook!.end();
        if (!this.isValid) return;
        this.pot!.startBoil();
        // Trình duyệt chưa cho phát tiếng thì engine tự chờ tới lần chạm đầu
        Ply_SoundManager.Ins?.playLoopFx(FxType.Boil);
        this.state = KitchenState.Playing;
        this.showHint();
    }

    private readonly onTap = (item: KitchenItem) => {
        // Item nuốt sự kiện cảm ứng nên các listener toàn cục không nhận được cú chạm này
        this.onFirstTouch();
        if (this.state === KitchenState.StoreGate) {
            World.ins?.ui?.onEndGameTap();
            return;
        }
        if (gc && gc.stopped) return;
        // Intro chưa xong, item trước còn đang bay hoặc đang diễn: không nhận cú chạm, cũng không kêu
        if (this.state !== KitchenState.Playing) return;
        Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemClick);
        this.cook(item);
    };

    // ------------------------------------------------------------ diễn biến

    private async cook(item: KitchenItem) {
        this.state = KitchenState.Busy;
        this.hand?.stop();
        const pot = this.pot!, round = this.round;
        await item.jumpInto(pot.inside!, pot.mouth!.worldPosition, 420, () => {
            pot.splash();
            Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemDrop);
        });

        const correct = round.correct.indexOf(item) >= 0;
        this.card!.mark(this.placed.length, correct);
        Ply_SoundManager.Ins?.playFx(correct ? FxType.Right : FxType.Wrong);
        if (!correct) {
            await this.fail(item);
            return;
        }

        this.placed.push(item);
        this.trackProgress();
        if (this.placed.length < round.correct.length) {
            this.state = KitchenState.Playing;
            return;
        }
        await this.win();
    }

    private async win() {
        const { pot, character, round } = this;
        await this.wait(0.35);
        pot!.splash(2);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemDrop);
        if (round.winCharacter) {
            await character!.playWin(round.winCharacter, () => {
                if (this.winFx) this.winFx.active = true;
                Ply_SoundManager.Ins?.playFx(FxType.Confetti);
                Ply_SoundManager.Ins?.playFx(round.winFx);
            });
        }
        pot!.splash();
        if (this.winFx) this.winFx.active = false;
        await this.nextRound();
    }

    private async fail(item: KitchenItem) {
        this.fails++;
        AppLovinAnalytics.challengeFailed();
        const entry = this.round.fails.find(f => f.item === item);
        await this.wait(0.2);
        this.pot!.splash(1.5);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemDrop);
        if (entry?.character) {
            await this.character!.playFail(entry.character, entry.rise, () => Ply_SoundManager.Ins?.playFx(entry.fx));
        }
        this.pot!.splash();
        await this.wait(0.15);

        // Replay lượt hiện tại
        this.card!.clearSlots();
        this.putItemsOnTable();
        AppLovinAnalytics.challengeRetry();
        if (!this.isStoreReplay) {
            this.state = KitchenState.Playing;
            return;
        }
        this.enterStoreGate();
        this.showHint();
    }

    private async nextRound() {
        if (this.roundIndex >= this.rounds.length - 1) return;
        for (const item of this.round.items) item.node.active = false;
        this.roundIndex++;
        this.fails = 0;
        const round = this.round;
        this.putItemsOnTable();
        await this.card!.swapRound(round.silhouette, round.slotCount);
        if (!round.storeOnly) {
            this.state = KitchenState.Playing;
            return;
        }
        this.enterStoreGate();
        if (this.tapPoint) this.hand?.tap(this.tapPoint);
        AppLovinAnalytics.endcardShown();
    }

    /** Khoá gameplay: từ đây chạm bất kỳ đâu (kể cả vào item) chỉ mở store. */
    private enterStoreGate() {
        this.state = KitchenState.StoreGate;
        World.ins?.ui?.bindingToStore();
    }

    private putItemsOnTable() {
        this.placed = [];
        const items = this.round.items;
        for (const item of this.allItems()) item.node.active = items.indexOf(item) >= 0;
        for (const item of items) item.resetToTable();
        this.layout!.setRound(this.round);
    }

    // ------------------------------------------------------------ phụ trợ

    /** Đã hết số lần chơi lại của lượt này: có tay chỉ, chạm là ra store. */
    private get isStoreReplay() {
        return this.fails > this.maxReplays;
    }

    /** Tay nhấp vào item đúng đầu tiên chưa bỏ. */
    private showHint() {
        const next = this.round.correct.find(item => this.placed.indexOf(item) < 0);
        if (next) this.hand?.tap(next.visual!);
    }

    private allItems(): KitchenItem[] {
        const all: KitchenItem[] = [];
        for (const round of this.rounds) {
            for (const item of round.items) if (item && all.indexOf(item) < 0) all.push(item);
        }
        return all;
    }

    /** Mỗi mốc chỉ gửi một lần dù người chơi phải làm lại lượt. */
    private trackProgress() {
        const count = this.placed.length, done = count === this.round.correct.length;
        if (this.roundIndex === 0) {
            if (count === 1) this.once('25', () => AppLovinAnalytics.challenge25());
            if (done) this.once('50', () => AppLovinAnalytics.challenge50());
        } else if (this.roundIndex === 1) {
            if (count === 2) this.once('75', () => AppLovinAnalytics.challenge75());
            if (done) this.once('solved', () => AppLovinAnalytics.challengeSolved());
        }
    }

    private once(key: string, send: () => void) {
        if (this.sent.has(key)) return;
        this.sent.add(key);
        send();
    }

    private wait(seconds: number): Promise<void> {
        return new Promise(resolve => this.scheduleOnce(() => resolve(), seconds));
    }
}
