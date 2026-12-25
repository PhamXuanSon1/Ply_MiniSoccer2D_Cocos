'use strict';
/** Tiến trình con: xử lý nặng ở đây để không làm đơ Cocos Creator. */
const fs = require('fs');
const path = require('path');
const io = require('./image-io');
const { inpaint, SIZE } = require('./inpaint');
const { isGeminiLogo } = require('./logo-check');

const MODEL = path.join(__dirname, '..', 'models', 'lama_fp32.onnx');
let session = null;

async function runLama(rgb, mask) {
    const ort = require('../vendor/onnxruntime/index.js');
    if (!session) {
        if (!fs.existsSync(MODEL)) throw new Error('Chưa có model LaMa. Chạy "node scripts/download-model.js" trong thư mục extension ai-logo-remover.');
        session = ort.InferenceSession.create(MODEL, { graphOptimizationLevel: 'basic' }); // 'all' nạp lâu gấp đôi, chạy không nhanh hơn
        session.catch(() => { session = null; });
    }
    const s = await session;
    const out = await s.run({
        [s.inputNames[0]]: new ort.Tensor('float32', rgb, [1, 3, SIZE, SIZE]),
        [s.inputNames[1]]: new ort.Tensor('float32', mask, [1, 1, SIZE, SIZE]),
    });
    return out[s.outputNames[0]].data;
}

const ops = {
    /** Chuyển ảnh nguồn thành PNG làm việc. */
    open({ input, output }) {
        const img = io.read(input);
        io.write(output, img);
        return { width: img.width, height: img.height };
    },
    gemini({ input, output }) {
        const { removeWatermarkFromImageDataSync } = require('../vendor/gemini-watermark-remover/core.js');
        const img = io.read(input);
        const { imageData, meta } = removeWatermarkFromImageDataSync(img);
        if (!isGeminiLogo(img, meta)) return { applied: false, reason: meta.skipReason || 'not-gemini-logo' };
        io.write(output, imageData);
        return { applied: true, position: meta.position };
    },
    async brush({ input, output, mask }) {
        const img = io.read(input);
        const m = io.decode(Buffer.from(mask, 'base64'));
        if (m.width !== img.width || m.height !== img.height) throw new Error('Vùng tô không khớp kích thước ảnh.');
        const bits = new Uint8Array(m.width * m.height);
        for (let i = 0; i < bits.length; i++) bits[i] = m.data[i * 4 + 3] > 40 ? 1 : 0;
        const regions = await inpaint(img, bits, runLama);
        if (!regions) return { applied: false, reason: 'empty-mask' };
        io.write(output, img);
        return { applied: true, regions };
    },
    /** Xuất ảnh cuối, giữ metadata của ảnh gốc. */
    export({ input, output, original }) {
        io.write(output, io.read(input), original);
        return {};
    },
};

process.on('message', async ({ id, op, args }) => {
    try {
        process.send({ id, result: await ops[op](args) });
    } catch (e) {
        process.send({ id, error: String((e && e.message) || e) });
    }
});
process.on('disconnect', () => process.exit(0));
