import { _decorator, AudioClip, AudioSource, Node, Enum, CCFloat, CCInteger, game, Game } from 'cc';
import { Ply_Singleton } from './Ply_Singleton';
const { ccclass, property } = _decorator;

/**
 * Enum cac loai hieu ung am thanh (FX): moi file SFX trong assets/4.Sounds la mot loai.
 * Nhac nen (bgm.mp3) phat qua AudioSource `bgm1`.
 */
export enum FxType {
    Angry = 0,
    Cry = 1,
    Hehe = 2,
    Huh = 3,
    RoarTiger = 4,
    Siuu = 5,
    Confetti = 6,
    Lose2 = 7,
    Right = 8,
    Wrong = 9,
    ItemStolen = 10,
    ItemReceived = 11,
    KickBall = 12,
    Boil = 13,
    ItemDrop = 14,
    ItemClick = 15,
    CardWhoosh = 16,
    TextPop = 17,
    GoatSlam = 18,
    ManHappy = 19,
    SpeakerMusic = 20,
    TapPull1 = 21,
    TapPull2 = 22,
    TapPull3 = 23,
    TapHeavy = 24,
    Injury = 25,
}
Enum(FxType);

const FX_TYPE_COUNT = 26;

/**
 * Cau hinh du lieu am thanh.
 * Tuong duong voi class SoundData trong Unity gom AudioClip, volume va repeatCount.
 */
@ccclass('SoundData')
class SoundData {
    @property(AudioClip)
    clip: AudioClip | null = null;

    @property({ type: CCFloat, range: [0, 1], slide: true })
    volume: number = 1;

    @property(CCInteger)
    repeatCount: number = 1;
}

/**
 * Cau hinh FX Audio - moi truong la mot file SFX trong assets/4.Sounds (xem FX_FIELDS).
 */
@ccclass('FxAudio')
class FxAudio {
    @property({ type: SoundData, tooltip: 'angry.mp3 - Nhan vat tuc gian' })
    angry: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'cry.mp3 - Khoc (dung khi thua)' })
    cry: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'hehe.mp3 - Cuoi' })
    hehe: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'huh.mp3 - Ngac nhien' })
    huh: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'roar_tiger.mp3 - Ho gam' })
    roarTiger: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'siuu.mp3 - Siuuu' })
    siuu: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'confetti.mp3 - Thang (phao giay)' })
    confetti: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'lose2.mp3 - Thua' })
    lose2: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'right.mp3 - Đúng' })
    right: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'wrong.mp3 - Sai' })
    wrong: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'Âm thanh khi đối thủ cướp vật phẩm' })
    itemStolen: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'Âm thanh khi Ronaldo nhận vật phẩm' })
    itemReceived: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'Âm thanh khi bóng bắt đầu bay' })
    kickBall: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'boil.mp3 - Nước sôi trong nồi (phát lặp)' })
    boil: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'item_drop.mp3 - Item rơi vào nồi' })
    itemDrop: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'ClickBox.mp3 - Chạm vào item trên bàn' })
    itemClick: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'clothes-drop.mp3 - Thẻ order rơi xuống' })
    cardWhoosh: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'text_pop.mp3 - COOK THE và các ô trống bật ra' })
    textPop: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'WoodenDoor Small.mp3 - GOAT! đập xuống thẻ' })
    goatSlam: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'man_happy.mp3 - Nhân vật reo khi thắng' })
    manHappy: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'speaker_music.mp3 - Nhạc từ loa của Yamal (phát lặp)' })
    speakerMusic: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'tap_pull_1.mp3 - Kéo dây mỗi cú tap (3 tiếng luân phiên)' })
    tapPull1: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'tap_pull_2.mp3 - Kéo dây mỗi cú tap (3 tiếng luân phiên)' })
    tapPull2: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'tap_pull_3.mp3 - Kéo dây mỗi cú tap (3 tiếng luân phiên)' })
    tapPull3: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'tap_heavy.mp3 - Tiếng nặng thêm vào ở nửa sau trận' })
    tapHeavy: SoundData = new SoundData();

    @property({ type: SoundData, tooltip: 'injury.mp3 - Neymar ngã chấn thương, phát ngay trước tiếng khóc' })
    injury: SoundData = new SoundData();
}

