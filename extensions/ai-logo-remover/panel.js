'use strict';

const path = require('path');
const { pathToFileURL } = require('url');

const PKG = 'ai-logo-remover';
const IMAGE = /\.(png|jpe?g)$/i;

async function call(method, ...args) {
    const r = await Editor.Message.request(PKG, method, ...args);
    if (r && r.error) throw new Error(r.error);
    return r;
}

exports.template = `
<div class="alr">
    <div class="bar">
        <ui-button id="pick" title="Chọn một hoặc nhiều ảnh trong panel Assets rồi bấm">Lấy ảnh đang chọn trong Assets</ui-button>
        <span class="sub">hoặc kéo ảnh PNG/JPG từ Explorer thả vào đây</span>
    </div>
    <div class="bar" id="batchBar" hidden>
        <ui-button id="batch" type="primary"></ui-button>
        <span class="sub">Lưu thành bản mới _clean, ảnh gốc giữ nguyên.</span>
    </div>
    <div class="bar tools" id="tools" hidden>
        <ui-button id="gemini" title="Dò ngôi sao ✦ của Gemini và khôi phục pixel gốc">Xoá logo Gemini</ui-button>
        <ui-button id="brush" title="Tô lên logo trước, rồi bấm để vẽ bù">Xoá vùng đã tô</ui-button>
        <label class="sub">Cỡ cọ <input type="range" id="size" min="4" max="200" value="40"></label>
        <ui-button id="clear">Bỏ vùng tô</ui-button>
        <ui-button id="undo">Hoàn tác</ui-button>
        <ui-button id="compare" title="Nhấn giữ để xem ảnh gốc">Giữ để xem gốc</ui-button>
    </div>
    <div class="stage" id="stage">
        <div class="hint" id="hint">Chưa có ảnh</div>
        <div class="view" id="view" hidden><img id="img" draggable="false"><canvas id="mask"></canvas></div>
    </div>
    <div class="bar" id="saveBar" hidden>
        <ui-button id="saveNew" type="primary">Lưu bản mới</ui-button>
        <ui-button id="saveOver" title="Bản cũ được chép vào temp/ai-logo-remover/backup">Lưu đè (có backup)</ui-button>
        <span class="sub" id="name"></span>
    </div>
    <div id="msg"></div>
</div>`;

exports.style = `
:host { display: flex; flex-direction: column; height: 100%; }
.alr { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px; box-sizing: border-box; }
.alr [hidden] { display: none !important; }
.alr .bar { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.alr .sub { opacity: .7; font-size: 11px; display: inline-flex; align-items: center; gap: 4px; }
.alr .stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; border: 1px dashed #555; border-radius: 4px; overflow: hidden; }
.alr .stage.over { border-color: #2f8ae0; }
.alr .hint { opacity: .5; }
.alr .view { position: relative; line-height: 0; background: repeating-conic-gradient(#3a3a3a 0% 25%, #2e2e2e 0% 50%) 50% / 16px 16px; }
.alr .view img { display: block; width: 100%; height: 100%; user-select: none; }
.alr .view canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .55; cursor: crosshair; touch-action: none; }
.alr.busy .bar, .alr.busy .view canvas { pointer-events: none; opacity: .5; }
.alr #msg { min-height: 16px; font-size: 12px; white-space: pre-line; }
.alr #msg.err { color: #f07070; }
.alr #msg.ok { color: #60c860; }
`;

exports.$ = Object.fromEntries(['pick', 'batchBar', 'batch', 'tools', 'gemini', 'brush', 'size', 'clear', 'undo', 'compare',
    'stage', 'hint', 'view', 'img', 'mask', 'saveBar', 'saveNew', 'saveOver', 'name', 'msg'].map((id) => [id, `#${id}`]));
exports.$.root = '.alr';

