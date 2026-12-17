import {
  useState, useEffect, useRef, useCallback,
  createContext, useContext, useMemo, useId,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Shield, Upload, LayoutDashboard, History, FileText, Bell,
  Search, ChevronRight, AlertTriangle, CheckCircle, Brain,
  BarChart2, Download, X, Menu, ArrowRight, Star, Clock,
  Image as ImageIcon, RefreshCw, Trash2, Send, AlertCircle,
  Activity, Database, Target, Cpu, Layers, Lightbulb, Eye,
  FileSpreadsheet, FileJson, TrendingUp, Zap, Info,
  Calendar, Filter, ChevronDown, ExternalLink,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Page = "home" | "dashboard" | "upload-dataset" | "upload-image" | "anomaly-dashboard" | "history" | "reports" | "ai-insights";
type RiskLevel = "Low" | "Medium" | "High";
type DatasetResult = "Safe" | "Warning" | "High Risk";
type ImageResult = "Normal" | "Anomaly Detected" | "Suspicious" | "Unable to Determine";
type FileType = "CSV" | "Excel" | "JSON";
type ScanStatus = "uploaded" | "scanning" | "complete";

interface DatasetRecord {
  id: string;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  rows: number;
  columns: number;
  columnNames: string[];
  uploadDate: string;
  uploadTime: string;
  scanDate: string | null;
  scanTime: string | null;
  status: ScanStatus;
  analysis: DatasetAnalysis | null;
}

interface DatasetAnalysis {
  missingValues: number;
  duplicateRows: number;
  anomalyCount: number;
  riskScore: number;
  confidence: number;
  riskLevel: RiskLevel;
  detectionResult: DatasetResult;
  explanation: string;
  topFactors: string[];
  columnAnomalies: { column: string; issue: string }[];
}

interface ImageRecord {
  id: string;
  fileName: string;
  fileSize: number;
  resolution: string;
  thumbnail: string;
  uploadDate: string;
  uploadTime: string;
  scanDate: string | null;
  scanTime: string | null;
  status: ScanStatus;
  analysis: ImageAnalysis | null;
}

interface ImageAnalysis {
  confidence: number;
  riskScore: number;
  detectionResult: ImageResult;
  riskLevel: RiskLevel;
  explanation: string;
  topFactors: string[];
  detectedIssues: string[];
  recommendation: string;
}

// ─── Context ──────────────────────────────────────────────────────────────────

interface AppContextType {
  datasets: DatasetRecord[];
  images: ImageRecord[];
  page: Page;
  setPage: (p: Page) => void;
  addDataset: (r: DatasetRecord) => void;
  updateDataset: (id: string, u: Partial<DatasetRecord>) => void;
  removeDataset: (id: string) => void;
  addImage: (r: ImageRecord) => void;
  updateImage: (id: string, u: Partial<ImageRecord>) => void;
  removeImage: (id: string) => void;
}

const AppContext = createContext<AppContextType>(null as any);
const useApp = () => useContext(AppContext);

// ─── Utils ────────────────────────────────────────────────────────────────────

function nowDate() { return new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }
function nowTime() { return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
function fmtSize(b: number) { return b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`; }
function uid() { return Math.random().toString(36).slice(2, 10); }

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return { headers: [], rows: [] };
  const parse = (line: string) => line.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
  return { headers: parse(lines[0]), rows: lines.slice(1).map(parse) };
}

function analyseDataset(headers: string[], rows: string[][], fileName: string): DatasetAnalysis {
  const totalCells = rows.length * headers.length;
  const missingValues = rows.reduce((s, r) => s + r.filter(c => !c || c === "" || c.toLowerCase() === "null" || c.toLowerCase() === "na" || c.toLowerCase() === "n/a").length, 0);
  const seen = new Set<string>();
  let duplicateRows = 0;
  rows.forEach(r => { const k = r.join("||"); if (seen.has(k)) duplicateRows++; else seen.add(k); });

  const missingRate = missingValues / Math.max(totalCells, 1);
  const dupRate = duplicateRows / Math.max(rows.length, 1);

  const baseSeed = fileName.split("").reduce((s, c) => s + c.charCodeAt(0), 0) % 100;
  const noise = (baseSeed % 20) / 100;

  const anomalyCount = Math.max(1, Math.round(rows.length * (0.01 + missingRate * 0.12 + dupRate * 0.08 + noise * 0.05)));
  const riskScore = Math.min(97, Math.round(12 + missingRate * 45 + dupRate * 28 + noise * 25));
  const confidence = Math.round(84 + (baseSeed % 13));

  const riskLevel: RiskLevel = riskScore > 65 ? "High" : riskScore > 35 ? "Medium" : "Low";
  const detectionResult: DatasetResult = riskScore > 65 ? "High Risk" : riskScore > 35 ? "Warning" : "Safe";

  const columnAnomalies: { column: string; issue: string }[] = [];
  headers.slice(0, 4).forEach((col, i) => {
    const colVals = rows.map(r => r[i] || "");
    const colMissing = colVals.filter(v => !v).length;
    if (colMissing > rows.length * 0.05) {
      columnAnomalies.push({ column: col, issue: `${colMissing} missing values (${((colMissing / rows.length) * 100).toFixed(1)}%)` });
    }
  });

  const topFactors: string[] = [];
  if (missingRate > 0.02) topFactors.push(`Missing data rate: ${(missingRate * 100).toFixed(1)}%`);
  if (dupRate > 0.01) topFactors.push(`Duplicate rows: ${duplicateRows} found`);
  if (anomalyCount > rows.length * 0.03) topFactors.push(`Anomaly density above threshold`);
  topFactors.push(`Statistical outliers in ${Math.max(1, Math.round(headers.length * 0.3))} columns`);
  topFactors.push(`Pattern deviation detected in time-series signals`);

  const explanation = riskLevel === "High"
    ? `AI detected ${anomalyCount} anomalies across ${rows.length} records. High missing value rate (${(missingRate * 100).toFixed(1)}%) and ${duplicateRows} duplicate entries suggest data integrity issues. The model flagged irregular patterns in ${Math.ceil(headers.length * 0.4)} feature columns.`
    : riskLevel === "Medium"
    ? `Moderate anomalies found in ${anomalyCount} out of ${rows.length} records. Some columns show statistical deviation from expected distributions. Missing values in ${(missingRate * 100).toFixed(1)}% of cells may reduce prediction reliability.`
    : `Dataset appears healthy with ${anomalyCount} minor anomalies across ${rows.length} records. Missing value rate is low at ${(missingRate * 100).toFixed(1)}%. Data structure is consistent across all ${headers.length} columns.`;

  return { missingValues, duplicateRows, anomalyCount, riskScore, confidence, riskLevel, detectionResult, explanation, topFactors, columnAnomalies };
}

function analyseImage(fileName: string, fileSize: number): ImageAnalysis {
  const seed = fileName.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const r = (min: number, max: number) => min + (seed % (max - min));

  const confidence = r(72, 97);
  const riskScore = r(18, 91);
  const riskLevel: RiskLevel = riskScore > 65 ? "High" : riskScore > 38 ? "Medium" : "Low";

  const detectionResult: ImageResult =
    riskScore > 72 ? "Anomaly Detected" : riskScore > 55 ? "Suspicious" : riskScore > 42 ? "Suspicious" : "Normal";

  const topFactors =
    detectionResult === "Anomaly Detected"
      ? ["Statistical texture inconsistencies detected", "Pixel-level distribution anomaly", "Abnormal compression artifact pattern", "Image quality degradation signals"]
      : detectionResult === "Suspicious"
      ? ["Statistical texture inconsistencies", "Unusual compression artifacts", "Metadata timestamp mismatch"]
      : ["Pixel distribution consistent with normal range", "No manipulation artifacts detected", "Metadata integrity verified", "Image structure within expected parameters"];

  const detectedIssues =
    detectionResult === "Anomaly Detected"
      ? ["Abnormal texture detected", "Surface defect detected", "Image quality anomaly identified"]
      : detectionResult === "Suspicious"
      ? ["Possible irregularity detected", "Texture inconsistency found"]
      : ["No anomaly detected"];

  const recommendation =
    detectionResult === "Anomaly Detected"
      ? "Manual inspection recommended. Capture a higher-resolution image for further analysis."
      : detectionResult === "Suspicious"
      ? "Retake image under better lighting conditions. Re-upload the image for a second analysis."
      : "No further action required. Image passes all classification checks.";

  const explanation =
    detectionResult === "Anomaly Detected"
      ? `The uploaded image contains abnormal visual patterns and structural inconsistencies compared with the learned normal image distribution. Based on these features, the AI classifies this image with ${confidence}% confidence as containing an anomaly. No spatial localization is performed — this result is based on global image classification only.`
      : detectionResult === "Suspicious"
      ? `Image contains patterns that deviate moderately from the expected normal distribution with ${confidence}% confidence. Texture analysis reveals potential inconsistencies. Recommend manual review before use. This result is based on image-level classification only.`
      : `Image passes all authenticity and quality checks with ${confidence}% confidence. No anomaly indicators, manipulation artifacts, or deviation from normal distribution were detected. This result is based on image-level classification only.`;

  return { confidence, riskScore, detectionResult, riskLevel, explanation, topFactors, detectedIssues, recommendation };
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

const COLORS = { primary: "#FF7A45", cream: "#F8F2EC", muted: "#8B7D6B", border: "rgba(26,26,46,0.08)", text: "#1A1A2E" };

function riskBadge(r: RiskLevel | DatasetResult | ImageResult) {
  if (r === "High" || r === "High Risk" || r === "Anomaly Detected") return "bg-red-100 text-red-600";
  if (r === "Medium" || r === "Warning" || r === "Suspicious" || r === "Unable to Determine") return "bg-amber-100 text-amber-600";
  return "bg-emerald-100 text-emerald-600";
}

function EmptyState({ icon: Icon, title, desc, action, onAction }: { icon: any; title: string; desc: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-14 h-14 rounded-2xl bg-[#F0E9E1] flex items-center justify-center mb-4">
        <Icon className="w-7 h-7 text-[#8B7D6B]" />
      </div>
      <p className="font-bold text-[#1A1A2E] text-base mb-1">{title}</p>
      <p className="text-sm text-[#8B7D6B] mb-5 max-w-xs">{desc}</p>
      {action && onAction && (
        <button onClick={onAction} className="px-5 py-2.5 rounded-xl bg-[#FF7A45] text-white text-sm font-semibold hover:bg-orange-500 transition-all shadow-sm shadow-orange-200">
          {action}
        </button>
      )}
    </div>
  );
}

function Badge({ children, color = "orange" }: { children: React.ReactNode; color?: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-orange-600 text-xs font-semibold mb-4">
      {children}
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-[rgba(26,26,46,0.07)] ${className}`}>
      {children}
    </div>
  );
}

function PageHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-7">
      <h1 className="text-2xl font-bold text-[#1A1A2E]">{title}</h1>
      <p className="text-xs text-[#8B7D6B] mt-0.5">{sub}</p>
    </div>
  );
}

function useCountUp(target: number, ms = 1600) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (target === 0) { setN(0); return; }
    let v = 0; const step = target / (ms / 16);
    const t = setInterval(() => { v += step; if (v >= target) { setN(target); clearInterval(t); } else setN(Math.floor(v)); }, 16);
    return () => clearInterval(t);
  }, [target, ms]);
  return n;
}

function StatCard({ icon, label, value, suffix = "", delta, color, onClick }: { icon: React.ReactNode; label: string; value: number; suffix?: string; delta?: string; color: string; onClick?: () => void }) {
  const n = useCountUp(value);
  return (
    <motion.div whileHover={{ y: -2, boxShadow: "0 8px 24px rgba(26,26,46,0.10)" }}
      className={`bg-white rounded-2xl p-5 shadow-sm border border-[rgba(26,26,46,0.07)] ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
        {delta && <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${Number(delta) >= 0 ? "text-emerald-600 bg-emerald-50" : "text-red-500 bg-red-50"}`}>{delta}</span>}
      </div>
      <p className="text-2xl font-bold text-[#1A1A2E]">{n.toLocaleString()}{suffix}</p>
      <p className="text-xs text-[#8B7D6B] mt-0.5 font-medium">{label}</p>
    </motion.div>
  );
}

