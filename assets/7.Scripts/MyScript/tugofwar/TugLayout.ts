import { _decorator, Component, Node, UITransform, Vec3, view } from 'cc';
import { TugBar } from './TugBar';
import { TugHelpers } from './TugHelpers';
const { ccclass, property } = _decorator;

/** Bố cục theo tỉ lệ màn hình. Chiều cao thế giới luôn 2350 (fit height), chỉ chiều rộng thay đổi. */
@ccclass('TugLayout')
export class TugLayout extends Component {

    @property({ type: UITransform, tooltip: 'Nền giữa. Hai tấm lật gương ghép hai bên là node con của nó' })
    background: UITransform | null = null;

    @property(Node)
    arena: Node | null = null;

    @property({ type: Node, tooltip: 'Node dây + hai người, để lia khung hình theo' })
    team: Node | null = null;

    @property(TugHelpers)
    helpers: TugHelpers | null = null;

    @property(TugBar)
    bar: TugBar | null = null;

    @property({ type: [UITransform], tooltip: 'Các node phủ kín màn hình: nền tối, vùng tap' })
    fullscreen: UITransform[] = [];

    @property({ type: [Node], tooltip: 'Nội dung thiết kế rộng 1080, tự thu nhỏ khi màn hẹp hơn' })
    contents: Node[] = [];

    @property({ tooltip: 'Màn ngang: thanh lực cách mép trên bao nhiêu. Màn dọc lấy đúng chỗ đặt trong scene' })
    barLandscapeOffset = -125;

    @property({ tooltip: 'Màn ngang: scale của thanh lực. Màn dọc lấy đúng scale trong scene' })
    barLandscapeScale = 1.1;

    @property({ tooltip: 'Thanh lực dài nhất / ngắn nhất (TugBar.trackWidth). Màn dọc: scene căn ở bề ngang 1080, màn rộng hẹp khác đi thì chỉ dây dài ngắn theo' })
    barTrackMax = 855;

    @property
    barTrackMin = 535;

    @property({ tooltip: 'Màn rộng hơn 1080 thì sân phóng to theo, tối đa mấy lần so với scale của node Arena' })
    arenaMaxZoom = 1.58;

    @property({ range: [0, 1, 0.05], slide: true, tooltip: 'Khung hình lia theo dây bao nhiêu phần, để người đang thắng thế không trượt khỏi màn dọc' })
    follow = 0.6;

    private static readonly H = 2350;
    private lastW = 0;
    private lastH = 0;
    /** Nền còn dư bao nhiêu mỗi bên để lia. */
    private panRoom = 0;
    private readonly barHome = new Vec3();
    private barHomeScale = 1;
    private barHomeTrack = 0;
    private readonly arenaHome = new Vec3();
    private readonly backgroundHome = new Vec3();
    /** 1 = lia theo dây, 0 = đứng giữa sân. */
    private panAmount = 1;
    private centered = false;
    private readonly scales = new Map<Node, Vec3>();

    onLoad() {
        if (this.bar) {
            this.barHome.set(this.bar.node.position);
            this.barHomeScale = this.bar.node.scale.x;
            this.barHomeTrack = this.bar.trackWidth;
        }
        if (this.arena) this.arenaHome.set(this.arena.position);
        if (this.background) this.backgroundHome.set(this.background.node.position);
        this.apply();
    }

    /** Trận xong: thôi lia theo dây, đưa sân về giữa như lúc căn trong scene. */
    center() {
        this.centered = true;
    }

    lateUpdate(dt: number) {
        const s = view.getVisibleSize();
        if (s.width !== this.lastW || s.height !== this.lastH) this.apply();
        if (this.centered) this.panAmount *= Math.exp(-dt * 6);
        this.pan();
    }

    private pan() {
        if (!this.arena || !this.team || !this.background) return;
        const x = -this.team.position.x * this.arena.scale.x * this.follow * this.panAmount;
        const shift = Math.max(-this.panRoom, Math.min(this.panRoom, x));
        this.arena.setPosition(this.arenaHome.x + shift, this.arenaHome.y);
        this.background.node.setPosition(this.backgroundHome.x + shift, this.backgroundHome.y);
    }

    private apply() {
        const { width: w, height: h } = view.getVisibleSize();
        this.lastW = w;
        this.lastH = h;
        const H = TugLayout.H, wide = w > h;

        // Nền giữ nguyên cỡ đã căn trong scene; màn rộng thì lộ thêm các tấm ghép hai bên (con của node nền)
        if (this.background) {
            const { node, width } = this.background;
            this.panRoom = Math.max(0, (width * node.scale.x * (1 + node.children.length) - w) / 2);
        }

        if (this.arena) {
            this.fitScale(this.arena, Math.min(this.arenaMaxZoom, w / 1080));
            if (this.helpers) this.helpers.halfWidth = w / 2 / this.arena.scale.x;
        }

        // Node cha PowerBarAnchor bám mép trên nhờ bindings của UI, ở đây chỉ đặt khoảng cách tới mép.
        // Màn dọc: thanh lực nằm dưới Icon / Logo. Màn ngang: lên sát mép trên, giữa hai logo
        if (this.bar) this.placeBar(this.bar, w, wide);
        const fit = Math.min(1, w / 1080);
        for (const n of this.contents) this.fitScale(n, fit);
        for (const ut of this.fullscreen) ut.setContentSize(w + 20, H + 20);
    }

    private placeBar(bar: TugBar, w: number, wide: boolean) {
        bar.node.setPosition(this.barHome.x, wide ? this.barLandscapeOffset : this.barHome.y);
        let scale = wide ? this.barLandscapeScale : this.barHomeScale;
        const ideal = wide ? this.barTrackMax : this.barHomeTrack + (w - 1080) / scale;
        const track = Math.min(this.barTrackMax, Math.max(this.barTrackMin, ideal));
        // Màn hẹp tới mức dây không ngắn thêm được nữa thì mới thu cả thanh
        if (!wide && ideal < track) scale *= w / (w + (track - ideal) * scale);
        bar.trackWidth = track;
        bar.node.setScale(scale, scale, 1);
    }

    /** Thu nhỏ theo màn hình, dựa trên scale đã căn trong scene. */
    private fitScale(n: Node, fit: number) {
        if (!this.scales.has(n)) this.scales.set(n, n.scale.clone());
        const s = this.scales.get(n)!;
        n.setScale(s.x * fit, s.y * fit, s.z);
    }
}
