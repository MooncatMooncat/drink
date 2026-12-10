// @ts-nocheck
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Droplet,
  Users,
  BarChart3,
  Settings,
  Plus,
  Minus,
  CheckCircle2,
  Circle,
  RefreshCw,
  Download,
  Copy,
  Check,
  Calendar,
  Cloud,
  CloudOff,
  Loader2,
  CupSoda,
  Smile,
  Trophy,
  Trash2,
  Save,
  Link2,
  Award,
  TrendingUp,
  UserPlus,
} from "lucide-react";

// ============================================================================
// Google Apps Script 網頁應用程式網址設定
// 若留空則自動啟用「本地試用模式」(localStorage)，也可於 App 內的「設定」分頁填入
// ============================================================================
const DEFAULT_GAS_URL = ""; // 貼上你的 Google Apps Script 網頁應用程式網址

// ============================================================================
// 常數與預設資料
// ============================================================================
const STORAGE_KEYS = {
  GAS_URL: "water_app_gas_url_v1",
  MEMBERS: "water_app_members_v1",
  LOGS: "water_app_logs_v1",
  SELECTED_MEMBER: "water_app_selected_member_v1",
};

const DEFAULT_MEMBERS = [{ id: "m-1", name: "小明", weight: 60, target: 1800 }];

const QUICK_ADD_OPTIONS = [
  { cc: 100, label: "一口水", emoji: "💧" },
  { cc: 250, label: "馬克杯", emoji: "☕" },
  { cc: 600, label: "超商瓶裝", emoji: "🧴" },
  { cc: 1000, label: "大水壺", emoji: "🫗" },
];

const HABIT_OPTIONS = [
  "起床後一杯水",
  "三餐飯前喝水",
  "每節下課喝水",
  "運動後補水",
];

const FEELING_OPTIONS = [
  "精神變好",
  "排便順暢",
  "皮膚保水",
  "一直跑廁所",
  "容易忘記",
];

