import { _decorator, Color, Component, Enum, Label, Node, Tween, tween, UITransform, Vec3 } from 'cc';
import { IntroLogo } from '../../Intro/IntroLogo';
import { World } from '../../Manager/World';
import { AppLovinAnalytics } from '../../Tool/AppLovinAnalytics';
import { gc } from '../../Tool/GameController';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { PickPanel } from './PickPanel';
import { TugArena } from './TugArena';
import { TugBar } from './TugBar';
import { TugEndcard } from './TugEndcard';
import { TugHelpers } from './TugHelpers';
import { TugLayout } from './TugLayout';
import { DEFAULT_TUG, TugSim } from './TugSim';
import { TugSide, TugState } from './TugTypes';
import { VsScreen } from './VsScreen';
const { ccclass, property } = _decorator;

/** Lúc nào thì chạm đâu cũng ra store. */
export enum StoreMode {
    /** Chơi hết trận, hiện endcard. */
    HetTran,
    /** Hiện thẻ trợ giúp lần 2: không chọn được thẻ nữa. */
    TroGiupLan2,
}
Enum(StoreMode);

/** Một nấc của chữ giục tap. Càng về sau càng gấp. */
@ccclass('TugTapStage')
export class TugTapStage {
    @property({ min: 0, tooltip: 'Từ giây kéo co thứ mấy (không tính lúc dừng chọn thẻ)' })
    at = 0;

    @property
    text = '';

    @property
    color = new Color(255, 255, 255);

    @property({ min: 0.05, tooltip: 'Mỗi nhịp phồng / xẹp dài bao lâu (giây)' })
    beat = 0.18;

    @property({ min: 0, tooltip: 'Phồng to thêm bao nhiêu. Chữ dài thì tự giảm để không chạm mép màn hình' })
    swell = 0.1;

    @property({ min: 0, tooltip: 'Lắc qua lại bao nhiêu độ' })
    shake = 0;

    static of(at: number, text: string, color: Color, beat: number, swell: number, shake: number) {
        return Object.assign(new TugTapStage(), { at, text, color, beat, swell, shake });
    }
}

/** Chữ rộng tối đa bao nhiêu, theo bề ngang thiết kế 1080. */
const TAP_TEXT_MAX = 1050;

const TAP_SOUNDS = [FxType.TapPull1, FxType.TapPull2, FxType.TapPull3];

/**
 * GOAT Tug of War: chọn nhân vật -> màn VS -> tap kéo co -> 2 lượt thẻ trợ giúp -> đua sát nút -> endcard (hoặc dừng ở lượt thẻ 2, xem StoreMode).
 * TugSim tính lực, TugArena / TugBar chỉ hiển thị.
 */
@ccclass('TugGameManager')
export class TugGameManager extends Component {

    @property({ type: IntroLogo, tooltip: 'Logo bay vào lúc mở game: xong thì mới hiện màn chọn nhân vật. Trống = hiện ngay' })
    introLogo: IntroLogo | null = null;

    @property(PickPanel)
    choosePanel: PickPanel | null = null;

    @property({ type: VsScreen, tooltip: 'Chuyển cảnh VS sau khi chọn nhân vật' })
    vsScreen: VsScreen | null = null;

    @property(PickPanel)
    cardPanel: PickPanel | null = null;

    @property(TugArena)
    arena: TugArena | null = null;

    @property(TugHelpers)
    helpers: TugHelpers | null = null;

    @property(TugLayout)
    layout: TugLayout | null = null;

    @property(TugBar)
    bar: TugBar | null = null;

    @property(TugEndcard)
    endcard: TugEndcard | null = null;

    @property({ type: Node, tooltip: 'Vùng nhận tap phủ kín màn hình' })
    tapArea: Node | null = null;

    @property({ type: Label, tooltip: 'Chữ giục tap, nội dung lấy theo tapStages' })
    tapText: Label | null = null;

    @property({ type: [TugTapStage], tooltip: 'Chữ giục tap đổi dần theo thời gian, xếp theo thứ tự giây tăng dần' })
    tapStages: TugTapStage[] = [
        TugTapStage.of(0, 'TAP FAST!', new Color(255, 255, 255), 0.18, 0.1, 0),
        TugTapStage.of(4, 'TAP FASTER!', new Color(255, 222, 50), 0.13, 0.1, 0),
        TugTapStage.of(7, 'TAP FASTEEEER!!!!!', new Color(255, 104, 48), 0.085, 0.08, 1.6),
    ];

    @property({ type: Node, tooltip: 'Pháo giấy lúc thắng' })
    winFx: Node | null = null;

    @property({ group: 'Balance', tooltip: 'Giây kéo co thì hiện thẻ lần 1' })
    firstCardAt = 4;

    @property({ group: 'Balance', tooltip: 'Giây kéo co thì hiện thẻ lần 2 (giữa trận)' })
    secondCardAt = 9;

    @property({ group: 'Balance', tooltip: 'Từ giây này bắt đầu phân thắng bại' })
    decideAt = 15;

