"use client";

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import DedicationSection from "./components/DedicationSection";
import DivinationGameV15 from "./components/DivinationGameV15";
import PracticeSection from "./components/PracticeSection";
import TodaySection from "./components/TodaySection";
import divinationData from "./data/divination-sutra.json";
import vowsData from "./data/ksitigarbha-vows.json";
import mengcanCommentaryData from "./data/mengcan-commentary.json";
import tenWheelsData from "./data/ten-wheels.json";

type SutraKey = "vows" | "ten-wheels" | "divination";
type ReaderMode = "recite" | "study";
type PlaybackMode = "voice" | "scroll";
type AppSection =
  | "today"
  | "scripture"
  | "offerings"
  | "divination"
  | "practice"
  | "dedication";
type StatueKey = "monk";
type ViewPreset = "full" | "medium" | "close";
type ViewAngle = "left" | "front" | "right";
type LightScene = "cloud-gold" | "dawn" | "deep";
type OfferingSound = "lamp" | "water" | "flowers" | "incense";
type SoundKey = "muyu" | "qing" | "bell" | "silent";
type VoiceKey = "xiaoxiao" | "yunyang";
type ThemeKey = "daylight" | "rain" | "dusk" | "sutra" | "night";
type MobileLayout = "portrait" | "landscape";

const publicBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const assetPath = (path: string) => `${publicBasePath}${path}`;

type Passage = {
  id: string;
  text: string;
  pinyin: string;
};

type CommentaryEntry = {
  unit: string;
  alignment: "direct" | "context";
};

type CommentaryUnit = {
  paragraphs: string[];
  sourceParagraph: number;
};

const mengcanCommentary = mengcanCommentaryData as {
  source: {
    title: string;
    speaker: string;
    providedFile: string;
    note: string;
  };
  stats: Record<
    SutraKey,
    {
      chapters: number;
      passages: number;
      direct: number;
      context: number;
      available: number;
    }
  >;
  units: Record<string, CommentaryUnit>;
  entries: Record<string, CommentaryEntry>;
};

type Chapter = {
  id: string;
  number: number;
  title: string;
  label: string;
  volume: string;
  paragraphs: Passage[];
};

const vowsChapters = vowsData.chapters as Chapter[];
const tenWheelsChapters = tenWheelsData.chapters as Chapter[];
const divinationChapters = divinationData.chapters as Chapter[];
const sutraChapters: Record<SutraKey, Chapter[]> = {
  vows: vowsChapters,
  "ten-wheels": tenWheelsChapters,
  divination: divinationChapters,
};
const neuralAudioCount = 6;
const explanationSources: Record<
  SutraKey,
  { title: string; speaker: string; edition: string; status: string }
> = {
  vows: {
    title: "《地藏菩萨本愿经浅释》",
    speaker: "梦参老和尚讲述",
    edition: "永俊、和南整理底本",
    status: "用户授权完整底本已重新导入",
  },
  "ten-wheels": {
    title: "《大乘大集地藏十轮经》讲解",
    speaker: "梦参老和尚讲述",
    edition: "指定版本核对区",
    status: "用户授权完整底本已重新导入",
  },
  divination: {
    title: "《占察善恶业报经》讲解",
    speaker: "梦参老和尚讲述",
    edition: "指定版本核对区",
    status: "用户授权完整底本已重新导入",
  },
};

const statueOptions: Array<{
  key: StatueKey;
  label: string;
  detail: string;
  modelId?: string;
  credit: string;
  sourceUrl?: string;
  license: string;
}> = [
  {
    key: "monk",
    label: "汉传比丘相",
    detail: "圆顶袈裟 · 锡杖宝珠",
    modelId: "86ac52263ea74a16ac2bf8900dcd8456",
    credit: "Truong Kieu Van / Sketchfab",
    sourceUrl:
      "https://sketchfab.com/3d-models/ksitigarbha-bodhisattva-statue-86ac52263ea74a16ac2bf8900dcd8456",
    license: "CC BY",
  },
];

const sutras: Array<{
  key: SutraKey;
  title: string;
  shortTitle: string;
  structure: string;
  status: string;
}> = [
  {
    key: "vows",
    title: "地藏菩萨本愿经",
    shortTitle: "本愿经",
    structure: "十三品",
    status: "十三品全文",
  },
  {
    key: "ten-wheels",
    title: "大乘大集地藏十轮经",
    shortTitle: "十轮经",
    structure: "十卷",
    status: "十卷全文",
  },
  {
    key: "divination",
    title: "占察善恶业报经",
    shortTitle: "占察经",
    structure: "二卷",
    status: "二卷全文",
  },
];

const sutraSources: Record<
  SutraKey,
  { translator: string; source: string; license: string }
> = {
  vows: {
    translator: "唐于阗国三藏沙门实叉难陀译",
    source: "CBETA《大正新修大藏经》T13 No.412",
    license: "CBETA 电子佛典",
  },
  "ten-wheels": {
    translator: tenWheelsData.translator,
    source: tenWheelsData.source,
    license: tenWheelsData.license,
  },
  divination: {
    translator: divinationData.translator,
    source: divinationData.source,
    license: divinationData.license,
  },
};

const sutraTextLinks: Record<SutraKey, string> = {
  vows: "https://cbetaonline.dila.edu.tw/zh/T0412",
  "ten-wheels": "https://cbetaonline.dila.edu.tw/zh/T0411",
  divination: "https://cbetaonline.dila.edu.tw/zh/T0839",
};

const soundOptions: Array<{ key: SoundKey; label: string; detail: string }> = [
  { key: "muyu", label: "木鱼", detail: "真实录音 · 匀速" },
  { key: "qing", label: "引磬", detail: "真实录音 · 清亮" },
  { key: "bell", label: "梵钟", detail: "真实录音 · 深远" },
  { key: "silent", label: "无音效", detail: "纯净诵读" },
];

const soundFiles: Record<Exclude<SoundKey, "silent">, string> = {
  muyu: assetPath("/audio/mokugyo-cc0.mp3"),
  qing: assetPath("/audio/yinqing-cc0.mp3"),
  bell: assetPath("/audio/temple-bell-cc0.mp3"),
};

const voiceOptions: Array<{
  key: VoiceKey;
  label: string;
  detail: string;
}> = [
  { key: "xiaoxiao", label: "晓晓", detail: "温和自然女声" },
  { key: "yunyang", label: "云扬", detail: "沉稳清晰男声" },
];

const themeOptions: Array<{
  key: ThemeKey;
  label: string;
  detail: string;
}> = [
  { key: "daylight", label: "晴昼", detail: "明净通透" },
  { key: "rain", label: "雨窗", detail: "青灰安静" },
  { key: "dusk", label: "暮色", detail: "暖金柔和" },
  { key: "sutra", label: "经卷", detail: "宣纸朱砂" },
  { key: "night", label: "夜诵", detail: "深色护眼" },
];

const navItems: Array<{
  key: string;
  label: string;
  mark: string;
  section?: AppSection;
}> = [
  { key: "today", label: "今日修学", mark: "今", section: "today" },
  { key: "offerings", label: "供养", mark: "供", section: "offerings" },
  { key: "scripture", label: "经藏", mark: "经", section: "scripture" },
  { key: "divination", label: "占察", mark: "察", section: "divination" },
  { key: "practice", label: "愿行", mark: "愿", section: "practice" },
  { key: "dedication", label: "回向", mark: "回", section: "dedication" },
];

const openingRitual = [
  { title: "忏悔发愿", text: "往昔所造诸恶业，皆由无始贪嗔痴；从身语意之所生，一切我今皆忏悔。", repeat: "三遍" },
  { title: "恭请护持", text: "恭请南无大慈大悲地藏王菩萨慈悲护持。", repeat: "三遍" },
  { title: "称念本师", text: "南无本师释迦牟尼佛。", repeat: "三遍" },
  { title: "开经偈", text: "无上甚深微妙法，百千万劫难遭遇；我今见闻得受持，愿解如来真实义。" },
];

const closingRitual = [
  { title: "称念圣号", text: "南无大愿地藏王菩萨摩诃萨。", repeat: "三遍" },
  { title: "补阙真言", text: "南谟喝啰怛那，哆啰夜耶。佉啰佉啰。俱住俱住。摩啰摩啰。虎啰，吽。贺贺，苏怛拏，吽。泼抹拏，娑婆诃。", repeat: "三遍" },
  { title: "补阙圆满真言", text: "唵。呼嚧呼嚧。社曳穆契。娑诃。", repeat: "三遍" },
  { title: "地藏赞", text: "地藏菩萨妙难伦，化现金容处处分；三途六道闻妙法，四生十类蒙慈恩。明珠照彻天堂路，金锡振开地狱门；累劫亲姻蒙接引，九莲台畔礼慈尊。" },
  { title: "三皈依", text: "自皈依佛，当愿众生，体解大道，发无上心。自皈依法，当愿众生，深入经藏，智慧如海。自皈依僧，当愿众生，统理大众，一切无碍。和南圣众。" },
  { title: "普皆回向", text: "诵经功德殊胜行，无边胜福皆回向；普愿沉溺诸众生，速往无量光佛刹。十方三世一切佛，一切菩萨摩诃萨，摩诃般若波罗蜜。" },
];

