import { _decorator, Component, Node, UITransform, view } from 'cc';
import { World } from '../../Manager/World';
import { KitchenRound } from './KitchenTypes';
import { PotView } from './PotView';
const { ccclass, property } = _decorator;

/**
 * Bố cục bếp theo tỉ lệ màn hình. Chiều cao thế giới luôn là 2350 (fit height), chiều rộng thay đổi.
 * Màn hẹp hơn 1080: thu cả bếp lại, phần nồi bám đáy. Mặt bàn + item bám đáy qua bindings của UI (CounterAnchor).
 */
@ccclass('KitchenLayout')
export class KitchenLayout extends Component {

    @property(Node)
    background: Node | null = null;

    @property({ type: [Node], tooltip: 'Nền lật gương ghép hai bên cho màn ngang (nằm bên nào là theo dấu x)' })
    backgroundSides: Node[] = [];

    @property(Node)
    card: Node | null = null;

    @property(PotView)
    pot: PotView | null = null;

    @property({ type: Node, tooltip: 'Mặt bàn (chứa Items). Chỉ chỉnh chiều rộng ở đây; node cha CounterAnchor bám đáy màn hình nhờ bindings của UI' })
    counter: Node | null = null;

    @property
    potScale = 0.95;

    private static readonly HALF_H = 1175;
    private static readonly DESIGN_W = 1080;
    private static readonly BG_W = 1920;
    private static readonly BG_H = 1080;

    private round: KitchenRound | null = null;
    private lastW = 0;
    private lastH = 0;
    /** Nửa chiều rộng nhìn thấy, tính trong toạ độ của bếp. */
    private halfW = 540;
    /** Dịch xuống để nồi bám đáy cùng mặt bàn khi màn hẹp. */
    private bottomShift = 0;

    onLoad() {
        this.apply();
    }

    /** lateUpdate: chạy sau UI.update để UI đã có kích thước màn hình mới. */
    lateUpdate() {
        const s = view.getVisibleSize();
        if (s.width === this.lastW && s.height === this.lastH) return;
        this.apply();
        // Bếp vừa đổi scale nên phải neo lại CounterAnchor vào đáy màn hình
        World.ins?.ui?.bind();
    }

    /** Xếp item của lượt này lên bàn. */
    setRound(round: KitchenRound) {
        this.round = round;
        this.placeItems();
    }

    private apply() {
        const s = view.getVisibleSize();
        this.lastW = s.width;
        this.lastH = s.height;
        const H = KitchenLayout.HALF_H;
        const k = Math.min(1, s.width / KitchenLayout.DESIGN_W);
        this.node.setScale(k, k, 1);
        this.halfW = s.width / 2 / k;
        const halfH = H / k;
        this.bottomShift = H - halfH;

        this.placeBackground(halfH);
        this.card?.setPosition(0, 640 + (halfH - H) * 0.4);
        if (this.pot) {
            this.pot.node.setPosition(0, -620 + this.bottomShift);
            this.pot.setBaseScale(this.potScale);
        }
        if (this.counter) {
            const ut = this.counter.getComponent(UITransform)!;
            ut.setContentSize(Math.max(2400, this.halfW * 2.3), ut.height);
        }
        this.placeItems();
    }

    private placeBackground(halfH: number) {
        if (!this.background) return;
        const { BG_W, BG_H } = KitchenLayout;
        const base = -640 + this.bottomShift;
        // Có mảng ghép hai bên thì nền giữa chỉ cần đủ cao, không phải phóng to cho đủ rộng
        const byHeight = (halfH - base) / BG_H, byWidth = this.halfW * 2 / BG_W;
        const scale = (this.backgroundSides.length ? byHeight : Math.max(byHeight, byWidth)) * 1.005;
        // Dư chiều cao thì hạ nền xuống một chút để còn thấy kệ bếp
        const extra = scale * BG_H - (halfH - base);
        const w = BG_W * scale, h = BG_H * scale;
        const y = base - Math.min(extra * 0.2, 110) + h / 2;
        this.background.getComponent(UITransform)!.setContentSize(w, h);
        this.background.setPosition(0, y);
        for (const side of this.backgroundSides) {
            side.getComponent(UITransform)!.setContentSize(w, h);
            side.setPosition(Math.sign(side.position.x) * (w - 2), y); // chồng 2px để không hở đường nối
        }
    }

    /** Lấy vị trí và cỡ từng item từ nhóm vị trí đã căn trong scene (node con trùng tên item, neo ở đáy). */
    private placeItems() {
        const round = this.round;
        const layout = round?.itemLayout;
        if (!round || !layout) return;
        const places = layout.children.map(node => {
            const ut = node.getComponent(UITransform)!;
            const { x, y } = node.position;
            return { name: node.name, x, y, width: ut.width * node.scale.x, height: ut.height * node.scale.y };
        });
        // Màn hẹp hơn lúc căn thì thu cả nhóm theo chiều ngang cho khỏi tràn
        const extent = Math.max(...places.map(p => Math.abs(p.x) + Math.abs(p.width) / 2));
        const k = Math.min(1, this.halfW / extent);
        for (const item of round.items) {
            const p = places.find(place => place.name === item.node.name);
            if (p) item.setHome(p.x * k, p.y, p.width * k, p.height * k);
            else console.warn(`KitchenLayout: "${layout.name}" thiếu vị trí cho ${item.node.name}`);
        }
    }
}
