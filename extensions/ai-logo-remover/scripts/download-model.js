'use strict';
/** Tải model LaMa (208 MB) và đối chiếu SHA-256. Cần Node 18+. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const URL_ = 'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx';
const SHA256 = '1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6';
const file = path.join(__dirname, '..', 'models', 'lama_fp32.onnx');

async function sha256(f) {
    const hash = crypto.createHash('sha256');
    await pipeline(fs.createReadStream(f), hash);
    return hash.digest('hex');
}

(async () => {
    if (fs.existsSync(file) && await sha256(file) === SHA256) return console.log('Model đã có sẵn và đúng.');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    console.log('Đang tải model 208 MB...');
    const res = await fetch(URL_);
    if (!res.ok) throw new Error(`Tải lỗi: HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(`${file}.part`));
    if (await sha256(`${file}.part`) !== SHA256) {
        fs.unlinkSync(`${file}.part`);
        throw new Error('File tải về sai SHA-256, đã xoá.');
    }
    fs.renameSync(`${file}.part`, file);
    console.log('Xong:', file);
})().catch((e) => { console.error(e.message); process.exit(1); });
