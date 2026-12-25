import { _decorator, CCObject, Color, Component, Font, Label, Node, UITransform } from 'cc';
const { ccclass, property, executeInEditMode, requireComponent } = _decorator;

/**
 * Chữ uốn theo cung tròn (vd tên trên ruy băng của thẻ). Mỗi chữ cái là một Label xoay theo cung.
 * Các node chữ cái tự sinh, không lưu vào scene; đổi thông số trong Inspector là thấy ngay.
 */
@ccclass('CurvedLabel')
@requireComponent(UITransform)
@executeInEditMode(true)
export class CurvedLabel extends Component {

    @property private _text = 'TEXT';
    @property(Font) private _font: Font | null = null;
    @property private _fontSize = 48;
    @property private _color = new Color(255, 255, 255);
    @property private _outlineColor = new Color(0, 0, 0);
    @property private _outlineWidth = 5;
    @property private _radius = 600;
    @property private _spacing = 0;

    @property({ displayOrder: 0 })
    get text() { return this._text; }
    set text(v: string) { this._text = v; this.rebuild(); }

    @property({ type: Font, displayOrder: 1 })
    get font() { return this._font; }
    set font(v: Font | null) { this._font = v; this.rebuild(); }

    @property({ displayOrder: 2, min: 1 })
    get fontSize() { return this._fontSize; }
    set fontSize(v: number) { this._fontSize = v; this.rebuild(); }

    @property({ displayOrder: 3 })
    get color() { return this._color; }
    set color(v: Color) { this._color = v.clone(); this.rebuild(); }

    @property({ displayOrder: 4 })
    get outlineColor() { return this._outlineColor; }
    set outlineColor(v: Color) { this._outlineColor = v.clone(); this.rebuild(); }

    @property({ displayOrder: 5, min: 0 })
    get outlineWidth() { return this._outlineWidth; }
    set outlineWidth(v: number) { this._outlineWidth = v; this.rebuild(); }

    @property({ displayOrder: 6, tooltip: 'Bán kính cung: càng nhỏ càng cong. Dương = vồng lên, âm = võng xuống, 0 = thẳng' })
    get radius() { return this._radius; }
    set radius(v: number) { this._radius = v; this.rebuild(); }

    @property({ displayOrder: 7, tooltip: 'Giãn cách thêm giữa các chữ cái' })
    get spacing() { return this._spacing; }
    set spacing(v: number) { this._spacing = v; this.rebuild(); }

    private letters: Node[] = [];

    onLoad() {
        this.rebuild();
    }

    onDestroy() {
        this.clear();
    }

    private clear() {
        for (const n of this.letters) if (n.isValid) n.destroy();
        this.letters = [];
    }

    private rebuild() {
        this.clear();
        const chars = Array.from(this._text);
        // Viền vẽ trước, mặt chữ vẽ sau: viền của chữ này không đè lên mặt chữ bên cạnh
        const backs = this._outlineWidth > 0 ? chars.map(c => this.letter(c, true)) : [];
        const faces = chars.map(c => this.letter(c, false));
        const widths = faces.map(n => n.getComponent(UITransform)!.width + this._spacing);
        const total = widths.reduce((a, b) => a + b, 0);

        let at = -total / 2;
        widths.forEach((w, i) => {
            const s = at + w / 2, R = this._radius;
            at += w;
            const a = R ? s / R : 0;
            for (const n of [backs[i], faces[i]]) {
                if (!n) continue;
                n.setPosition(R ? R * Math.sin(a) : s, R ? R * (Math.cos(a) - 1) : 0);
                n.angle = -a * 180 / Math.PI;
            }
        });
        this.getComponent(UITransform)!.setContentSize(Math.max(1, total), this._fontSize * 1.2);
    }

    private letter(char: string, outline: boolean): Node {
        const n = new Node(char);
        n.hideFlags |= CCObject.Flags.DontSave | CCObject.Flags.HideInHierarchy;
        n.layer = this.node.layer;
        n.setParent(this.node);
        const label = n.addComponent(Label);
        label.useSystemFont = !this._font;
        if (this._font) label.font = this._font;
        label.fontSize = this._fontSize;
        label.lineHeight = this._fontSize * 1.2;
        label.color = outline ? this._outlineColor : this._color;
        label.enableOutline = outline;
        if (outline) {
            label.outlineColor = this._outlineColor;
            label.outlineWidth = this._outlineWidth;
        }
        label.string = char;
        label.updateRenderData(true);
        this.letters.push(n);
        return n;
    }
}