/** Ten truong trong FxAudio theo tung FxType. */
const FX_FIELDS: Record<FxType, keyof FxAudio> = {
    [FxType.Angry]: 'angry',
    [FxType.Cry]: 'cry',
    [FxType.Hehe]: 'hehe',
    [FxType.Huh]: 'huh',
    [FxType.RoarTiger]: 'roarTiger',
    [FxType.Siuu]: 'siuu',
    [FxType.Confetti]: 'confetti',
    [FxType.Lose2]: 'lose2',
    [FxType.Right]: 'right',
    [FxType.Wrong]: 'wrong',
    [FxType.ItemStolen]: 'itemStolen',
    [FxType.ItemReceived]: 'itemReceived',
    [FxType.KickBall]: 'kickBall',
    [FxType.Boil]: 'boil',
    [FxType.ItemDrop]: 'itemDrop',
    [FxType.ItemClick]: 'itemClick',
    [FxType.CardWhoosh]: 'cardWhoosh',
    [FxType.TextPop]: 'textPop',
    [FxType.GoatSlam]: 'goatSlam',
    [FxType.ManHappy]: 'manHappy',
    [FxType.SpeakerMusic]: 'speakerMusic',
    [FxType.TapPull1]: 'tapPull1',
    [FxType.TapPull2]: 'tapPull2',
    [FxType.TapPull3]: 'tapPull3',
    [FxType.TapHeavy]: 'tapHeavy',
    [FxType.Injury]: 'injury',
};

/**
 * Quan ly am thanh duoc chuyen tu Unity Ply_SoundManager.
 * 
 * Cac diem khac biet chinh so voi Unity:
 * - Dung AudioSource component cua Cocos thay vi Unity AudioSource
 * - Dung schedule va callback kiem tra hang cho thay vi Coroutine
 * - Nhac nen (BGM) dung component AudioSource rieng gan qua Inspector
 * - Am thanh FX phat qua AudioSource.playOneShot() hoac play()
 */
@ccclass('Ply_SoundManager')
export class Ply_SoundManager extends Ply_Singleton {

    public static Ins: Ply_SoundManager | null = null;

    @property(FxAudio)
    fxAudio: FxAudio = new FxAudio();

    @property(AudioSource)
    bgm1: AudioSource | null = null;

    private fxSources: (AudioSource | null)[] = new Array(FX_TYPE_COUNT).fill(null);
    private queuedCount: number[] = new Array(FX_TYPE_COUNT).fill(0);
    private queueTimers: (number | null)[] = new Array(FX_TYPE_COUNT).fill(null);
    private sequenceSource: AudioSource | null = null;
    private burstSource: AudioSource | null = null;
    private sequence: FxType[] = [];
    private sequenceIndex = 0;
    private sequenceCallback: (() => void) | null = null;

    private isMute: boolean = false;

    /** Bi tat tieng tam thoi do he thong (an app, khoa man hinh, ad network bao mute). */
    private systemPaused: boolean = false;
    private bgmWasPlaying: boolean = false;
    private systemListenersBound: boolean = false;

    /** Cac FX dang lap (playLoopFx) de phat lai sau khi he thong tam dung am thanh. */
    private readonly loopingFx = new Set<FxType>();

    /** Trinh duyet da cho phat tieng: engine chi bao STARTED khi AudioContext dang chay. */
    private unlocked: boolean = false;

    /** Khong phat FX khi nguoi choi mute hoac he thong dang tam dung am thanh. */
    private get isBlocked(): boolean {
        return this.isMute || this.systemPaused;
    }

    onLoad() {
        super.onLoad();
        if (!this.node.isValid) return; // ban sao bi Ply_Singleton huy
        Ply_SoundManager.Ins = this;
    }

    start() {
        this.bindSystemEvents();
        this.listenForUnlock();
        this.schedule(this.checkWindowVolume, 1);
        this.checkWindowVolume();
    }

    // ---------------------------------------------------------------------
    // Tu dong tat / mo tieng theo trang thai he thong (yeu cau cua playable ad)
    // ---------------------------------------------------------------------

    private readonly onSystemHide = () => this.pauseBySystem();
    private readonly onSystemShow = () => this.resumeBySystem();
    private readonly onVisibilityChange = () => {
        if (document.hidden) this.pauseBySystem();
        else this.resumeBySystem();
    };
    private readonly onAudioChanged = (e: Event) => {
        const detail = (e as CustomEvent).detail;
        if (detail && detail.mute) this.pauseBySystem();
        else this.resumeBySystem();
    };

    private bindSystemEvents(): void {
        if (this.systemListenersBound) return;
        this.systemListenersBound = true;
        game.on(Game.EVENT_HIDE, this.onSystemHide);
        game.on(Game.EVENT_SHOW, this.onSystemShow);
        window.addEventListener('audioChanged', this.onAudioChanged);
        document.addEventListener('visibilitychange', this.onVisibilityChange);
        document.addEventListener('pause', this.onSystemHide);
        document.addEventListener('play', this.onSystemShow);
    }