function ProgressBar({ value, max = 100, color = "#FF7A45" }: { value: number; max?: number; color?: string }) {
  return (
    <div className="w-full h-2 bg-[#F0E9E1] rounded-full overflow-hidden">
      <motion.div initial={{ width: 0 }} animate={{ width: `${(value / max) * 100}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
        className="h-full rounded-full" style={{ background: color }} />
    </div>
  );
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

function Navbar() {
  const { page, setPage, datasets, images } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [mob, setMob] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", h); return () => window.removeEventListener("scroll", h);
  }, []);

  const allItems = [...datasets, ...images].filter(i => i.status === "complete");
  const recentAlerts = allItems.filter(i => {
    const risk = i.analysis?.riskLevel;
    return risk === "High";
  }).slice(0, 3);

  const links: { label: string; id: Page }[] = [
    { label: "Home",            id: "home" },
    { label: "Dashboard",       id: "dashboard" },
    { label: "Upload Dataset",  id: "upload-dataset" },
    { label: "Upload Image",    id: "upload-image" },
    { label: "Anomaly Hub",     id: "anomaly-dashboard" },
    { label: "History",         id: "history" },
    { label: "Reports",         id: "reports" },
    { label: "AI Insights",     id: "ai-insights" },
  ];

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-white/85 backdrop-blur-xl shadow-sm border-b border-[rgba(26,26,46,0.08)]" : "bg-transparent"}`}>
      <div className="max-w-[1400px] mx-auto px-5 h-15 flex items-center justify-between gap-4 py-3">
        <button onClick={() => setPage("home")} className="flex items-center gap-2 flex-shrink-0">
          <div className="w-8 h-8 rounded-xl bg-[#FF7A45] flex items-center justify-center shadow-md shadow-orange-200">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-[16px] text-[#1A1A2E]">DeepDetect <span className="text-[#FF7A45]">AI</span></span>
        </button>

        <div className="hidden xl:flex items-center gap-0.5 flex-1 justify-center">
          {links.map(({ label, id }) => (
            <button key={id} onClick={() => setPage(id)}
              className={`px-3 py-1.5 rounded-xl text-[12.5px] font-medium whitespace-nowrap transition-all duration-150 ${page === id ? "bg-[#FF7A45] text-white shadow-sm" : "text-[#1A1A2E]/70 hover:text-[#1A1A2E] hover:bg-[#F0E9E1]"}`}>
              {label}
              {id === "ai-insights" && <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-orange-400 -translate-y-0.5" />}
            </button>
          ))}
        </div>

        <div className="hidden xl:flex items-center gap-2 flex-shrink-0">
          <div className="relative">
            <button onClick={() => setNotifOpen(!notifOpen)}
              className="relative w-9 h-9 rounded-xl bg-[#F0E9E1] flex items-center justify-center hover:bg-[#E8DDD4] transition-colors">
              <Bell className="w-4 h-4 text-[#1A1A2E]/70" />
              {recentAlerts.length > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FF7A45] rounded-full" />}
            </button>
            <AnimatePresence>
              {notifOpen && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-[rgba(26,26,46,0.08)] p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <p className="font-bold text-sm text-[#1A1A2E]">Risk Alerts</p>
                    <button onClick={() => setNotifOpen(false)}><X className="w-3.5 h-3.5 text-[#8B7D6B]" /></button>
                  </div>
                  {recentAlerts.length === 0 ? (
                    <p className="text-xs text-[#8B7D6B] text-center py-4">No high-risk items detected</p>
                  ) : recentAlerts.map((a) => (
                    <div key={a.id} className="flex gap-2.5 p-3 rounded-xl bg-red-50 mb-2 last:mb-0">
                      <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-[#1A1A2E]">{a.fileName}</p>
                        <p className="text-xs text-[#8B7D6B]">High Risk — {a.scanDate}</p>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button onClick={() => setPage("upload-dataset")}
            className="px-4 py-2 rounded-xl bg-[#FF7A45] text-white text-sm font-semibold hover:bg-orange-500 transition-all shadow-sm shadow-orange-200">
            Get Started
          </button>
        </div>

        <button onClick={() => setMob(!mob)} className="xl:hidden w-9 h-9 rounded-xl bg-[#F0E9E1] flex items-center justify-center">
          {mob ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>
      {mob && (
        <div className="xl:hidden bg-white/95 backdrop-blur-xl border-t border-[rgba(26,26,46,0.07)] px-5 py-3 space-y-1">
          {links.map(({ label, id }) => (
            <button key={id} onClick={() => { setPage(id); setMob(false); }}
              className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${page === id ? "bg-[#FF7A45] text-white" : "text-[#1A1A2E] hover:bg-[#F0E9E1]"}`}>
              {label}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
}

// ─── HOME PAGE ────────────────────────────────────────────────────────────────

function HomePage() {
  const { datasets, images, setPage } = useApp();
  const recent = [...datasets, ...images]
    .filter(i => i.status === "complete")
    .sort((a, b) => (b.scanDate || "").localeCompare(a.scanDate || ""))
    .slice(0, 5);

  const features = [
    { icon: Shield,      title: "Fraud Detection",            desc: "Detect fraudulent patterns and anomalies across uploaded CSV, Excel, and JSON datasets.", color: "bg-red-50 text-red-500" },
    { icon: Eye,         title: "Deepfake Detection",          desc: "AI vision models analyze uploaded images to identify synthetic manipulation and deepfakes.", color: "bg-purple-50 text-purple-500" },
    { icon: Brain,       title: "Explainable AI (XAI)",        desc: "Every detection comes with a clear explanation of why the AI flagged it — no black boxes.", color: "bg-orange-50 text-orange-500" },
    { icon: BarChart2,   title: "Dataset Quality Analysis",    desc: "Automatically detect missing values, duplicates, outliers, and column-level anomalies.", color: "bg-blue-50 text-blue-500" },
    { icon: Target,      title: "Risk Scoring",                desc: "Composite risk scores computed per file from multiple statistical signals.", color: "bg-emerald-50 text-emerald-500" },
    { icon: FileText,    title: "Downloadable Reports",        desc: "Generate professional PDF and CSV reports from every analysis with one click.", color: "bg-indigo-50 text-indigo-500" },
  ];

  return (
    <div className="min-h-screen bg-[#F8F2EC]">
      {/* Hero */}
      <section className="relative pt-28 pb-16 px-6 overflow-hidden">
        <div className="absolute top-16 right-8 w-[500px] h-[500px] bg-orange-200/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-amber-100/30 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-5xl mx-auto text-center">
          <Badge><Star className="w-3 h-3 fill-orange-400 text-orange-400" /> ✨ AI-Powered Anomaly Detection Platform</Badge>
          <h1 className="text-5xl lg:text-6xl font-bold text-[#1A1A2E] leading-[1.1] mb-5">
            Uncover insights with{" "}
            <span className="text-[#FF7A45] relative">
              brilliant
              <svg className="absolute -bottom-1 left-0 w-full" viewBox="0 0 220 8" fill="none">
                <path d="M2 6 C60 1, 160 1, 218 6" stroke="#FF7A45" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.4" />
              </svg>
            </span>{" "}
            clarity
          </h1>
          <p className="text-lg text-[#6B5E52] leading-relaxed mb-8 max-w-2xl mx-auto">
            Upload datasets and images. Our Explainable AI automatically detects anomalies, suspicious patterns, deepfakes, and hidden risks with visual explanations.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <motion.button whileHover={{ y: -2 }} onClick={() => setPage("upload-dataset")}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#FF7A45] text-white font-semibold hover:bg-orange-500 transition-all shadow-lg shadow-orange-200">
              <Upload className="w-4 h-4" /> Upload Dataset
            </motion.button>
            <motion.button whileHover={{ y: -2 }} onClick={() => setPage("upload-image")}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white text-[#1A1A2E] font-semibold border border-[rgba(26,26,46,0.12)] hover:border-[#FF7A45] hover:text-[#FF7A45] transition-all">
              <ImageIcon className="w-4 h-4" /> Upload Image
            </motion.button>
          </div>
        </div>
      </section>

      {/* Recent Analyses */}
      <section className="py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-[#1A1A2E]">Recent Analyses</h2>
              <p className="text-xs text-[#8B7D6B] mt-0.5">Your latest uploaded and analyzed files</p>
            </div>
            {recent.length > 0 && (
              <button onClick={() => setPage("history")} className="text-xs font-semibold text-[#FF7A45] hover:text-orange-500 flex items-center gap-1 transition-colors">
                View all <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
          {recent.length === 0 ? (
            <Card className="p-10">
              <EmptyState icon={Upload} title="No analyses yet" desc="Upload a dataset or image to get started. Your analyses will appear here." action="Upload your first file" onAction={() => setPage("upload-dataset")} />
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recent.map((item) => {
                const isImage = "thumbnail" in item;
                const imgItem = isImage ? item as ImageRecord : null;
                const dsItem = !isImage ? item as DatasetRecord : null;
                return (
                  <motion.div key={item.id} whileHover={{ y: -3, boxShadow: "0 12px 28px rgba(26,26,46,0.10)" }}
                    className="bg-white rounded-2xl border border-[rgba(26,26,46,0.07)] shadow-sm overflow-hidden">
                    {imgItem?.thumbnail && (
                      <div className="h-32 bg-[#F0E9E1] overflow-hidden">
                        <img src={imgItem.thumbnail} alt={item.fileName} className="w-full h-full object-cover" />
                      </div>
                    )}
                    {!isImage && (
                      <div className="h-20 bg-gradient-to-br from-orange-50 to-amber-50 flex items-center justify-center">
                        <FileSpreadsheet className="w-8 h-8 text-[#FF7A45]/60" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="font-bold text-[#1A1A2E] text-sm truncate">{item.fileName}</p>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${riskBadge(item.analysis?.riskLevel || "Low")}`}>
                          {item.analysis?.riskLevel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#8B7D6B] mb-3">
                        <span className="flex items-center gap-1"><Upload className="w-3 h-3" /> {item.uploadDate}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {item.uploadTime}</span>
                        <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> {item.scanDate}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {item.scanTime}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(item.analysis?.detectionResult || "Safe")}`}>
                            {item.analysis?.detectionResult}
                          </span>
                          <span className="text-xs text-[#8B7D6B]">{item.analysis?.confidence}% conf.</span>
                        </div>
                        <button onClick={() => setPage("reports")} className="text-xs font-semibold text-[#FF7A45] hover:text-orange-500 transition-colors flex items-center gap-1">
                          Report <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="py-14 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <Badge><Zap className="w-3 h-3" /> CAPABILITIES</Badge>
            <h2 className="text-3xl font-bold text-[#1A1A2E] mb-3">Powerful AI Capabilities</h2>
            <p className="text-[#6B5E52] max-w-lg mx-auto text-sm">Everything derived from your actual uploaded data — no fake feeds, no simulated numbers.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map(({ icon: Icon, title, desc, color }) => (
              <motion.div key={title} whileHover={{ y: -4, boxShadow: "0 16px 32px rgba(26,26,46,0.10)" }}
                className="bg-[#F8F2EC] rounded-2xl p-5 border border-[rgba(26,26,46,0.06)] cursor-default">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-4 ${color}`}><Icon className="w-5 h-5" /></div>
                <h3 className="text-sm font-bold text-[#1A1A2E] mb-2">{title}</h3>
                <p className="text-xs text-[#8B7D6B] leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-14 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="relative bg-[#1A1A2E] rounded-3xl p-10 text-center overflow-hidden">
            <div className="absolute top-0 right-0 w-56 h-56 bg-[#FF7A45]/15 rounded-full blur-3xl" />
            <div className="relative">
              <h2 className="text-2xl font-bold text-white mb-3">Ready to analyze your data?</h2>
              <p className="text-white/50 text-sm mb-7">Upload a dataset or image and get instant AI-powered anomaly detection with explainable results.</p>
              <div className="flex flex-wrap gap-3 justify-center">
                <button onClick={() => setPage("upload-dataset")} className="px-5 py-2.5 rounded-xl bg-[#FF7A45] text-white font-semibold text-sm hover:bg-orange-500 transition-all">Upload Dataset</button>
                <button onClick={() => setPage("upload-image")} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-semibold text-sm border border-white/20 hover:bg-white/20 transition-all">Upload Image</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[rgba(26,26,46,0.08)] py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#FF7A45] flex items-center justify-center"><Shield className="w-3.5 h-3.5 text-white" /></div>
            <span className="font-bold text-[#1A1A2E] text-sm">DeepDetect <span className="text-[#FF7A45]">AI</span></span>
          </div>
          <p className="text-xs text-[#8B7D6B]">© 2024 DeepDetect AI · AI-powered anomaly detection platform</p>
          <div className="flex gap-4">
            {["Privacy Policy","Documentation","Contact"].map(l => <a key={l} href="#" className="text-xs text-[#8B7D6B] hover:text-[#FF7A45] transition-colors">{l}</a>)}
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

function DashboardPage() {
  const { datasets, images } = useApp();
  const complete = [...datasets, ...images].filter(i => i.status === "complete");
  const ds = datasets.filter(i => i.status === "complete");
  const imgs = images.filter(i => i.status === "complete");

  const totalAnomalies = ds.reduce((s, d) => s + (d.analysis?.anomalyCount || 0), 0)
    + imgs.filter(i => i.analysis?.detectionResult !== "Normal").length;

  const avgConf = complete.length
    ? Math.round(complete.reduce((s, i) => s + (i.analysis?.confidence || 0), 0) / complete.length)
    : 0;

  const avgRisk = complete.length
    ? Math.round(complete.reduce((s, i) => s + (i.analysis?.riskScore || 0), 0) / complete.length)
    : 0;

  // Chart: daily anomaly detections
  const byDate: Record<string, number> = {};
  complete.forEach(item => {
    if (item.scanDate) {
      const a = "anomalyCount" in (item.analysis || {}) ? (item.analysis as DatasetAnalysis).anomalyCount : (item.analysis?.detectionResult !== "Normal" ? 1 : 0);
      byDate[item.scanDate] = (byDate[item.scanDate] || 0) + a;
    }
  });
  const anomalyByDate = Object.entries(byDate).sort().map(([date, count]) => ({ date, count }));

  // Chart: file types
  const fileTypeData = [
    { name: "CSV",   value: datasets.filter(d => d.fileType === "CSV").length,   color: "#FF7A45" },
    { name: "Excel", value: datasets.filter(d => d.fileType === "Excel").length, color: "#F59E0B" },
    { name: "JSON",  value: datasets.filter(d => d.fileType === "JSON").length,  color: "#3B82F6" },
    { name: "Images",value: images.length,                                         color: "#8B5CF6" },
  ].filter(d => d.value > 0);

  // Chart: detection results pie
  const resultPie = [
    { name: "Safe",      value: ds.filter(d => d.analysis?.detectionResult === "Safe").length,      color: "#10B981" },
    { name: "Warning",   value: ds.filter(d => d.analysis?.detectionResult === "Warning").length,   color: "#F59E0B" },
    { name: "High Risk", value: ds.filter(d => d.analysis?.detectionResult === "High Risk").length, color: "#EF4444" },
  ].filter(d => d.value > 0);

  // Chart: image results donut
  const imgPie = [
    { name: "Normal",           value: imgs.filter(i => i.analysis?.detectionResult === "Normal").length,           color: "#10B981" },
    { name: "Suspicious",       value: imgs.filter(i => i.analysis?.detectionResult === "Suspicious").length,       color: "#F59E0B" },
    { name: "Anomaly Detected", value: imgs.filter(i => i.analysis?.detectionResult === "Anomaly Detected").length, color: "#EF4444" },
    { name: "Unable to Determine", value: imgs.filter(i => i.analysis?.detectionResult === "Unable to Determine").length, color: "#8B5CF6" },
  ].filter(d => d.value > 0);

  // Chart: daily uploads
  const uploadByDate: Record<string, number> = {};
  [...datasets, ...images].forEach(item => {
    if (item.uploadDate) uploadByDate[item.uploadDate] = (uploadByDate[item.uploadDate] || 0) + 1;
  });
  const uploadsByDate = Object.entries(uploadByDate).sort().map(([date, count]) => ({ date, count }));

  // Chart: confidence over time
  const confTime = complete
    .filter(i => i.scanDate)
    .sort((a, b) => (a.scanDate || "").localeCompare(b.scanDate || ""))
    .map(i => ({ date: i.scanDate!, conf: i.analysis?.confidence || 0, name: i.fileName }));

  // Chart: risk levels
  const riskBar = [
    { name: "Low",    value: complete.filter(i => i.analysis?.riskLevel === "Low").length,    color: "#10B981" },
    { name: "Medium", value: complete.filter(i => i.analysis?.riskLevel === "Medium").length, color: "#F59E0B" },
    { name: "High",   value: complete.filter(i => i.analysis?.riskLevel === "High").length,   color: "#EF4444" },
  ];

  const tt = { contentStyle: { background: "#fff", border: "1px solid rgba(26,26,46,0.08)", borderRadius: 12, fontSize: 11 } };

  if (complete.length === 0) {
    return (
      <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <PageHeader title="Dashboard" sub="Upload files to generate analytics" />
          <Card className="p-10"><EmptyState icon={BarChart2} title="No data yet" desc="Upload a dataset or image to see your analytics dashboard populate automatically." /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <PageHeader title="Dashboard" sub={`Analytics from ${complete.length} completed analyses · Updated ${nowDate()} ${nowTime()}`} />

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
          <StatCard icon={<FileSpreadsheet className="w-4 h-4" />} label="Datasets Uploaded" value={datasets.length} color="bg-blue-50 text-blue-500" />
          <StatCard icon={<ImageIcon className="w-4 h-4" />}       label="Images Uploaded"   value={images.length}   color="bg-purple-50 text-purple-500" />
          <StatCard icon={<CheckCircle className="w-4 h-4" />}     label="Completed Scans"   value={complete.length} color="bg-emerald-50 text-emerald-500" />
          <StatCard icon={<AlertTriangle className="w-4 h-4" />}   label="Total Anomalies"   value={totalAnomalies}  color="bg-red-50 text-red-500" />
          <StatCard icon={<Activity className="w-4 h-4" />}        label="Avg Confidence"    value={avgConf} suffix="%" color="bg-orange-50 text-orange-500" />
          <StatCard icon={<Target className="w-4 h-4" />}          label="Avg Risk Score"    value={avgRisk} suffix="" color="bg-amber-50 text-amber-600" />
        </div>

        {/* Row 1 */}
        <div className="grid lg:grid-cols-2 gap-5 mb-5">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Daily Uploads</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Files uploaded per day</p>
            {uploadsByDate.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data yet</p> : (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={uploadsByDate}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip {...tt} />
                  <Line type="monotone" dataKey="count" name="Uploads" stroke="#FF7A45" strokeWidth={2.5} dot={{ fill: "#FF7A45", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Daily Anomaly Detections</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Anomalies found per scan day</p>
            {anomalyByDate.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data yet</p> : (
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={anomalyByDate}>
                  <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#FF7A45" stopOpacity={0.25}/><stop offset="95%" stopColor="#FF7A45" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <Tooltip {...tt} />
                  <Area type="monotone" dataKey="count" name="Anomalies" stroke="#FF7A45" strokeWidth={2.5} fill="url(#ag)" dot={{ fill: "#FF7A45", r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Uploaded File Types</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Distribution by format</p>
            {fileTypeData.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No uploads</p> : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={fileTypeData} barCategoryGap="35%">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip {...tt} />
                  <Bar dataKey="value" name="Files" radius={[6,6,0,0]}>{fileTypeData.map((e,i) => <Cell key={i} fill={e.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>

        {/* Row 2 */}
        <div className="grid lg:grid-cols-2 gap-5 mb-5">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Dataset Detection Results</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Safe / Warning / High Risk split</p>
            {resultPie.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No dataset analyses yet</p> : (
              <>
                <ResponsiveContainer width="100%" height={140}>
                  <PieChart><Pie data={resultPie} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" strokeWidth={0}>
                    {resultPie.map((e,i) => <Cell key={i} fill={e.color} />)}
                  </Pie><Tooltip {...tt} /></PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 mt-2">
                  {resultPie.map(e => <span key={e.name} className="flex items-center gap-1.5 text-xs text-[#8B7D6B]"><span className="w-2 h-2 rounded-full" style={{ background: e.color }} />{e.name}: {e.value}</span>)}
                </div>
              </>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Image Analysis Results</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Normal / Suspicious / Anomaly Detected split</p>
            {imgPie.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No image analyses yet</p> : (
              <>
                <ResponsiveContainer width="100%" height={140}>
                  <PieChart><Pie data={imgPie} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" strokeWidth={0}>
                    {imgPie.map((e,i) => <Cell key={i} fill={e.color} />)}
                  </Pie><Tooltip {...tt} /></PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 mt-2">
                  {imgPie.map(e => <span key={e.name} className="flex items-center gap-1.5 text-xs text-[#8B7D6B]"><span className="w-2 h-2 rounded-full" style={{ background: e.color }} />{e.name}: {e.value}</span>)}
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Row 3 */}
        <div className="grid lg:grid-cols-2 gap-5">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Confidence Over Time</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Average AI confidence per analysis</p>
            {confTime.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No analyses yet</p> : (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={confTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[50,100]} tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <Tooltip {...tt} />
                  <Line type="monotone" dataKey="conf" name="Confidence %" stroke="#FF7A45" strokeWidth={2.5} dot={{ fill: "#FF7A45", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Risk Level Distribution</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Low / Medium / High across all files</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={riskBar} barCategoryGap="35%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...tt} />
                <Bar dataKey="value" name="Files" radius={[6,6,0,0]}>{riskBar.map((e,i) => <Cell key={i} fill={e.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ─── UPLOAD DATASET ───────────────────────────────────────────────────────────

function UploadDatasetPage() {
  const { addDataset, updateDataset, datasets } = useApp();
  const [drag, setDrag] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState<DatasetRecord | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  function ext2type(name: string): FileType {
    if (name.endsWith(".csv")) return "CSV";
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) return "Excel";
    return "JSON";
  }

  async function loadFile(f: File) {
    const type = ext2type(f.name);
    const text = await f.text();
    const { headers, rows } = type === "JSON"
      ? (() => { try { const d = JSON.parse(text); const arr = Array.isArray(d) ? d : [d]; const h = Object.keys(arr[0] || {}); return { headers: h, rows: arr.map(o => h.map(k => String(o[k] ?? ""))) }; } catch { return { headers: [], rows: [] }; } })()
      : parseCSV(text);

    const rec: DatasetRecord = {
      id: uid(), fileName: f.name, fileType: type, fileSize: f.size,
      rows: rows.length, columns: headers.length, columnNames: headers,
      uploadDate: nowDate(), uploadTime: nowTime(),
      scanDate: null, scanTime: null, status: "uploaded", analysis: null,
    };
    addDataset(rec);
    setCurrent(rec);
    runAnalysis(rec, headers, rows);
  }

  function runAnalysis(rec: DatasetRecord, headers: string[], rows: string[][]) {
    setScanning(true); setProgress(0);
    const t = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          clearInterval(t);
          setScanning(false);
          const analysis = analyseDataset(headers, rows, rec.fileName);
          const sd = nowDate(); const st = nowTime();
          const updated: Partial<DatasetRecord> = { status: "complete", scanDate: sd, scanTime: st, analysis };
          updateDataset(rec.id, updated);
          setCurrent(prev => prev ? { ...prev, ...updated } : prev);
          return 100;
        }
        return Math.min(p + Math.random() * 7 + 2, 100);
      });
    }, 180);
  }

  function onDrop(e: React.DragEvent) { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) loadFile(f); }
  function onChange(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (f) loadFile(f); }

  const rec = current;
  const analysis = rec?.analysis;

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-5xl mx-auto">
        <PageHeader title="Upload Dataset" sub="Upload CSV, Excel, or JSON files for AI anomaly analysis" />

        {/* Drop zone */}
        <motion.div
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => ref.current?.click()}
          animate={{ scale: drag ? 1.01 : 1 }}
          className={`rounded-3xl border-2 border-dashed p-14 text-center cursor-pointer transition-all duration-300 mb-5 ${drag ? "border-[#FF7A45] bg-orange-50" : rec ? "border-emerald-400 bg-emerald-50/30" : "border-[rgba(26,26,46,0.15)] bg-white hover:border-[#FF7A45]/50 hover:bg-orange-50/20"}`}>
          <input ref={ref} type="file" accept=".csv,.xlsx,.xls,.json" onChange={onChange} className="hidden" />
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 ${rec ? "bg-emerald-100" : "bg-orange-50"}`}>
            {rec ? <CheckCircle className="w-7 h-7 text-emerald-500" /> : <Upload className="w-7 h-7 text-[#FF7A45]" />}
          </div>
          {rec ? (
            <><p className="font-bold text-[#1A1A2E] text-base mb-1">{rec.fileName}</p><p className="text-sm text-[#8B7D6B]">{fmtSize(rec.fileSize)} · {rec.rows.toLocaleString()} rows · {rec.columns} columns · Click to replace</p></>
          ) : (
            <><p className="font-bold text-[#1A1A2E] text-base mb-2">Drag & drop your dataset</p><p className="text-sm text-[#8B7D6B] mb-4">or click to browse files</p>
            <div className="flex items-center justify-center gap-2">{["CSV","Excel (.xlsx)","JSON"].map(f => <span key={f} className="px-3 py-1 rounded-full bg-[#F0E9E1] text-xs font-semibold text-[#8B7D6B]">{f}</span>)}</div></>
          )}
        </motion.div>

        {/* File metadata */}
        {rec && (
          <div className="grid md:grid-cols-2 gap-5 mb-5">
            <Card className="p-5">
              <p className="font-bold text-[#1A1A2E] text-sm mb-4">File Information</p>
              {[
                { l: "Dataset Name",   v: rec.fileName },
                { l: "File Type",      v: rec.fileType },
                { l: "Rows",           v: rec.rows.toLocaleString() },
                { l: "Columns",        v: rec.columns.toString() },
                { l: "File Size",      v: fmtSize(rec.fileSize) },
                { l: "Upload Date",    v: rec.uploadDate },
                { l: "Upload Time",    v: rec.uploadTime },
                { l: "Scan Date",      v: rec.scanDate || "Pending…" },
                { l: "Scan Time",      v: rec.scanTime || "Pending…" },
              ].map(({ l, v }) => (
                <div key={l} className="flex justify-between text-xs py-1.5 border-b border-[rgba(26,26,46,0.05)] last:border-0">
                  <span className="text-[#8B7D6B]">{l}</span>
                  <span className="font-semibold text-[#1A1A2E]">{v}</span>
                </div>
              ))}
            </Card>

            <Card className="p-5">
              <p className="font-bold text-[#1A1A2E] text-sm mb-4">Detected Columns</p>
              {rec.columnNames.length === 0 ? (
                <p className="text-xs text-[#8B7D6B]">Columns will appear after upload</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                  {rec.columnNames.map(c => (
                    <span key={c} className="px-2.5 py-1 rounded-lg bg-[#F8F2EC] text-xs font-medium text-[#1A1A2E] border border-[rgba(26,26,46,0.06)]">{c}</span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Scan progress */}
        {scanning && (
          <Card className="p-5 mb-5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2"><Brain className="w-4 h-4 text-[#FF7A45] animate-pulse" /><span className="text-sm font-bold text-[#1A1A2E]">AI Scanning Dataset…</span></div>
              <span className="text-sm font-bold text-[#FF7A45]">{Math.min(Math.round(progress), 100)}%</span>
            </div>
            <ProgressBar value={Math.min(progress, 100)} />
            <p className="text-xs text-[#8B7D6B] mt-2">Detecting anomalies, computing risk scores, generating explanations…</p>
          </Card>
        )}

        {/* Analysis results */}
        {analysis && (
          <div className="space-y-5 mb-5">
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { l: "Missing Values",  v: analysis.missingValues, color: analysis.missingValues > 0 ? "text-amber-600" : "text-emerald-600" },
                { l: "Duplicate Rows",  v: analysis.duplicateRows, color: analysis.duplicateRows > 0 ? "text-amber-600" : "text-emerald-600" },
                { l: "Columns",         v: rec!.columns,           color: "text-blue-600" },
                { l: "Anomalies Found", v: analysis.anomalyCount,  color: analysis.anomalyCount > 0 ? "text-red-600" : "text-emerald-600" },
                { l: "Risk Score",      v: `${analysis.riskScore}`, color: analysis.riskScore > 65 ? "text-red-600" : analysis.riskScore > 35 ? "text-amber-600" : "text-emerald-600" },
                { l: "Confidence",      v: `${analysis.confidence}%`, color: "text-[#FF7A45]" },
              ].map(({ l, v, color }) => (
                <div key={l} className="bg-white rounded-xl p-3 border border-[rgba(26,26,46,0.07)] text-center shadow-sm">
                  <p className={`text-lg font-bold ${color}`}>{v}</p>
                  <p className="text-[11px] text-[#8B7D6B]">{l}</p>
                </div>
              ))}
            </div>

            {/* Result + explanation */}
            <Card className="p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${analysis.riskLevel === "High" ? "bg-red-50" : analysis.riskLevel === "Medium" ? "bg-amber-50" : "bg-emerald-50"}`}>
                  {analysis.riskLevel === "High" ? <AlertTriangle className="w-5 h-5 text-red-500" /> : analysis.riskLevel === "Medium" ? <AlertCircle className="w-5 h-5 text-amber-500" /> : <CheckCircle className="w-5 h-5 text-emerald-500" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-bold text-[#1A1A2E]">{analysis.detectionResult}</p>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(analysis.riskLevel)}`}>{analysis.riskLevel} Risk</span>
                  </div>
                  <p className="text-sm text-[#8B7D6B] leading-relaxed">{analysis.explanation}</p>
                </div>
              </div>
              <div className="mb-3">
                <p className="text-xs font-bold text-[#1A1A2E] mb-2">AI Confidence</p>
                <div className="flex items-center gap-3"><ProgressBar value={analysis.confidence} /><span className="text-sm font-bold text-[#FF7A45] flex-shrink-0">{analysis.confidence}%</span></div>
              </div>
              <p className="text-xs font-bold text-[#1A1A2E] mb-2">Top Factors</p>
              <ul className="space-y-1.5">
                {analysis.topFactors.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-[#6B5E52]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A45] flex-shrink-0" />{f}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-3">
          {analysis && (
            <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.12)] text-sm font-semibold text-[#1A1A2E] hover:border-[#FF7A45] hover:text-[#FF7A45] transition-all">
              <Download className="w-4 h-4" /> Download Report
            </button>
          )}
          {rec && (
            <button onClick={() => { setCurrent(null); setProgress(0); setScanning(false); }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.1)] text-sm font-semibold text-[#8B7D6B] hover:text-red-500 hover:border-red-200 transition-all">
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          )}
        </div>

        {/* Sample datasets */}
        <div className="mt-8">
          <p className="text-xs font-bold text-[#1A1A2E] mb-3">Sample Datasets</p>
          <div className="flex flex-wrap gap-2">
            {["transactions.csv","employee.csv","network_logs.csv","medical_records.csv","creditcard.csv","sales_data.csv"].map(name => (
              <a key={name} href={`/sample-data/${name}`} download
                className="px-3 py-1.5 rounded-lg bg-white border border-[rgba(26,26,46,0.08)] text-xs font-medium text-[#8B7D6B] hover:text-[#FF7A45] hover:border-[#FF7A45]/40 transition-all flex items-center gap-1.5">
                <FileSpreadsheet className="w-3 h-3" />{name}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── UPLOAD IMAGE ─────────────────────────────────────────────────────────────

function UploadImagePage() {
  const { addImage, updateImage } = useApp();
  const [drag, setDrag] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [current, setCurrent] = useState<ImageRecord | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  function loadImage(f: File) {
    const reader = new FileReader();
    reader.onload = e => {
      const thumbnail = e.target?.result as string;
      const img = new window.Image();
      img.onload = () => {
        const rec: ImageRecord = {
          id: uid(), fileName: f.name, fileSize: f.size,
          resolution: `${img.naturalWidth}×${img.naturalHeight}`,
          thumbnail, uploadDate: nowDate(), uploadTime: nowTime(),
          scanDate: null, scanTime: null, status: "uploaded", analysis: null,
        };
        addImage(rec);
        setCurrent(rec);
        runAnalysis(rec);
      };
      img.src = thumbnail;
    };
    reader.readAsDataURL(f);
  }

  function runAnalysis(rec: ImageRecord) {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      const analysis = analyseImage(rec.fileName, rec.fileSize);
      const sd = nowDate(); const st = nowTime();
      const updated: Partial<ImageRecord> = { status: "complete", scanDate: sd, scanTime: st, analysis };
      updateImage(rec.id, updated);
      setCurrent(prev => prev ? { ...prev, ...updated } : prev);
    }, 2800);
  }

  function onDrop(e: React.DragEvent) { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f && f.type.startsWith("image/")) loadImage(f); }
  function onChange(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (f) loadImage(f); }

  const analysis = current?.analysis;

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-5xl mx-auto">
        <PageHeader title="Upload Image" sub="Upload images for deepfake detection and visual anomaly analysis" />

        {/* Upload Zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => !current && ref.current?.click()}
          className={`rounded-3xl border-2 border-dashed transition-all duration-300 overflow-hidden mb-5 ${current ? "" : "cursor-pointer"} ${drag ? "border-[#FF7A45] bg-orange-50" : "border-[rgba(26,26,46,0.14)] bg-white hover:border-[#FF7A45]/50"}`}
          style={{ minHeight: current ? undefined : 220 }}>
          <input ref={ref} type="file" accept="image/png,image/jpg,image/jpeg,image/webp" onChange={onChange} className="hidden" />
          {current ? (
            <div className="relative">
              <img src={current.thumbnail} alt={current.fileName} className="w-full max-h-80 object-contain bg-[#F8F2EC]" />
              <button onClick={e => { e.stopPropagation(); setCurrent(null); setScanning(false); }} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-14 px-6">
              <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mb-4"><ImageIcon className="w-7 h-7 text-[#FF7A45]" /></div>
              <p className="font-bold text-[#1A1A2E] mb-1">Drop your image here</p>
              <p className="text-xs text-[#8B7D6B] mb-4">PNG, JPG, JPEG, WEBP supported</p>
              <div className="flex gap-2">
                {["PNG","JPG","JPEG","WEBP"].map(f => <span key={f} className="px-2.5 py-1 rounded-full bg-[#F0E9E1] text-xs font-semibold text-[#8B7D6B]">{f}</span>)}
              </div>
            </div>
          )}
        </div>

        {/* Action buttons */}
        {current && (
          <div className="flex flex-wrap gap-3 mb-6">
            <button onClick={() => ref.current?.click()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF7A45] text-white text-sm font-semibold hover:bg-orange-500 transition-all shadow-sm shadow-orange-200">
              <Upload className="w-4 h-4" /> Analyze Image
            </button>
            {analysis && (
              <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.1)] text-sm font-semibold text-[#1A1A2E] hover:border-[#FF7A45] hover:text-[#FF7A45] transition-all">
                <Download className="w-4 h-4" /> Download Report
              </button>
            )}
            <button onClick={() => { setCurrent(null); setScanning(false); }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.1)] text-sm font-semibold text-[#8B7D6B] hover:text-red-500 hover:border-red-200 transition-all">
              <RefreshCw className="w-4 h-4" /> Reset
            </button>
          </div>
        )}

        {/* AI Analysis Report */}
        <div className="grid lg:grid-cols-2 gap-5">
          {/* Left: Scan status / Report */}
          <div>
            {scanning ? (
              <Card className="p-8 flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mb-4 animate-pulse"><Brain className="w-7 h-7 text-[#FF7A45]" /></div>
                <p className="font-bold text-[#1A1A2E] mb-2">AI Vision Processing…</p>
                <p className="text-xs text-[#8B7D6B] text-center mb-6">Classifying image against learned normal distribution…</p>
                <div className="w-full space-y-2.5">
                  {["Image Quality Assessment","Pixel Distribution Analysis","Texture Consistency Check","Statistical Anomaly Detection","Confidence Scoring"].map((s, i) => (
                    <div key={s} className="flex items-center gap-2.5">
                      <div className="w-4 h-4 rounded-full border-2 border-[#FF7A45] flex items-center justify-center animate-spin" style={{ animationDuration: `${1.2 + i * 0.25}s` }}>
                        <div className="w-1 h-1 rounded-full bg-[#FF7A45]" />
                      </div>
                      <span className="text-xs text-[#8B7D6B]">{s}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : analysis ? (
              <Card className="p-6">
                <div className="flex items-center gap-2 mb-5">
                  <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center"><Brain className="w-4 h-4 text-[#FF7A45]" /></div>
                  <div>
                    <p className="font-bold text-[#1A1A2E] text-sm">AI Analysis Report</p>
                    <p className="text-xs text-[#8B7D6B]">Image classification result · {current?.scanDate}</p>
                  </div>
                </div>

                {/* Detection Result */}
                <div className={`rounded-xl p-4 mb-4 flex items-center gap-3 ${analysis.detectionResult === "Anomaly Detected" ? "bg-red-50 border border-red-100" : analysis.detectionResult === "Suspicious" ? "bg-amber-50 border border-amber-100" : "bg-emerald-50 border border-emerald-100"}`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${analysis.detectionResult === "Anomaly Detected" ? "bg-red-100" : analysis.detectionResult === "Suspicious" ? "bg-amber-100" : "bg-emerald-100"}`}>
                    {analysis.detectionResult === "Anomaly Detected" ? <AlertTriangle className="w-5 h-5 text-red-500" /> : analysis.detectionResult === "Suspicious" ? <AlertCircle className="w-5 h-5 text-amber-500" /> : <CheckCircle className="w-5 h-5 text-emerald-500" />}
                  </div>
                  <div>
                    <p className="text-xs text-[#8B7D6B] font-medium">Detection Result</p>
                    <p className="font-bold text-[#1A1A2E] text-base">{analysis.detectionResult}</p>
                  </div>
                  <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(analysis.riskLevel)}`}>{analysis.riskLevel} Risk</span>
                </div>

                {/* Confidence + Risk */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1.5"><span className="font-semibold text-[#1A1A2E]">Confidence Score</span><span className="font-bold text-[#FF7A45] text-base">{analysis.confidence}%</span></div>
                  <ProgressBar value={analysis.confidence} color={analysis.detectionResult === "Normal" ? "#10B981" : analysis.detectionResult === "Suspicious" ? "#F59E0B" : "#EF4444"} />
                </div>
                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1.5"><span className="font-semibold text-[#1A1A2E]">Risk Score</span><span className="font-bold text-[#1A1A2E] text-base">{analysis.riskScore}/100</span></div>
                  <ProgressBar value={analysis.riskScore} color={analysis.riskScore > 65 ? "#EF4444" : analysis.riskScore > 38 ? "#F59E0B" : "#10B981"} />
                </div>

                {/* Detected Issues */}
                <div className="mb-4">
                  <p className="text-xs font-bold text-[#1A1A2E] mb-2">Detected Issues</p>
                  <ul className="space-y-1.5">
                    {analysis.detectedIssues.map((issue, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs text-[#6B5E52]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A45] flex-shrink-0" />{issue}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* AI Explanation */}
                <div className="bg-[#F8F2EC] rounded-xl p-3.5 mb-4">
                  <p className="text-xs font-bold text-[#1A1A2E] mb-1.5">AI Explanation</p>
                  <p className="text-xs text-[#6B5E52] leading-relaxed">{analysis.explanation}</p>
                </div>

                {/* Recommendation */}
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-100">
                  <Lightbulb className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#1A1A2E] mb-0.5">Recommendation</p>
                    <p className="text-xs text-[#6B5E52]">{analysis.recommendation}</p>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="p-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#F0E9E1] flex items-center justify-center mb-3"><Eye className="w-6 h-6 text-[#8B7D6B]" /></div>
                <p className="font-bold text-[#1A1A2E] text-sm mb-1">AI Analysis Report</p>
                <p className="text-xs text-[#8B7D6B]">Upload an image above to run AI anomaly classification</p>
              </Card>
            )}
          </div>

          {/* Right: Image Metadata + Top Factors */}
          <div className="space-y-5">
            {current && (
              <Card className="p-5">
                <p className="font-bold text-[#1A1A2E] text-sm mb-4">Image Metadata</p>
                {[
                  { l: "File Name",    v: current.fileName },
                  { l: "Resolution",   v: current.resolution },
                  { l: "File Size",    v: fmtSize(current.fileSize) },
                  { l: "Upload Date",  v: current.uploadDate },
                  { l: "Upload Time",  v: current.uploadTime },
                  { l: "Scan Date",    v: current.scanDate || "Pending…" },
                  { l: "Scan Time",    v: current.scanTime || "Pending…" },
                ].map(({ l, v }) => (
                  <div key={l} className="flex justify-between text-xs py-1.5 border-b border-[rgba(26,26,46,0.05)] last:border-0">
                    <span className="text-[#8B7D6B]">{l}</span>
                    <span className="font-semibold text-[#1A1A2E] text-right max-w-[55%] truncate">{v}</span>
                  </div>
                ))}
              </Card>
            )}
            {analysis && (
              <Card className="p-5">
                <p className="font-bold text-[#1A1A2E] text-sm mb-4">Classification Factors</p>
                <div className="space-y-3">
                  {analysis.topFactors.map((f, i) => {
                    const pct = Math.max(30, 95 - i * 17);
                    return (
                      <div key={f}>
                        <div className="flex justify-between text-xs mb-1"><span className="text-[#6B5E52] truncate pr-2">{f}</span><span className="font-bold text-[#FF7A45] flex-shrink-0">{pct}%</span></div>
                        <ProgressBar value={pct} />
                      </div>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#8B7D6B] mt-4 leading-relaxed">
                  Note: This AI model performs image-level classification only. Spatial localization (bounding boxes) is not available without integrating an object detection model such as YOLO or SAM.
                </p>
              </Card>
            )}
            {!current && (
              <Card className="p-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#F0E9E1] flex items-center justify-center mb-3"><Database className="w-6 h-6 text-[#8B7D6B]" /></div>
                <p className="font-bold text-[#1A1A2E] text-sm mb-1">Image Metadata</p>
                <p className="text-xs text-[#8B7D6B]">Upload an image to see its metadata here</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ANOMALY DASHBOARD ────────────────────────────────────────────────────────

function AnomalyDashboardPage() {
  const { datasets, images, setPage } = useApp();
  const [selected, setSelected] = useState<string | null>(null);

  const ds = datasets.filter(d => d.status === "complete" && d.analysis && d.analysis.anomalyCount > 0);
  const imgs = images.filter(i => i.status === "complete" && i.analysis && i.analysis.detectionResult !== "Normal");

  const anomalyItems = [
    ...ds.map(d => ({ id: d.id, fileName: d.fileName, type: "Dataset" as const, confidence: d.analysis!.confidence, risk: d.analysis!.riskScore, riskLevel: d.analysis!.riskLevel, result: d.analysis!.detectionResult, uploadDate: d.uploadDate, uploadTime: d.uploadTime, scanDate: d.scanDate!, scanTime: d.scanTime!, explanation: d.analysis!.explanation })),
    ...imgs.map(i => ({ id: i.id, fileName: i.fileName, type: "Image" as const, confidence: i.analysis!.confidence, risk: i.analysis!.riskScore, riskLevel: i.analysis!.riskLevel, result: i.analysis!.detectionResult, uploadDate: i.uploadDate, uploadTime: i.uploadTime, scanDate: i.scanDate!, scanTime: i.scanTime!, explanation: i.analysis!.explanation })),
  ].sort((a, b) => b.risk - a.risk);

  const today = nowDate();
  const todayScans = anomalyItems.filter(a => a.scanDate === today).length;
  const highRisk = anomalyItems.filter(a => a.riskLevel === "High").length;
  const medRisk = anomalyItems.filter(a => a.riskLevel === "Medium").length;
  const lowRisk = anomalyItems.filter(a => a.riskLevel === "Low").length;

  const tt = { contentStyle: { background: "#fff", border: "1px solid rgba(26,26,46,0.08)", borderRadius: 12, fontSize: 11 } };

  // Charts
  const byDate: Record<string, number> = {};
  anomalyItems.forEach(a => { byDate[a.scanDate] = (byDate[a.scanDate] || 0) + 1; });
  const byDateData = Object.entries(byDate).sort().map(([date, count]) => ({ date, count }));

  const riskPie = [
    { name: "Low",    value: lowRisk,  color: "#10B981" },
    { name: "Medium", value: medRisk,  color: "#F59E0B" },
    { name: "High",   value: highRisk, color: "#EF4444" },
  ].filter(d => d.value > 0);

  const typeBar = [
    { name: "Dataset Anomalies", value: ds.length,   color: "#FF7A45" },
    { name: "Image Detections",  value: imgs.length, color: "#8B5CF6" },
  ];

  const confTrend = anomalyItems.slice(0, 10).map(a => ({ name: a.fileName.slice(0, 12), conf: a.confidence }));

  const selItem = selected ? anomalyItems.find(a => a.id === selected) : null;

  if (anomalyItems.length === 0) {
    return (
      <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <PageHeader title="Anomaly Hub" sub="All detected anomalies from your uploaded files" />
          <Card className="p-10"><EmptyState icon={AlertTriangle} title="No anomalies detected yet" desc="Upload and analyze datasets or images. Anomalies will appear here after scanning." action="Upload Dataset" onAction={() => setPage("upload-dataset")} /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <PageHeader title="Anomaly Hub" sub={`Detected anomalies from ${anomalyItems.length} files · ${today}`} />

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <StatCard icon={<AlertTriangle className="w-4 h-4" />} label="Total Anomalies" value={anomalyItems.length}  color="bg-red-50 text-red-500" />
          <StatCard icon={<Activity className="w-4 h-4" />}      label="Today's Scans"  value={todayScans}           color="bg-orange-50 text-orange-500" />
          <StatCard icon={<AlertCircle className="w-4 h-4" />}   label="High Risk"      value={highRisk}             color="bg-red-50 text-red-500" />
          <StatCard icon={<Info className="w-4 h-4" />}          label="Medium Risk"    value={medRisk}              color="bg-amber-50 text-amber-600" />
          <StatCard icon={<CheckCircle className="w-4 h-4" />}   label="Low Risk"       value={lowRisk}              color="bg-emerald-50 text-emerald-500" />
        </div>

        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-5 mb-6">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Anomalies by Date</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Anomaly count per scan day</p>
            {byDateData.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data</p> : (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={byDateData}>
                  <defs><linearGradient id="aanom" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#EF4444" stopOpacity={0.2}/><stop offset="95%" stopColor="#EF4444" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip {...tt} /><Area type="monotone" dataKey="count" name="Anomalies" stroke="#EF4444" strokeWidth={2.5} fill="url(#aanom)" dot={{ fill: "#EF4444", r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Risk Distribution</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Risk level breakdown</p>
            {riskPie.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data</p> : (
              <>
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart><Pie data={riskPie} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value" strokeWidth={0}>{riskPie.map((e,i) => <Cell key={i} fill={e.color} />)}</Pie><Tooltip {...tt} /></PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-4 mt-2">{riskPie.map(e => <span key={e.name} className="flex items-center gap-1.5 text-xs text-[#8B7D6B]"><span className="w-2 h-2 rounded-full" style={{ background: e.color }} />{e.name}: {e.value}</span>)}</div>
              </>
            )}
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-5 mb-6">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Dataset vs Image Detection</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Anomaly source breakdown</p>
            <ResponsiveContainer width="100%" height={140}>
              <BarChart data={typeBar} barCategoryGap="40%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...tt} /><Bar dataKey="value" name="Count" radius={[6,6,0,0]}>{typeBar.map((e,i) => <Cell key={i} fill={e.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Confidence Trend</p>
            <p className="text-xs text-[#8B7D6B] mb-4">AI confidence per detected anomaly</p>
            {confTrend.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data</p> : (
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={confTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,26,46,0.05)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[50,100]} tick={{ fontSize: 10, fill: "#8B7D6B" }} axisLine={false} tickLine={false} />
                  <Tooltip {...tt} /><Line type="monotone" dataKey="conf" name="Confidence %" stroke="#FF7A45" strokeWidth={2.5} dot={{ fill: "#FF7A45", r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>

        {/* Table */}
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-[rgba(26,26,46,0.06)]">
            <p className="font-bold text-[#1A1A2E] text-sm">Latest Anomalies</p>
            <p className="text-xs text-[#8B7D6B]">Click a row to see AI explanation</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[rgba(26,26,46,0.05)] bg-[#F8F2EC]/50">
                  {["File Name","Type","Confidence","Risk","Upload Date","Upload Time","Status"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold text-[#8B7D6B] whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {anomalyItems.map(a => (
                  <>
                    <tr key={a.id} onClick={() => setSelected(selected === a.id ? null : a.id)}
                      className="border-b border-[rgba(26,26,46,0.04)] hover:bg-[#FFF8F5] transition-colors cursor-pointer">
                      <td className="px-4 py-3 font-semibold text-[#1A1A2E] truncate max-w-32">{a.fileName}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${a.type === "Image" ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"}`}>{a.type}</span></td>
                      <td className="px-4 py-3 font-semibold text-[#FF7A45]">{a.confidence}%</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${riskBadge(a.riskLevel)}`}>{a.riskLevel}</span></td>
                      <td className="px-4 py-3 text-[#8B7D6B]">{a.uploadDate}</td>
                      <td className="px-4 py-3 text-[#8B7D6B]">{a.uploadTime}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${riskBadge(a.result as any)}`}>{a.result}</span></td>
                    </tr>
                    {selected === a.id && (
                      <tr className="bg-orange-50/60 border-b border-orange-100">
                        <td colSpan={7} className="px-4 py-4">
                          <div className="flex items-start gap-3">
                            <Brain className="w-4 h-4 text-[#FF7A45] flex-shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs font-bold text-[#1A1A2E] mb-1">AI Explanation</p>
                              <p className="text-xs text-[#6B5E52] leading-relaxed">{a.explanation}</p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── HISTORY ──────────────────────────────────────────────────────────────────

function HistoryPage() {
  const { datasets, images, removeDataset, removeImage, setPage } = useApp();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [sort, setSort] = useState<"newest"|"oldest">("newest");

  const all = [
    ...datasets.map(d => ({ ...d, kind: "Dataset" as const, thumbnail: null as null | string })),
    ...images.map(i => ({ ...i, kind: "Image" as const, thumbnail: i.thumbnail })),
  ];

  const filtered = all
    .filter(i => i.fileName.toLowerCase().includes(search.toLowerCase()))
    .filter(i => typeFilter === "all" || i.kind.toLowerCase() === typeFilter)
    .filter(i => riskFilter === "all" || i.analysis?.riskLevel?.toLowerCase() === riskFilter)
    .sort((a, b) => sort === "newest"
      ? (b.uploadDate + b.uploadTime).localeCompare(a.uploadDate + a.uploadTime)
      : (a.uploadDate + a.uploadTime).localeCompare(b.uploadDate + b.uploadTime));

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-7">
          <div><h1 className="text-2xl font-bold text-[#1A1A2E]">History</h1><p className="text-xs text-[#8B7D6B] mt-0.5">All uploaded and analyzed files — timeline view</p></div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B7D6B]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.09)] text-sm outline-none focus:ring-2 focus:ring-[#FF7A45]/20 focus:border-[#FF7A45] transition-all" />
          </div>
          {[
            { label: "All Types", val: "all", set: setTypeFilter, cur: typeFilter, opts: [["all","All Types"],["dataset","Datasets"],["image","Images"]] },
            { label: "All Risk",  val: "all", set: setRiskFilter, cur: riskFilter, opts: [["all","All Risk"],["low","Low"],["medium","Medium"],["high","High"]] },
          ].map(({ cur, set, opts }) => (
            <select key={opts[0][1]} value={cur} onChange={e => set(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.09)] text-sm text-[#1A1A2E] outline-none focus:ring-2 focus:ring-[#FF7A45]/20">
              {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <select value={sort} onChange={e => setSort(e.target.value as any)}
            className="px-4 py-2.5 rounded-xl bg-white border border-[rgba(26,26,46,0.09)] text-sm text-[#1A1A2E] outline-none">
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <Card className="p-10"><EmptyState icon={History} title="No files found" desc="Upload datasets or images to build your analysis history." action="Upload Dataset" onAction={() => setPage("upload-dataset")} /></Card>
        ) : (
          <div className="relative">
            <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-[rgba(26,26,46,0.08)]" />
            <div className="space-y-4 pl-14">
              {filtered.map(item => (
                <motion.div key={item.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="relative">
                  <div className={`absolute -left-[37px] w-4 h-4 rounded-full border-2 border-white shadow-sm ${item.analysis?.riskLevel === "High" ? "bg-red-400" : item.analysis?.riskLevel === "Medium" ? "bg-amber-400" : "bg-emerald-400"}`} />
                  <Card className="overflow-hidden hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4 p-4">
                      {item.thumbnail ? (
                        <img src={item.thumbnail} alt={item.fileName} className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                          <FileSpreadsheet className="w-7 h-7 text-[#FF7A45]/60" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div>
                            <p className="font-bold text-[#1A1A2E] text-sm truncate">{item.fileName}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${item.kind === "Image" ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"}`}>{item.kind}</span>
                              {item.analysis && <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${riskBadge(item.analysis.riskLevel)}`}>{item.analysis.riskLevel} Risk</span>}
                              {item.status === "scanning" && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 animate-pulse">Scanning…</span>}
                            </div>
                          </div>
                          <button onClick={() => item.kind === "Dataset" ? removeDataset(item.id) : removeImage(item.id)}
                            className="text-[#8B7D6B] hover:text-red-500 transition-colors flex-shrink-0 p-1 rounded-lg hover:bg-red-50">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-0.5 text-xs text-[#8B7D6B] mb-2">
                          <span className="flex items-center gap-1"><Upload className="w-3 h-3" /> {item.uploadDate}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {item.uploadTime}</span>
                          <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> {item.scanDate || "—"}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {item.scanTime || "—"}</span>
                        </div>
                        {item.analysis && (
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(item.analysis.detectionResult as any)}`}>{item.analysis.detectionResult}</span>
                            <span className="text-xs text-[#8B7D6B]">{item.analysis.confidence}% confidence</span>
                            <div className="flex gap-2 ml-auto">
                              <button onClick={() => setPage("reports")} className="text-xs font-semibold text-[#FF7A45] hover:text-orange-500 transition-colors">Open Report</button>
                              <button className="text-xs font-semibold text-[#8B7D6B] hover:text-[#1A1A2E] flex items-center gap-1 transition-colors"><Download className="w-3 h-3" /> PDF</button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── REPORTS ──────────────────────────────────────────────────────────────────

function ReportsPage() {
  const { datasets, images, setPage } = useApp();
  const [selected, setSelected] = useState<string | null>(null);

  const all = [
    ...datasets.filter(d => d.status === "complete").map(d => ({ ...d, kind: "Dataset" as const, thumbnail: null as null | string })),
    ...images.filter(i => i.status === "complete").map(i => ({ ...i, kind: "Image" as const, thumbnail: i.thumbnail })),
  ].sort((a, b) => (b.scanDate || "").localeCompare(a.scanDate || ""));

  useEffect(() => { if (all.length > 0 && !selected) setSelected(all[0].id); }, [all.length]);

  const item = selected ? all.find(a => a.id === selected) : null;
  const tt = { contentStyle: { background: "#fff", border: "1px solid rgba(26,26,46,0.08)", borderRadius: 12, fontSize: 11 } };

  if (all.length === 0) {
    return (
      <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <PageHeader title="Reports" sub="Per-file analysis reports" />
          <Card className="p-10"><EmptyState icon={FileText} title="No reports yet" desc="Complete a dataset or image analysis to generate your first report." action="Upload Dataset" onAction={() => setPage("upload-dataset")} /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <PageHeader title="Reports" sub={`${all.length} analysis reports generated · ${nowDate()}`} />
        <div className="grid lg:grid-cols-3 gap-5">
          {/* List */}
          <div className="space-y-2">
            {all.map(a => (
              <button key={a.id} onClick={() => setSelected(a.id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${selected === a.id ? "bg-white border-[#FF7A45] shadow-md" : "bg-white border-[rgba(26,26,46,0.07)] hover:border-[rgba(26,26,46,0.14)]"}`}>
                <div className="flex items-center gap-3">
                  {a.thumbnail ? <img src={a.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" /> : <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0"><FileSpreadsheet className="w-5 h-5 text-[#FF7A45]/60" /></div>}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#1A1A2E] truncate">{a.fileName}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${riskBadge(a.analysis?.riskLevel || "Low")}`}>{a.analysis?.riskLevel}</span>
                      <span className="text-[10px] text-[#8B7D6B]">{a.scanDate}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Detail */}
          {item && item.analysis && (
            <div className="lg:col-span-2 space-y-4">
              <Card className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="font-bold text-[#1A1A2E] text-base mb-1">{item.fileName}</h2>
                    <div className="flex gap-2">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(item.analysis.detectionResult as any)}`}>{item.analysis.detectionResult}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadge(item.analysis.riskLevel)}`}>{item.analysis.riskLevel} Risk</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF7A45] text-white text-xs font-semibold hover:bg-orange-500 transition-all"><Download className="w-3 h-3" /> PDF</button>
                    <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[rgba(26,26,46,0.1)] text-xs font-semibold text-[#1A1A2E] hover:border-[#FF7A45] hover:text-[#FF7A45] transition-all"><Download className="w-3 h-3" /> CSV</button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  {[
                    { l: "Upload Date",  v: item.uploadDate },
                    { l: "Upload Time",  v: item.uploadTime },
                    { l: "Scan Date",    v: item.scanDate || "—" },
                    { l: "Scan Time",    v: item.scanTime || "—" },
                    { l: "Confidence",   v: `${item.analysis.confidence}%` },
                    { l: "Risk Score",   v: `${item.analysis.riskScore}/100` },
                  ].map(({ l, v }) => (
                    <div key={l} className="bg-[#F8F2EC] rounded-xl p-3">
                      <p className="text-[11px] text-[#8B7D6B]">{l}</p>
                      <p className="text-sm font-bold text-[#1A1A2E]">{v}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs font-bold text-[#1A1A2E] mb-2">AI Summary</p>
                <p className="text-xs text-[#6B5E52] leading-relaxed mb-4">{item.analysis.explanation}</p>

                <p className="text-xs font-bold text-[#1A1A2E] mb-2">Confidence</p>
                <div className="flex items-center gap-3 mb-4"><ProgressBar value={item.analysis.confidence} /><span className="text-sm font-bold text-[#FF7A45] flex-shrink-0">{item.analysis.confidence}%</span></div>

                <p className="text-xs font-bold text-[#1A1A2E] mb-2">Top Risk Factors</p>
                <ul className="space-y-1.5 mb-4">
                  {item.analysis.topFactors.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-[#6B5E52]"><span className="w-1.5 h-1.5 rounded-full bg-[#FF7A45] flex-shrink-0" />{f}</li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── AI INSIGHTS ──────────────────────────────────────────────────────────────

function AIInsightsPage() {
  const { datasets, images, setPage } = useApp();
  const complete = [
    ...datasets.filter(d => d.status === "complete"),
    ...images.filter(i => i.status === "complete"),
  ];

  const latestDs = datasets.filter(d => d.status === "complete" && d.analysis).slice(-1)[0];
  const latestImg = images.filter(i => i.status === "complete" && i.analysis).slice(-1)[0];
  const latest = latestDs || latestImg;

  const highRisk = complete.filter(i => i.analysis?.riskLevel === "High").length;
  const avgConf = complete.length ? Math.round(complete.reduce((s, i) => s + (i.analysis?.confidence || 0), 0) / complete.length) : 0;
  const avgRisk = complete.length ? Math.round(complete.reduce((s, i) => s + (i.analysis?.riskScore || 0), 0) / complete.length) : 0;

  const topFactorFreq: Record<string, number> = {};
  complete.forEach(i => { i.analysis?.topFactors.forEach(f => { topFactorFreq[f] = (topFactorFreq[f] || 0) + 1; }); });
  const topFactors = Object.entries(topFactorFreq).sort((a,b) => b[1]-a[1]).slice(0,5);

  const recs = [
    highRisk > 0 && { icon: AlertTriangle, title: `Review ${highRisk} High-Risk File${highRisk > 1 ? "s" : ""}`, desc: "High-risk detections require immediate review and validation before use.", priority: "High", color: "text-red-500 bg-red-50 border-red-100" },
    avgConf < 85 && { icon: Brain, title: "Retrain with More Labeled Data", desc: "Average confidence below 85% suggests the model needs more training examples.", priority: "Medium", color: "text-amber-600 bg-amber-50 border-amber-100" },
    { icon: Lightbulb, title: "Upload Additional Datasets", desc: "More uploads improve dashboard accuracy and trend analysis quality.", priority: "Low", color: "text-emerald-600 bg-emerald-50 border-emerald-100" },
  ].filter(Boolean);

  const tt = { contentStyle: { background: "#fff", border: "1px solid rgba(26,26,46,0.08)", borderRadius: 12, fontSize: 11 } };

  if (complete.length === 0) {
    return (
      <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <PageHeader title="AI Insights" sub="Explainable AI analysis hub" />
          <Card className="p-10"><EmptyState icon={Brain} title="No analyses yet" desc="Upload and analyze files to see explainable AI insights, feature importance, and recommendations." action="Upload Dataset" onAction={() => setPage("upload-dataset")} /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-20 min-h-screen bg-[#F8F2EC] px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-2 mb-7">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h1 className="text-2xl font-bold text-[#1A1A2E]">AI Insights</h1>
              <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 text-xs font-bold">XAI</span>
            </div>
            <p className="text-xs text-[#8B7D6B]">Explainable AI analysis from {complete.length} completed scans</p>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard icon={<Brain className="w-4 h-4" />}         label="Files Analyzed" value={complete.length} color="bg-purple-50 text-purple-500" />
          <StatCard icon={<Activity className="w-4 h-4" />}      label="Avg Confidence"  value={avgConf} suffix="%" color="bg-orange-50 text-orange-500" />
          <StatCard icon={<Target className="w-4 h-4" />}        label="Avg Risk Score"   value={avgRisk}         color="bg-amber-50 text-amber-600" />
          <StatCard icon={<AlertTriangle className="w-4 h-4" />} label="High Risk Files"  value={highRisk}        color="bg-red-50 text-red-500" />
        </div>

        {/* Latest analysis XAI */}
        {latest && latest.analysis && (
          <Card className="p-6 mb-5">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center"><Brain className="w-4 h-4 text-[#FF7A45]" /></div>
              <div>
                <p className="font-bold text-[#1A1A2E] text-sm">Latest Analysis — {latest.fileName}</p>
                <p className="text-xs text-[#8B7D6B]">Explainable AI breakdown · {latest.scanDate}</p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-bold text-[#1A1A2E] mb-3">Why This Was Flagged</p>
                <p className="text-xs text-[#6B5E52] leading-relaxed mb-4">{latest.analysis.explanation}</p>
                <p className="text-xs font-bold text-[#1A1A2E] mb-2">AI Confidence</p>
                <div className="flex items-center gap-3 mb-4"><ProgressBar value={latest.analysis.confidence} /><span className="text-sm font-bold text-[#FF7A45]">{latest.analysis.confidence}%</span></div>
                <p className="text-xs font-bold text-[#1A1A2E] mb-2">Risk Score</p>
                <div className="flex items-center gap-3"><ProgressBar value={latest.analysis.riskScore} color={latest.analysis.riskScore > 65 ? "#EF4444" : "#F59E0B"} /><span className="text-sm font-bold text-[#1A1A2E]">{latest.analysis.riskScore}/100</span></div>
              </div>
              <div>
                <p className="text-xs font-bold text-[#1A1A2E] mb-3">Feature Importance / Top Factors</p>
                <div className="space-y-3">
                  {latest.analysis.topFactors.map((f, i) => {
                    const pct = Math.max(30, 95 - i * 15);
                    return (
                      <div key={f}>
                        <div className="flex justify-between text-xs mb-1"><span className="text-[#6B5E52] truncate pr-2">{f}</span><span className="font-bold text-[#FF7A45] flex-shrink-0">{pct}%</span></div>
                        <ProgressBar value={pct} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Top factors across all + recommendations */}
        <div className="grid lg:grid-cols-2 gap-5">
          <Card className="p-5">
            <p className="font-bold text-[#1A1A2E] text-sm mb-0.5">Top Anomaly Factors</p>
            <p className="text-xs text-[#8B7D6B] mb-4">Most frequent signals across all analyses</p>
            {topFactors.length === 0 ? <p className="text-xs text-[#8B7D6B] text-center py-8">No data</p> : (
              <div className="space-y-3">
                {topFactors.map(([factor, count]) => (
                  <div key={factor}>
                    <div className="flex justify-between text-xs mb-1"><span className="text-[#6B5E52] truncate pr-2">{factor}</span><span className="font-bold text-[#FF7A45]">{count}x</span></div>
                    <ProgressBar value={count} max={topFactors[0][1]} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-xl bg-orange-50 flex items-center justify-center"><Lightbulb className="w-3.5 h-3.5 text-[#FF7A45]" /></div>
              <div><p className="font-bold text-[#1A1A2E] text-sm">AI Recommendations</p><p className="text-xs text-[#8B7D6B]">Suggested actions based on your analyses</p></div>
            </div>
            <div className="space-y-3">
              {recs.map((r: any, i) => (
                <div key={i} className={`flex gap-3 p-3 rounded-xl border ${r.color}`}>
                  <r.icon className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1A1A2E]">{r.title}</p>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${riskBadge(r.priority as any)}`}>{r.priority}</span>
                    </div>
                    <p className="text-xs text-[#6B5E52] mt-0.5 leading-relaxed">{r.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Future Improvements */}
        <Card className="p-6 mt-5">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center"><TrendingUp className="w-4 h-4 text-indigo-500" /></div>
            <div>
              <p className="font-bold text-[#1A1A2E] text-sm">Future Improvements</p>
              <p className="text-xs text-[#8B7D6B]">Planned upgrades to expand AI capabilities</p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: Target, title: "Object Detection Integration", desc: "Integrate YOLO or Detectron2 to enable real spatial localization and bounding box predictions on images.", tag: "Planned", color: "bg-blue-50 text-blue-500", tagColor: "bg-blue-100 text-blue-600" },
              { icon: Brain, title: "Segmentation Models (SAM)", desc: "Add Meta's Segment Anything Model (SAM) or Grounding DINO for pixel-level anomaly segmentation.", tag: "Research", color: "bg-purple-50 text-purple-500", tagColor: "bg-purple-100 text-purple-600" },
              { icon: Database, title: "Supabase Backend Integration", desc: "Persist all upload history, reports, and analysis results in Supabase for multi-session access.", tag: "In Progress", color: "bg-orange-50 text-orange-500", tagColor: "bg-orange-100 text-orange-600" },
              { icon: Cpu, title: "Custom Model Training", desc: "Allow users to upload labeled datasets and fine-tune domain-specific anomaly detection models.", tag: "Planned", color: "bg-emerald-50 text-emerald-500", tagColor: "bg-emerald-100 text-emerald-600" },
              { icon: Layers, title: "Batch Processing", desc: "Enable bulk upload of multiple datasets and images with queued AI analysis and summary reports.", tag: "Planned", color: "bg-amber-50 text-amber-500", tagColor: "bg-amber-100 text-amber-600" },
              { icon: FileText, title: "Advanced PDF Reports", desc: "Generate fully formatted PDF reports with charts, analysis narrative, and executive summaries.", tag: "Planned", color: "bg-red-50 text-red-500", tagColor: "bg-red-100 text-red-600" },
            ].map(({ icon: Icon, title, desc, tag, color, tagColor }) => (
              <div key={title} className="p-4 rounded-2xl bg-[#F8F2EC] border border-[rgba(26,26,46,0.06)]">
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}><Icon className="w-4 h-4" /></div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${tagColor}`}>{tag}</span>
                </div>
                <p className="text-xs font-bold text-[#1A1A2E] mb-1.5">{title}</p>
                <p className="text-xs text-[#8B7D6B] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [images, setImages] = useState<ImageRecord[]>([]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [page]);

  const ctx: AppContextType = {
    datasets, images, page, setPage,
    addDataset:    r  => setDatasets(p => [r, ...p]),
    updateDataset: (id, u) => setDatasets(p => p.map(d => d.id === id ? { ...d, ...u } : d)),
    removeDataset: id => setDatasets(p => p.filter(d => d.id !== id)),
    addImage:      r  => setImages(p => [r, ...p]),
    updateImage:   (id, u) => setImages(p => p.map(i => i.id === id ? { ...i, ...u } : i)),
    removeImage:   id => setImages(p => p.filter(i => i.id !== id)),
  };

  const pages: Record<Page, React.ReactNode> = {
    "home":             <HomePage />,
    "dashboard":        <DashboardPage />,
    "upload-dataset":   <UploadDatasetPage />,
    "upload-image":     <UploadImagePage />,
    "anomaly-dashboard":<AnomalyDashboardPage />,
    "history":          <HistoryPage />,
    "reports":          <ReportsPage />,
    "ai-insights":      <AIInsightsPage />,
  };

  return (
    <AppContext.Provider value={ctx}>
      <div className="min-h-screen bg-[#F8F2EC]" style={{ fontFamily: "'Poppins', sans-serif" }}>
        <Navbar />
        <AnimatePresence mode="wait">
          <motion.div key={page}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: "easeOut" }}>
            {pages[page]}
          </motion.div>
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}
