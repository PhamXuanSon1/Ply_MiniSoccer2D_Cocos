import { _decorator, Component, input, Input, Node } from 'cc';
import { World } from '../../Manager/World';
import { AppLovinAnalytics } from '../../Tool/AppLovinAnalytics';
import { gc } from '../../Tool/GameController';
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
 *  - Sai từ `storeAfterFails` lần trong cùng lượt -> tay chỉ item đúng, chạm bất kỳ đâu mở store.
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

    @property({ type: Node, tooltip: 'Chỗ tay nhấp ở lượt cuối' })
    tapPoint: Node | null = null;

    @property({ min: 0, tooltip: 'Chữ hook hiện bao lâu (giây)' })
    hookTime = 2;

    @property({ min: 1, step: 1, tooltip: 'Sai từ bao nhiêu lần trong một lượt thì hiện tay chỉ + chạm là ra store' })
    storeAfterFails = 2;

    private state = KitchenState.Intro;
    private roundIndex = 0;
    private fails = 0;
    private placed: KitchenItem[] = [];
    private touched = false;
    /** Item đang nhảy vào nồi, chưa biết đúng / sai. */
    private isCooking = false;
    /** Item được chạm trong lúc item trước còn đang nhảy. */
    private queued: KitchenItem | null = null;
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
        this.hook!.play(() => this.pot!.splash());
        this.scheduleOnce(this.endIntro, this.hookTime);
    }

    // ------------------------------------------------------------ thao tác

    /** Trình duyệt chặn âm thanh trước lần chạm đầu nên tiếng sôi bắt đầu từ đây. */
    private onFirstTouch() {
        if (this.touched) return;
        this.touched = true;
        this.offFirstTouch();
        Ply_SoundManager.Ins?.playLoopFx(FxType.Boil);
        AppLovinAnalytics.challengeStarted();
        this.endIntro();
    }

    private offFirstTouch() {
        input.off(Input.EventType.TOUCH_START, this.onFirstTouch, this);
        input.off(Input.EventType.MOUSE_DOWN, this.onFirstTouch, this);
    }

    private readonly endIntro = () => {
        if (this.state !== KitchenState.Intro) return;
        this.unschedule(this.endIntro);
        this.state = KitchenState.Playing;
        this.hook!.end();
        this.showHint();
    };

    private readonly onTap = (item: KitchenItem) => {
        if (gc && gc.stopped) return;
        this.endIntro();
        if (this.state === KitchenState.Playing) this.cook(item);
        // Item trước còn đang nhảy: nhớ lại, lát nữa nhảy tiếp thay vì bỏ qua cú chạm
        else if (this.isCooking) this.queued = item;
    };

    // ------------------------------------------------------------ diễn biến

    private async cook(item: KitchenItem) {
        this.state = KitchenState.Busy;
        this.isCooking = true;
        this.queued = null;
        this.hand?.stop();
        const pot = this.pot!, round = this.round;
        await item.jumpInto(pot.inside!, pot.mouth!.worldPosition, 420, () => {
            pot.splash();
            Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemDrop);
        });

        this.isCooking = false;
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
            const next = this.queued;
            if (next && !next.used) this.cook(next);
            else if (this.isStoreReplay) this.showHint();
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
        if (entry?.character) await this.character!.playFail(entry.character, entry.rise);
        this.pot!.splash();
        await this.wait(0.15);

        // Replay lượt hiện tại
        this.card!.clearSlots();
        this.putItemsOnTable();
        AppLovinAnalytics.challengeRetry();
        this.state = KitchenState.Playing;
        if (this.isStoreReplay) {
            this.showHint();
            World.ins?.ui?.bindingToStore();
        }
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
        this.state = KitchenState.StoreGate;
        if (this.tapPoint) this.hand?.tap(this.tapPoint);
        World.ins?.ui?.bindingToStore();
        AppLovinAnalytics.endcardShown();
    }

    private putItemsOnTable() {
        this.placed = [];
        const items = this.round.items;
        for (const item of this.allItems()) item.node.active = items.indexOf(item) >= 0;
        for (const item of items) item.resetToTable();
        this.layout!.setRound(this.round);
    }

    // ------------------------------------------------------------ phụ trợ

    /** Đã sai đủ số lần trong lượt này: replay có tay chỉ, chạm là ra store. */
    private get isStoreReplay() {
        return this.fails >= this.storeAfterFails;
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