    private unbindSystemEvents(): void {
        if (!this.systemListenersBound) return;
        this.systemListenersBound = false;
        game.off(Game.EVENT_HIDE, this.onSystemHide);
        game.off(Game.EVENT_SHOW, this.onSystemShow);
        window.removeEventListener('audioChanged', this.onAudioChanged);
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
        document.removeEventListener('pause', this.onSystemHide);
        document.removeEventListener('play', this.onSystemShow);
    }

    /** Mot so ad network bao am luong qua window.volume (0..100). */
    private checkWindowVolume(): void {
        const volume = (window as any).volume;
        if (volume === undefined) return;
        if (volume >= 10) this.resumeBySystem();
        else this.pauseBySystem();
    }

    private pauseBySystem(): void {
        if (this.systemPaused) return;
        this.systemPaused = true;
        this.bgmWasPlaying = !!this.bgm1 && this.bgm1.playing;
        if (this.bgm1) this.bgm1.pause();
        this.stopFxSequence();
        this.stopFxCutoff();
        for (let i = 0; i < this.fxSources.length; i++) {
            if (this.fxSources[i]) this.fxSources[i]!.stop();
        }
    }

    private resumeBySystem(): void {
        if (!this.systemPaused) return;
        this.systemPaused = false;
        if (this.bgmWasPlaying && !this.isMute && this.bgm1) this.bgm1.play();
        this.bgmWasPlaying = false;
        this.loopingFx.forEach(type => this.playLoopFx(type));
    }

    /**
     * Phat am thanh hieu ung ngay lap tuc.
     * Neu dang phat, no se phat lai tu dau.
     */
    public playFx(fxType: FxType) {
        if (this.isBlocked) return;

        const data = this.getSoundData(fxType);
        if (!data || !data.clip) return;

        const index = fxType as number;
        if (!this.fxSources[index]) {
            this.fxSources[index] = this.createAudioSource(`SoundFX_${FxType[fxType]}`);
        }

        const source = this.fxSources[index]!;
        source.clip = data.clip;
        source.volume = data.volume;
        source.play();

        // Phat lap de tang am luong (giong xu ly trong Unity)
        for (let i = 1; i < data.repeatCount; i++) {
            source.playOneShot(data.clip, data.volume);
        }
    }

    /**
     * Sound thua (Cry): neu dang phat do thi DUNG ngay va phat lai tu dau.
     */
    public playFail(): void {
        if (this.isBlocked) return;
        const index = FxType.Cry as number;
        const src = this.fxSources[index];
        if (src && src.playing) src.stop();
        this.playFx(FxType.Cry);
    }

    /**
     * Phat am thanh hieu ung dang OneShot (khong cat dut am thanh dang phat, cho phep chong am).
     */
    public playFxOneShot(fxType: FxType, volumeScale: number = 1): void {
        if (this.isBlocked) return;

        const data = this.getSoundData(fxType);
        if (!data || !data.clip) return;

        const index = fxType as number;
        if (!this.fxSources[index]) {
            this.fxSources[index] = this.createAudioSource(`SoundFX_${FxType[fxType]}`);
        }

        const source = this.fxSources[index]!;
        source.playOneShot(data.clip, data.volume * volumeScale);
    }

    /**
     * Nhu playFxOneShot nhung bo qua khi trinh duyet chua cho phat tieng.
     * Dung cho sound tu chay theo animation truoc lan cham dau: neu khong, engine don lai
     * va phat tat ca cung luc o lan cham dau.
     */
    public playFxIfUnlocked(fxType: FxType, volumeScale: number = 1): void {
        if (this.unlocked) this.playFxOneShot(fxType, volumeScale);
    }

    /**
     * Phat mot chum hieu ung am thanh don dap, chong lop len nhau (burst / stagger).
     * @param fxTypes Mot hoac nhieu loai FX (neu truyen mang se luan phien phat)
     * @param count So luong tieng phat ra
     * @param interval Khoang cach giua cac tieng (giay, mac dinh 0.04s)
     * @param volumeScale He so am luong (0..1)
     */
    public playBurstFx(
        fxTypes: FxType | readonly FxType[],
        count: number,
        interval: number = 0.04,
        volumeScale: number = 1,
    ): void {
        if (this.isBlocked || count <= 0) return;

        const types = Array.isArray(fxTypes) ? fxTypes : [fxTypes];
        if (types.length === 0) return;

        for (let i = 0; i < count; i++) {
            const delay = i * interval;
            const chosenType = types[i % types.length];
            const volMod = (0.85 + (i % 3) * 0.08) * volumeScale;

            if (delay <= 0) {
                this.playFxOneShot(chosenType, volMod);
            } else {
                this.scheduleOnce(() => {
                    this.playFxOneShot(chosenType, volMod);
                }, delay);
            }
        }
    }

