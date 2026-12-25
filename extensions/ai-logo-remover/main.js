'use strict';

const fs = require('fs');
const path = require('path');
const { fork } = require('child_process');

const PKG = 'ai-logo-remover';
const IDLE_MS = 3 * 60 * 1000; // model chiếm khoảng 1 GB RAM, rảnh thì tắt tiến trình con

let worker = null;
let idleTimer = null;
let nextId = 1;
const pending = new Map();

const workDir = () => path.join(Editor.Project.path, 'temp', PKG);
const tempFile = () => path.join(workDir(), `${Date.now()}-${nextId++}.png`);

function stopWorker() {
    clearTimeout(idleTimer);
    if (worker) worker.kill();
    worker = null;
}

function getWorker() {
    if (worker) return worker;
    const w = fork(path.join(__dirname, 'lib', 'worker.js'), [], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
    const fail = (why) => {
        if (worker === w) worker = null;
        for (const [id, p] of pending) if (p.worker === w) { pending.delete(id); p.reject(new Error(why)); }
    };
    w.on('message', ({ id, result, error }) => {
        const p = pending.get(id);
        if (!p) return;
        pending.delete(id);
        if (error) p.reject(new Error(error)); else p.resolve(result);
    });
    w.on('error', (e) => fail(e.message));
    w.on('exit', (code) => fail(`Tiến trình xử lý ảnh đã dừng (mã ${code}).`));
    worker = w;
    return w;
}

function run(op, args) {
    clearTimeout(idleTimer);
    const w = getWorker();
    return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { worker: w, resolve, reject });
        w.send({ id, op, args });
    }).finally(() => {
        clearTimeout(idleTimer);
        if (!pending.size) idleTimer = setTimeout(stopWorker, IDLE_MS);
    });
}

/** Trả lỗi dạng dữ liệu để panel hiện được đúng câu thông báo. */
const guard = (fn) => async (...args) => {
    try { return await fn(...args); } catch (e) { return { error: e.message }; }
};

function freeName(file) {
    const { dir, name, ext } = path.parse(file);
    for (let i = 1; ; i++) {
        const f = path.join(dir, `${name}_clean${i > 1 ? i : ''}${ext}`);
        if (!fs.existsSync(f)) return f;
    }
}

exports.methods = {
    openPanel() {
        Editor.Panel.open(PKG);
    },
    openImage: guard(async (input) => {
        const output = tempFile();
        return { ...await run('open', { input, output }), file: output };
    }),
    cleanGemini: guard(async (input) => {
        const output = tempFile();
        return { ...await run('gemini', { input, output }), file: output };
    }),
    cleanBrush: guard(async (input, mask) => {
        const output = tempFile();
        return { ...await run('brush', { input, output, mask }), file: output };
    }),
    /** overwrite = true: ghi đè ảnh gốc, bản cũ được chép vào temp/ai-logo-remover/backup. */
    saveImage: guard(async (input, original, overwrite) => {
        const target = overwrite ? original : freeName(original);
        let backup = '';
        if (overwrite) {
            backup = path.join(workDir(), 'backup', `${Date.now()}-${path.basename(original)}`);
            fs.mkdirSync(path.dirname(backup), { recursive: true });
            fs.copyFileSync(original, backup);
        }
        await run('export', { input, output: target, original });
        const url = await Editor.Message.request('asset-db', 'query-url', target).catch(() => '');
        const rel = path.relative(path.join(Editor.Project.path, 'assets'), target);
        const inAssets = !rel.startsWith('..') && !path.isAbsolute(rel);
        if (inAssets) await Editor.Message.request('asset-db', 'refresh-asset', url || `db://assets/${rel.replace(/\\/g, '/')}`);
        return { file: target, backup };
    }),
};

exports.load = function () {
    // Dọn ảnh tạm của lần trước, giữ lại thư mục backup.
    try {
        for (const f of fs.readdirSync(workDir())) if (f.endsWith('.png')) fs.unlinkSync(path.join(workDir(), f));
    } catch (e) { /* chưa có thư mục */ }
};

exports.unload = stopWorker;
