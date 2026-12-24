import { _decorator, Enum, Node, SpriteFrame } from 'cc';
import { FxType } from '../ScriptTemplate/Ply_SoundManager';
import { KitchenItem } from './KitchenItem';
const { ccclass, property } = _decorator;

export enum KitchenState {
    Intro,
    Playing,
    /** Item đang rơi vào nồi / nhân vật đang diễn / đang reset hoặc đổi lượt. */
    Busy,
    /** Lượt cuối hoặc đã hết số lần chơi lại: không chơi nữa, chạm bất kỳ đâu mở store. */
    StoreGate,
}

/** Bỏ sai item nào thì nhân vật nào trồi lên. */
@ccclass('KitchenFailEntry')
export class KitchenFailEntry {
    @property(KitchenItem)
    item: KitchenItem | null = null;

    @property(SpriteFrame)
    character: SpriteFrame | null = null;

    @property({ range: [0.2, 1, 0.01], slide: true, tooltip: 'Phần thân trồi lên khỏi mặt nước (0..1)' })
    rise = 0.62;

    @property({ type: Enum(FxType), tooltip: 'Âm thanh lúc nhân vật trồi lên' })
    fx: FxType = FxType.Cry;
}

@ccclass('KitchenRound')
export class KitchenRound {
    @property({ tooltip: 'Tên lượt, chỉ để dễ nhìn trong Inspector' })
    title = '';

    @property({ type: SpriteFrame, tooltip: 'Bóng đen trên thẻ order' })
    silhouette: SpriteFrame | null = null;

    @property({ min: 1, max: 3, step: 1, tooltip: 'Số ô trống trên thẻ' })
    slotCount = 2;

    @property({ type: [KitchenItem], tooltip: 'Item trên bàn, theo thứ tự trái sang phải' })
    items: KitchenItem[] = [];

    @property({ type: [KitchenItem], tooltip: 'Item đúng. Tay hướng dẫn chỉ theo thứ tự này' })
    correct: KitchenItem[] = [];

    @property({ type: Node, tooltip: 'Nhóm vị trí item: kéo / scale các node con trong scene, tên trùng tên item' })
    itemLayout: Node | null = null;

    @property([KitchenFailEntry])
    fails: KitchenFailEntry[] = [];

    @property({ type: SpriteFrame, tooltip: 'Nhân vật nhảy khỏi nồi khi thắng' })
    winCharacter: SpriteFrame | null = null;

    @property({ type: Enum(FxType), tooltip: 'Âm thanh lúc nhân vật thắng nhảy lên' })
    winFx: FxType = FxType.Right;

    @property({ tooltip: 'Lượt cuối: không chơi, chạm bất kỳ đâu mở store' })
    storeOnly = false;
}
