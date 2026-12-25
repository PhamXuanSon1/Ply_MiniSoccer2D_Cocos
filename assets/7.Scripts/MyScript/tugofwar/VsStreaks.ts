import { _decorator, Color, Component, Node, Sprite, SpriteFrame, UIOpacity, UITransform, view } from 'cc';
const { ccclass, property } = _decorator;

interface Streak { node: Node; opacity: UIOpacity; sprite: Sprite; angle: number; life: number; time: number; length: number; }

/** Vệt sáng bắn liên tục từ tâm ra mép màn hình. Đặt ở giữa màn. */
@ccclass('VsStreaks')
export class VsStreaks extends Component {

    @property(SpriteFrame)
    frame: SpriteFrame | null = null;

    @property({ min: 0, step: 1, tooltip: 'Số vệt cùng lúc' })
    count = 22;

    @property({ min: 0.05, tooltip: 'Một vệt bay từ tâm ra mép trong bao lâu (giây)' })
    flyTime = 0.55;

    @property
    leftColor = new Color(255, 214, 120);

    @property
    rightColor = new Color(170, 230, 255);

    private streaks: Streak[] = [];
    private reach = 1000;

    onEnable() {
        const { width, height } = view.getVisibleSize();
        this.reach = Math.hypot(width, height) / 2;
        while (this.streaks.length < this.count) this.streaks.push(this.create());
        this.streaks.forEach((s, i) => {
            this.reset(s);
            s.time = -s.life * i / this.count;
            s.opacity.opacity = 0;
        });
    }

    update(dt: number) {
        for (const s of this.streaks) {
            s.time += dt;
            if (s.time >= s.life) this.reset(s);
            if (s.time < 0) continue;
            const k = s.time / s.life, d = 150 + (this.reach - 100) * k * k;
            s.node.setPosition(Math.cos(s.angle) * d, Math.sin(s.angle) * d);
            s.node.setScale(0.35 + 1.5 * k, 0.5 + 0.7 * k, 1);
            s.opacity.opacity = 230 * Math.min(1, k * 5);
        }
    }

    private reset(s: Streak) {
        s.time = 0;
        s.life = this.flyTime * (0.75 + Math.random() * 0.5);
        s.angle = Math.random() * Math.PI * 2;
        s.length = 150 + Math.random() * 170;
        s.node.angle = s.angle * 180 / Math.PI;
        s.node.getComponent(UITransform)!.setContentSize(s.length, s.length * 0.1);
        s.sprite.color = Math.cos(s.angle) < 0 ? this.leftColor : this.rightColor;
    }

    private create(): Streak {
        const node = new Node('Streak');
        node.layer = this.node.layer;
        node.setParent(this.node);
        node.addComponent(UITransform);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = this.frame;
        return { node, sprite, opacity: node.addComponent(UIOpacity), angle: 0, life: 1, time: 0, length: 1 };
    }
}