// 取得本地 YYYY-MM-DD 日期字串
function getLocalDateStr(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPastDateStr(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getLocalDateStr(d);
}

function safeLoadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

// ============================================================================
// 主應用程式元件
// ============================================================================
export default function App() {
  // --- 連線與同步狀態 ---
  const [gasUrl, setGasUrl] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
    return saved !== null ? saved : DEFAULT_GAS_URL;
  });
  const [gasUrlInput, setGasUrlInput] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
    return saved !== null ? saved : DEFAULT_GAS_URL;
  });
  const [syncStatus, setSyncStatus] = useState("idle"); // 'idle' | 'syncing' | 'connected' | 'error'
  const [connectionMsg, setConnectionMsg] = useState("");

  // --- 核心資料狀態 ---
  const [members, setMembers] = useState(() => {
    const saved = safeLoadJSON(STORAGE_KEYS.MEMBERS, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_MEMBERS;
  });
  const [logs, setLogs] = useState(() => {
    const saved = safeLoadJSON(STORAGE_KEYS.LOGS, []);
    return Array.isArray(saved) ? saved : [];
  });

  // --- 導覽與打卡狀態 ---
  const [activeTab, setActiveTab] = useState("checkin"); // 'checkin' | 'feed' | 'stats' | 'settings'
  const [selectedMemberId, setSelectedMemberId] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.SELECTED_MEMBER) || "";
  });
  const [selectedDate, setSelectedDate] = useState(getLocalDateStr());

  // --- 打卡表單暫存 ---
  const [draftAmount, setDraftAmount] = useState(0);
  const [draftSugarFree, setDraftSugarFree] = useState(true);
  const [draftHabits, setDraftHabits] = useState([]);
  const [draftFeelings, setDraftFeelings] = useState([]);
  const [draftNote, setDraftNote] = useState("");
  const [isSavingLog, setIsSavingLog] = useState(false);

  // --- 統計與設定狀態 ---
  const [statsRange, setStatsRange] = useState("7"); // '7' | '14' | 'all'
  const [newName, setNewName] = useState("");
  const [newWeight, setNewWeight] = useState("60");
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // --- Toast 提示 ---
  const [toast, setToast] = useState(null);
  const showToast = useCallback((text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.text === text ? null : prev));
    }, 2800);
  }, []);

  // 確保選中的組員存在
  const currentMember = useMemo(() => {
    if (members.length === 0) return null;
    const found = members.find((m) => m.id === selectedMemberId);
    return found || members[0];
  }, [members, selectedMemberId]);

  useEffect(() => {
    if (currentMember && currentMember.id !== selectedMemberId) {
      setSelectedMemberId(currentMember.id);
      localStorage.setItem(STORAGE_KEYS.SELECTED_MEMBER, currentMember.id);
    }
  }, [currentMember, selectedMemberId]);

  // 本地持久化
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    } catch {}
  }, [members]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
    } catch {}
  }, [logs]);

  // 切換組員或日期時，載入對應的紀錄到打卡表單
  useEffect(() => {
    if (!currentMember) return;
    const existing = logs.find(
      (l) => l.date === selectedDate && l.memberId === currentMember.id
    );
    if (existing) {
      setDraftAmount(Number(existing.amount) || 0);
      setDraftSugarFree(
        existing.sugarFree !== undefined ? Boolean(existing.sugarFree) : true
      );
      setDraftHabits(Array.isArray(existing.habits) ? existing.habits : []);
      setDraftFeelings(
        Array.isArray(existing.feelings) ? existing.feelings : []
      );
      setDraftNote(existing.note || "");
    } else {
      setDraftAmount(0);
      setDraftSugarFree(true);
      setDraftHabits([]);
      setDraftFeelings([]);
      setDraftNote("");
    }
  }, [currentMember, selectedDate, logs]);

  // ==========================================================================
  // Google Apps Script 同步函式 (GET / POST)
  // ==========================================================================
  const fetchFromSheet = useCallback(
    async (targetUrl = gasUrl, silent = false) => {
      const url = (targetUrl || "").trim();
      if (!url) {
        setSyncStatus("idle");
        return false;
      }
      setSyncStatus("syncing");
      try {
        const res = await fetch(url, { method: "GET" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json && json.status === "ok") {
          if (Array.isArray(json.members) && json.members.length > 0) {
            setMembers(
              json.members.map((m) => ({
                id: String(m.id),
                name: String(m.name),
                weight: Number(m.weight) || 60,
                target:
                  Number(m.target) || Math.round((Number(m.weight) || 60) * 30),
              }))
            );
          }
          if (Array.isArray(json.logs)) {
            setLogs(json.logs);
          }
          setSyncStatus("connected");
          setConnectionMsg("已成功連線並同步最新試算表資料！");
          if (!silent) showToast("☁️ 已從 Google 試算表更新最新紀錄");
          return true;
        } else {
          throw new Error("回傳格式不符");
        }
      } catch (err) {
        console.error("GAS GET error:", err);
        setSyncStatus("error");
        setConnectionMsg(
          "連線失敗，請確認網址正確且已部署為「所有人」可存取。"
        );
        if (!silent) showToast("試算表連線失敗，已先使用本地資料", "error");
        return false;
      }
    },
    [gasUrl, showToast]
  );

  // 啟動時若已設定網址則自動拉取
  useEffect(() => {
    if (gasUrl && gasUrl.trim()) {
      fetchFromSheet(gasUrl, true);
    }
  }, [gasUrl, fetchFromSheet]);

  // 儲存並同步今日打卡紀錄
  const handleSaveLog = async () => {
    if (!currentMember) {
      showToast("請先在設定頁新增組員", "error");
      return;
    }
    setIsSavingLog(true);
    const target =
      Number(currentMember.target) || Math.round(currentMember.weight * 30);
    const record = {
      date: selectedDate,
      memberId: currentMember.id,
      memberName: currentMember.name,
      amount: Number(draftAmount) || 0,
      target,
      achieved: (Number(draftAmount) || 0) >= target,
      sugarFree: Boolean(draftSugarFree),
      habits: draftHabits,
      feelings: draftFeelings,
      note: draftNote.trim(),
      updatedAt: new Date().toISOString(),
    };

    // 先更新本地狀態確保即時回饋
    setLogs((prev) => {
      const idx = prev.findIndex(
        (l) => l.date === record.date && l.memberId === record.memberId
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = record;
        return next;
      }
      return [...prev, record];
    });

    const url = (gasUrl || "").trim();
    if (!url) {
      setIsSavingLog(false);
      showToast("💾 已儲存至本機（本地試用模式）");
      return;
    }

    setSyncStatus("syncing");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "upsertLog",
          data: {
            date: record.date,
            memberId: record.memberId,
            memberName: record.memberName,
            amount: record.amount,
            target: record.target,
            achieved: record.achieved,
            sugarFree: record.sugarFree,
            habits: record.habits,
            feelings: record.feelings,
            note: record.note,
          },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSyncStatus("connected");
      showToast("☁️ 打卡紀錄已成功同步到 Google 試算表！");
    } catch (err) {
      console.error("GAS POST upsertLog error:", err);
      setSyncStatus("error");
      showToast("已儲存於本機，但上傳試算表失敗", "error");
    } finally {
      setIsSavingLog(false);
    }
  };

  // 同步組員名單至 Google 試算表
  const syncMembersToSheet = async (nextMembers) => {
    const url = (gasUrl || "").trim();
    if (!url) return;
    setSyncStatus("syncing");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "saveMembers",
          data: nextMembers,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSyncStatus("connected");
    } catch (err) {
      console.error("GAS POST saveMembers error:", err);
      setSyncStatus("error");
      showToast("名單已更新於本機，但同步試算表失敗", "error");
    }
  };

  // ==========================================================================
  // 打卡互動處理
  // ==========================================================================
  const handleSelectMember = (id) => {
    setSelectedMemberId(id);
    localStorage.setItem(STORAGE_KEYS.SELECTED_MEMBER, id);
  };

  const handleAdjustWater = (delta) => {
    setDraftAmount((prev) => Math.max(0, (Number(prev) || 0) + delta));
  };

  const toggleHabit = (habit) => {
    setDraftHabits((prev) =>
      prev.includes(habit) ? prev.filter((h) => h !== habit) : [...prev, habit]
    );
  };

  const toggleFeeling = (feeling) => {
    setDraftFeelings((prev) =>
      prev.includes(feeling)
        ? prev.filter((f) => f !== feeling)
        : [...prev, feeling]
    );
  };

  // ==========================================================================
  // 設定頁操作：網址連線、新增與刪除組員
  // ==========================================================================
  const handleSaveGasUrl = async (e) => {
    e.preventDefault();
    const cleaned = gasUrlInput.trim();
    setGasUrl(cleaned);
    localStorage.setItem(STORAGE_KEYS.GAS_URL, cleaned);
    if (!cleaned) {
      setSyncStatus("idle");
      setConnectionMsg("已切換回本地試用模式。");
      showToast("已切換為本地試用模式");
      return;
    }
    setConnectionMsg("正在測試連線...");
    await fetchFromSheet(cleaned, false);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const w = Number(newWeight);
    if (!trimmed || !w || w < 25 || w > 200) {
      showToast("請輸入正確的姓名與體重 (25–200 kg)", "error");
      return;
    }
    const newMember = {
      id: `m-${Date.now()}`,
      name: trimmed,
      weight: w,
      target: Math.round(w * 30),
    };
    const nextMembers = [...members, newMember];
    setMembers(nextMembers);
    setNewName("");
    setNewWeight("60");
    showToast(`✅ 已新增組員：${trimmed} (目標 ${newMember.target} c.c.)`);
    await syncMembersToSheet(nextMembers);
  };

  const handleDeleteMember = async (id) => {
    if (members.length <= 1) {
      showToast("至少需要保留 1 位組員喔！", "error");
      setDeleteConfirmId(null);
      return;
    }
    const nextMembers = members.filter((m) => m.id !== id);
    setMembers(nextMembers);
    setDeleteConfirmId(null);
    showToast("🗑️ 已移除組員");
    await syncMembersToSheet(nextMembers);
  };

  // ==========================================================================
  // 計算衍生資料：今日進度、小組動態、簡報統計
  // ==========================================================================
  const todayStr = getLocalDateStr();
  const dailyTarget = currentMember
    ? Number(currentMember.target) || currentMember.weight * 30
    : 1800;
  const progressPct = Math.min(
    100,
    Math.round((draftAmount / dailyTarget) * 100)
  );
  const isAchieved = draftAmount >= dailyTarget;

  // 小組動態：今日進度排序
  const todayTeamList = useMemo(() => {
    return members
      .map((m) => {
        const log = logs.find(
          (l) => l.date === todayStr && l.memberId === m.id
        );
        const target = Number(m.target) || Math.round(m.weight * 30);
        const amount = log ? Number(log.amount) || 0 : 0;
        const pct = Math.min(100, Math.round((amount / target) * 100));
        return {
          member: m,
          log,
          target,
          amount,
          pct,
          achieved: amount >= target,
        };
      })
      .sort((a, b) => b.pct - a.pct || b.amount - a.amount);
  }, [members, logs, todayStr]);

  // 小組動態：近期有紀錄或心得的動態
  const recentLogs = useMemo(() => {
    return [...logs]
      .filter((l) => (Number(l.amount) || 0) > 0 || (l.note && l.note.trim()))
      .sort((a, b) => {
        const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        if (tB !== tA) return tB - tA;
        return String(b.date).localeCompare(String(a.date));
      })
      .slice(0, 12);
  }, [logs]);

  // 簡報數據統計
  const stats = useMemo(() => {
    let dates = [];
    if (statsRange === "7" || statsRange === "14") {
      const n = Number(statsRange);
      for (let i = n - 1; i >= 0; i--) {
        dates.push(getPastDateStr(i));
      }
    } else {
      const unique = Array.from(new Set(logs.map((l) => l.date))).sort();
      dates = unique.length > 0 ? unique : [todayStr];
    }

    const dailyBars = dates.map((d) => {
      let sum = 0;
      let targetSum = 0;
      members.forEach((m) => {
        const l = logs.find((x) => x.date === d && x.memberId === m.id);
        sum += l ? Number(l.amount) || 0 : 0;
        targetSum += Number(m.target) || Math.round(m.weight * 30);
      });
      const avg = members.length ? Math.round(sum / members.length) : 0;
      const avgTarget = members.length
        ? Math.round(targetSum / members.length)
        : 1800;
      return {
        date: d,
        label: d.slice(5).replace("-", "/"),
        avg,
        avgTarget,
        met: avg >= avgTarget,
      };
    });

    const maxBarVal = Math.max(
      2000,
      ...dailyBars.map((b) => Math.max(b.avg, b.avgTarget))
    );

    let totalSugarFreeDays = 0;
    const memberRanking = members
      .map((m) => {
        const target = Number(m.target) || Math.round(m.weight * 30);
        let sum = 0;
        let metDays = 0;
        let sfDays = 0;
        dates.forEach((d) => {
          const l = logs.find((x) => x.date === d && x.memberId === m.id);
          if (l && (Number(l.amount) || 0) > 0) {
            sum += Number(l.amount) || 0;
            if ((Number(l.amount) || 0) >= target) metDays += 1;
            if (l.sugarFree) sfDays += 1;
          }
        });
        totalSugarFreeDays += sfDays;
        const avg = dates.length ? Math.round(sum / dates.length) : 0;
        const rate = dates.length
          ? Math.round((metDays / dates.length) * 100)
          : 0;
        return {
          ...m,
          target,
          avg,
          metDays,
          totalDays: dates.length,
          rate,
          sfDays,
        };
      })
      .sort((a, b) => b.rate - a.rate || b.avg - a.avg);

    const overallAvg = memberRanking.length
      ? Math.round(
          memberRanking.reduce((acc, m) => acc + m.avg, 0) /
            memberRanking.length
        )
      : 0;
    const overallRate = memberRanking.length
      ? Math.round(
          memberRanking.reduce((acc, m) => acc + m.rate, 0) /
            memberRanking.length
        )
      : 0;

    return {
      dates,
      dailyBars,
      maxBarVal,
      memberRanking,
      overallAvg,
      overallRate,
      totalSugarFreeDays,
    };
  }, [members, logs, statsRange, todayStr]);

  // 匯出 CSV (含 UTF-8 BOM，Excel 開啟中文不亂碼)
  const handleExportCSV = () => {
    const header = [
      "日期",
      "組員姓名",
      "體重(kg)",
      "SMART目標(c.c.)",
      "實際喝水量(c.c.)",
      "是否達標",
      "今日無含糖飲料",
      "習慣綁定",
      "身體感受",
      "每日心得",
    ];
    const rows = [header.join(",")];
    const sorted = [...logs].sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    );
    sorted.forEach((l) => {
      const m = members.find((x) => x.id === l.memberId);
      const weight = m ? m.weight : "";
      const target = l.target || (m ? m.target : 1800);
      const habits = Array.isArray(l.habits) ? l.habits.join("、") : "";
      const feelings = Array.isArray(l.feelings) ? l.feelings.join("、") : "";
      const note = String(l.note || "")
        .replace(/,/g, "，")
        .replace(/\n/g, " ");
      rows.push(
        [
          l.date,
          `"${l.memberName || (m ? m.name : "")}"`,
          weight,
          target,
          l.amount || 0,
          l.achieved ? "是" : "否",
          l.sugarFree ? "是" : "否",
          `"${habits}"`,
          `"${feelings}"`,
          `"${note}"`,
        ].join(",")
      );
    });
    const csv = "\uFEFF" + rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `多喝水健康計畫紀錄_${todayStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("📊 已匯出 CSV 紀錄表！");
  };

  // 複製簡報統計摘要
  const handleCopySummary = () => {
    const rangeLabel =
      statsRange === "all" ? "全部執行期間" : `近 ${statsRange} 天`;
    const text = [
      `【多喝水健康計畫 — 小組簡報統計摘要】`,
      `• 統計區間：${rangeLabel} (${stats.dates[0]} ～ ${
        stats.dates[stats.dates.length - 1]
      })`,
      `• 全組平均每日飲水量：${stats.overallAvg} c.c.`,
      `• 全組整體目標達標率：${stats.overallRate}%`,
      `• 全組累計無含糖飲料天數：${stats.totalSugarFreeDays} 天`,
      ``,
      `【組員達標率排行】`,
      ...stats.memberRanking.map(
        (m, i) =>
          `${i + 1}. ${m.name}（目標 ${m.target} c.c.）：日均 ${
            m.avg
          } c.c.｜達標 ${m.metDays}/${m.totalDays} 天 (${m.rate}%)`
      ),
    ].join("\n");

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedSummary(true);
    showToast("📋 已複製簡報統計摘要！");
    setTimeout(() => setCopiedSummary(false), 2400);
  };

  // 狀態徽章顯示文字
  const renderStatusBadge = () => {
    if (syncStatus === "syncing") {
      return (
        <span className="status-badge status-syncing">
          <Loader2 size={12} className="spin" /> 同步中...
        </span>
      );
    }
    if (gasUrl && gasUrl.trim() && syncStatus === "connected") {
      return (
        <span className="status-badge status-connected">
          <Cloud size={12} /> 已連線試算表
        </span>
      );
    }
    if (gasUrl && gasUrl.trim() && syncStatus === "error") {
      return (
        <span className="status-badge status-error">
          <CloudOff size={12} /> 連線異常
        </span>
      );
    }
    return (
      <span className="status-badge status-local">
        <CloudOff size={12} /> 本地試用模式
      </span>
    );
  };

  return (
    <div className="water-app-root">
      {/* 100% 獨立內嵌樣式表（不依賴 Tailwind，貼入 CodeSandbox 立即擁有完整質感介面） */}
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Microsoft JhengHei", sans-serif;
          background: #e0f2fe;
          color: #1e293b;
          -webkit-font-smoothing: antialiased;
        }
        .water-app-root {
          min-height: 100vh;
          background: linear-gradient(180deg, #e0f2fe 0%, #f0f9ff 35%, #f8fafc 100%);
          display: flex;
          justify-content: center;
        }
        .app-shell {
          width: 100%;
          max-width: 480px;
          min-height: 100vh;
          background: #f8fafc;
          box-shadow: 0 0 40px rgba(14, 165, 233, 0.12);
          position: relative;
          padding-bottom: 88px;
        }
        .top-bar {
          position: sticky;
          top: 0;
          z-index: 30;
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(10px);
          border-bottom: 1px solid #e0f2fe;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .brand-icon {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          background: linear-gradient(135deg, #0ea5e9, #06b6d4);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(14, 165, 233, 0.25);
        }
        .brand-title {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.2;
        }
        .status-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          margin-top: 3px;
        }
        .status-connected { background: #dcfce7; color: #15803d; }
        .status-syncing { background: #e0f2fe; color: #0369a1; }
        .status-local { background: #f1f5f9; color: #475569; }
        .status-error { background: #fee2e2; color: #b91c1c; }

        .icon-btn {
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #0284c7;
          width: 36px;
          height: 36px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .icon-btn:active { transform: scale(0.94); }
        .icon-btn:hover { background: #f0f9ff; border-color: #bae6fd; }

        .content {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .card {
          background: #ffffff;
          border-radius: 20px;
          padding: 18px;
          border: 1px solid #e0f2fe;
          box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
        }
        .card-title {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }
        .row-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        .input-group label {
          display: block;
          font-size: 12px;
          font-weight: 700;
          color: #64748b;
          margin-bottom: 6px;
        }
        .input-control {
          width: 100%;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          font-size: 14px;
          font-weight: 600;
          color: #0f172a;
          outline: none;
          transition: border-color 0.15s;
        }
        .input-control:focus {
          border-color: #0ea5e9;
          background: #fff;
        }

        /* 水瓶視覺化進度 */
        .bottle-wrap {
          display: flex;
          align-items: center;
          gap: 20px;
          margin: 12px 0 18px;
        }
        .bottle {
          position: relative;
          width: 104px;
          height: 154px;
          border-radius: 26px;
          border: 4px solid #bae6fd;
          background: #f0f9ff;
          overflow: hidden;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .bottle-fill {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          transition: height 0.55s cubic-bezier(0.22, 1, 0.36, 1);
          background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
        }
        .bottle-fill.achieved {
          background: linear-gradient(180deg, #34d399 0%, #059669 100%);
        }
        .bottle-pct {
          position: relative;
          z-index: 2;
          background: rgba(255, 255, 255, 0.88);
          padding: 4px 10px;
          border-radius: 12px;
          font-size: 18px;
          font-weight: 900;
          color: #0f172a;
        }
        .bottle-info { flex: 1; }
        .cc-big {
          font-size: 30px;
          font-weight: 900;
          color: #0284c7;
          line-height: 1.1;
        }
        .cc-unit { font-size: 14px; font-weight: 700; color: #64748b; margin-left: 4px; }
        .target-text { font-size: 13px; color: #64748b; margin-top: 6px; font-weight: 600; }
        .achieved-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-top: 8px;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 800;
          background: #dcfce7;
          color: #15803d;
        }
        .undo-btn {
          margin-top: 10px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 6px 12px;
          border-radius: 10px;
          border: none;
          background: #fff1f2;
          color: #e11d48;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .undo-btn:disabled { opacity: 0.4; cursor: not-allowed; }

        /* 快速加水按鈕 */
        .quick-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        .quick-btn {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 14px;
          border-radius: 16px;
          border: 1px solid #bae6fd;
          background: #f0f9ff;
          color: #0f172a;
          cursor: pointer;
          transition: all 0.15s;
        }
        .quick-btn:hover { background: #e0f2fe; }
        .quick-btn:active { transform: scale(0.96); }
        .quick-left { display: flex; align-items: center; gap: 8px; text-align: left; }
        .quick-emoji { font-size: 20px; }
        .quick-label { font-size: 13px; font-weight: 800; }
        .quick-cc { font-size: 12px; font-weight: 700; color: #0284c7; }

        /* 習慣綁定 */
        .habit-list { display: flex; flex-direction: column; gap: 8px; }
        .habit-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px 14px;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          font-size: 14px;
          font-weight: 700;
          color: #334155;
          cursor: pointer;
          text-align: left;
          transition: all 0.15s;
        }
        .habit-item.checked {
          background: #f0f9ff;
          border-color: #38bdf8;
          color: #0369a1;
        }

        /* 無含糖飲料開關 */
        .sugar-toggle {
          margin-top: 12px;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px;
          border-radius: 16px;
          border: 1px solid #bbf7d0;
          background: #f0fdf4;
          color: #166534;
          cursor: pointer;
        }
        .sugar-toggle.off {
          border-color: #fde68a;
          background: #fffbeb;
          color: #92400e;
        }
        .switch-track {
          width: 44px;
          height: 24px;
          border-radius: 999px;
          background: #22c55e;
          padding: 2px;
          display: flex;
          align-items: center;
          transition: background 0.2s;
        }
        .switch-track.off { background: #f59e0b; }
        .switch-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #fff;
          transform: translateX(20px);
          transition: transform 0.2s;
        }
        .switch-track.off .switch-thumb { transform: translateX(0); }

        /* 身體感受標籤 */
        .tag-wrap { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
        .tag-btn {
          padding: 7px 13px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #475569;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .tag-btn.active {
          background: #0ea5e9;
          border-color: #0ea5e9;
          color: #fff;
        }

        .note-area {
          width: 100%;
          padding: 12px;
          border-radius: 14px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          font-size: 14px;
          font-family: inherit;
          resize: none;
          outline: none;
          margin-bottom: 12px;
        }
        .note-area:focus { border-color: #0ea5e9; background: #fff; }

        .primary-btn {
          width: 100%;
          padding: 14px;
          border-radius: 16px;
          border: none;
          background: linear-gradient(135deg, #0ea5e9, #06b6d4);
          color: #fff;
          font-size: 15px;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(14, 165, 233, 0.28);
          transition: transform 0.15s;
        }
        .primary-btn:active { transform: scale(0.98); }
        .primary-btn:disabled { opacity: 0.65; cursor: not-allowed; }

        .secondary-btn {
          padding: 10px 14px;
          border-radius: 12px;
          border: 1px solid #bae6fd;
          background: #f0f9ff;
          color: #0369a1;
          font-size: 13px;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          cursor: pointer;
        }

        /* 進度條 */
        .bar-bg {
          width: 100%;
          height: 10px;
          border-radius: 999px;
          background: #e2e8f0;
          overflow: hidden;
          margin-top: 6px;
        }
        .bar-fill {
          height: 100%;
          border-radius: 999px;
          background: #0ea5e9;
          transition: width 0.4s ease;
        }
        .bar-fill.achieved { background: #10b981; }

        /* 簡報統計圖表 (純 CSS/SVG) */
        .kpi-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }
        .kpi-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 12px 8px;
          text-align: center;
        }
        .kpi-label { font-size: 11px; color: #64748b; font-weight: 700; }
        .kpi-val { font-size: 18px; font-weight: 900; color: #0284c7; margin-top: 4px; }

        .segment-ctrl {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          background: #f1f5f9;
          padding: 4px;
          border-radius: 14px;
          gap: 4px;
          margin-bottom: 12px;
        }
        .seg-btn {
          border: none;
          background: transparent;
          padding: 8px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 700;
          color: #64748b;
          cursor: pointer;
        }
        .seg-btn.active {
          background: #fff;
          color: #0284c7;
          box-shadow: 0 2px 6px rgba(0,0,0,0.06);
        }

        .chart-scroll {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          height: 160px;
          padding-top: 20px;
          overflow-x: auto;
        }
        .chart-col {
          flex: 1;
          min-width: 34px;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
        }
        .chart-val { font-size: 10px; font-weight: 700; color: #64748b; }
        .chart-bar {
          width: 22px;
          border-radius: 6px 6px 2px 2px;
          background: #38bdf8;
          transition: height 0.4s ease;
          min-height: 4px;
        }
        .chart-bar.met { background: #10b981; }
        .chart-date { font-size: 10px; font-weight: 700; color: #94a3b8; }

        /* 成員列表 */
        .member-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px;
          border-radius: 14px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          margin-bottom: 8px;
        }
        .avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #0ea5e9;
          color: #fff;
          font-weight: 800;
          font-size: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .danger-btn {
          border: none;
          background: #fff1f2;
          color: #e11d48;
          padding: 6px 10px;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        /* 底部導覽列 */
        .bottom-nav {
          position: fixed;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 100%;
          max-width: 480px;
          background: rgba(255, 255, 255, 0.96);
          backdrop-filter: blur(10px);
          border-top: 1px solid #e0f2fe;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          padding: 8px 6px 10px;
          z-index: 40;
        }
        .nav-item {
          border: none;
          background: transparent;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
          padding: 6px 4px;
          border-radius: 12px;
          color: #94a3b8;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }
        .nav-item.active {
          color: #0284c7;
          background: #f0f9ff;
        }

        /* Toast */
        .toast {
          position: fixed;
          top: 16px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 60;
          padding: 10px 18px;
          border-radius: 999px;
          background: #0f172a;
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.25);
          max-width: 90vw;
          text-align: center;
        }
        .toast.error { background: #dc2626; }

        .spin { animation: spinAnim 1s linear infinite; }
        @keyframes spinAnim {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {toast && (
        <div className={`toast ${toast.type === "error" ? "error" : ""}`}>
          {toast.text}
        </div>
      )}

      <div className="app-shell">
        {/* 頂部導覽列 */}
        <header className="top-bar">
          <div className="brand">
            <div className="brand-icon">
              <Droplet size={20} />
            </div>
            <div>
              <div className="brand-title">多喝水健康計畫</div>
              {renderStatusBadge()}
            </div>
          </div>
          <button
            className="icon-btn"
            onClick={() => fetchFromSheet(gasUrl, false)}
            title="從試算表重新整理"
          >
            <RefreshCw
              size={18}
              className={syncStatus === "syncing" ? "spin" : ""}
            />
          </button>
        </header>

        <main className="content">
          {/* ============================================================== */}
          {/* 分頁 1：今日打卡                                                */}
          {/* ============================================================== */}
          {activeTab === "checkin" && currentMember && (
            <>
              <div className="card">
                <div className="row-2">
                  <div className="input-group">
                    <label>選擇組員</label>
                    <select
                      className="input-control"
                      value={currentMember.id}
                      onChange={(e) => handleSelectMember(e.target.value)}
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.weight}kg)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="input-group">
                    <label>打卡日期</label>
                    <input
                      type="date"
                      className="input-control"
                      max={todayStr}
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* 飲水視覺化進度卡 */}
              <div className="card">
                <div className="card-title">
                  <Droplet size={18} color="#0ea5e9" />
                  <span>{currentMember.name} 的飲水進度</span>
                </div>

                <div className="bottle-wrap">
                  <div className="bottle">
                    <div
                      className={`bottle-fill ${isAchieved ? "achieved" : ""}`}
                      style={{ height: `${Math.max(6, progressPct)}%` }}
                    />
                    <div className="bottle-pct">{progressPct}%</div>
                  </div>
                  <div className="bottle-info">
                    <div className="cc-big">
                      {draftAmount.toLocaleString()}
                      <span className="cc-unit">c.c.</span>
                    </div>
                    <div className="target-text">
                      SMART 目標：{dailyTarget.toLocaleString()} c.c.
                    </div>
                    {isAchieved ? (
                      <div className="achieved-pill">
                        <Award size={14} /> 今日已達標！
                      </div>
                    ) : (
                      <div className="target-text" style={{ color: "#0284c7" }}>
                        還差 {(dailyTarget - draftAmount).toLocaleString()} c.c.
                      </div>
                    )}
                    <div>
                      <button
                        className="undo-btn"
                        disabled={draftAmount <= 0}
                        onClick={() => handleAdjustWater(-100)}
                      >
                        <Minus size={14} /> -100 c.c. 復原
                      </button>
                    </div>
                  </div>
                </div>

                <div className="quick-grid">
                  {QUICK_ADD_OPTIONS.map((opt) => (
                    <button
                      key={opt.cc}
                      className="quick-btn"
                      onClick={() => handleAdjustWater(opt.cc)}
                    >
                      <div className="quick-left">
                        <span className="quick-emoji">{opt.emoji}</span>
                        <div>
                          <div className="quick-label">{opt.label}</div>
                          <div className="quick-cc">+{opt.cc} c.c.</div>
                        </div>
                      </div>
                      <Plus size={16} color="#0284c7" />
                    </button>
                  ))}
                </div>
              </div>

              {/* 習慣綁定與無含糖飲料 */}
              <div className="card">
                <div className="card-title">
                  <CheckCircle2 size={18} color="#0ea5e9" />
                  <span>習慣綁定打卡</span>
                </div>
                <div className="habit-list">
                  {HABIT_OPTIONS.map((habit) => {
                    const checked = draftHabits.includes(habit);
                    return (
                      <button
                        key={habit}
                        className={`habit-item ${checked ? "checked" : ""}`}
                        onClick={() => toggleHabit(habit)}
                      >
                        {checked ? (
                          <CheckCircle2 size={18} color="#0ea5e9" />
                        ) : (
                          <Circle size={18} color="#cbd5e1" />
                        )}
                        <span>{habit}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  className={`sugar-toggle ${draftSugarFree ? "" : "off"}`}
                  onClick={() => setDraftSugarFree((v) => !v)}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <CupSoda size={20} />
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>
                        {draftSugarFree
                          ? "今日無含糖飲料 ✨"
                          : "今天有喝含糖飲料 🧋"}
                      </div>
                      <div style={{ fontSize: 11, opacity: 0.8 }}>
                        點擊切換狀態
                      </div>
                    </div>
                  </div>
                  <div
                    className={`switch-track ${draftSugarFree ? "" : "off"}`}
                  >
                    <div className="switch-thumb" />
                  </div>
                </button>
              </div>

              {/* 身體感受與心得 + 儲存同步按鈕 */}
              <div className="card">
                <div className="card-title">
                  <Smile size={18} color="#0ea5e9" />
                  <span>身體感受與每日心得</span>
                </div>
                <div className="tag-wrap">
                  {FEELING_OPTIONS.map((tag) => {
                    const active = draftFeelings.includes(tag);
                    return (
                      <button
                        key={tag}
                        className={`tag-btn ${active ? "active" : ""}`}
                        onClick={() => toggleFeeling(tag)}
                      >
                        {active ? "✓ " : "+ "}
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  className="note-area"
                  placeholder="寫下今天的喝水心得或遇到的困難（例如：帶水壺出門很方便！）"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                />
                <button
                  className="primary-btn"
                  onClick={handleSaveLog}
                  disabled={isSavingLog}
                >
                  {isSavingLog ? (
                    <Loader2 size={18} className="spin" />
                  ) : (
                    <Save size={18} />
                  )}
                  <span>
                    {isSavingLog
                      ? "同步中..."
                      : gasUrl && gasUrl.trim()
                      ? "儲存並同步到試算表"
                      : "儲存今日紀錄（本地模式）"}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* ============================================================== */}
          {/* 分頁 2：小組動態                                                */}
          {/* ============================================================== */}
          {activeTab === "feed" && (
            <>
              <div className="card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <div className="card-title" style={{ marginBottom: 0 }}>
                    <Users size={18} color="#0ea5e9" />
                    <span>今日小組進度 ({todayStr})</span>
                  </div>
                  <button
                    className="secondary-btn"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => fetchFromSheet(gasUrl, false)}
                  >
                    <RefreshCw
                      size={13}
                      className={syncStatus === "syncing" ? "spin" : ""}
                    />
                    更新
                  </button>
                </div>

                {todayTeamList.map(
                  ({ member, amount, target, pct, achieved }) => (
                    <div
                      key={member.id}
                      style={{
                        padding: "12px",
                        borderRadius: 14,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        marginBottom: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div style={{ fontWeight: 800, fontSize: 14 }}>
                          {member.name}{" "}
                          {achieved && (
                            <span
                              style={{
                                fontSize: 11,
                                background: "#dcfce7",
                                color: "#15803d",
                                padding: "2px 7px",
                                borderRadius: 999,
                                marginLeft: 4,
                              }}
                            >
                              已達標 100%
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: "#0284c7",
                          }}
                        >
                          {amount} / {target} c.c. ({pct}%)
                        </div>
                      </div>
                      <div className="bar-bg">
                        <div
                          className={`bar-fill ${achieved ? "achieved" : ""}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="card">
                <div className="card-title">
                  <Calendar size={18} color="#0ea5e9" />
                  <span>最新打卡與心得動態</span>
                </div>
                {recentLogs.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "24px 0",
                      color: "#94a3b8",
                      fontSize: 13,
                    }}
                  >
                    目前還沒有打卡紀錄，快去「今日打卡」上傳第一筆資料吧！
                  </div>
                ) : (
                  recentLogs.map((l, idx) => (
                    <div
                      key={`${l.date}-${l.memberId}-${idx}`}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        background: "#f0f9ff",
                        border: "1px solid #e0f2fe",
                        marginBottom: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 13,
                          fontWeight: 800,
                        }}
                      >
                        <span>
                          {l.memberName}{" "}
                          <span
                            style={{
                              color: "#64748b",
                              fontWeight: 600,
                              fontSize: 11,
                            }}
                          >
                            {l.date}
                          </span>
                        </span>
                        <span style={{ color: "#0284c7" }}>
                          {l.amount} / {l.target} c.c.
                        </span>
                      </div>
                      {l.note && (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: 13,
                            background: "#fff",
                            padding: "8px 10px",
                            borderRadius: 10,
                            color: "#334155",
                          }}
                        >
                          「{l.note}」
                        </div>
                      )}
                      {Array.isArray(l.feelings) && l.feelings.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 6,
                            marginTop: 8,
                          }}
                        >
                          {l.feelings.map((f) => (
                            <span
                              key={f}
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                background: "#fff",
                                border: "1px solid #bae6fd",
                                color: "#0369a1",
                                padding: "2px 8px",
                                borderRadius: 999,
                              }}
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {/* ============================================================== */}
          {/* 分頁 3：簡報數據                                                */}
          {/* ============================================================== */}
          {activeTab === "stats" && (
            <>
              <div className="card">
                <div className="segment-ctrl">
                  {[
                    { id: "7", label: "近 7 天" },
                    { id: "14", label: "近 14 天" },
                    { id: "all", label: "全部期間" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      className={`seg-btn ${
                        statsRange === item.id ? "active" : ""
                      }`}
                      onClick={() => setStatsRange(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="kpi-grid">
                  <div className="kpi-box">
                    <div className="kpi-label">全組平均水量</div>
                    <div className="kpi-val">{stats.overallAvg}</div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">整體達標率</div>
                    <div className="kpi-val" style={{ color: "#059669" }}>
                      {stats.overallRate}%
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">無糖飲料天數</div>
                    <div className="kpi-val" style={{ color: "#0891b2" }}>
                      {stats.totalSugarFreeDays} 天
                    </div>
                  </div>
                </div>

                <div className="row-2" style={{ marginTop: 12 }}>
                  <button className="secondary-btn" onClick={handleCopySummary}>
                    {copiedSummary ? <Check size={15} /> : <Copy size={15} />}
                    {copiedSummary ? "已複製摘要" : "複製簡報摘要"}
                  </button>
                  <button
                    className="secondary-btn"
                    style={{
                      background: "#0284c7",
                      color: "#fff",
                      borderColor: "#0284c7",
                    }}
                    onClick={handleExportCSV}
                  >
                    <Download size={15} /> 匯出 CSV 紀錄表
                  </button>
                </div>
              </div>

              {/* 每日平均喝水量長條圖 */}
              <div className="card">
                <div className="card-title">
                  <TrendingUp size={18} color="#0ea5e9" />
                  <span>每日小組平均喝水量 (c.c.)</span>
                </div>
                <div className="chart-scroll">
                  {stats.dailyBars.map((b) => {
                    const heightPct = Math.max(
                      4,
                      Math.round((b.avg / stats.maxBarVal) * 100)
                    );
                    return (
                      <div key={b.date} className="chart-col">
                        <div className="chart-val">
                          {b.avg > 0 ? b.avg : ""}
                        </div>
                        <div
                          className={`chart-bar ${b.met ? "met" : ""}`}
                          style={{ height: `${heightPct}%` }}
                          title={`${b.date}: ${b.avg} c.c.`}
                        />
                        <div className="chart-date">{b.label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 組員達標率排行 */}
              <div className="card">
                <div className="card-title">
                  <Trophy size={18} color="#f59e0b" />
                  <span>組員達標率排行榜</span>
                </div>
                {stats.memberRanking.map((m, i) => (
                  <div key={m.id} style={{ marginBottom: 12 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      <span>
                        #{i + 1} {m.name}{" "}
                        <span
                          style={{
                            color: "#64748b",
                            fontWeight: 600,
                            fontSize: 11,
                          }}
                        >
                          (日均 {m.avg} c.c. · 達標 {m.metDays}/{m.totalDays}{" "}
                          天)
                        </span>
                      </span>
                      <span style={{ color: "#0284c7" }}>{m.rate}%</span>
                    </div>
                    <div className="bar-bg">
                      <div
                        className={`bar-fill ${m.rate >= 80 ? "achieved" : ""}`}
                        style={{ width: `${m.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ============================================================== */}
          {/* 分頁 4：成員與試算表設定                                        */}
          {/* ============================================================== */}
          {activeTab === "settings" && (
            <>
              <div className="card">
                <div className="card-title">
                  <Link2 size={18} color="#0ea5e9" />
                  <span>Google 試算表同步設定</span>
                </div>
                <p
                  style={{
                    fontSize: 12,
                    color: "#64748b",
                    marginBottom: 10,
                    lineHeight: 1.5,
                  }}
                >
                  貼上你們部署好的 Google Apps Script
                  網頁應用程式網址，即可開啟全組手機即時同步。留空則使用本地試用模式。
                </p>
                <form onSubmit={handleSaveGasUrl}>
                  <input
                    type="url"
                    className="input-control"
                    placeholder="https://script.google.com/macros/s/....../exec"
                    value={gasUrlInput}
                    onChange={(e) => setGasUrlInput(e.target.value)}
                    style={{ marginBottom: 10 }}
                  />
                  <button type="submit" className="primary-btn">
                    <Cloud size={18} /> 儲存並測試連線
                  </button>
                </form>
                {connectionMsg && (
                  <div
                    style={{
                      marginTop: 10,
                      fontSize: 12,
                      fontWeight: 700,
                      color: syncStatus === "error" ? "#dc2626" : "#059669",
                    }}
                  >
                    {connectionMsg}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-title">
                  <UserPlus size={18} color="#0ea5e9" />
                  <span>新增組員</span>
                </div>
                <form onSubmit={handleAddMember}>
                  <div className="row-2" style={{ marginBottom: 10 }}>
                    <div className="input-group">
                      <label>姓名</label>
                      <input
                        type="text"
                        className="input-control"
                        placeholder="例如：小華"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                      />
                    </div>
                    <div className="input-group">
                      <label>體重 (kg)</label>
                      <input
                        type="number"
                        min="25"
                        max="200"
                        className="input-control"
                        value={newWeight}
                        onChange={(e) => setNewWeight(e.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="secondary-btn"
                    style={{ width: "100%" }}
                  >
                    <Plus size={16} /> 新增組員（目標{" "}
                    {Math.round((Number(newWeight) || 0) * 30)} c.c.）
                  </button>
                </form>
              </div>

              <div className="card">
                <div className="card-title">
                  <Users size={18} color="#0ea5e9" />
                  <span>組員名單 ({members.length} 人)</span>
                </div>
                {members.map((m) => (
                  <div key={m.id} className="member-row">
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <div className="avatar">{m.name.slice(0, 1)}</div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>
                          {m.name}
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          {m.weight} kg → 目標 {m.target} c.c.
                        </div>
                      </div>
                    </div>
                    {deleteConfirmId === m.id ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          className="danger-btn"
                          style={{ background: "#dc2626", color: "#fff" }}
                          onClick={() => handleDeleteMember(m.id)}
                        >
                          確認刪除
                        </button>
                        <button
                          className="secondary-btn"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={() => setDeleteConfirmId(null)}
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        className="danger-btn"
                        onClick={() => setDeleteConfirmId(m.id)}
                      >
                        <Trash2 size={14} /> 移除
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </main>

        {/* 底部 4 大導覽分頁 */}
        <nav className="bottom-nav">
          {[
            { id: "checkin", label: "今日打卡", icon: Droplet },
            { id: "feed", label: "小組動態", icon: Users },
            { id: "stats", label: "簡報數據", icon: BarChart3 },
            { id: "settings", label: "設定", icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`nav-item ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={20} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
