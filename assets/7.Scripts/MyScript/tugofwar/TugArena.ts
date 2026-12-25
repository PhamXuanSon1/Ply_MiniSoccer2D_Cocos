import { _decorator, Color, Component, Node, Sprite, SpriteFrame, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { FxType, Ply_SoundManager } from '../ScriptTemplate/Ply_SoundManager';
import { TugPuller } from './TugPuller';
import { TugRope } from './TugRope';
import { TugSide } from './TugTypes';
const { ccclass, property } = _decorator;

/** Kết quả của một người: ba node căn sẵn trong scene, game chỉ bật lên đúng chỗ. */
@ccclass('TugResultPose')
export class TugResultPose {
    @property({ type: Node, tooltip: 'Dáng ăn mừng lúc thắng' })
    cheer: Node | null = null;

    @property({ type: Node, tooltip: 'Chỗ bóng vàng bay tới lúc thắng' })
    trophy: Node | null = null;

    @property({ type: Node, tooltip: 'Dáng ngồi trong bùn lúc thua' })
    fall: Node | null = null;
}

/** Sân kéo co: hai người, dây, bóng vàng, vũng bùn. Chỉ hiển thị, lực do TugSim tính. */
@ccclass('TugArena')
export class TugArena extends Component {

    @property({ type: Node, tooltip: 'Hai người + dây + bóng vàng, trượt ngang theo lực kéo' })
    team: Node | null = null;

    @property(TugPuller)
    ronaldo: TugPuller | null = null;

    @property(TugPuller)
    messi: TugPuller | null = null;

    @property(TugRope)
    rope: TugRope | null = null;

    @property({ type: Node, tooltip: 'Bóng vàng, anchor ở quai trên cùng, treo ở giữa dây' })
    trophy: Node | null = null;

    @property(TugResultPose)
    ronaldoResult: TugResultPose = new TugResultPose();

    @property(TugResultPose)
    messiResult: TugResultPose = new TugResultPose();

    @property({ type: Node, tooltip: 'Lớp chứa giọt bùn, bụi' })
    fxLayer: Node | null = null;

    @property(SpriteFrame)
    dropFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    puffFrame: SpriteFrame | null = null;

    @property({ tooltip: 'Dây trượt bao xa thì có người ngã' })
    travel = 240;

    private offset = 0;
    /** Bóng vàng treo cao / thấp hơn dây bao nhiêu, lấy theo chỗ đã căn trong scene. */
    private trophyDrop = 0;
    private speed = 0;
    private swingAngle = 0;
    private swingVel = 0;
    /** Trận xong, dây còn rơi nốt trong lúc mờ đi. */
    private ropeFalling = false;
    private rivalTimer = 0;
    private readonly a = new Vec3();

    onLoad() {
        for (const { cheer, trophy, fall } of [this.ronaldoResult, this.messiResult]) cheer!.active = trophy!.active = fall!.active = false;
        this.team!.active = true;
        this.rope!.settle();
        this.trophyDrop = this.trophy!.position.y - this.rope!.middle(this.a).y;
    }

    update(dt: number) {
        if (this.ropeFalling) this.rope!.step(Math.min(dt, 0.05));
    }

    puller(side: TugSide): TugPuller {
        return side === TugSide.Ronaldo ? this.ronaldo! : this.messi!;
    }

    /** offset -1..1 theo trục x: âm = Ronaldo đang kéo được. */
    tick(dt: number, offset: number) {
        const prev = this.offset;
        this.offset = offset;
        if (dt > 0) this.speed += ((offset - prev) / dt - this.speed) * (1 - Math.exp(-dt * 8));
        this.team!.setPosition(offset * this.travel, 0);
        const flow = Math.max(-1, Math.min(1, this.speed));
        this.ronaldo!.tick(dt, -flow);
        this.messi!.tick(dt, flow);
        this.layRope(dt);
    }

    /** Đối thủ tự giật dây theo nhịp. Trả về true đúng lúc vừa giật. */
    rivalPull(dt: number, side: TugSide, interval: number): boolean {
        this.rivalTimer -= dt;
        if (this.rivalTimer > 0) return false;
        this.rivalTimer = interval * (0.75 + Math.random() * 0.5);
        this.puller(side).pull(0.8);
        this.rope!.pluck(side, 0.8);
        return true;
    }

    userPull(side: TugSide) {
        this.puller(side).pull();
        this.rope!.pluck(side, 1);
        this.swingVel += side * 110;
        this.puff(this.puller(side).node, side);
    }

    /** Người thua ngã xuống bùn, người thắng nhảy ăn mừng. Vị trí, cỡ lấy theo các node kết quả trong scene. */
    async finish(loser: TugSide): Promise<void> {
        const winner = -loser as TugSide;
        const { cheer, trophy } = this.result(winner), { fall } = this.result(loser);
        this.rope!.release(loser);
        this.ropeFalling = true;
        this.fade(this.rope!.node, 0.3, 0.2);
        this.catchTrophy(trophy!);
        await this.puller(loser).fall(this.toTeam(fall!));
        this.puller(loser).node.active = false;
        this.land(fall!);
        this.splash(fall!.worldPosition);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.ItemDrop);
        Ply_SoundManager.Ins?.playFxOneShot(FxType.GoatSlam);
        await this.puller(winner).hop(this.toTeam(cheer!));
        this.puller(winner).node.active = false;
        this.jumpForJoy(cheer!);
    }

    private result(side: TugSide): TugResultPose {
        return side === TugSide.Ronaldo ? this.ronaldoResult : this.messiResult;
    }

    private toTeam(n: Node): Vec3 {
        return this.team!.getComponent(UITransform)!.convertToNodeSpaceAR(n.worldPosition);
    }

    /** Bẹp xuống rồi nảy lại lúc chạm bùn. */
    private land(n: Node) {
        const { x, y, z } = n.scale;
        n.active = true;
        n.setScale(x * 1.3, y * 0.6, z);
        tween(n).to(0.45, { scale: new Vec3(x, y, z) }, { easing: 'backOut' }).start();
    }

    private jumpForJoy(n: Node) {
        const { x, y } = n.position, { x: sx, y: sy } = n.scale;
        n.active = true;
        tween(n)
            .to(0.1, { scale: new Vec3(sx * 1.1, sy * 0.88, 1) }, { easing: 'sineOut' })
            .to(0.22, { position: new Vec3(x, y + 120, 0), scale: new Vec3(sx * 0.95, sy * 1.06, 1) }, { easing: 'quadOut' })
            .to(0.2, { position: new Vec3(x, y, 0), scale: new Vec3(sx, sy, 1) }, { easing: 'quadIn' })
            .union().repeatForever().start();
    }

    // ------------------------------------------------------------ dây, bóng vàng

    /** Dây mềm tự mô phỏng, bóng vàng treo ở giữa dây và đung đưa theo gia tốc. */
    private layRope(dt: number) {
        this.rope!.step(dt);
        const step = Math.min(dt, 1 / 30);
        this.swingVel += (-this.swingAngle * 40 - this.swingVel * 2.5 - this.speed * 260) * step;
        this.swingAngle = Math.max(-28, Math.min(28, this.swingAngle + this.swingVel * step));
        const { x, y } = this.rope!.middle(this.a);
        this.trophy!.setPosition(x, y + this.trophyDrop);
        this.trophy!.angle = this.swingAngle;
    }

    /** Bóng vàng bay tới chỗ căn sẵn trên đầu người thắng. */
    private catchTrophy(goal: Node) {
        const t = this.trophy!, from = t.position.clone(), scale = t.scale.clone(), angle = t.angle;
        const to = this.toTeam(goal), s = { t: 0 };
        tween(s).to(0.7, { t: 1 }, {
            easing: 'quadOut',
            onUpdate: () => {
                t.setPosition(from.x + (to.x - from.x) * s.t, from.y + (to.y - from.y) * s.t + 4 * 90 * s.t * (1 - s.t));
                t.setScale(Vec3.lerp(new Vec3(), scale, goal.scale, s.t));
                t.angle = angle + (goal.angle - angle) * s.t;
            },
        }).start();
    }

    // ------------------------------------------------------------ hiệu ứng

    splash(world: Vec3) {
        const at = this.fxLayer!.getComponent(UITransform)!.convertToNodeSpaceAR(world);
        for (let i = 0; i < 22; i++) {
            const size = 26 + Math.random() * 44;
            const n = this.spawn(this.dropFrame, new Color(150, 95, 60), size, at.x + (Math.random() - 0.5) * 200, at.y + 40);
            const x = n.position.x, y = n.position.y;
            const vx = (x - at.x) * 3 + (Math.random() - 0.5) * 420, vy = 520 + Math.random() * 620;
            const s = { t: 0 }, life = 0.75 + Math.random() * 0.35;
            tween(s).to(life, { t: life }, { onUpdate: () => n.setPosition(x + vx * s.t, y + vy * s.t - 1100 * s.t * s.t) })
                .call(() => n.destroy()).start();
            this.fade(n, 0.2, life - 0.2);
        }
    }

    /** Bụi cỏ bật lên dưới chân mỗi cú tap. */
    private puff(from: Node, side: TugSide) {
        const at = this.fxLayer!.getComponent(UITransform)!.convertToNodeSpaceAR(from.worldPosition);
        const n = this.spawn(this.puffFrame, new Color(196, 226, 140), 70 + Math.random() * 50, at.x + (Math.random() - 0.5) * 380, 8);
        tween(n).by(0.35, { position: new Vec3(side * (30 + Math.random() * 60), 40 + Math.random() * 50, 0) }, { easing: 'quadOut' }).call(() => n.destroy()).start();
        this.fade(n, 0.33);
    }

    private spawn(frame: SpriteFrame | null, color: Color, size: number, x: number, y: number): Node {
        const n = new Node('Fx');
        n.layer = this.node.layer;
        n.setParent(this.fxLayer!);
        n.addComponent(UITransform);
        const sprite = n.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        sprite.color = color;
        n.getComponent(UITransform)!.setContentSize(size, size);
        n.setPosition(x, y);
        return n;
    }

    private fade(n: Node, time: number, delay = 0) {
        const op = n.getComponent(UIOpacity) ?? n.addComponent(UIOpacity);
        tween(op).delay(delay).to(time, { opacity: 0 }).start();
    }
}
