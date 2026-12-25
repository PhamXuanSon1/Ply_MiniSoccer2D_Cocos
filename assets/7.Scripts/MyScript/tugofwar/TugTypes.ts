export enum TugState {
    Intro,
    Choosing,
    /** Đã chọn nhân vật, chờ cú tap đầu tiên. */
    Ready,
    Pulling,
    /** Tạm dừng để chọn thẻ trợ giúp. */
    PickingCard,
    Ended,
}

/** Bên trái luôn là Ronaldo, bên phải luôn là Messi. Giá trị = dấu của trục x. */
export enum TugSide {
    Ronaldo = -1,
    Messi = 1,
}

/** Theo đúng thứ tự thẻ trong HelperCardPanel. */
export enum HelperType {
    Yamal = 0,
    Mbappe = 1,
    Neymar = 2,
}