    /**
     * Phat cac FX theo thu tu. FX sau chi bat dau khi FX truoc da phat xong.
     * Goi lai ham nay se huy sequence dang phat va thay bang sequence moi.
     */
    public playFxSequence(fxTypes: readonly FxType[]): void {
        this.stopFxSequence();
        if (this.isBlocked) return;

        this.sequence = fxTypes.filter((fxType) => {
            const data = this.getSoundData(fxType);
            return !!data?.clip;
        });
        this.sequenceIndex = 0;
        this.playNextFxInSequence();
    }

    private playNextFxInSequence(): void {
        if (this.isBlocked || this.sequenceIndex >= this.sequence.length) {
            this.stopFxSequence();
            return;
        }

        const fxType = this.sequence[this.sequenceIndex++];
        const data = this.getSoundData(fxType);
        if (!data?.clip) {
            this.playNextFxInSequence();
            return;
        }

        if (!this.sequenceSource) {
            this.sequenceSource = this.createAudioSource('SoundFX_Sequence');
        }

        this.sequenceSource.loop = false;
        this.sequenceSource.clip = data.clip;
        this.sequenceSource.volume = data.volume;
        this.sequenceSource.play();

        const callback = () => {
            if (!this.sequenceSource?.playing) {
                this.unschedule(callback);
                if (this.sequenceCallback === callback) this.sequenceCallback = null;
                this.playNextFxInSequence();
            }
        };
        this.sequenceCallback = callback;
        this.schedule(callback, 0.016);
    }

    /** Dung sequence FX dang phat. */
    public stopFxSequence(): void {
        if (this.sequenceCallback) {
            this.unschedule(this.sequenceCallback);
            this.sequenceCallback = null;
        }
        this.sequenceSource?.stop();
        this.sequence = [];
        this.sequenceIndex = 0;
    }

    /**
     * Phat am thanh hieu ung theo hang cho.
     * Neu dang phat, dua toi da 1 lan vao hang cho.
     * Neu ang ranh, phat ngay va bat dau kiem tra hang cho.
     */
    public playFxQueued(fxType: FxType) {
        if (this.isBlocked) return;

        const data = this.getSoundData(fxType);
        if (!data || !data.clip) return;

        const index = fxType as number;
        if (!this.fxSources[index]) {
            this.fxSources[index] = this.createAudioSource(`SoundFX_Queued_${FxType[fxType]}`);
        }

        const source = this.fxSources[index]!;
        source.clip = data.clip;
        source.volume = data.volume;

        if (source.playing) {
            // Neu đang phat, chi cho vao hang cho toi da 1 lan
            this.queuedCount[index] = 1;
        } else {
            // Neu ranh thi phat luon
            source.play();

            // Bat dau qua trinh kiem tra hang cho
            this.startQueueCheck(index);
        }
    }

    /**
     * Kiem tra hang cho dinh ky va phat am thanh tiep theo.
     * Thay the cho CheckQueueRoutine dung Coroutine trong Unity.
     */
    private startQueueCheck(index: number) {
        if (this.queueTimers[index] !== null) {
            this.unschedule(this.checkQueueCallback.bind(this, index));
        }

        const callback = () => {
            const source = this.fxSources[index];
            if (!source) {
                this.unschedule(callback);
                this.queueTimers[index] = null;
                return;
            }

            if (!source.playing) {
                if (this.queuedCount[index] > 0) {
                    this.queuedCount[index] = 0;
                    source.play();
                } else {
                    this.unschedule(callback);
                    this.queueTimers[index] = null;
                }
            }
        };

        this.schedule(callback, 0.016);
    }

    private checkQueueCallback(index: number) {
        // Callback giu tham chieu
    }

    /**
     * Phat am thanh hieu ung lặp lai (loop).
     */
    public playLoopFx(fxType: FxType) {
        this.loopingFx.add(fxType);
        if (this.isBlocked) return;

        const data = this.getSoundData(fxType);
        if (!data || !data.clip) return;

        const index = fxType as number;
        if (!this.fxSources[index]) {
            this.fxSources[index] = this.createAudioSource(`SoundFX_Loop_${FxType[fxType]}`);
        }

        const source = this.fxSources[index]!;
        source.clip = data.clip;
        source.volume = data.volume;
        source.loop = true;
        source.play();
    }