    @property({ group: 'Balance', tooltip: 'Đoạn cuối phải tap mấy lần / giây mới thắng (thẻ trợ giúp làm lệch một chút)' })
    tapsToWin = 3.2;

    @property({ type: StoreMode, group: 'Store', tooltip: 'HetTran: chơi hết trận, hiện endcard rồi chạm đâu cũng ra store.\nTroGiupLan2: thẻ trợ giúp hiện lần 2 thì chạm đâu cũng ra store, không chọn thẻ được nữa' })
    storeMode = StoreMode.HetTran;

    @property({ group: 'Store', min: 0, tooltip: 'TroGiupLan2: thẻ hiện bao lâu (giây) thì mới nhận chạm, để người đang tap dồn dập không bị nhảy ra store ngoài ý muốn' })
    storeTapDelay = 0.6;

    private state = TugState.Intro;
    private user = TugSide.Ronaldo;
    private sim: TugSim | null = null;
    private cardsShown = 0;
    private lastTap = 0;
    private tapStage = 0;
    private sentDecide = false;
    private taps = 0;
    private readonly tapTextScale = new Vec3(1, 1, 1);

    onLoad() {
        this.tapTextScale.set(this.tapText!.node.scale);
        // Scene có thể được lưu lúc đang xem một cảnh bất kỳ (TugSceneEditor): luôn đưa về đầu game
        for (const n of this.endcard!.node.children) n.active = false;
        this.tapArea!.on(Node.EventType.TOUCH_START, this.onTap, this);
        for (const n of [this.arena?.node, this.vsScreen?.node, this.choosePanel?.node, this.cardPanel?.node, this.bar?.node, this.tapText?.node, this.winFx]) if (n) n.active = false;
    }

    start() {
        if (this.introLogo?.IsPending) this.introLogo.node.once('intro-logo-finished', this.choosePlayer, this);
        else this.choosePlayer();
    }

    update(dt: number) {
        dt = Math.min(dt, 0.05);
        const sim = this.sim;
        if (this.state === TugState.Ended) return;
        if (this.state === TugState.Pulling && sim && !gc?.stopped) {
            sim.step(dt);
            const rival = -this.user as TugSide;
            if (this.arena!.rivalPull(dt, rival, sim.clock > this.secondCardAt ? 0.22 : 0.42)) this.bar!.punch(rival === TugSide.Ronaldo);
            this.arena!.tick(dt, sim.pos * this.user);
            this.bar!.set(sim.pos * this.user, dt);
            this.bar!.wear(sim.clock / this.decideAt);
            this.checkProgress(sim);
            return;
        }
        // Đang chờ: hai bên vẫn gồng, dây đứng yên
        if (this.state === TugState.Ready) this.arena!.tick(dt, 0);
    }

    // ------------------------------------------------------------ luồng

    private async choosePlayer() {
        if (!this.isValid) return;
        this.state = TugState.Choosing;
        const index = await this.choosePanel!.open();
        if (!this.isValid) return;
        AppLovinAnalytics.challengeStarted();
        this.user = index === 0 ? TugSide.Ronaldo : TugSide.Messi;
        this.sim = new TugSim({
            ...DEFAULT_TUG,
            lateStart: this.secondCardAt,
            decideStart: this.decideAt,
            winEffort: this.tapsToWin / DEFAULT_TUG.fullTapRate,
        });
        await this.vsScreen!.play(this.user, () => {
            this.choosePanel!.close();
            this.arena!.node.active = true;
        }, () => {
            // Từ đây hai bên bắt đầu gồng; màn VS còn che nên chưa tap được
            this.state = TugState.Ready;
            this.arena!.ronaldo!.pull(1.6);
            this.arena!.messi!.pull(1.6);
            this.dropBar();
        });
        if (!this.isValid) return;
        this.showTapStage(0);
    }

    /** Thanh lực rơi từ trên xuống đúng chỗ đã căn. */
    private dropBar() {
        const n = this.bar!.node, home = n.position.clone();
        n.active = true;
        this.bar!.set(0, 1);
        n.setPosition(home.x, home.y + 700);
        tween(n).delay(0.05).to(0.35, { position: home }, { easing: 'backOut' }).start();
    }

    private onTap() {
        if (gc?.stopped) return;
        this.lastTap = Date.now();
        if (this.state === TugState.Ready) this.state = TugState.Pulling;
        if (this.state !== TugState.Pulling) return;
        this.sim!.tap();
        this.arena!.userPull(this.user);
        this.bar!.punch(this.user === TugSide.Ronaldo);
        this.playTapSound();
    }

    /** Luân phiên 3 tiếng, to nhỏ khác nhau một chút để tap nhanh không bị đều như máy. Nửa sau trận thêm tiếng nặng. */
    private playTapSound() {
        const sound = Ply_SoundManager.Ins, n = this.taps++;
        sound?.playFxOneShot(TAP_SOUNDS[n % TAP_SOUNDS.length], 0.75 + Math.random() * 0.25);
        if (n % 3 === 0 && this.sim!.clock >= this.secondCardAt) sound?.playFxOneShot(FxType.TapHeavy, 0.8);
    }

