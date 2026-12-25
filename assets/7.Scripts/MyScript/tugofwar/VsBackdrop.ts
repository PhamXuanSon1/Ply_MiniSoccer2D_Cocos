import { _decorator, Color, Component, Graphics, Mask, view } from 'cc';
import { EDITOR_NOT_IN_PREVIEW } from 'cc/env';
const { ccclass, property, executeInEditMode } = _decorator;

/**
 * Nền màn VS, vẽ bằng code: hai nửa chéo đỏ / xanh chung một chùm tia xoay quanh tâm màn hình,
 * tia chớp ở đường chia giật liên tục. Phủ kín mọi khổ màn hình. Trong editor thì đứng yên để căn chỉnh.
 */
@ccclass('VsBackdrop')
@executeInEditMode(true)
export class VsBackdrop extends Component {

    @property({ type: Mask, tooltip: 'Mask kiểu GRAPHICS_STENCIL của nửa trái' })
    redMask: Mask | null = null;

    @property({ type: Mask, tooltip: 'Mask kiểu GRAPHICS_STENCIL của nửa phải' })
    blueMask: Mask | null = null;

    @property(Graphics)
    redRays: Graphics | null = null;

    @property(Graphics)
    blueRays: Graphics | null = null;

    @property(Graphics)
    bolt: Graphics | null = null;

    @property
    redDark = new Color(201, 16, 26);

    @property
    redLight = new Color(232, 35, 43);

    @property
    blueDark = new Color(21, 80, 216);

    @property
    blueLight = new Color(42, 120, 242);

    @property({ tooltip: 'Chùm tia xoay bao nhiêu độ mỗi giây. Âm = xoay ngược lại' })
    spinSpeed = 70;

    @property({ min: 4, max: 40, step: 1, tooltip: 'Số tia sáng quanh tâm' })
    rayCount = 20;

    @property({ min: 0.1, tooltip: 'Tia chớp to nhỏ: nhân cả độ dày, quầng sáng và độ gãy khúc' })
    boltSize = 0.67;

    @property({ min: 0.02, tooltip: 'Tia chớp đổi dáng sau mỗi bao lâu (giây)' })
    boltInterval = 0.05;

    /** Dư ra ngoài mép để lúc rung không hở. */
    private static readonly HALF_H = 1175 + 70;
    /** Đường chéo: mép trên lệch phải, mép dưới lệch trái bấy nhiêu. */
    static readonly SLANT = 125;
    private lastW = 0;
    private angle = 0;
    private boltTimer = 0;

    onEnable() {
        this.lastW = 0;
        this.angle = 0;
    }

    update(dt: number) {
        const w = view.getVisibleSize().width;
        if (w !== this.lastW) {
            this.lastW = w;
            const side = Math.max(w, 1080) / 2 + 400;
            this.drawStencil(this.redMask!, -side);
            this.drawStencil(this.blueMask!, side);
            const radius = Math.hypot(side, VsBackdrop.HALF_H) + 100;
            this.drawRays(this.redRays!, radius, this.redDark, this.redLight);
            this.drawRays(this.blueRays!, radius, this.blueDark, this.blueLight);
            this.drawBolt();
        }
        if (EDITOR_NOT_IN_PREVIEW) return;

        this.boltTimer -= dt;
        if (this.boltTimer <= 0) {
            this.boltTimer = this.boltInterval;
            this.drawBolt();
        }
        this.angle = (this.angle + this.spinSpeed * dt) % 360;
        for (const rays of [this.redRays!, this.blueRays!]) {
            // Nửa màn đang trượt thì tâm xoay vẫn đứng ở giữa màn hình
            const half = rays.node.parent!.position;
            rays.node.setPosition(-half.x, -half.y);
            rays.node.angle = this.angle;
        }
    }

    private drawStencil(mask: Mask, side: number) {
        const H = VsBackdrop.HALF_H, S = VsBackdrop.SLANT, g = mask.getComponent(Graphics);
        if (!g) return;
        g.clear();
        g.moveTo(side, H);
        g.lineTo(S, H);
        g.lineTo(-S, -H);
        g.lineTo(side, -H);
        g.close();
        g.fill();
    }

    private drawRays(g: Graphics, radius: number, dark: Color, light: Color) {
        g.clear();
        g.fillColor = dark;
        g.circle(0, 0, radius);
        g.fill();
        g.fillColor = light;
        const step = Math.PI * 2 / this.rayCount;
        for (let i = 0; i < this.rayCount; i++) {
            const a = i * step, b = a + step / 2;
            g.moveTo(0, 0);
            g.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
            g.lineTo(Math.cos(b) * radius, Math.sin(b) * radius);
            g.close();
            g.fill();
        }
    }

    /** Tia chớp gãy khúc ngẫu nhiên dọc đường chia, dày ở giữa. */
    private drawBolt() {
        const g = this.bolt!, H = VsBackdrop.HALF_H, S = VsBackdrop.SLANT, size = this.boltSize, count = 11;
        const left: number[][] = [], right: number[][] = [];
        for (let i = 0; i <= count; i++) {
            const k = 1 - 2 * i / count, edge = i === 0 || i === count;
            const x = k * S + (edge ? 0 : (i % 2 ? 1 : -1) * (14 + Math.random() * 34) * size), y = k * H;
            const half = (13 + 13 * (1 - Math.abs(k)) + Math.random() * 7) * size;
            left.push([x - half, y]);
            right.unshift([x + half, y]);
        }
        const outline = [...left, ...right];
        g.clear();
        for (const [width, color] of [[46, new Color(255, 190, 40, 110)], [22, new Color(255, 224, 70)]] as [number, Color][]) {
            g.lineJoin = Graphics.LineJoin.ROUND;
            g.lineWidth = width * size;
            g.strokeColor = color;
            this.trace(g, outline);
            g.stroke();
        }
        g.fillColor = new Color(255, 255, 244);
        // Tô từng khúc để hình gãy khúc không bị lỗi lấp
        for (let i = 0; i < count; i++) {
            const r = right.length - 1 - i;
            this.trace(g, [left[i], left[i + 1], right[r - 1], right[r]]);
            g.fill();
        }
    }

    private trace(g: Graphics, points: number[][]) {
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.close();
    }
}
