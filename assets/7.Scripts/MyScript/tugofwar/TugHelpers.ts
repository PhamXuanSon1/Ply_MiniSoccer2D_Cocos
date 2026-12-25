import { _decorator, Component, Label, Node, Sprite, SpriteFrame, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { TugArena } from './TugArena';
import { TugSim } from './TugSim';
import { HelperType, TugSide } from './TugTypes';
const { ccclass, property } = _decorator;

/** Node của các cảnh thẻ cho một phía user. Vị trí, scale căn thẳng trong scene. */
@ccclass('TugHelperSet')
export class TugHelperSet {
    @property({ type: Node, tooltip: 'Yamal ôm loa, đứng cạnh đối thủ' })
    yamal: Node | null = null;

    @property({ type: Node, tooltip: 'Neymar nắm dây' })
    neymarPull: Node | null = null;

    @property({ type: Node, tooltip: 'Neymar ôm chân lăn' })
    neymarRoll: Node | null = null;

    @property({ type: Label, tooltip: 'Chữ bật ra khi thẻ có tác dụng' })
    popup: Label | null = null;
}

/** Ba người trợ giúp: Yamal giúp thật, Mbappé chỉ chạy ngang, Neymar ăn vạ. */
@ccclass('TugHelpers')
export class TugHelpers extends Component {

    @property(TugArena)
    arena: TugArena | null = null;

    @property({ type: TugHelperSet, tooltip: 'Khi user là Ronaldo' })
    ronaldo: TugHelperSet = new TugHelperSet();

    @property({ type: TugHelperSet, tooltip: 'Khi user là Messi' })
    messi: TugHelperSet = new TugHelperSet();

    @property({ type: Node, tooltip: 'Mbappé đeo mặt nạ. Chạy từ mbappeFrom, qua đúng chỗ đặt node này, tới mbappeTo' })
    mbappe: Node | null = null;

    @property({ type: Node, tooltip: 'Điểm Mbappé chạy vào. Còn thấy trên màn hình thì game tự đẩy ra ngoài mép' })
    mbappeFrom: Node | null = null;

    @property({ type: Node, tooltip: 'Điểm Mbappé chạy ra. Còn thấy trên màn hình thì game tự đẩy ra ngoài mép' })
    mbappeTo: Node | null = null;

    @property({ min: 0.2, tooltip: 'Mbappé chạy hết đường trong bao lâu (giây)' })
    mbappeTime = 1.9;

    @property(SpriteFrame)
    noteFrame: SpriteFrame | null = null;

    @property({ tooltip: 'Yamal: phe user được kéo thêm bao nhiêu (1 = tới lúc ngã)' })
    yamalBoost = 0.35;

    @property({ tooltip: 'Neymar: phe user tụt bao nhiêu' })
    neymarDrop = 0.4;

    @property({ tooltip: 'Tác dụng kéo dài (giây)' })
    effectTime = 3;

    @property({ min: 0, tooltip: 'Neymar: tiếng chấn thương xong bao lâu thì khóc (giây)' })
    cryDelay = 0.4;

    /** Nửa chiều rộng nhìn thấy, theo toạ độ sân. TugLayout cập nhật. */
    halfWidth = 660;

    /** Vị trí, scale đã căn trong scene. */
    private readonly homes = new Map<Node, { pos: Vec3; scale: Vec3 }>();
    private set = this.ronaldo;
    /** Yamal đang đứng nhảy: giữ ở giữa màn hình. */
    private dancer: Node | null = null;

    onLoad() {
        for (const n of this.actors()) {
            this.homes.set(n, { pos: n.position.clone(), scale: n.scale.clone() });
            n.active = false;
        }
    }

    /** Sân lia theo dây, nên giữa màn hình không cố định theo toạ độ sân. */
    private get middleX() {
        const { position, scale } = this.arena!.node;
        return -position.x / scale.x;
    }

    lateUpdate(dt: number) {
        const popup = this.set.popup?.node;
        if (popup?.active) popup.setPosition(this.middleX + this.homes.get(popup)!.pos.x, popup.position.y);
        if (!this.dancer) return;
        const { x, y } = this.dancer.position, goal = this.middleX + this.homes.get(this.dancer)!.pos.x;
        this.dancer.setPosition(x + (goal - x) * (1 - Math.exp(-dt * 8)), y);
    }

    play(type: HelperType, user: TugSide, sim: TugSim) {
        this.set = user === TugSide.Ronaldo ? this.ronaldo : this.messi;
        if (type === HelperType.Yamal) this.playYamal(user, sim);
        else if (type === HelperType.Mbappe) this.playMbappe();
        else this.playNeymar(user, sim);
    }

    private actors(): Node[] {
        const all: Node[] = [this.mbappe!];
        for (const s of [this.ronaldo, this.messi]) all.push(s.yamal!, s.neymarPull!, s.neymarRoll!, s.popup!.node);
        return all;
    }

    /** Trận xong thì dọn hết người trợ giúp. */
    stop() {
        this.unscheduleAllCallbacks();
        this.dancer = null;
        this.arena!.ronaldo!.setDancing(false);
        this.arena!.messi!.setDancing(false);
        Ply_SoundManager.Ins?.stopFx(FxType.SpeakerMusic);
        for (const n of this.actors()) {
            if (!n.active) continue;
            Tween.stopAllByTarget(n);
            const op = this.opacity(n);
            tween(op).to(0.25, { opacity: 0 }).call(() => { n.active = false; op.opacity = 255; }).start();
        }
    }

    // ------------------------------------------------------------ Yamal

    private playYamal(user: TugSide, sim: TugSim) {
        const n = this.set.yamal!, { pos, scale } = this.homes.get(n)!, rival = this.arena!.puller(-user as TugSide);
        const edge = this.halfWidth + 420;
        this.show(n, -edge, pos.y);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.CardWhoosh);
        this.run(n, [new Vec3(this.middleX + pos.x, pos.y, 0)], 0.9, () => {
            this.dancer = n;
            sim.applyBoost(this.yamalBoost, this.effectTime, 0.05);
            rival.setDancing(true);
            Ply_SoundManager.Ins?.playLoopFx(FxType.SpeakerMusic);
            this.say('PARTY TIME!');
            tween(n)
                .to(0.13, { scale: new Vec3(scale.x * 1.06, scale.y * 0.92, 1) }, { easing: 'sineInOut' })
                .to(0.13, { scale: new Vec3(scale.x * 0.97, scale.y * 1.06, 1) }, { easing: 'sineInOut' })
                .union().repeatForever().start();
            this.schedule(this.emitNote, 0.22, Math.floor(this.effectTime / 0.22) - 1);
            this.scheduleOnce(() => {
                rival.setDancing(false);
                Ply_SoundManager.Ins?.stopFx(FxType.SpeakerMusic);
                this.dancer = null;
                Tween.stopAllByTarget(n);
                n.setScale(scale);
                this.run(n, [new Vec3(edge, pos.y, 0)], 0.8, () => { n.active = false; });
            }, this.effectTime);
        });
    }

    private readonly emitNote = () => {
        const from = this.set.yamal!;
        const n = new Node('Note');
        n.layer = from.layer;
        n.setParent(from.parent!);
        const ut = n.addComponent(UITransform);
        const sprite = n.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = this.noteFrame;
        ut.setContentSize(70, 80);
        n.setPosition(from.position.x - 60 + (Math.random() - 0.5) * 200, from.position.y + 330);
        n.angle = (Math.random() - 0.5) * 50;
        const op = n.addComponent(UIOpacity);
        tween(n).by(1, { position: new Vec3((Math.random() - 0.5) * 220, 300, 0) }, { easing: 'sineOut' }).call(() => n.destroy()).start();
        tween(op).delay(0.6).to(0.38, { opacity: 0 }).start();
    };

    // ------------------------------------------------------------ Mbappé

    private playMbappe() {
        const n = this.mbappe!, spot = this.homes.get(n)!.pos, out = this.halfWidth + 480;
        const from = this.offscreen(this.mbappeFrom!.position, spot.x, out), to = this.offscreen(this.mbappeTo!.position, spot.x, out);
        this.show(n, from.x, from.y);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.CardWhoosh);
        this.run(n, [spot, to], this.mbappeTime, () => { n.active = false; }, () => {
            this.say('...WHAT?!');
            Ply_SoundManager.Ins?.playFx(FxType.Hehe);
        });
    }

    /** Đẩy điểm đầu / cuối ra khỏi màn hình nếu màn rộng hơn lúc căn. */
    private offscreen(p: Readonly<Vec3>, middle: number, out: number): Vec3 {
        return new Vec3(p.x < middle ? Math.min(p.x, -out) : Math.max(p.x, out), p.y, 0);
    }

    // ------------------------------------------------------------ Neymar

    private playNeymar(user: TugSide, sim: TugSim) {
        const n = this.set.neymarPull!, roll = this.set.neymarRoll!;
        const { x, y } = this.homes.get(n)!.pos, rollHome = this.homes.get(roll)!.pos;
        const edge = this.halfWidth + 480;
        this.show(n, user * edge, y);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.CardWhoosh);
        tween(n)
            .to(0.55, { position: new Vec3(x, y, 0) }, { easing: 'quadOut' })
            .by(0.16, { position: new Vec3(user * 26, 0, 0) }, { easing: 'quadOut' })
            .by(0.16, { position: new Vec3(-user * 26, 0, 0) })
            .by(0.16, { position: new Vec3(user * 26, 0, 0) }, { easing: 'quadOut' })
            .to(0.22, { angle: user * 55 }, { easing: 'quadIn' })
            .call(() => {
                n.active = false;
                n.angle = 0;
                sim.applyBoost(-this.neymarDrop, this.effectTime, -0.05);
                this.say('OUCH!!!');
                Ply_SoundManager.Ins?.playFxOneShot(FxType.Injury);
                this.scheduleOnce(() => Ply_SoundManager.Ins?.playFx(FxType.Cry), this.cryDelay);
                this.rollAround(roll, rollHome.x, rollHome.y, user, edge);
            })
            .start();
    }

    private rollAround(roll: Node, x: number, y: number, user: TugSide, edge: number) {
        this.show(roll, x, y);
        const beat = this.effectTime / 6;
        tween(roll)
            .to(beat, { position: new Vec3(x + 90, y, 0), angle: -22 }, { easing: 'sineInOut' })
            .to(beat, { position: new Vec3(x - 90, y, 0), angle: 22 }, { easing: 'sineInOut' })
            .union().repeat(3)
            .to(0.8, { position: new Vec3(user * edge, y, 0), angle: -user * 360 }, { easing: 'quadIn' })
            .call(() => { roll.active = false; roll.angle = 0; })
            .start();
    }

    // ------------------------------------------------------------ phụ trợ

    private show(n: Node, x: number, y: number) {
        Tween.stopAllByTarget(n);
        this.opacity(n).opacity = 255;
        n.setPosition(x, y);
        n.setScale(this.homes.get(n)!.scale);
        n.angle = 0;
        n.active = true;
    }

    /** Chạy đều qua lần lượt các điểm, nhún theo bước chân. onFirst gọi lúc tới điểm đầu tiên. */
    private run(n: Node, points: Vec3[], time: number, onDone: () => void, onFirst?: () => void) {
        const path = [n.position.clone(), ...points];
        const lengths = points.map((p, i) => Vec3.distance(path[i], p));
        const total = Math.max(1, lengths.reduce((a, b) => a + b, 0)), at = new Vec3();
        tween(n)
            .to(time, {}, {
                onUpdate: (_target?: object, ratio?: number) => {
                    const t = ratio ?? 0, step = t * time * Math.PI * 2 * 2.2;
                    let left = t * total, i = 0;
                    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
                    if (i > 0 && onFirst) { onFirst(); onFirst = undefined; }
                    Vec3.lerp(at, path[i], path[i + 1], Math.min(1, left / Math.max(1, lengths[i])));
                    n.setPosition(at.x, at.y + Math.abs(Math.sin(step)) * 34);
                    n.angle = Math.sin(step) * 4;
                },
            })
            .call(() => { n.setPosition(points[points.length - 1]); n.angle = 0; onDone(); })
            .start();
    }

    private say(text: string) {
        const label = this.set.popup;
        if (!label) return;
        const n = label.node, op = this.opacity(n), { scale } = this.homes.get(n)!;
        Tween.stopAllByTarget(n);
        Tween.stopAllByTarget(op);
        label.string = text;
        n.active = true;
        op.opacity = 255;
        n.setScale(scale.x * 0.2, scale.y * 0.2, 1);
        tween(n).to(0.3, { scale }, { easing: 'backOut' }).start();
        tween(op).delay(1.3).to(0.3, { opacity: 0 }).call(() => { n.active = false; }).start();
    }

    private opacity(n: Node): UIOpacity {
        return n.getComponent(UIOpacity) ?? n.addComponent(UIOpacity);
    }
}
