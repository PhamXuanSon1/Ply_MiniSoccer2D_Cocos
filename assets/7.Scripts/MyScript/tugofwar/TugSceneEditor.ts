import { _decorator, Component, Enum, Node } from 'cc';
import { EDITOR_NOT_IN_PREVIEW } from 'cc/env';
const { ccclass, property, executeInEditMode } = _decorator;

export enum TugStage {
    ChonNhanVat,
    KeoCo,
    ChonThe,
    TheYamal,
    TheMbappe,
    TheNeymar_NamDay,
    TheNeymar_AnVa,
    KetQua_UserThang,
    KetQua_UserThua,
    EndcardWin,
    EndcardLose,
    ManVS,
}
Enum(TugStage);

export enum TugStageUser {
    Ronaldo,
    Messi,
}
Enum(TugStageUser);

export enum TugStageFilter {
    CaHai,
    Ronaldo,
    Messi,
}
Enum(TugStageFilter);

/** Một nhóm node và những cảnh mà nhóm đó hiện. */
@ccclass('TugStageNodes')
export class TugStageNodes {
    @property({ type: [Node] })
    nodes: Node[] = [];

    @property({ type: [TugStage], tooltip: 'Hiện ở những cảnh này, các cảnh khác thì ẩn' })
    stages: TugStage[] = [];

    @property({ type: TugStageFilter, tooltip: 'Chỉ hiện khi user là ai' })
    user = TugStageFilter.CaHai;
}

/**
 * Chỉ dùng trong editor: đổi `stage` để hiện riêng từng cảnh mà căn chỉnh.
 * Chỉ bật / tắt node, không đụng vị trí. Lúc chạy game TugGameManager luôn đưa về đầu game,
 * nên lưu scene ở cảnh nào cũng được.
 */
@ccclass('TugSceneEditor')
@executeInEditMode(true)
export class TugSceneEditor extends Component {

    @property
    private _stage = TugStage.KeoCo;

    @property({ type: TugStage, displayOrder: 0, tooltip: 'Cảnh đang xem' })
    get stage() { return this._stage; }
    set stage(value: TugStage) {
        this._stage = value;
        this.apply();
    }

    @property
    private _user = TugStageUser.Ronaldo;

    @property({ type: TugStageUser, displayOrder: 1, tooltip: 'Nhân vật user: cảnh thẻ, kết quả, endcard của mỗi người có node riêng' })
    get user() { return this._user; }
    set user(value: TugStageUser) {
        this._user = value;
        this.apply();
    }

    @property({ type: [TugStageNodes], group: 'Setup' })
    groups: TugStageNodes[] = [];

    private apply() {
        if (!EDITOR_NOT_IN_PREVIEW) return;
        const only = this._user === TugStageUser.Ronaldo ? TugStageFilter.Ronaldo : TugStageFilter.Messi;
        // Một node có thể nằm ở nhiều nhóm: chỉ cần một nhóm cho hiện là hiện
        const visible = new Map<Node, boolean>();
        for (const { nodes, stages, user } of this.groups) {
            const show = stages.indexOf(this._stage) >= 0 && (user === TugStageFilter.CaHai || user === only);
            for (const n of nodes) if (n) visible.set(n, show || visible.get(n) === true);
        }
        visible.forEach((show, n) => { n.active = show; });
    }
}