export default function Home() {
  const [name, setName] = useState("善友");
  const [nameDraft, setNameDraft] = useState("善友");
  const [showNameEditor, setShowNameEditor] = useState(false);
  const [activeSection, setActiveSection] =
    useState<AppSection>("offerings");
  const [activeSutra, setActiveSutra] = useState<SutraKey>("vows");
  const [readerMode, setReaderMode] = useState<ReaderMode>("recite");
  const [activeChapterId, setActiveChapterId] = useState("01");
  const [showPinyin, setShowPinyin] = useState(true);
  const [activePassage, setActivePassage] = useState(0);
  const [selectedPassage, setSelectedPassage] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const scriptureLoop = false;
  const [voiceVolume, setVoiceVolume] = useState(0.82);
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState<VoiceKey>("xiaoxiao");
  const [sound, setSound] = useState<SoundKey>("muyu");
  const [soundVolume, setSoundVolume] = useState(0.34);
  const [soundLoop, setSoundLoop] = useState(true);
  const [mixerOpen, setMixerOpen] = useState(false);
  const [playbackMode, setPlaybackMode] =
    useState<PlaybackMode>("scroll");
  const [theme, setTheme] = useState<ThemeKey>("daylight");
  const [mobileLayout, setMobileLayout] =
    useState<MobileLayout>("landscape");
  const [statue, setStatue] = useState<StatueKey>("monk");
  const [viewPreset, setViewPreset] = useState<ViewPreset>("full");
  const [viewAngle, setViewAngle] = useState<ViewAngle>("front");
  const [lightScene, setLightScene] = useState<LightScene>("cloud-gold");
  const [offeringSoundOn, setOfferingSoundOn] = useState(true);
  const [offeringSoundVolume, setOfferingSoundVolume] = useState(0.38);
  const [lampOn, setLampOn] = useState(false);
  const [waterOffered, setWaterOffered] = useState(false);
  const [flowersOffered, setFlowersOffered] = useState(false);
  const [incenseDuration, setIncenseDuration] = useState(30);
  const [incenseStartedAt, setIncenseStartedAt] = useState<number | null>(null);
  const [incenseEndAt, setIncenseEndAt] = useState<number | null>(null);
  const [clockNow, setClockNow] = useState(0);
  const [offeringsReady, setOfferingsReady] = useState(false);

  const activePassageRef = useRef(0);
  const passageRefs = useRef<Array<HTMLElement | null>>([]);
  const scriptureScrollRef = useRef<HTMLDivElement | null>(null);
  const scriptureContentRef = useRef<HTMLDivElement | null>(null);
  const narrationRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const ambientRef = useRef<HTMLAudioElement | null>(null);
  const soundTimerRef = useRef<number | null>(null);
  const scrollAnimationRef = useRef<number | null>(null);
  const scrollLastTimeRef = useRef<number | null>(null);
  const scrollPositionRef = useRef(0);
  const isTouchScrollingRef = useRef(false);
  const playbackRateRef = useRef(rate);
  const longPressRef = useRef<number | null>(null);
  const offeringAudioRef = useRef<AudioContext | null>(null);
  const [statueViewerReady, setStatueViewerReady] = useState(false);

  const activeBook = useMemo(
    () => sutras.find((sutra) => sutra.key === activeSutra) ?? sutras[0],
    [activeSutra],
  );
  const activeChapters = sutraChapters[activeSutra];
  const isImmersiveReading =
    readerMode === "recite" && isPlaying && !isPaused;
  const activeChapter = useMemo(
    () =>
      activeChapters.find((chapter) => chapter.id === activeChapterId) ??
      activeChapters[0],
    [activeChapterId, activeChapters],
  );
  const currentPassages = activeChapter.paragraphs;
  const commentaryForPassage = (index: number) => {
    const passage = currentPassages[index];
    if (!passage) return null;
    const entry =
      mengcanCommentary.entries[`${activeSutra}:${passage.id}`] ?? null;
    if (!entry) return null;
    const unit = mengcanCommentary.units[entry.unit];
    return unit ? { entry, unit } : null;
  };
  const activeCommentary = commentaryForPassage(activePassage);
  const selectedCommentary =
    selectedPassage === null ? null : commentaryForPassage(selectedPassage);
  const activeCommentaryStats = mengcanCommentary.stats[activeSutra];
  const isLocalNeuralSample =
    activeSutra === "vows" &&
    activeChapterId === "01" &&
    activePassage < neuralAudioCount;
  const activeExplanation = explanationSources[activeSutra];
  const activeStatue =
    statueOptions.find((option) => option.key === statue) ?? statueOptions[0];
  const incenseRemaining = incenseEndAt
    ? Math.max(0, incenseEndAt - clockNow)
    : 0;
  const incenseTotal =
    incenseStartedAt && incenseEndAt
      ? Math.max(1, incenseEndAt - incenseStartedAt)
      : incenseDuration * 60_000;
  const incenseProgress =
    incenseEndAt === null
      ? 0
      : Math.max(0, Math.min(1, incenseRemaining / incenseTotal));
  const incenseBurning = incenseRemaining > 0;
  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("zh-CN", {
        month: "long",
        day: "numeric",
      }).format(new Date()),
    [],
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const storedName = window.localStorage.getItem("dizang-practice-name");
      if (storedName) {
        setName(storedName);
        setNameDraft(storedName);
      } else {
        setShowNameEditor(true);
      }
      const storedTheme = window.localStorage.getItem(
        "dizang-reading-theme",
      ) as ThemeKey | null;
      if (storedTheme && themeOptions.some((option) => option.key === storedTheme)) {
        setTheme(storedTheme);
      }
      const storedLayout = window.localStorage.getItem("dizang-mobile-layout");
      if (storedLayout === "portrait" || storedLayout === "landscape") {
        setMobileLayout(storedLayout);
      } else {
        setMobileLayout(window.innerWidth <= 860 ? "portrait" : "landscape");
      }
      const storedVoice = window.localStorage.getItem(
        "dizang-reading-voice",
      ) as VoiceKey | null;
      if (storedVoice && voiceOptions.some((option) => option.key === storedVoice)) {
        setVoice(storedVoice);
      }
      const storedMode = window.localStorage.getItem(
        "dizang-reader-mode",
      ) as ReaderMode | null;
      if (storedMode === "recite" || storedMode === "study") {
        setReaderMode(storedMode);
      }
      const storedPlaybackMode = window.localStorage.getItem(
        "dizang-playback-mode",
      );
      if (storedPlaybackMode === "voice" || storedPlaybackMode === "scroll") {
        setPlaybackMode(storedPlaybackMode);
      }
      const storedPinyin = window.localStorage.getItem("dizang-show-pinyin");
      if (storedPinyin === "true" || storedPinyin === "false") {
        setShowPinyin(storedPinyin === "true");
      }
      const storedPlaybackRate = Number(
        window.localStorage.getItem("dizang-playback-rate"),
      );
      if ([0.8, 1, 1.2, 1.5].includes(storedPlaybackRate)) {
        setRate(storedPlaybackRate);
        playbackRateRef.current = storedPlaybackRate;
      }
      const storedSutra = window.localStorage.getItem(
        "dizang-reading-sutra",
      ) as SutraKey | null;
      const restoredSutra: SutraKey =
        storedSutra && storedSutra in sutraChapters ? storedSutra : "vows";
      setActiveSutra(restoredSutra);
      const restoredChapters = sutraChapters[restoredSutra];
      const storedChapter =
        window.localStorage.getItem(
          `dizang-reading-chapter-${restoredSutra}`,
        ) ?? window.localStorage.getItem("dizang-reading-chapter");
      const restoredChapter =
        restoredChapters.find((chapter) => chapter.id === storedChapter) ??
        restoredChapters[0];
      setActiveChapterId(restoredChapter.id);
      const storedPassage = Number(
        window.localStorage.getItem(
          `dizang-reading-passage-${restoredSutra}-${restoredChapter.id}`,
        ) ?? "0",
      );
      if (
        Number.isFinite(storedPassage) &&
        storedPassage >= 0 &&
        storedPassage < restoredChapter.paragraphs.length
      ) {
        setActivePassage(storedPassage);
        activePassageRef.current = storedPassage;
      }
      const storedOfferings = window.localStorage.getItem(
        "dizang-offerings",
      );
      if (storedOfferings) {
        try {
          const parsed = JSON.parse(storedOfferings) as {
            statue?: StatueKey;
            viewPreset?: ViewPreset;
            viewAngle?: ViewAngle;
            lightScene?: LightScene;
            offeringSoundOn?: boolean;
            offeringSoundVolume?: number;
            lampOn?: boolean;
            waterOffered?: boolean;
            flowersOffered?: boolean;
            incenseDuration?: number;
            incenseStartedAt?: number | null;
            incenseEndAt?: number | null;
          };
          if (statueOptions.some((option) => option.key === parsed.statue)) {
            setStatue(parsed.statue as StatueKey);
          }
          // 新版修正了景别基准：每次进入都从居中的正面全身开始。
          setViewPreset("full");
          setViewAngle("front");
          if (
            parsed.lightScene === "cloud-gold" ||
            parsed.lightScene === "dawn" ||
            parsed.lightScene === "deep"
          ) {
            setLightScene(parsed.lightScene);
          }
          if (typeof parsed.offeringSoundOn === "boolean") {
            setOfferingSoundOn(parsed.offeringSoundOn);
          }
          if (
            typeof parsed.offeringSoundVolume === "number" &&
            parsed.offeringSoundVolume >= 0 &&
            parsed.offeringSoundVolume <= 1
          ) {
            setOfferingSoundVolume(parsed.offeringSoundVolume);
          }
          setLampOn(Boolean(parsed.lampOn));
          setWaterOffered(Boolean(parsed.waterOffered));
          setFlowersOffered(Boolean(parsed.flowersOffered));
          if (
            parsed.incenseDuration === 10 ||
            parsed.incenseDuration === 30 ||
            parsed.incenseDuration === 60
          ) {
            setIncenseDuration(parsed.incenseDuration);
          }
          setIncenseStartedAt(parsed.incenseStartedAt ?? null);
          setIncenseEndAt(parsed.incenseEndAt ?? null);
        } catch {
          window.localStorage.removeItem("dizang-offerings");
        }
      }
      setClockNow(Date.now());
      setOfferingsReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      `dizang-reading-passage-${activeSutra}-${activeChapterId}`,
      String(activePassage),
    );
  }, [activeChapterId, activePassage, activeSutra]);

  useEffect(() => {
    if (!offeringsReady) return;
    window.localStorage.setItem(
      "dizang-offerings",
      JSON.stringify({
        statue,
        viewPreset,
        viewAngle,
        lightScene,
        offeringSoundOn,
        offeringSoundVolume,
        lampOn,
        waterOffered,
        flowersOffered,
        incenseDuration,
        incenseStartedAt,
        incenseEndAt,
      }),
    );
  }, [
    flowersOffered,
    lightScene,
    incenseDuration,
    incenseEndAt,
    incenseStartedAt,
    lampOn,
    offeringsReady,
    offeringSoundOn,
    offeringSoundVolume,
    statue,
    viewAngle,
    viewPreset,
    waterOffered,
  ]);

  useEffect(() => {
    if (!incenseEndAt) return;
    const updateClock = () => setClockNow(Date.now());
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [incenseEndAt]);

  const saveName = () => {
    const nextName = nameDraft.trim() || "善友";
    setName(nextName);
    setNameDraft(nextName);
    setShowNameEditor(false);
    window.localStorage.setItem("dizang-practice-name", nextName);
  };


  const selectTheme = (nextTheme: ThemeKey) => {
    setTheme(nextTheme);
    window.localStorage.setItem("dizang-reading-theme", nextTheme);
  };

  const selectMobileLayout = (nextLayout: MobileLayout) => {
    setMobileLayout(nextLayout);
    window.localStorage.setItem("dizang-mobile-layout", nextLayout);
  };

  const selectReaderMode = (nextMode: ReaderMode) => {
    stopPlayback();
    setReaderMode(nextMode);
    window.localStorage.setItem("dizang-reader-mode", nextMode);
  };

  const stopAmbient = useCallback(() => {
    if (soundTimerRef.current !== null) {
      window.clearInterval(soundTimerRef.current);
      soundTimerRef.current = null;
    }
    if (ambientRef.current) {
      ambientRef.current.pause();
      ambientRef.current.currentTime = 0;
      ambientRef.current = null;
    }
  }, []);

  const strikeSound = useCallback(
    (kind = sound) => {
      if (kind === "silent") return;
      ambientRef.current?.pause();
      const sample = new Audio(soundFiles[kind]);
      sample.preload = "auto";
      sample.volume = Math.min(
        1,
        soundVolume * (kind === "muyu" ? 1 : kind === "qing" ? 0.72 : 0.82),
      );
      ambientRef.current = sample;
      void sample.play().catch(() => {
        ambientRef.current = null;
      });
    },
    [sound, soundVolume],
  );

  const startAmbient = useCallback(() => {
    stopAmbient();
    if (sound === "silent") return;
    strikeSound(sound);
    if (!soundLoop) return;
    const interval = sound === "muyu" ? 1180 : sound === "qing" ? 7200 : 13000;
    soundTimerRef.current = window.setInterval(() => {
      strikeSound(sound);
    }, interval);
  }, [sound, soundLoop, stopAmbient, strikeSound]);

  const setCurrentPassage = useCallback((index: number) => {
    activePassageRef.current = index;
    setActivePassage(index);
    passageRefs.current[index]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, []);

  const cancelAutoScroll = useCallback(() => {
    const wasAutoScrolling = scrollAnimationRef.current !== null;
    if (scrollAnimationRef.current !== null) {
      window.cancelAnimationFrame(scrollAnimationRef.current);
      scrollAnimationRef.current = null;
    }
    scrollLastTimeRef.current = null;
    const scroller = scriptureScrollRef.current;
    const content = scriptureContentRef.current;
    if (wasAutoScrolling && scroller) {
      scroller.scrollTop = Math.round(scrollPositionRef.current);
    }
    if (content) {
      content.style.transform = "";
    }
  }, []);

  const startAutoScroll = useCallback(() => {
    const scroller = scriptureScrollRef.current;
    if (!scroller) return;
    cancelAutoScroll();
    narrationRef.current?.pause();
    narrationRef.current = null;
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    stopAmbient();

    if (scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 4) {
      scroller.scrollTo({ top: 0, behavior: "auto" });
    }
    scrollPositionRef.current = scroller.scrollTop;

    setIsPlaying(true);
    setIsPaused(false);
    const step = (timestamp: number) => {
      const previous = scrollLastTimeRef.current ?? timestamp;
      const elapsed = Math.min(48, timestamp - previous);
      scrollLastTimeRef.current = timestamp;
      if (isTouchScrollingRef.current) {
        scrollPositionRef.current = scroller.scrollTop;
        scrollAnimationRef.current = window.requestAnimationFrame(step);
        return;
      }
      const currentRate = playbackRateRef.current;
      const pixelsPerSecond =
        currentRate <= 0.8
          ? 14
          : currentRate >= 1.5
            ? 50
            : currentRate >= 1.2
              ? 34
              : 22;
      scrollPositionRef.current += (pixelsPerSecond * elapsed) / 1000;
      const wholePixels = Math.floor(scrollPositionRef.current);
      const subPixelOffset = scrollPositionRef.current - wholePixels;
      scroller.scrollTop = wholePixels;
      if (scriptureContentRef.current) {
        scriptureContentRef.current.style.transform = `translate3d(0, ${-subPixelOffset}px, 0)`;
      }

      const reachedEnd =
        scrollPositionRef.current >=
        scroller.scrollHeight - scroller.clientHeight - 2;
      if (reachedEnd) {
        if (scriptureLoop) {
          scroller.scrollTo({ top: 0, behavior: "auto" });
          scrollPositionRef.current = 0;
          scrollLastTimeRef.current = null;
        } else {
          scrollAnimationRef.current = null;
          setIsPlaying(false);
          setIsPaused(false);
          return;
        }
      }
      scrollAnimationRef.current = window.requestAnimationFrame(step);
    };
    scrollAnimationRef.current = window.requestAnimationFrame(step);
  }, [cancelAutoScroll, scriptureLoop, stopAmbient]);

  const speakFrom = useCallback(
    (index: number) => {
      narrationRef.current?.pause();
      narrationRef.current = null;
      window.speechSynthesis.cancel();
      utteranceRef.current = null;

      const playOne = (passageIndex: number) => {
        const finishPassage = () => {
          const nextIndex = passageIndex + 1;
          if (nextIndex < currentPassages.length) {
            playOne(nextIndex);
          } else if (scriptureLoop) {
            playOne(0);
          } else {
            narrationRef.current = null;
            setIsPlaying(false);
            setIsPaused(false);
            stopAmbient();
          }
        };

        const hasLocalSample =
          activeSutra === "vows" &&
          activeChapterId === "01" &&
          passageIndex < neuralAudioCount;
        if (hasLocalSample) {
          const number = String(passageIndex + 1).padStart(2, "0");
          const audio = new Audio(assetPath(`/audio/tts/${voice}-${number}.mp3`));
          audio.preload = "auto";
          audio.volume = voiceVolume;
          audio.playbackRate = rate;
          audio.preservesPitch = true;
          narrationRef.current = audio;
          audio.onplay = () => setCurrentPassage(passageIndex);
          audio.onended = finishPassage;
          audio.onerror = finishPassage;
          void audio.play().catch(finishPassage);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(
          currentPassages[passageIndex].text,
        );
        const voices = window.speechSynthesis.getVoices();
        const preferredNames =
          voice === "xiaoxiao"
            ? ["xiaoxiao", "tingting", "meijia", "sin-ji", "female"]
            : ["yunyang", "yunjian", "kangkang", "male"];
        utterance.voice =
          voices.find(
            (item) =>
              item.lang.toLowerCase().startsWith("zh") &&
              preferredNames.some((name) =>
                item.name.toLowerCase().includes(name),
              ),
          ) ??
          voices.find((item) => item.lang.toLowerCase().startsWith("zh")) ??
          null;
        utterance.lang = "zh-CN";
        utterance.volume = voiceVolume;
        utterance.rate = Math.max(0.65, Math.min(1.35, rate * 0.9));
        utterance.pitch = voice === "xiaoxiao" ? 1 : 0.88;
        utterance.onstart = () => setCurrentPassage(passageIndex);
        utterance.onend = finishPassage;
        utterance.onerror = finishPassage;
        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      setIsPlaying(true);
      setIsPaused(false);
      startAmbient();
      playOne(index);
    },
    [
      activeChapterId,
      activeSutra,
      currentPassages,
      rate,
      scriptureLoop,
      setCurrentPassage,
      startAmbient,
      stopAmbient,
      voice,
      voiceVolume,
    ],
  );

  const togglePlayback = () => {
    if (playbackMode === "scroll") {
      if (!isPlaying || isPaused) {
        startAutoScroll();
      } else {
        cancelAutoScroll();
        setIsPaused(true);
      }
      return;
    }
    if (!isPlaying) {
      speakFrom(activePassageRef.current);
      return;
    }
    if (isPaused) {
      if (narrationRef.current) {
        void narrationRef.current.play();
      } else {
        window.speechSynthesis.resume();
      }
      setIsPaused(false);
      startAmbient();
    } else {
      if (narrationRef.current) {
        narrationRef.current.pause();
      } else {
        window.speechSynthesis.pause();
      }
      setIsPaused(true);
      stopAmbient();
    }
  };

  const stopPlayback = useCallback(() => {
    cancelAutoScroll();
    if (narrationRef.current) {
      narrationRef.current.pause();
      narrationRef.current.currentTime = 0;
      narrationRef.current = null;
    }
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setIsPlaying(false);
    setIsPaused(false);
    stopAmbient();
  }, [cancelAutoScroll, stopAmbient]);

  const selectPlaybackMode = (nextMode: PlaybackMode) => {
    stopPlayback();
    setPlaybackMode(nextMode);
    window.localStorage.setItem("dizang-playback-mode", nextMode);
  };

  const selectPlaybackRate = (nextRate: number) => {
    playbackRateRef.current = nextRate;
    setRate(nextRate);
    window.localStorage.setItem("dizang-playback-rate", String(nextRate));
  };

  const selectPinyinVersion = (nextValue: boolean) => {
    setShowPinyin(nextValue);
    window.localStorage.setItem("dizang-show-pinyin", String(nextValue));
  };

  const selectVoice = (nextVoice: VoiceKey) => {
    stopPlayback();
    setVoice(nextVoice);
    window.localStorage.setItem("dizang-reading-voice", nextVoice);
  };

  const selectChapter = (chapterId: string) => {
    stopPlayback();
    const chapter = activeChapters.find((item) => item.id === chapterId);
    if (!chapter) return;
    const storedPassage = Number(
      window.localStorage.getItem(
        `dizang-reading-passage-${activeSutra}-${chapterId}`,
      ) ?? "0",
    );
    const nextPassage =
      Number.isFinite(storedPassage) &&
      storedPassage >= 0 &&
      storedPassage < chapter.paragraphs.length
        ? storedPassage
        : 0;
    setActiveChapterId(chapterId);
    window.localStorage.setItem(
      `dizang-reading-chapter-${activeSutra}`,
      chapterId,
    );
    setActivePassage(nextPassage);
    activePassageRef.current = nextPassage;
    passageRefs.current = [];
    setSelectedPassage(null);
  };

  const selectSutra = (sutra: SutraKey) => {
    stopPlayback();
    const chapters = sutraChapters[sutra];
    const storedChapter = window.localStorage.getItem(
      `dizang-reading-chapter-${sutra}`,
    );
    const chapter =
      chapters.find((item) => item.id === storedChapter) ?? chapters[0];
    const storedPassage = Number(
      window.localStorage.getItem(
        `dizang-reading-passage-${sutra}-${chapter.id}`,
      ) ?? "0",
    );
    const nextPassage =
      Number.isFinite(storedPassage) &&
      storedPassage >= 0 &&
      storedPassage < chapter.paragraphs.length
        ? storedPassage
        : 0;
    setActiveSutra(sutra);
    setActiveChapterId(chapter.id);
    setActivePassage(nextPassage);
    activePassageRef.current = nextPassage;
    passageRefs.current = [];
    setSelectedPassage(null);
    window.localStorage.setItem("dizang-reading-sutra", sutra);
  };

  const startIncense = () => {
    playOfferingSound("incense");
    const startedAt = clockNow;
    setClockNow(startedAt);
    setIncenseStartedAt(startedAt);
    setIncenseEndAt(startedAt + incenseDuration * 60_000);
  };

  const stopIncense = () => {
    setIncenseStartedAt(null);
    setIncenseEndAt(null);
  };

  const formatRemaining = (milliseconds: number) => {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const playOfferingSound = (kind: OfferingSound) => {
    if (!offeringSoundOn) return;
    const audioContext =
      offeringAudioRef.current ??
      new AudioContext({ latencyHint: "interactive" });
    offeringAudioRef.current = audioContext;
    if (audioContext.state === "suspended") {
      void audioContext.resume();
    }

    const now = audioContext.currentTime;
    const master = audioContext.createGain();
    master.gain.setValueAtTime(
      Math.max(0.001, offeringSoundVolume * 0.34),
      now,
    );
    master.connect(audioContext.destination);

    if (kind === "water") {
      const length = Math.floor(audioContext.sampleRate * 0.9);
      const buffer = audioContext.createBuffer(
        1,
        length,
        audioContext.sampleRate,
      );
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        const envelope = Math.sin((index / length) * Math.PI);
        samples[index] = (Math.random() * 2 - 1) * envelope;
      }
      const source = audioContext.createBufferSource();
      const filter = audioContext.createBiquadFilter();
      const waterGain = audioContext.createGain();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(0.72, now);
      waterGain.gain.setValueAtTime(0.001, now);
      waterGain.gain.exponentialRampToValueAtTime(0.62, now + 0.08);
      waterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.86);
      source.buffer = buffer;
      source.connect(filter).connect(waterGain).connect(master);
      source.start(now);
      source.stop(now + 0.9);
      return;
    }

    const notes =
      kind === "lamp"
        ? [659.25, 987.77]
        : kind === "flowers"
          ? [523.25, 783.99, 1046.5]
          : [392, 587.33];
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = now + index * (kind === "flowers" ? 0.075 : 0.11);
      oscillator.type = kind === "incense" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(
        kind === "incense" ? 0.28 : 0.5 / (index + 1),
        start + 0.018,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        start + (kind === "lamp" ? 1.2 : 0.82),
      );
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(start + 1.25);
    });
  };

  useEffect(() => {
    return () => {
      if (scrollAnimationRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimationRef.current);
      }
      narrationRef.current?.pause();
      window.speechSynthesis.cancel();
      stopAmbient();
      if (offeringAudioRef.current) {
        void offeringAudioRef.current.close();
      }
    };
  }, [stopAmbient]);

  useEffect(() => {
    playbackRateRef.current = rate;
    if (narrationRef.current) {
      narrationRef.current.volume = voiceVolume;
      narrationRef.current.playbackRate = rate;
    }
  }, [rate, voiceVolume]);

  useEffect(() => {
    if (playbackMode === "voice" && isPlaying && !isPaused) startAmbient();
    return stopAmbient;
  }, [isPaused, isPlaying, playbackMode, sound, soundLoop, soundVolume, startAmbient, stopAmbient]);

  const openAnnotation = (index: number) => setSelectedPassage(index);

  const beginLongPress = (index: number) => {
    longPressRef.current = window.setTimeout(() => openAnnotation(index), 520);
  };

  const cancelLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const sectionHeader: Record<AppSection, { eyebrow: string; title: string }> = {
    today: {
      eyebrow: "一日一愿 · 日日熏修",
      title: `${name}，今日也从清净发心开始。`,
    },
    scripture: {
      eyebrow: "愿你今日身心安住",
      title: `${name}，我们从一段经文开始。`,
    },
    offerings: {
      eyebrow: "一念清净 · 一念供养",
      title: `${name}，愿此供养遍及法界。`,
    },
    divination: {
      eyebrow: "至心归敬 · 称实相应",
      title: `${name}，先安住此心，再观轮相。`,
    },
    practice: {
      eyebrow: "日有所修 · 愿有所成",
      title: `${name}，愿行就在每一次真实记录中。`,
    },
    dedication: {
      eyebrow: "功德回施 · 普及一切",
      title: `${name}，把今天的善念回向出去。`,
    },
  };

  return (
    <div className="site-stage" data-display-layout={mobileLayout}>
      <main
        className="app-shell"
        data-theme={theme}
        data-mobile-layout={mobileLayout}
        style={
          {
            "--completion-image": `url("${assetPath("/images/completion-blessing-v2.png")}")`,
            "--divination-image": `url("${assetPath("/images/divination-chamber.webp")}")`,
          } as CSSProperties
        }
      >
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-seal">愿</span>
          <div>
            <strong>地藏愿行</strong>
            <span>DÌ ZÀNG PRACTICE</span>
          </div>
        </div>

        <nav className="primary-nav" aria-label="主要板块">
          {navItems.map((item) => (
            <button
              className={
                item.section === activeSection ? "nav-item active" : "nav-item"
              }
              key={item.key}
              type="button"
              onClick={() => {
                if (!item.section) return;
                stopPlayback();
                setActiveSection(item.section);
                setSelectedPassage(null);
              }}
            >
              <span className="nav-mark">{item.mark}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-verse">
          <span>大愿</span>
          <p>安住一念，日日熏修。</p>
        </div>

        <button
          className="profile-chip"
          type="button"
          onClick={() => setShowNameEditor(true)}
        >
          <span>{name.slice(0, 1)}</span>
          <div>
            <strong>{name}</strong>
            <small>本地修学档案</small>
          </div>
        </button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{sectionHeader[activeSection].eyebrow}</p>
            <h1>{sectionHeader[activeSection].title}</h1>
          </div>
          <div className="topbar-meta">
            <span className="theme-indicator">
              {themeOptions.find((option) => option.key === theme)?.label}
            </span>
            <span className="local-pill">仅保存在此设备</span>
            <span className="date-chip">{todayLabel}</span>
          </div>
          <div className="mobile-layout-switch" aria-label="页面横竖版切换">
            <span>页面版式</span>
            <button
              type="button"
              className={mobileLayout === "portrait" ? "active" : ""}
              onClick={() => selectMobileLayout("portrait")}
              aria-pressed={mobileLayout === "portrait"}
            >
              竖版
            </button>
            <button
              type="button"
              className={mobileLayout === "landscape" ? "active" : ""}
              onClick={() => selectMobileLayout("landscape")}
              aria-pressed={mobileLayout === "landscape"}
            >
              横版
            </button>
          </div>
        </header>

        {activeSection === "scripture" ? (
          <section
            className={`reader-layout${
              mixerOpen && readerMode === "recite" ? "" : " wide-reader"
            }${isImmersiveReading ? " immersive-reading" : ""}`}
          >
          <aside className="library-panel">
            <div className="panel-heading">
              <div>
                <span>经藏</span>
                <h2>地藏三经</h2>
              </div>
              <span className="edition">本地原型 0.1</span>
            </div>

            <div className="sutra-list">
              {sutras.map((sutra, index) => (
                <button
                  type="button"
                  key={sutra.key}
                  className={
                    activeSutra === sutra.key ? "sutra-card active" : "sutra-card"
                  }
                  onClick={() => selectSutra(sutra.key)}
                >
                  <span className="sutra-index">0{index + 1}</span>
                  <div>
                    <strong>{sutra.title}</strong>
                    <small>
                      {sutra.structure} · {sutra.status}
                    </small>
                  </div>
                  <span className="sutra-arrow">→</span>
                </button>
              ))}
            </div>

            <div className="chapter-directory" aria-label={`${activeBook.title}目录`}>
                {Array.from(
                  new Set(activeChapters.map((chapter) => chapter.volume)),
                ).map((volume) => (
                  <section key={volume}>
                    <span>{volume}</span>
                    <div>
                      {activeChapters
                        .filter((chapter) => chapter.volume === volume)
                        .map((chapter) => (
                          <button
                            type="button"
                            key={chapter.id}
                            className={
                              activeChapterId === chapter.id ? "active" : ""
                            }
                            onClick={() => selectChapter(chapter.id)}
                          >
                            <small>{chapter.id}</small>
                            <strong>
                              {chapter.title}
                              {chapter.label}
                            </strong>
                          </button>
                        ))}
                    </div>
                  </section>
                ))}
            </div>

            <div className="source-note">
              <span className="source-dot" />
              <p>
                {sutraSources[activeSutra].source}；全文已整理为简体并生成拼音。
                {sutraSources[activeSutra].license}。佛教专名持续人工校音，讲解内容只录入经授权并逐段核对的梦参长老原文。
              </p>
            </div>
          </aside>

          <article className="reader-panel">
            <header className="reader-header">
              <div>
                <span className="chapter-kicker">
                  {readerMode === "recite" ? "读诵经文" : "原文与讲解"}
                </span>
                <h2>{activeBook.title}</h2>
                <p>
                  {activeChapter.volume} · {activeChapter.title}
                  {activeChapter.label} · {sutraSources[activeSutra].translator}
                </p>
                <div className="reader-mode-toggle" aria-label="阅读模式">
                  <button
                    type="button"
                    className={readerMode === "recite" ? "active" : ""}
                    onClick={() => selectReaderMode("recite")}
                  >
                    读诵原文
                  </button>
                  <button
                    type="button"
                    className={readerMode === "study" ? "active" : ""}
                    onClick={() => selectReaderMode("study")}
                  >
                    原文＋讲解
                  </button>
                </div>
                <nav className="reader-sutra-tabs" aria-label="选择地藏三经">
                  {sutras.map((sutra) => (
                    <button
                      type="button"
                      key={sutra.key}
                      className={activeSutra === sutra.key ? "active" : ""}
                      onClick={() => selectSutra(sutra.key)}
                      aria-pressed={activeSutra === sutra.key}
                    >
                      <strong>{sutra.shortTitle}</strong>
                      <small>{sutra.structure} · 原文与讲解</small>
                    </button>
                  ))}
                </nav>
              </div>
              <div className="reader-actions">
                <label className="mobile-chapter-select">
                    <span>品目</span>
                    <select
                      value={activeChapterId}
                      onChange={(event) => selectChapter(event.target.value)}
                      aria-label="选择品目"
                    >
                      {activeChapters.map((chapter) => (
                        <option value={chapter.id} key={chapter.id}>
                          {chapter.id} · {chapter.title}
                          {chapter.label}
                        </option>
                      ))}
                    </select>
                </label>
                <div className="pinyin-choice" aria-label="经文拼音版本">
                  <span>经文版本</span>
                  <button
                    type="button"
                    className={showPinyin ? "active" : ""}
                    onClick={() => selectPinyinVersion(true)}
                    aria-pressed={showPinyin}
                  >
                    有拼音
                  </button>
                  <button
                    type="button"
                    className={!showPinyin ? "active" : ""}
                    onClick={() => selectPinyinVersion(false)}
                    aria-pressed={!showPinyin}
                  >
                    无拼音
                  </button>
                </div>
                <button
                  className="reader-settings-button"
                  type="button"
                  aria-label="打开声音设置"
                  onClick={() => setMixerOpen((value) => !value)}
                >
                  声音设置
                </button>
              </div>
            </header>

            {readerMode === "recite" ? (
              <div
                className={`scripture-scroll${
                  playbackMode === "scroll" && isPlaying && !isPaused
                    ? " auto-scrolling"
                    : ""
                }`}
                aria-live="polite"
                ref={scriptureScrollRef}
                onScroll={(event) => {
                  scrollPositionRef.current = event.currentTarget.scrollTop;
                }}
                onTouchStart={() => {
                  isTouchScrollingRef.current = true;
                }}
                onTouchEnd={(event) => {
                  scrollPositionRef.current = event.currentTarget.scrollTop;
                  scrollLastTimeRef.current = null;
                  isTouchScrollingRef.current = false;
                }}
                onTouchCancel={() => {
                  scrollLastTimeRef.current = null;
                  isTouchScrollingRef.current = false;
                }}
              >
                <div className="recitation-altar-strip">
                  <div className="reader-sacred-image" aria-hidden="true">
                    <iframe
                      src={`https://sketchfab.com/models/${activeStatue.modelId}/embed?autostart=1&preload=1&transparent=1&ui_infos=0&ui_controls=0&ui_stop=0`}
                      title={`诵经净坛${activeStatue.label}`}
                      tabIndex={-1}
                    />
                  </div>
                  <div className="reader-altar-copy">
                    <strong>圣像与净坛相伴</strong>
                    <small>
                      {lampOn || waterOffered || flowersOffered || incenseBurning
                        ? [
                            lampOn ? "明灯" : "",
                            waterOffered ? "净水" : "",
                            flowersOffered ? "鲜花" : "",
                            incenseBurning
                              ? `香 ${formatRemaining(incenseRemaining)}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "尚未供养，可先至净坛摄心发愿"}
                    </small>
                  </div>
                  <div className="reader-offering-mini" aria-hidden="true">
                    <i className={lampOn ? "mini-lamp active" : "mini-lamp"} />
                    <i
                      className={
                        waterOffered ? "mini-water active" : "mini-water"
                      }
                    />
                    <i
                      className={
                        flowersOffered ? "mini-flower active" : "mini-flower"
                      }
                    >
                      ✿
                    </i>
                    <i
                      className={
                        incenseBurning ? "mini-incense active" : "mini-incense"
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setActiveSection("offerings");
                    }}
                  >
                    返回供养
                  </button>
                </div>
                <div
                  className="scripture-scroll-content"
                  ref={scriptureContentRef}
                >
                {activeChapterId === activeChapters[0]?.id && (
                <section className="recitation-ritual ritual-opening">
                  <header>
                    <span>经前仪轨</span>
                    <h3>摄心 · 忏悔 · 恭请</h3>
                    <p>依读诵次第完成后，再进入《{activeBook.title}》正文。</p>
                  </header>
                  <div className="ritual-steps">
                    {openingRitual.map((item, index) => (
                      <article className="ritual-step" key={item.title}>
                        <small>{String(index + 1).padStart(2, "0")}</small>
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.text}</p>
                        </div>
                        {item.repeat && <em>{item.repeat}</em>}
                      </article>
                    ))}
                  </div>
                </section>
                )}
                <div className="reading-intro">
                  <span>正式读诵</span>
                  <p>《{activeBook.title}》· {activeChapter.label}</p>
                </div>
                {currentPassages.map((passage, index) => (
                  <section
                    className={
                      activePassage === index
                        ? "passage active"
                        : "passage"
                    }
                    key={passage.id}
                    ref={(element) => {
                      passageRefs.current[index] = element;
                    }}
                    onPointerDown={() => beginLongPress(index)}
                    onPointerUp={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      openAnnotation(index);
                    }}
                  >
                    <button
                      type="button"
                      className="passage-text"
                      onClick={() => {
                        setCurrentPassage(index);
                        openAnnotation(index);
                      }}
                    >
                      {showPinyin && <span className="pinyin">{passage.pinyin}</span>}
                      <span className="hanzi">{passage.text}</span>
                    </button>
                    <span className="passage-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </section>
                ))}
                {activeChapterId === activeChapters.at(-1)?.id && (
                <section className="recitation-ritual ritual-closing">
                  <header>
                    <span>经后仪轨</span>
                    <h3>补阙 · 赞礼 · 回向</h3>
                    <p>全经读诵圆满后依次完成；也可前往“回向”填写专属回向文。</p>
                  </header>
                  <div className="ritual-steps">
                    {closingRitual.map((item, index) => (
                      <article className="ritual-step" key={item.title}>
                        <small>{String(index + 1).padStart(2, "0")}</small>
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.text}</p>
                        </div>
                        {item.repeat && <em>{item.repeat}</em>}
                      </article>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="ritual-dedication-button"
                    onClick={() => {
                      stopPlayback();
                      setActiveSection("dedication");
                    }}
                  >
                    写我的专属回向文
                  </button>
                </section>
                )}
                <p className="interaction-hint">
                  点击或长按任一段，查看该段讲解的录入状态。
                </p>
                </div>
              </div>
            ) : (
              <div className="study-scroll" aria-live="polite">
                <section className="study-source-card">
                  <div>
                    <span>讲解底本</span>
                    <h3>{activeExplanation.title}</h3>
                    <p>
                      {activeExplanation.speaker} · {activeExplanation.edition}
                    </p>
                  </div>
                  <strong>
                    已对应 {activeCommentaryStats.available} /{" "}
                    {activeCommentaryStats.passages} 段
                  </strong>
                </section>

                <section className="study-pair">
                  <div className="study-original">
                    <header>
                      <span>原文</span>
                      <small>
                        第 {activePassage + 1} / {currentPassages.length} 段
                      </small>
                    </header>
                    {showPinyin && (
                      <p className="pinyin">
                        {currentPassages[activePassage]?.pinyin}
                      </p>
                    )}
                    <blockquote>
                      {currentPassages[activePassage]?.text}
                    </blockquote>
                  </div>

                  <div className="study-commentary">
                    <header>
                      <span>梦参长老讲解底本</span>
                      <small>
                        {activeCommentary?.entry.alignment === "context"
                          ? "与相邻经文合并讲解"
                          : activeCommentary
                            ? "逐段对应"
                            : "本段暂无对应"}
                      </small>
                    </header>
                    {activeCommentary ? (
                      <div className="commentary-copy">
                        {activeCommentary.unit.paragraphs.map(
                          (paragraph, index) => (
                            <p key={index}>{paragraph}</p>
                          ),
                        )}
                      </div>
                    ) : (
                      <div
                        className="commentary-lock"
                        aria-label="本段暂未建立可靠的独立对应"
                      >
                        <span>缺</span>
                        <h4>本段暂未建立独立对应</h4>
                        <p>
                          完整底本已导入；因原讲解将部分经文合并成较大的讲解单元，本段暂不强行拼接相邻内容。
                        </p>
                      </div>
                    )}
                  </div>
                </section>

                <nav className="study-pagination" aria-label="切换讲解段落">
                  <button
                    type="button"
                    disabled={activePassage === 0}
                    onClick={() => setCurrentPassage(activePassage - 1)}
                  >
                    ← 上一段
                  </button>
                  <div>
                    <span>本品研读进度</span>
                    <strong>
                      {Math.round(
                        ((activePassage + 1) / currentPassages.length) * 100,
                      )}
                      %
                    </strong>
                  </div>
                  <button
                    type="button"
                    disabled={activePassage === currentPassages.length - 1}
                    onClick={() => setCurrentPassage(activePassage + 1)}
                  >
                    下一段 →
                  </button>
                </nav>

                <section className="source-ledger">
                  <span>版本记录</span>
                  <div>
                    <p>
                      <strong>经文：</strong>
                      {sutraSources[activeSutra].source}
                    </p>
                    <p>
                      <strong>讲解：</strong>
                      {activeExplanation.title}，梦参老和尚讲述
                    </p>
                    <p>
                      <strong>整理：</strong>
                      {activeExplanation.edition}
                    </p>
                  </div>
                  <a
                    href={sutraTextLinks[activeSutra]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    查看 CBETA 底本 ↗
                  </a>
                </section>
              </div>
            )}

            {readerMode === "recite" ? (
              <footer className="playback-dock">
                <div className="simple-playback-choice" aria-label="播放方式">
                  <span>播放方式</span>
                  <button
                    type="button"
                    className={playbackMode === "scroll" ? "active" : ""}
                    onClick={() => selectPlaybackMode("scroll")}
                    aria-pressed={playbackMode === "scroll"}
                  >
                    静音滚动
                    <small>自己跟读</small>
                  </button>
                  <button
                    type="button"
                    className={playbackMode === "voice" ? "active" : ""}
                    onClick={() => selectPlaybackMode("voice")}
                    aria-pressed={playbackMode === "voice"}
                  >
                    声音朗读
                    <small>跟随聆听</small>
                  </button>
                </div>

                <div className="playback-main">
                  <button
                    type="button"
                    className="stop-button"
                    onClick={stopPlayback}
                    aria-label="停止播放"
                  >
                    ■
                  </button>
                  <button
                    type="button"
                    className="play-button"
                    onClick={togglePlayback}
                    aria-label={isPlaying && !isPaused ? "暂停" : "开始"}
                  >
                    {isPlaying && !isPaused ? "Ⅱ" : "▶"}
                  </button>
                  <div className="now-playing">
                    <span>
                      {isPlaying
                        ? isPaused
                          ? "已暂停"
                          : playbackMode === "scroll"
                            ? "正在自动滚动"
                            : "正在声音朗读"
                        : "点击播放开始"}
                    </span>
                    <strong>
                      {playbackMode === "scroll"
                        ? "无声音，页面会平滑向下"
                        : `${voice === "xiaoxiao" ? "温和女声" : "沉稳男声"} · ${isLocalNeuralSample ? "神经语音" : "自然合成"}`}
                    </strong>
                  </div>
                </div>

                <div className="simple-speed-choice" aria-label="播放速度">
                  <span>速度</span>
                  {[
                    { value: 0.8, label: "慢" },
                    { value: 1, label: "标准" },
                    { value: 1.2, label: "快" },
                    { value: 1.5, label: "更快" },
                  ].map(({ value, label }) => (
                    <button
                      type="button"
                      key={String(value)}
                      className={rate === value ? "active" : ""}
                      onClick={() => selectPlaybackRate(value)}
                      aria-pressed={rate === value}
                    >
                      {label}
                    </button>
                  ))}
                </div>

              </footer>
            ) : (
              <footer className="study-dock">
                <div>
                  <span>研读模式</span>
                  <strong>
                    {activeChapter.title}
                    {activeChapter.label} · 第 {activePassage + 1} 段
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => selectReaderMode("recite")}
                >
                  返回纯经文
                </button>
              </footer>
            )}
          </article>

          {mixerOpen && readerMode === "recite" && (
            <aside className="mixer-panel">
              <div className="mixer-heading">
                <div>
                  <span>沉浸诵经</span>
                  <h3>诵经声境</h3>
                </div>
                <button
                  type="button"
                  aria-label="关闭声音设置"
                  onClick={() => setMixerOpen(false)}
                >
                  ×
                </button>
              </div>

              <div className="voice-section">
                <div className="control-label">
                  <span>自然朗读声音</span>
                  <strong>{isLocalNeuralSample ? "神经音频" : "智能合成"}</strong>
                </div>
                <div className="voice-grid">
                  {voiceOptions.map((option) => (
                    <button
                      type="button"
                      key={option.key}
                      className={
                        voice === option.key ? "voice-option active" : "voice-option"
                      }
                      onClick={() => selectVoice(option.key)}
                    >
                      <span>{option.key === "xiaoxiao" ? "女" : "男"}</span>
                      <div>
                        <strong>{option.label}</strong>
                        <small>{option.detail}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div className="control-label">
                  <span>朗读音量</span>
                  <strong>{Math.round(voiceVolume * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={voiceVolume}
                  onChange={(event) => setVoiceVolume(Number(event.target.value))}
                  aria-label="朗读音量"
                />
              </div>

              <div className="sound-section">
                <div className="control-label">
                  <span>节拍伴诵</span>
                  <button
                    type="button"
                    onClick={() => strikeSound(sound)}
                    disabled={sound === "silent"}
                  >
                    试听
                  </button>
                </div>
                <div className="sound-grid">
                  {soundOptions.map((option) => (
                    <button
                      type="button"
                      key={option.key}
                      className={
                        sound === option.key ? "sound-option active" : "sound-option"
                      }
                      onClick={() => {
                        setSound(option.key);
                        window.setTimeout(() => strikeSound(option.key), 0);
                      }}
                    >
                      <span className={`sound-symbol ${option.key}`}>
                        {option.key === "muyu"
                          ? "●"
                          : option.key === "qing"
                            ? "✦"
                            : option.key === "bell"
                              ? "◒"
                              : "—"}
                      </span>
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div className="control-label">
                  <span>伴音音量</span>
                  <strong>{Math.round(soundVolume * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.01"
                  value={soundVolume}
                  onChange={(event) => setSoundVolume(Number(event.target.value))}
                  aria-label="伴音音量"
                />
              </div>

              <label className="loop-card">
                <div>
                  <strong>伴音循环</strong>
                  <span>随诵读持续，暂停时自动静音</span>
                </div>
                <input
                  type="checkbox"
                  checked={soundLoop}
                  onChange={(event) => setSoundLoop(event.target.checked)}
                />
                <span className="switch" />
              </label>

              <div className="theme-section">
                <div className="control-label">
                  <span>环境阅读配色</span>
                  <strong>同步字体色</strong>
                </div>
                <div className="theme-grid">
                  {themeOptions.map((option) => (
                    <button
                      type="button"
                      key={option.key}
                      className={
                        theme === option.key ? "theme-option active" : "theme-option"
                      }
                      onClick={() => selectTheme(option.key)}
                    >
                      <span className={`theme-swatch ${option.key}`}>
                        <i />
                      </span>
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </button>
                  ))}
                </div>
              </div>

              <p className="prototype-note">
                三部经文均可连续朗读：已生成段落优先使用本地神经语音，其余段落使用设备中最自然的中文合成声音。木鱼、引磬与钟声采用真实录音采样。
              </p>
            </aside>
          )}
          </section>
        ) : activeSection === "offerings" ? (
          <section className="altar-layout">
            <aside className="altar-sidebar">
              <div className="panel-heading">
                <div>
                  <span>净坛</span>
                  <h2>选择圣像</h2>
                </div>
                <span className="edition">360°</span>
              </div>

              <div className="statue-options">
                {statueOptions.map((option) => (
                  <button
                    type="button"
                    key={option.key}
                    className={
                      statue === option.key
                        ? "statue-option active"
                        : "statue-option"
                    }
                    onClick={() => {
                      if (option.key !== statue) {
                        setStatueViewerReady(false);
                        setStatue(option.key);
                        setViewPreset("full");
                        setViewAngle("front");
                      }
                    }}
                  >
                    <span>{option.key === "monk" ? "僧" : "菩"}</span>
                    <div>
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </div>
                  </button>
                ))}
              </div>

              <div className="scene-controls">
                <section>
                  <span>景别</span>
                  <div>
                    {([
                      ["full", "全身"],
                      ["medium", "中景"],
                      ["close", "近观"],
                    ] as Array<[ViewPreset, string]>).map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        className={viewPreset === key ? "active" : ""}
                        onClick={() => setViewPreset(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <span>光境</span>
                  <div>
                    {([
                      ["cloud-gold", "金云"],
                      ["dawn", "晨光"],
                      ["deep", "幽明"],
                    ] as Array<[LightScene, string]>).map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        className={lightScene === key ? "active" : ""}
                        onClick={() => setLightScene(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <div className="altar-guidance">
                <span>操作提示</span>
                <p>
                  在圣像内按住并拖动可连续旋转，滚轮或双指可缩放；全身景别始终保持中心不偏移。
                </p>
              </div>

              <div className="model-credit">
                <span>模型来源</span>
                <strong>{activeStatue.credit}</strong>
                <small>{activeStatue.license}</small>
                {activeStatue.sourceUrl && (
                  <a
                    href={activeStatue.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    查看原作 ↗
                  </a>
                )}
              </div>
            </aside>

            <section className="altar-stage">
              <header>
                <div>
                  <span>地藏菩萨 · {activeStatue.label}</span>
                  <h2>一念恭敬，即是道场</h2>
                </div>
                <div className="altar-live">
                  <i />
                  供养状态已保存在此设备
                </div>
              </header>

              <div
                className="statue-viewer"
                data-view={viewPreset}
                data-angle={viewAngle}
                data-scene={lightScene}
                data-statue={statue}
              >
                <div className="cloudscape" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                  <b className="light-beam one" />
                  <b className="light-beam two" />
                  <div className="light-particles">
                    {Array.from({ length: 18 }, (_, index) => (
                      <span key={index} />
                    ))}
                  </div>
                </div>
                <div className="sacred-aureole" aria-hidden="true">
                  <i className="aureole-outer" />
                  <i className="aureole-inner" />
                  <b className="altar-column left" />
                  <b className="altar-column right" />
                  <span className="lotus-mist left" />
                  <span className="lotus-mist right" />
                </div>
                <div className="model-frame">
                  {!statueViewerReady && (
                    <div className="viewer-loading">
                      <span />
                      正在请圣像入坛
                    </div>
                  )}
                  <iframe
                    key={activeStatue.modelId}
                    src={`https://sketchfab.com/models/${activeStatue.modelId}/embed?autostart=1&preload=1&transparent=1&ui_theme=dark&ui_infos=0&ui_controls=1&ui_stop=0`}
                    title={`地藏菩萨${activeStatue.label}三维模型`}
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    onLoad={() => setStatueViewerReady(true)}
                  />
                </div>
              </div>

              <div className="offering-table" aria-label="供养净坛">
                <div className={lampOn ? "altar-object lamp lit" : "altar-object lamp"}>
                  <span className="flame" />
                  <i />
                  <small>灯</small>
                </div>
                <div
                  className={
                    waterOffered
                      ? "altar-object water offered"
                      : "altar-object water"
                  }
                >
                  <span />
                  <i />
                  <small>水</small>
                </div>
                <div
                  className={
                    flowersOffered
                      ? "altar-object flowers offered"
                      : "altar-object flowers"
                  }
                >
                  <span>✿</span>
                  <i />
                  <small>花</small>
                </div>
                <div
                  className={
                    incenseBurning
                      ? "altar-object incense burning"
                      : "altar-object incense"
                  }
                >
                  <span
                    className="incense-stick"
                    style={{ height: `${18 + incenseProgress * 67}px` }}
                  >
                    <i />
                  </span>
                  {incenseBurning && <b className="ash-fall" />}
                  <em />
                  <b
                    className="ash-bed"
                    style={{
                      width: `${incenseEndAt ? 5 + (1 - incenseProgress) * 31 : 5}px`,
                      opacity: incenseEndAt ? 0.35 + (1 - incenseProgress) * 0.6 : 0,
                    }}
                  />
                  <small>香</small>
                </div>
              </div>
            </section>

            <aside className="offering-controls">
              <div className="mixer-heading">
                <div>
                  <span>四事供养</span>
                  <h3>安住此念</h3>
                </div>
              </div>

              <div className="offering-actions">
                <button
                  type="button"
                  className={lampOn ? "active" : ""}
                  onClick={() => {
                    playOfferingSound("lamp");
                    setLampOn((value) => !value);
                  }}
                >
                  <span>灯</span>
                  <div>
                    <strong>{lampOn ? "明灯已点" : "点一盏灯"}</strong>
                    <small>愿智慧光明</small>
                  </div>
                  <i>{lampOn ? "已供" : "供灯"}</i>
                </button>
                <button
                  type="button"
                  className={waterOffered ? "active" : ""}
                  onClick={() => {
                    playOfferingSound("water");
                    setWaterOffered((value) => !value);
                  }}
                >
                  <span>水</span>
                  <div>
                    <strong>{waterOffered ? "净水已供" : "供一杯水"}</strong>
                    <small>愿身心清净</small>
                  </div>
                  <i>{waterOffered ? "已供" : "供水"}</i>
                </button>
                <button
                  type="button"
                  className={flowersOffered ? "active" : ""}
                  onClick={() => {
                    playOfferingSound("flowers");
                    setFlowersOffered((value) => !value);
                  }}
                >
                  <span>花</span>
                  <div>
                    <strong>{flowersOffered ? "鲜花已供" : "供一束花"}</strong>
                    <small>愿善因开敷</small>
                  </div>
                  <i>{flowersOffered ? "已供" : "供花"}</i>
                </button>
              </div>

              <section className="offering-sound-control">
                <header>
                  <div>
                    <span>供养音效</span>
                    <small>灯、水、花、香分别响应</small>
                  </div>
                  <button
                    type="button"
                    className={offeringSoundOn ? "active" : ""}
                    onClick={() => setOfferingSoundOn((value) => !value)}
                  >
                    {offeringSoundOn ? "开启" : "静音"}
                  </button>
                </header>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={offeringSoundVolume}
                  disabled={!offeringSoundOn}
                  onChange={(event) =>
                    setOfferingSoundVolume(Number(event.target.value))
                  }
                  aria-label="供养音效音量"
                />
              </section>

              <section className="incense-control">
                <header>
                  <div>
                    <span>供香</span>
                    <strong>
                      {incenseBurning
                        ? `余 ${formatRemaining(incenseRemaining)}`
                        : incenseEndAt
                          ? "此炷香已燃尽"
                          : "选择燃香时间"}
                    </strong>
                  </div>
                  <span className={incenseBurning ? "ember active" : "ember"} />
                </header>

                <div className="duration-options">
                  {[10, 30, 60].map((minutes) => (
                    <button
                      type="button"
                      key={minutes}
                      className={incenseDuration === minutes ? "active" : ""}
                      disabled={incenseBurning}
                      onClick={() => setIncenseDuration(minutes)}
                    >
                      {minutes} 分
                    </button>
                  ))}
                </div>

                <div className="incense-progress">
                  <span
                    style={{
                      width: `${incenseBurning ? incenseProgress * 100 : 0}%`,
                    }}
                  />
                </div>

                <div className="incense-buttons">
                  <button
                    type="button"
                    onClick={startIncense}
                    disabled={!offeringsReady}
                  >
                    {incenseBurning ? "重新供香" : "点燃此香"}
                  </button>
                  {(incenseBurning || incenseEndAt) && (
                    <button type="button" onClick={stopIncense}>
                      收香
                    </button>
                  )}
                </div>
              </section>

              <div className="offering-summary">
                <span>净坛状态</span>
                <p>
                  {lampOn || waterOffered || flowersOffered || incenseBurning
                    ? `已供${[
                        lampOn ? "灯" : "",
                        waterOffered ? "水" : "",
                        flowersOffered ? "花" : "",
                        incenseBurning ? "香" : "",
                      ]
                        .filter(Boolean)
                        .join("、")}。回到经藏时会以小净坛陪伴读诵。`
                    : "尚未开始供养。可依自己的因缘，选择一项安住发心。"}
                </p>
                <button
                  type="button"
                  className="enter-scripture"
                  onClick={() => setActiveSection("scripture")}
                >
                  供养已毕 · 前往诵经
                </button>
              </div>
            </aside>
          </section>
        ) : activeSection === "today" ? (
          <TodaySection name={name} onNavigate={setActiveSection} />
        ) : activeSection === "divination" ? (
          <DivinationGameV15 />
        ) : activeSection === "practice" ? (
          <PracticeSection name={name} />
        ) : (
          <DedicationSection name={name} />
        )}
      </section>

      {selectedPassage !== null && (
        <div
          className="annotation-backdrop"
          role="presentation"
          onClick={() => setSelectedPassage(null)}
        >
          <aside
            className="annotation-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="经文注解"
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <span>选段注解</span>
                <h3>梦参长老讲解</h3>
              </div>
              <button type="button" onClick={() => setSelectedPassage(null)}>
                ×
              </button>
            </header>
            <blockquote>{currentPassages[selectedPassage]?.text}</blockquote>
            {selectedCommentary ? (
              <>
                <div className="annotation-status available">
                  <span>授权底本 · 第 {selectedCommentary.unit.sourceParagraph} 段</span>
                  <strong>
                    {selectedCommentary.entry.alignment === "direct"
                      ? "已与本段经文直接对应"
                      : "本段与相邻经文合并讲解"}
                  </strong>
                </div>
                <div className="annotation-commentary">
                  {selectedCommentary.unit.paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="annotation-status">
                  <span>来源状态</span>
                  <strong>用户底本未包含本段对应讲解</strong>
                </div>
                <p>
                  当前文件含有缺页，本段保持为空，不使用 AI 内容或相邻段落代替。
                </p>
              </>
            )}
            <div className="annotation-actions">
              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  speakFrom(selectedPassage);
                  setSelectedPassage(null);
                }}
              >
                从此段开始朗读
              </button>
              <button type="button" onClick={() => setSelectedPassage(null)}>
                返回经文
              </button>
            </div>
          </aside>
        </div>
      )}

      {showNameEditor && (
        <div
          className="name-backdrop"
          role="presentation"
          onClick={() => setShowNameEditor(false)}
        >
          <form
            className="name-card"
            onSubmit={(event) => {
              event.preventDefault();
              saveName();
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="name-seal">愿</span>
            <p>如何称呼你</p>
            <h3>让每一次提醒，都更亲近。</h3>
            <label>
              姓名或法名
              <input
                autoFocus
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                maxLength={12}
              />
            </label>
            <button type="submit">保存到此设备</button>
          </form>
        </div>
      )}
      </main>
    </div>
  );
}
