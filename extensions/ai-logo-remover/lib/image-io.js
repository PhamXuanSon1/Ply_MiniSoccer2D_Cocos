'use strict';
/**
 * Đọc/ghi PNG, JPEG thành RGBA. Khi xuất file, giữ nguyên metadata của ảnh gốc
 * (EXIF, XMP, ICC, C2PA): công cụ này chỉ xoá logo nhìn thấy, không xoá dấu nguồn gốc.
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('../vendor/pngjs/lib/png.js');
const jpeg = require('../vendor/jpeg-js');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_KEEP = new Set(['iCCP', 'sRGB', 'gAMA', 'cHRM', 'pHYs', 'tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', 'caBX']);
const JPEG_KEEP = new Set([0xe1, 0xe2, 0xeb, 0xed, 0xfe]); // APP1 EXIF/XMP, APP2 ICC, APP11 C2PA, APP13 IPTC, COM

function kindOf(buf) {
    if (buf.length > 8 && buf.subarray(0, 8).equals(PNG_SIG)) return 'png';
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8) return 'jpg';
    throw new Error('Chỉ hỗ trợ ảnh PNG và JPG.');
}

function decode(buf) {
    if (kindOf(buf) === 'png') {
        const p = PNG.sync.read(buf);
        return { width: p.width, height: p.height, data: new Uint8ClampedArray(p.data) };
    }
    const j = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 2048, maxResolutionInMP: 200 });
    return { width: j.width, height: j.height, data: new Uint8ClampedArray(j.data) };
}

function pngChunks(buf) {
    const out = [];
    for (let o = 8; o + 12 <= buf.length;) {
        const len = buf.readUInt32BE(o);
        const end = o + 12 + len;
        if (end > buf.length) break;
        out.push({ type: buf.toString('latin1', o + 4, o + 8), raw: buf.subarray(o, end) });
        o = end;
    }
    return out;
}

function jpegSegments(buf) {
    const out = [];
    for (let o = 2; o + 4 <= buf.length && buf[o] === 0xff && buf[o + 1] !== 0xda;) {
        const end = o + 2 + buf.readUInt16BE(o + 2);
        out.push({ marker: buf[o + 1], raw: buf.subarray(o, end) });
        o = end;
    }
    return out;
}

function encodePng(img, original) {
    let opaque = true;
    for (let i = 3; i < img.data.length && opaque; i += 4) opaque = img.data[i] === 255;
    const png = new PNG({ width: img.width, height: img.height });
    png.data = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length);
    const buf = PNG.sync.write(png, { colorType: opaque ? 2 : 6, inputColorType: 6, inputHasAlpha: true });
    if (!original || kindOf(original) !== 'png') return buf;
    const gray = original[25] === 0 || original[25] === 4; // ICC của ảnh xám không hợp lệ với ảnh RGB
    const keep = pngChunks(original).filter((c) => PNG_KEEP.has(c.type) && !(gray && c.type === 'iCCP')).map((c) => c.raw);
    const [ihdr, ...rest] = pngChunks(buf).filter((c) => !PNG_KEEP.has(c.type));
    return Buffer.concat([PNG_SIG, ihdr.raw, ...keep, ...rest.map((c) => c.raw)]);
}

function encodeJpeg(img, original) {
    const buf = Buffer.from(jpeg.encode({ width: img.width, height: img.height, data: Buffer.from(img.data) }, 95).data);
    if (!original || kindOf(original) !== 'jpg') return buf;
    const keep = jpegSegments(original).filter((s) => JPEG_KEEP.has(s.marker)).map((s) => s.raw);
    const first = jpegSegments(buf)[0];
    const at = first && first.marker === 0xe0 ? 2 + first.raw.length : 2;
    return Buffer.concat([buf.subarray(0, at), ...keep, buf.subarray(at)]);
}

exports.decode = decode;
exports.read = (file) => decode(fs.readFileSync(file));
/** Ghi ra file tạm rồi đổi tên, để lỗi giữa chừng không làm hỏng ảnh đang có. */
exports.write = (file, img, originalFile) => {
    const original = originalFile ? fs.readFileSync(originalFile) : null;
    const buf = /\.jpe?g$/i.test(file) ? encodeJpeg(img, original) : encodePng(img, original);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, file);
};
