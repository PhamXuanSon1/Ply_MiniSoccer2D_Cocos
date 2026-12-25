import { _decorator, Color, Component, Node, Sprite, SpriteFrame, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { TugSide } from './TugTypes';
const { ccclass, property } = _decorator;

/** Một đầu thanh: avatar viền vàng, và đoạn dây đi ra từ đó. */
@ccclass('TugBarEnd')
export class TugBarEnd {
    @property({ type: Node, tooltip: 'Mặt + viền: thắng thế thì to ra, thất thế thì nhỏ lại' })
    avatar: Node | null = null;

    @property(Sprite)
    face: Sprite | null = null;

    @property({ type: Sprite, tooltip: 'Quầng sáng sau avatar: vàng khi sắp thắng, đỏ khi sắp thua' })
    halo: Sprite | null = null;

    @property({ type: Node, tooltip: 'Tâm đặt ở avatar, để dây đứt thì rơi thõng quanh avatar' })
    pivot: Node | null = null;

    @property({ type: UITransform, tooltip: 'Đoạn dây, Sprite kiểu TILED, anchor ở mép trái' })
    rope: UITransform | null = null;

    @property({ type: Node, tooltip: 'Đầu dây tua ra, chỉ hiện lúc đứt' })
    tip: Node | null = null;

    @property({ type: Node, tooltip: 'Vùng màu trên sân: cúp tới đây là bên này thắng' })
    zone: Node | null = null;

    readonly faceScale = new Vec3(1, 1, 1);
    /** Từ tâm avatar tới đầu dây. */
    reach = 0;
    bump = 0;
}

/**
 * Thanh thế trận: hai avatar đứng yên hai đầu, cúp vàng buộc giữa dây. Ai kéo mạnh hơn thì cuốn dây (và cúp) về phía mình.
 * Dây sờn dần ở chỗ buộc cúp suốt trận, không lành lại. Phân thắng bại thì đứt hẳn, cúp theo về bên thắng.
 */
@ccclass('TugBar')
export class TugBar extends Component {

    @property({ type: TugBarEnd, tooltip: 'Bên trái' })
    ronaldo: TugBarEnd = new TugBarEnd();

    @property({ type: TugBarEnd, tooltip: 'Bên phải' })
    messi: TugBarEnd = new TugBarEnd();

    @property({ type: Sprite, tooltip: 'Khúc dây sờn, nối liền hai đoạn dây' })
    fray: Sprite | null = null;

    @property({ type: [SpriteFrame], tooltip: 'Từ dây lành tới sắp đứt' })
    frayFrames: SpriteFrame[] = [];

    @property({ type: UITransform, tooltip: 'Nền sân cỏ, Sprite kiểu TILED, hai đầu giấu sau avatar' })
    pitch: UITransform | null = null;

    @property({ type: Node, tooltip: 'Cúp vàng, anchor ở quai trên cùng' })
    cup: Node | null = null;

    @property({ type: Node, tooltip: 'Quầng sáng sau cúp' })
    cupGlow: Node | null = null;

    @property({ tooltip: 'Khoảng cách tâm hai avatar. TugLayout đổi theo màn hình' })
    trackWidth = 650;

    @property({ tooltip: 'Lúc thắng hẳn, cúp còn cách tâm avatar bao nhiêu' })
    cupGap = 132;

    @property({ range: [0, 1, 0.05], slide: true, tooltip: 'Bị kéo quá bao nhiêu phần thì avatar nháy đỏ' })
    dangerAt = 0.6;

    @property({ tooltip: 'Màu nháy lúc nguy hiểm' })
    dangerColor = new Color(255, 90, 90);

    @property({ range: [0, 1, 0.01], slide: true, tooltip: 'Mỗi cú giật dây thì avatar bên đó phóng to thêm bao nhiêu' })
    bumpScale = 0.12;

    @property({ range: [0, 0.3, 0.01], slide: true, tooltip: 'Thắng hẳn thì avatar to thêm, thua hẳn thì nhỏ đi bao nhiêu' })
    leadScale = 0.13;

    /** Vân dây lặp lại mỗi chừng này pixel của rope.png: mép các đoạn dây phải nằm ở bội số của nó thì mới liền vân. */
    private static readonly TILE = 96;
    /** Hai sọc cỏ rộng bao nhiêu pixel trong bar_pitch.png. */
    private static readonly STRIPES = 104;
    /** Trận đi được bao nhiêu phần (tới lúc bắt đầu phân thắng bại) thì dây sờn thêm một nấc. */
    private static readonly FRAY_AT = [0.25, 0.6, 1];
    /** Đứt xong, đoạn dây bên thua giật về còn dài tối đa bao nhiêu. */
    private static readonly RECOIL = 190;
    private static readonly GOLD = new Color(255, 214, 60);
    private static readonly RED = new Color(255, 36, 36);

    /** -1..1 theo trục x: âm = Ronaldo đang kéo được. */
    private value = 0;
    private phase = 0;
    private stage = 0;
    private frayPop = 0;
    private frayScale = 1;
    private swing = 0;
    private swingSpeed = 0;
    private winner: TugSide | 0 = 0;
    private readonly cupHome = new Vec3();
    private readonly tint = new Color();

    onLoad() {
        for (const end of [this.ronaldo, this.messi]) {
            end.faceScale.set(end.avatar!.scale);
            end.tip!.active = false;
        }
        this.frayScale = this.fray!.node.scale.x;
        this.cupHome.set(this.cup!.position);
    }

    /** Một bên vừa giật dây: avatar bên đó nảy lên, cúp lắc theo. */
    punch(ronaldo: boolean) {
        (ronaldo ? this.ronaldo : this.messi).bump = 1;
        this.swingSpeed += ronaldo ? 70 : -70;
        // Dây càng sờn thì mỗi cú giật càng rung mạnh
        this.frayPop = Math.max(this.frayPop, 0.15 * this.stage);
    }

    /** progress 0..1: trận đã đi được bao nhiêu. Dây chỉ sờn thêm, không bao giờ lành lại. */
    wear(progress: number) {
        const { FRAY_AT } = TugBar;
        if (this.stage >= FRAY_AT.length || progress < FRAY_AT[this.stage]) return;
        this.stage++;
        this.frayPop = 1;
        this.fray!.spriteFrame = this.frayFrames[this.stage];
    }

    /** offset -1..1, cùng chiều với TugArena.tick: âm = Ronaldo đang kéo được. */
    set(offset: number, dt: number) {
        const goal = Math.max(-1, Math.min(1, offset)), prev = this.value;
        this.value += (goal - prev) * (1 - Math.exp(-dt * 14));
        this.swingSpeed -= (this.value - prev) * 420;
    }

    /** Dây đứt ở chỗ buộc cúp: đoạn bên thua giật về rồi rơi thõng, cúp theo đoạn còn lại về bên thắng. */
    finish(winner: TugSide) {
        if (this.winner) return;
        this.winner = winner;
        const won = this.end(winner), lost = this.end(-winner as TugSide), cup = this.cup!;
        this.fray!.node.active = false;
        won.tip!.active = lost.tip!.active = true;
        tween(lost.pivot!).to(0.42, { angle: winner * -78 }, { easing: 'quadIn' }).to(0.5, { angle: winner * -66 }, { easing: 'elasticOut' }).start();
        tween(lost).to(0.3, { reach: Math.min(lost.reach, TugBar.RECOIL) }, { easing: 'quadOut' }).start();
        tween(won).delay(0.08).to(0.45, { reach: 0 }, { easing: 'quadIn' }).call(() => { won.pivot!.active = false; }).start();
        const opacity = this.cupGlow!.getComponent(UIOpacity) ?? this.cupGlow!.addComponent(UIOpacity);
        tween(opacity).delay(0.2).to(0.25, { opacity: 0 }).start();
        tween(cup).delay(0.08)
            .to(0.45, { position: new Vec3(winner * this.trackWidth / 2, 20, 0), scale: new Vec3(cup.scale.x * 0.45, cup.scale.y * 0.45, 1) }, { easing: 'quadIn' })
            .call(() => { cup.active = false; won.bump = 2.2; })
            .start();
    }

    // Tự chạy cả lúc đang chọn thẻ, để dây vẫn đung đưa và bên sắp thua vẫn nháy
    update(dt: number) {
        dt = Math.min(dt, 1 / 30);
        const danger = this.winner ? 1 : Math.max(0, (Math.abs(this.value) - this.dangerAt) / (1 - this.dangerAt));
        this.phase = danger > 0 ? this.phase + dt * Math.PI * 2 * (2.5 + 2.5 * danger) : 0;
        const blink = (1 - Math.cos(this.phase)) / 2;
        for (const side of [TugSide.Ronaldo, TugSide.Messi]) this.showEnd(side, danger, blink, dt);

        // Chẵn sọc để hai đầu sân cân nhau
        const { STRIPES } = TugBar;
        this.pitch!.width = Math.round(this.trackWidth / this.pitch!.node.scale.x / STRIPES) * STRIPES;

        if (this.winner) {
            this.placeRope(TugSide.Ronaldo);
            this.placeRope(TugSide.Messi);
            return;
        }
        const x = this.value * (this.trackWidth / 2 - this.cupGap);
        this.slideRope(x, dt);
        this.hangCup(x, dt);
    }

    private end(side: TugSide): TugBarEnd {
        return side === TugSide.Ronaldo ? this.ronaldo : this.messi;
    }

    private showEnd(side: TugSide, danger: number, blink: number, dt: number) {
        const end = this.end(side), lead = (this.winner || this.value) * side, x = side * this.trackWidth / 2;
        end.bump *= Math.exp(-dt * 11);
        const s = 1 + this.leadScale * lead + this.bumpScale * end.bump + (lead < 0 ? 0.05 * blink : 0);
        end.avatar!.setPosition(x, 0);
        end.avatar!.setScale(end.faceScale.x * s, end.faceScale.y * s, 1);
        end.pivot!.setPosition(x, 0);
        end.zone!.setPosition(x - side * this.cupGap, 0);

        end.face!.color = Color.lerp(this.tint, Color.WHITE, this.dangerColor, lead < 0 ? blink : 0);
        const halo = end.halo!, glow = lead < 0 ? blink : Math.min(1, danger * 2) * 0.8;
        halo.node.setPosition(x, 0);
        this.tint.set(lead < 0 ? TugBar.RED : TugBar.GOLD);
        this.tint.a = danger > 0 ? 255 * glow : 0;
        halo.color = this.tint;
    }

    // ------------------------------------------------------------ dây

    /** Cả sợi dây trượt theo cúp: khúc sờn nằm ở `x`, hai đoạn dây đi từ hai avatar tới mép khúc đó. */
    private slideRope(x: number, dt: number) {
        const tile = TugBar.TILE * this.frayScale, home = this.trackWidth / 2, fray = this.fray!.node;
        this.frayPop *= Math.exp(-dt * 9);
        fray.setPosition(x, 0);
        // Chỉ phình theo chiều dọc để hai mép vẫn liền với dây
        fray.setScale(this.frayScale, this.frayScale * (1 + 0.45 * this.frayPop), 1);
        this.ronaldo.reach = home + x - tile;
        this.messi.reach = home - x - tile;
        this.placeRope(TugSide.Ronaldo);
        this.placeRope(TugSide.Messi);
    }

    private placeRope(side: TugSide) {
        const { rope, tip, reach } = this.end(side), k = rope!.node.scale.x, tile = TugBar.TILE * k;
        if (side === TugSide.Ronaldo) {
            // Vân bắt đầu từ mép trái nên bề dài phải chẵn vân, phần lẻ giấu sau avatar
            const n = Math.max(0, Math.round(reach / tile));
            rope!.width = n * TugBar.TILE;
            rope!.node.setPosition(reach - n * tile, 0);
            tip!.setPosition(reach + tile / 2, 0);
        } else {
            rope!.width = Math.max(0, reach) / k;
            rope!.node.setPosition(-reach, 0);
            tip!.setPosition(-reach - tile / 2, 0);
        }
    }

    // ------------------------------------------------------------ cúp

    private hangCup(x: number, dt: number) {
        this.swingSpeed += (-this.swing * 60 - this.swingSpeed * 4) * dt;
        this.swing = Math.max(-22, Math.min(22, this.swing + this.swingSpeed * dt));
        this.cup!.setPosition(x, this.cupHome.y);
        this.cup!.angle = this.swing;
        this.cupGlow!.setPosition(x, this.cupGlow!.position.y);
    }
}
