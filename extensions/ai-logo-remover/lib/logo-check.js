'use strict';
/**
 * Thư viện vẫn sửa ảnh cả khi chỉ đoán có logo, nên phải tự kiểm tra lại trước khi nhận kết quả.
 * Logo Gemini thật luôn cách đều mép phải và mép dưới, cỡ bằng 0.5 hoặc 1.5 lần lề (bản nhỏ: 0.375),
 * và nằm trên nền đục vì ảnh Gemini gốc không có vùng trong suốt.
 */
function isGeminiLogo(img, meta) {
    if (!meta.applied || meta.presenceConfirmed === false) return false;
    const { x, y, width: size } = meta.position;
    const right = img.width - x - size;
    const bottom = img.height - y - size;
    const ratio = size / right;
    if (Math.abs(right - bottom) > 2) return false;
    if (![[0.36, 0.39], [0.46, 0.6], [1.38, 1.56]].some(([a, b]) => ratio >= a && ratio <= b)) return false;
    const { originalSpatialScore: shape, originalGradientScore: edge } = meta.detection;
    if (!(shape >= 0.38 || (shape >= 0.1 && edge >= 0.05))) return false;
    for (let j = y; j < y + size; j++) for (let i = x; i < x + size; i++) if (img.data[(j * img.width + i) * 4 + 3] < 255) return false;
    return true;
}

module.exports = { isGeminiLogo };