exports.ready = function () {
    const $ = this.$;
    const ctx = $.mask.getContext('2d');
    /** source: ảnh gốc trên đĩa; steps: các bước đã làm, steps[0] là ảnh gốc; gemini: bước đã xoá logo Gemini. */
    const st = { source: '', steps: [], gemini: '', files: [], painted: false, busy: false };

    const say = (text, kind = '') => { $.msg.textContent = text; $.msg.className = kind; };
    const current = () => st.steps[st.steps.length - 1];
    const show = (file) => new Promise((resolve, reject) => {
        $.img.onload = resolve;
        $.img.onerror = () => reject(new Error('Không hiện được ảnh.'));
        $.img.src = pathToFileURL(file).href;
    });
    const clearMask = () => { ctx.clearRect(0, 0, $.mask.width, $.mask.height); st.painted = false; };

    const fit = () => {
        if (!st.steps.length) return;
        const k = Math.min($.stage.clientWidth / $.mask.width, $.stage.clientHeight / $.mask.height, 4);
        $.view.style.width = `${Math.floor($.mask.width * k)}px`;
        $.view.style.height = `${Math.floor($.mask.height * k)}px`;
    };
    this.resizer = new ResizeObserver(fit);
    this.resizer.observe($.stage);

    /** Chạy một việc, khoá nút trong lúc chờ và hiện lỗi nếu có. */
    const job = async (label, fn) => {
        if (st.busy) return;
        st.busy = true;
        $.root.classList.add('busy');
        say(label);
        try { await fn(); } catch (e) { say(e.message, 'err'); }
        st.busy = false;
        $.root.classList.remove('busy');
    };

    const load = (files) => job('Đang mở ảnh…', async () => {
        const r = await call('open-image', files[0]);
        st.files = files;
        st.source = files[0];
        st.steps = [r.file];
        $.mask.width = r.width;
        $.mask.height = r.height;
        clearMask();
        await show(r.file);
        $.size.value = Math.max(8, Math.round(Math.min(r.width, r.height) * 0.04));
        $.hint.hidden = true;
        for (const k of ['view', 'tools', 'saveBar']) $[k].hidden = false;
        $.batchBar.hidden = files.length < 2;
        $.batch.textContent = `Xoá logo Gemini cho cả ${files.length} ảnh`;
        $.name.textContent = `${path.basename(st.source)} · ${r.width}×${r.height}`;
        fit();
        say('Ảnh Gemini: bấm "Xoá logo Gemini". Logo khác: tô kín logo rồi bấm "Xoá vùng đã tô".');
    });

    const push = async (file) => { st.steps.push(file); clearMask(); await show(file); };

    $.pick.addEventListener('confirm', async () => {
        const files = new Set();
        for (const uuid of Editor.Selection.getSelected('asset')) {
            const info = await Editor.Message.request('asset-db', 'query-asset-info', uuid.split('@')[0]);
            if (info && info.file && IMAGE.test(info.file)) files.add(info.file);
        }
        if (files.size) load([...files]);
        else say('Hãy chọn ảnh PNG hoặc JPG trong panel Assets trước.', 'err');
    });

    $.stage.addEventListener('dragover', (e) => { e.preventDefault(); $.stage.classList.add('over'); });
    $.stage.addEventListener('dragleave', () => $.stage.classList.remove('over'));
    $.stage.addEventListener('drop', (e) => {
        e.preventDefault();
        $.stage.classList.remove('over');
        const files = [...e.dataTransfer.files].map((f) => f.path).filter((f) => f && IMAGE.test(f));
        if (files.length) load(files);
        else say('Chỉ nhận file PNG hoặc JPG từ Explorer. Với ảnh trong Assets, hãy chọn ảnh rồi bấm nút phía trên.', 'err');
    });

    $.gemini.addEventListener('confirm', () => job('Đang dò logo Gemini…', async () => {
        if (st.steps.includes(st.gemini)) return say('Ảnh này đã xoá logo Gemini rồi. Nếu còn vết mờ, hãy tô lên rồi bấm "Xoá vùng đã tô".');
        const r = await call('clean-gemini', current());
        if (!r.applied) return say('Không tìm thấy logo Gemini. Hãy tô lên logo rồi bấm "Xoá vùng đã tô".', 'err');
        await push(r.file);
        st.gemini = r.file;
        say('Đã xoá logo Gemini. Kiểm tra rồi bấm lưu.', 'ok');
    }));

    $.brush.addEventListener('confirm', () => {
        if (!st.painted) return say('Hãy tô lên logo trước.', 'err');
        job('Đang vẽ bù… (lần đầu cần nạp model, khoảng 10–30 giây)', async () => {
            const r = await call('clean-brush', current(), $.mask.toDataURL('image/png').split(',')[1]);
            if (!r.applied) return say('Vùng tô trống.', 'err');
            await push(r.file);
            say('Đã xoá vùng tô. Nếu còn vết, tô lại và chạy thêm lần nữa.', 'ok');
        });
    });

    $.clear.addEventListener('confirm', clearMask);
    $.undo.addEventListener('confirm', () => job('', async () => {
        if (st.painted) return clearMask();
        if (st.steps.length > 1) { st.steps.pop(); await show(current()); }
    }));

    const save = (overwrite) => job('Đang lưu…', async () => {
        if (st.steps.length < 2) return say('Ảnh chưa thay đổi nên chưa cần lưu.', 'err');
        const r = await call('save-image', current(), st.source, overwrite);
        say(`Đã lưu: ${r.file}${r.backup ? `\nBản cũ: ${r.backup}` : ''}`, 'ok');
    });
    $.saveNew.addEventListener('confirm', () => save(false));
    $.saveOver.addEventListener('confirm', () => save(true));

    $.batch.addEventListener('confirm', () => job('', async () => {
        const skipped = [];
        let done = 0;
        for (const [i, f] of st.files.entries()) {
            const name = path.basename(f);
            say(`Đang xử lý ${i + 1}/${st.files.length}: ${name}`);
            try {
                const r = await call('clean-gemini', f);
                if (!r.applied) { skipped.push(`${name}: không thấy logo Gemini`); continue; }
                await call('save-image', r.file, f, false);
                done++;
            } catch (e) { skipped.push(`${name}: ${e.message}`); }
        }
        say([`Đã lưu ${done}/${st.files.length} ảnh.`, ...skipped].join('\n'), skipped.length ? 'err' : 'ok');
    }));

    // Nhấn giữ để so với ảnh gốc
    const peek = (on) => { if (!st.steps.length || st.busy) return; $.mask.style.visibility = on ? 'hidden' : ''; show(on ? st.steps[0] : current()).catch(() => {}); };
    $.compare.addEventListener('pointerdown', () => {
        peek(true);
        window.addEventListener('pointerup', () => peek(false), { once: true });
    });

    // Cọ tô
    let last = null;
    const at = (e) => {
        const r = $.mask.getBoundingClientRect();
        return [(e.clientX - r.left) * $.mask.width / r.width, (e.clientY - r.top) * $.mask.height / r.height];
    };
    const stroke = (p) => {
        ctx.strokeStyle = '#ff2d55';
        ctx.lineWidth = Number($.size.value);
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(...last);
        ctx.lineTo(p[0] + 0.01, p[1]);
        ctx.stroke();
        last = p;
        st.painted = true;
    };
    $.mask.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || st.busy) return;
        $.mask.setPointerCapture(e.pointerId);
        last = at(e);
        stroke(last);
    });
    $.mask.addEventListener('pointermove', (e) => { if (last) stroke(at(e)); });
    for (const t of ['pointerup', 'pointercancel']) $.mask.addEventListener(t, () => { last = null; });
};

exports.close = function () {
    if (this.resizer) this.resizer.disconnect();
};