    /**
     * Dung mot am thanh hieu ung cu the.
     */
    public stopFx(fxType: FxType) {
        this.loopingFx.delete(fxType);
        const index = fxType as number;
        if (index >= 0 && index < this.fxSources.length && this.fxSources[index]) {
            this.fxSources[index]!.stop();
        }
    }

    /**
     * Phat nhac nen.
     */
    public playBGM1() {
        if (this.isMute) return;
        // Dang bi he thong tam dung: ghi nho de phat lai khi mo tieng
        if (this.systemPaused) { this.bgmWasPlaying = true; return; }
        if (this.bgm1 && !this.bgm1.playing) {
            this.bgm1.play();
        }
    }

    /**
     * Phat nhac nen (alias cho playBGM1).
     */
    public playBGM2() {
        this.playBGM1();
    }

    /**
     * Lay SoundData tuong ung voi FxType.
     */
    private getSoundData(type: FxType): SoundData | null {
        const field = FX_FIELDS[type];
        return field ? this.fxAudio[field] : null;
    }

    /**
     * Tat tieng chi rieng cac am thanh FX.
     */
    public muteFx() {
        this.isMute = true;
        this.stopFxSequence();
        for (let i = 0; i < this.fxSources.length; i++) {
            if (this.fxSources[i]) {
                this.fxSources[i]!.stop();
            }
        }
    }

    /**
     * Tat toan bo am thanh (BGM + FX).
     */
    public mute() {
        this.isMute = true;
        this.stopFxSequence();
        if (this.bgm1) this.bgm1.stop();
        for (let i = 0; i < this.fxSources.length; i++) {
            if (this.fxSources[i]) {
                this.fxSources[i]!.stop();
            }
        }
    }

    /**
     * Bat lai am thanh.
     */
    public unmute() {
        this.isMute = false;
    }

    /**
     * Dung toan bo am thanh (alias cho mute).
     */
    public stopAll(): void {
        this.mute();
    }

    /**
     * Phat nhac nen.
     */
    public playBGM(): void {
        this.playBGM1();
    }

    /**
     * Dung nhac nen.
     */
    public stopBGM(): void {
        if (this.bgm1) {
            this.bgm1.stop();
        }
    }

    /**
     * Phat am thanh theo FxType (alias cho playFx).
     */
    public playSound(fxType: FxType): void {
        this.playFx(fxType);
    }

    /**
     * Phat mot clip o am luong 0 de biet luc trinh duyet cho phat tieng (xem `unlocked`).
     * Bi chan thi engine tu cho toi lan cham dau.
     */
    private listenForUnlock(): void {
        const data = Object.values(FX_FIELDS).map(field => this.fxAudio[field]).find(d => d.clip);
        if (!data) return;
        const probe = this.createAudioSource('UnlockProbe');
        probe.volume = 0;
        probe.clip = data.clip;
        probe.play();
    }

    /**
     * Tao mot AudioSource component moi tren node con.
     */
    private createAudioSource(name: string): AudioSource {
        const audioNode = new Node(name);
        audioNode.setParent(this.node);
        audioNode.once(AudioSource.EventType.STARTED, () => this.unlocked = true);
        return audioNode.addComponent(AudioSource);
    }

    /**
     * Phat am thanh FX ngat tieng cu: dung ngay am thanh dang phat tren kenh nay truoc khi phat am thanh moi.
     * Thich hop cho hieu ung burst/loop nhanh ma khong muon chong am lam on.
     */
    public playFxCutoff(fxType: FxType, volumeScale: number = 1): void {
        if (this.isBlocked) return;

        const data = this.getSoundData(fxType);
        if (!data || !data.clip) return;

        if (!this.burstSource) {
            this.burstSource = this.createAudioSource('SoundFX_Burst_Cutoff');
        }

        if (this.burstSource.playing) {
            this.burstSource.stop();
        }

        this.burstSource.loop = false;
        this.burstSource.clip = data.clip;
        this.burstSource.volume = data.volume * volumeScale;
        this.burstSource.play();
    }

    /**
     * Dung ngay am thanh dang phat tren kenh cutoff.
     */
    public stopFxCutoff(): void {
        if (this.burstSource && this.burstSource.playing) {
            this.burstSource.stop();
        }
    }

    onDestroy() {
        this.unbindSystemEvents();
        this.unschedule(this.checkWindowVolume);
        this.stopFxSequence();
        this.stopFxCutoff();
        super.onDestroy();
        if (Ply_SoundManager.Ins === this) {
            Ply_SoundManager.Ins = null;
        }
    }
}