    /** Đổi sang nấc chữ mới: bật to lên rồi phập phồng theo nhịp của nấc đó. */
    private showTapStage(index: number) {
        const stage = this.tapStages[index];
        if (!stage) return;
        this.tapStage = index;
        const label = this.tapText!, n = label.node, base = this.tapTextScale;
        label.string = stage.text;
        label.color = stage.color;
        n.active = true;
        // Đo bề rộng ngay để chữ dài không tràn màn hình
        label.updateRenderData(true);
        const room = TAP_TEXT_MAX / Math.max(1, n.getComponent(UITransform)!.width * base.x);
        const scaled = (k: number) => new Vec3(base.x * Math.min(k, room), base.y * Math.min(k, room), 1);
        const { beat, swell, shake } = stage;
        Tween.stopAllByTarget(n);
        n.angle = 0;
        // Không nối bằng then(): Cocos nhảy thẳng tới cuối khi trong chuỗi có tween lặp vô hạn
        const beatForever = () => tween(n)
            .to(beat, { scale: scaled(1 + swell), angle: shake }, { easing: 'sineInOut' })
            .to(beat, { scale: scaled(1), angle: -shake }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        n.setScale(scaled(index ? 1.35 : 1));
        if (index) tween(n).to(0.22, { scale: scaled(1) }, { easing: 'quadOut' }).call(beatForever).start();
        else beatForever();
        if (index > 0 && index === this.tapStages.length - 1) Ply_SoundManager.Ins?.playFx(FxType.Huh);
    }

    private checkProgress(sim: TugSim) {
        if (sim.result) {
            this.finish(sim.result > 0);
            return;
        }
        const next = this.cardsShown === 0 ? this.firstCardAt : this.secondCardAt;
        if (this.cardsShown < 2 && sim.clock >= next) {
            this.pickCard();
            return;
        }
        const later = this.tapStages[this.tapStage + 1];
        if (later && sim.clock >= later.at) this.showTapStage(this.tapStage + 1);
        if (!this.sentDecide && sim.deciding) {
            this.sentDecide = true;
            AppLovinAnalytics.challenge75();
        }
    }

    private async pickCard() {
        this.state = TugState.PickingCard;
        this.cardsShown++;
        this.tapText!.node.active = false;
        if (this.cardsShown === 2 && this.storeMode === StoreMode.TroGiupLan2) {
            this.endAtHelp();
            return;
        }
        const type = await this.cardPanel!.open();
        if (!this.isValid) return;
        this.cardPanel!.remove(type);
        if (this.cardsShown === 1) AppLovinAnalytics.challenge25();
        else AppLovinAnalytics.challenge50();
        this.helpers!.play(type, this.user, this.sim!);
        this.tapText!.node.active = true;
        this.state = TugState.Pulling;
    }

    /** Trận dừng ở màn thẻ lần 2: đây là màn cuối, chạm đâu cũng ra store. */
    private endAtHelp() {
        AppLovinAnalytics.challenge50();
        this.cardPanel!.openAsButton(() => World.ins?.ui?.onEndGameTap(), this.storeTapDelay);
        AppLovinAnalytics.endcardShown();
    }

    private async finish(win: boolean) {
        this.state = TugState.Ended;
        this.tapText!.node.active = false;
        this.helpers!.stop();
        this.layout!.center();
        this.bar!.finish((win ? this.user : -this.user) as TugSide);
        if (win) AppLovinAnalytics.challengeSolved();
        else AppLovinAnalytics.challengeFailed();

        await this.arena!.finish((win ? -this.user : this.user) as TugSide);
        if (win) {
            if (this.winFx) this.winFx.active = true;
            Ply_SoundManager.Ins?.playFx(FxType.Confetti);
            Ply_SoundManager.Ins?.playFx(this.user === TugSide.Ronaldo ? FxType.Siuu : FxType.ManHappy);
        }
        await this.wait(1.3);
        // Người chơi còn đang tap dồn dập: đợi ngừng tay để không bị nhảy ra store ngoài ý muốn
        for (let i = 0; i < 6 && Date.now() - this.lastTap < 350; i++) await this.wait(0.2);
        if (!this.isValid) return;

        // Vùng tap phủ kín màn hình: còn bật thì nuốt hết chạm, endcard không ra store được
        this.tapArea!.active = false;
        this.bar!.node.active = false;
        this.arena!.node.active = false;
        this.endcard!.prepare(this.user, win);
        if (win) World.ins?.ui?.onWin(null);
        else World.ins?.ui?.onLose();
        AppLovinAnalytics.endcardShown();
    }

    // ------------------------------------------------------------ phụ trợ

    private wait(seconds: number): Promise<void> {
        return new Promise(resolve => this.scheduleOnce(() => resolve(), seconds));
    }
}
