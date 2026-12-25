'use strict';
/**
 * Vẽ bù vùng được tô bằng LaMa. Chỉ cắt ô quanh từng logo (không thu cả ảnh về 512px)
 * và chỉ ghi lại pixel trong vùng tô, nên phần còn lại của ảnh giữ nguyên từng pixel.
 */
const SIZE = 512;

/** Nở mask (vuông, tách theo 2 trục). */
function dilate(mask, w, h, r) {
    const pass = (src, len, lines, step, lineStep) => {
        const out = new Uint8Array(src.length);
        for (let l = 0; l < lines; l++) {
            const base = l * lineStep;
            let until = -1;
            for (let i = 0; i < len + r; i++) {
                if (i < len && src[base + i * step]) until = i + 2 * r;
                if (i >= r && i <= until) out[base + (i - r) * step] = 1;
            }
        }
        return out;
    };
    return pass(pass(mask, w, h, 1, w), h, w, w, 1);
}

/** Gom pixel được tô thành các hộp; hộp gần nhau (< gap px) được nhập làm một. */
function findBoxes(mask, w, h, gap) {
    const seen = new Uint8Array(mask.length);
    let boxes = [];
    for (let s = 0; s < mask.length; s++) {
        if (!mask[s] || seen[s]) continue;
        const b = { x0: w, y0: h, x1: 0, y1: 0 };
        const stack = [s];
        seen[s] = 1;
        while (stack.length) {
            const p = stack.pop();
            const x = p % w;
            const y = (p - x) / w;
            if (x < b.x0) b.x0 = x;
            if (y < b.y0) b.y0 = y;
            if (x + 1 > b.x1) b.x1 = x + 1;
            if (y + 1 > b.y1) b.y1 = y + 1;
            const push = (q) => { if (mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); } };
            if (x > 0) push(p - 1);
            if (x < w - 1) push(p + 1);
            if (y > 0) push(p - w);
            if (y < h - 1) push(p + w);
        }
        boxes.push(b);
    }
    for (let merged = true; merged;) {
        merged = false;
        const next = [];
        for (const b of boxes) {
            const o = next.find((n) => b.x0 - gap < n.x1 && b.x1 + gap > n.x0 && b.y0 - gap < n.y1 && b.y1 + gap > n.y0);
            if (!o) { next.push(b); continue; }
            o.x0 = Math.min(o.x0, b.x0); o.y0 = Math.min(o.y0, b.y0);
            o.x1 = Math.max(o.x1, b.x1); o.y1 = Math.max(o.y1, b.y1);
            merged = true;
        }
        boxes = next;
    }
    return boxes;
}

/** Trọng số lấy mẫu 1 chiều: trung bình vùng khi thu nhỏ, nội suy tuyến tính khi phóng to. */
function weights(src, dst) {
    const scale = src / dst;
    const radius = Math.max(1, scale);
    return Array.from({ length: dst }, (_, i) => {
        const c = (i + 0.5) * scale - 0.5;
        const list = [];
        let sum = 0;
        for (let k = Math.ceil(c - radius); k <= Math.floor(c + radius); k++) {
            const v = 1 - Math.abs(k - c) / radius;
            if (v <= 0) continue;
            list.push([Math.min(src - 1, Math.max(0, k)), v]);
            sum += v;
        }
        return list.map(([k, v]) => [k, v / sum]);
    });
}

/** Đổi cỡ một kênh Float32. */
function resize(src, sw, sh, dw, dh) {
    if (sw === dw && sh === dh) return src;
    const wx = weights(sw, dw);
    const wy = weights(sh, dh);
    const mid = new Float32Array(dw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < dw; x++) {
        let v = 0;
        for (const [k, f] of wx[x]) v += src[y * sw + k] * f;
        mid[y * dw + x] = v;
    }
    const out = new Float32Array(dw * dh);
    for (let y = 0; y < dh; y++) for (const [k, f] of wy[y]) {
        for (let x = 0; x < dw; x++) out[y * dw + x] += mid[k * dw + x] * f;
    }
    return out;
}

/** Cửa sổ dài `side` quanh [a, b), nằm trong [0, max). */
function span(a, b, side, max) {
    const len = Math.min(max, side);
    return [Math.max(0, Math.min(max - len, Math.round((a + b - len) / 2))), len];
}

/**
 * @param img {width, height, data: RGBA}
 * @param mask Uint8Array width*height, khác 0 = cần xoá
 * @param run (rgb Float32 3x512x512 [0..1], mask Float32 512x512 {0,1}) => Promise<Float32 3x512x512 [0..255]>
 * @returns số vùng đã xử lý
 */
async function inpaint(img, mask, run) {
    const { width: w, height: h, data } = img;
    const grown = dilate(mask, w, h, Math.max(2, Math.round(Math.min(w, h) * 0.002)));
    const boxes = findBoxes(grown, w, h, 24);
    for (const b of boxes) {
        const side = Math.max(SIZE, Math.ceil(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 2));
        const [cx, cw] = span(b.x0, b.x1, side, w);
        const [cy, ch] = span(b.y0, b.y1, side, h);

        const rgb = new Float32Array(3 * SIZE * SIZE);
        for (let c = 0; c < 3; c++) {
            const plane = new Float32Array(cw * ch);
            for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) plane[y * cw + x] = data[((cy + y) * w + cx + x) * 4 + c] / 255;
            rgb.set(resize(plane, cw, ch, SIZE, SIZE), c * SIZE * SIZE);
        }
        const hole = new Float32Array(cw * ch);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) hole[y * cw + x] = grown[(cy + y) * w + cx + x];
        const small = Float32Array.from(resize(hole, cw, ch, SIZE, SIZE), (v) => (v > 0.001 ? 1 : 0));

        const out = await run(rgb, small);
        for (let c = 0; c < 3; c++) {
            const plane = resize(out.subarray(c * SIZE * SIZE, (c + 1) * SIZE * SIZE), SIZE, SIZE, cw, ch);
            for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
                if (grown[y * w + x]) data[(y * w + x) * 4 + c] = plane[(y - cy) * cw + x - cx];
            }
        }
    }
    return boxes.length;
}

module.exports = { inpaint, dilate, findBoxes, resize, SIZE };
