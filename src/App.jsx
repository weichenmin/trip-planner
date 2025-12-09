import React, { useState, useEffect } from 'react';
import { 
  MapPin, Calendar, Plus, Trash2, Save, Github, Plane, Mountain, Camera, Coffee,
  ChevronDown, ChevronUp, Wind, Car, Bus, Ship, Footprints, Edit3, XCircle, Users,
  UserPlus, DollarSign, Wallet, CreditCard, ArrowRight, Train, Bike, BedDouble, User,
  CheckSquare, X, RefreshCw, ArrowRightCircle, Clock, Cloud, Wifi
} from 'lucide-react';

// --- Firebase 設定區 (請填入你的資料) ---
// 這裡的資料稍後會教你如何取得
const firebaseConfig = {
  apiKey: "apiKey: "AIzaSyCSz16gTMlpYJQfYOkSkDpk0Q8_a-xhoHw",
  authDomain: "trip-planner-297fc.firebaseapp.com",
  projectId: "trip-planner-297fc",
  storageBucket: "trip-planner-297fc.firebasestorage.app",
  messagingSenderId: "540631622684",
  appId: "1:540631622684:web:7fc8fa44cde3fc16b6abd9",
  measurementId: "G-Y7DXCVMS4Z"",
  authDomain: "你的專案ID.firebaseapp.com",
  projectId: "你的專案ID",
  storageBucket: "你的專案ID.firebasestorage.app",
  messagingSenderId: "你的SenderID",
  appId: "你的AppID"
};

// 導入 Firebase SDK
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore';

// 初始化 Firebase (加個 try-catch 避免沒填 Key 時直接報錯白屏)
let app, auth, db;
try {
  if (firebaseConfig.apiKey !== "請在此填入你的API_KEY") {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (e) {
  console.error("Firebase 初始化失敗，請檢查 Config", e);
}

// 固定的旅程 ID (讓所有人連到同一個房間)
const TRIP_ID = 'my-awesome-trip-2025'; 

// --- 輔助函式 ---
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
const getTodayString = () => new Date().toISOString().split('T')[0];

// 空白初始資料
const initialData = {
  projectTitle: "未命名旅程 (Untitled Trip)",
  partners: [],
  expenses: [],
  itinerary: [{
    id: 'day-1',
    day: 1,
    title: "第一天行程 (點擊編輯)",
    location: "",
    accommodation: "",
    icon: "MapPin",
    activities: [] 
  }]
};

const IconMap = {
  Plane: Plane, Mountain: Mountain, Camera: Camera, Coffee: Coffee, Wind: Wind, MapPin: MapPin
};

const TransportOptions = [
  { id: 'Car', icon: Car, label: '自駕' },
  { id: 'Bus', icon: Bus, label: '巴士' },
  { id: 'Ship', icon: Ship, label: '船運' },
  { id: 'Train', icon: Train, label: '火車' },
  { id: 'Bike', icon: Bike, label: '單車' },
  { id: 'Walk', icon: Footprints, label: '步行' },
  { id: 'Plane', icon: Plane, label: '飛機' },
];

export default function TripPlannerApp() {
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState("disconnected"); // disconnected, syncing, synced, error
  const [isConfigured, setIsConfigured] = useState(false);

  // Data States
  const [projectTitle, setProjectTitle] = useState(initialData.projectTitle);
  const [partners, setPartners] = useState(initialData.partners);
  const [expenses, setExpenses] = useState(initialData.expenses);
  const [itinerary, setItinerary] = useState(initialData.itinerary);

  // UI States
  const [partnerInput, setPartnerInput] = useState("");
  const [expandedDayId, setExpandedDayId] = useState(null);
  const [newExpense, setNewExpense] = useState({ 
    date: getTodayString(), desc: '', amount: '', payer: '', beneficiary: 'All' 
  });
  const [editingId, setEditingId] = useState(null);
  const [newInputs, setNewInputs] = useState({});

  // 1. 檢查並啟動 Firebase
  useEffect(() => {
    if (firebaseConfig.apiKey && firebaseConfig.apiKey !== "請在此填入你的API_KEY") {
      setIsConfigured(true);
      signInAnonymously(auth).catch(err => console.error("登入失敗:", err));
      const unsubscribe = onAuthStateChanged(auth, (u) => {
        if (u) setUser(u);
      });
      return () => unsubscribe();
    }
  }, []);

  // 2. 即時監聽雲端資料 (Real-time Sync)
  useEffect(() => {
    if (!user || !db) return;

    const docRef = doc(db, 'trips', TRIP_ID);
    
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setProjectTitle(data.projectTitle || initialData.projectTitle);
        setPartners(data.partners || initialData.partners);
        setExpenses(data.expenses || initialData.expenses);
        setItinerary(data.itinerary || initialData.itinerary);
        setSyncStatus("synced");
      } else {
        // 如果還沒有資料，建立一份新的
        saveToDb(initialData);
      }
    }, (error) => {
      console.error("Sync error:", error);
      setSyncStatus("error");
    });

    return () => unsubscribe();
  }, [user]);

  // --- 儲存到雲端的核心函式 ---
  const saveToDb = async (newData) => {
    if (!user || !db) return;
    setSyncStatus("syncing");
    
    const docRef = doc(db, 'trips', TRIP_ID);
    const dataToSave = {
      projectTitle, partners, expenses, itinerary, // 目前的狀態
      lastModified: new Date().toISOString(),
      modifiedBy: user.uid,
      ...newData // 覆蓋新的變更
    };

    try {
      await setDoc(docRef, dataToSave, { merge: true });
      // 注意：我們不需要手動 setSyncStatus("synced")，因為 onSnapshot 會收到確認
    } catch (e) {
      console.error("Save failed", e);
      setSyncStatus("error");
    }
  };

  // --- UI 操作 (操作本地狀態同時觸發儲存) ---

  const handleTitleChange = (e) => {
    const val = e.target.value;
    setProjectTitle(val);
    saveToDb({ projectTitle: val }); // 每次打字都存可能會太頻繁，但在小規模使用沒問題
  };

  const handleAddPartner = () => {
    if (!partnerInput.trim()) return;
    if (!partners.includes(partnerInput.trim())) {
      const newPartners = [...partners, partnerInput.trim()];
      setPartners(newPartners); // 樂觀更新 (Optimistic UI)
      setPartnerInput("");
      saveToDb({ partners: newPartners });
    }
  };

  const handleRemovePartner = (index) => {
    const newPartners = partners.filter((_, i) => i !== index);
    setPartners(newPartners);
    saveToDb({ partners: newPartners });
  };

  // 記帳相關
  const handleAddOrUpdateExpense = () => {
    if (!newExpense.desc || !newExpense.amount || !newExpense.date) return;
    
    const payer = newExpense.payer || (partners.length > 0 ? partners[0] : "Me");
    const amountVal = parseFloat(newExpense.amount);
    const beneficiary = newExpense.beneficiary || 'All';
    const currentTime = new Date().toLocaleString('zh-TW', { hour12: false });

    let newExpensesList;
    if (editingId) {
      newExpensesList = expenses.map(ex => ex.id === editingId ? { ...newExpense, amount: amountVal, payer, beneficiary, id: editingId, lastEdited: currentTime } : ex);
      setEditingId(null);
    } else {
      newExpensesList = [...expenses, { ...newExpense, amount: amountVal, payer, beneficiary, id: Date.now(), lastEdited: currentTime }];
    }
    
    setExpenses(newExpensesList);
    setNewExpense({ date: getTodayString(), desc: '', amount: '', payer: '', beneficiary: 'All' });
    saveToDb({ expenses: newExpensesList });
  };

  const handleDeleteExpense = (id) => {
    const newExpensesList = expenses.filter(ex => ex.id !== id);
    setExpenses(newExpensesList);
    if (editingId === id) { setEditingId(null); setNewExpense({ date: getTodayString(), desc: '', amount: '', payer: '', beneficiary: 'All' }); }
    saveToDb({ expenses: newExpensesList });
  };

  const handleStartEdit = (item) => {
    setNewExpense({ ...item });
    setEditingId(item.id);
  };

  // 行程相關
  const handleAddDay = () => {
    const newDay = { id: generateId(), day: itinerary.length + 1, title: "新的一天", location: "", accommodation: "", icon: "MapPin", activities: [] };
    const newItinerary = [...itinerary, newDay];
    setItinerary(newItinerary);
    setExpandedDayId(newDay.id);
    saveToDb({ itinerary: newItinerary });
  };

  const handleRemoveDay = (dayId, e) => {
    e.stopPropagation();
    const filtered = itinerary.filter(d => d.id !== dayId);
    const reindexed = filtered.map((d, i) => ({ ...d, day: i + 1 }));
    setItinerary(reindexed);
    if (expandedDayId === dayId) setExpandedDayId(null);
    saveToDb({ itinerary: reindexed });
  };

  const handleDayUpdate = (index, field, value) => {
    const newItinerary = [...itinerary];
    newItinerary[index][field] = value;
    setItinerary(newItinerary);
    saveToDb({ itinerary: newItinerary });
  };

  const handleAddActivity = (dayIndex) => {
    const input = newInputs[dayIndex] || { time: '', text: '', transport: 'Car' };
    if (!input.text) return;
    
    const newItinerary = [...itinerary];
    newItinerary[dayIndex].activities.push({
      time: input.time || "待定",
      text: input.text,
      transport: input.transport || 'Car'
    });
    newItinerary[dayIndex].activities.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    
    setItinerary(newItinerary);
    setNewInputs({ ...newInputs, [dayIndex]: { time: '', text: '', transport: input.transport || 'Car' } });
    saveToDb({ itinerary: newItinerary });
  };

  const handleDeleteActivity = (dayIndex, actIndex) => {
    const newItinerary = [...itinerary];
    newItinerary[dayIndex].activities.splice(actIndex, 1);
    setItinerary(newItinerary);
    saveToDb({ itinerary: newItinerary });
  };

  const handleCycleTransport = (dayIndex, actIndex) => {
    const newItinerary = [...itinerary];
    const currentId = newItinerary[dayIndex].activities[actIndex].transport;
    const nextIndex = (TransportOptions.findIndex(t => t.id === currentId) + 1) % TransportOptions.length;
    newItinerary[dayIndex].activities[actIndex].transport = TransportOptions[nextIndex].id;
    setItinerary(newItinerary);
    saveToDb({ itinerary: newItinerary });
  };

  // 計算
  const groupExpenses = expenses.filter(e => e.beneficiary === 'All');
  const totalGroupExpense = groupExpenses.reduce((sum, item) => sum + item.amount, 0);
  const averageGroupShare = totalGroupExpense / (partners.length || 1);

  // 如果沒有設定 Firebase，顯示提示
  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center p-8">
        <div className="max-w-md bg-slate-800 p-6 rounded-xl border border-red-500/50">
          <h2 className="text-xl font-bold text-red-400 mb-4 flex items-center gap-2">
            <Cloud size={24} /> 需要設定資料庫
          </h2>
          <p className="text-slate-300 mb-4">為了啟用多人同步功能，你需要填入 Firebase 設定。</p>
          <ol className="list-decimal list-inside text-sm text-slate-400 space-y-2 mb-4">
            <li>去 <a href="https://console.firebase.google.com/" target="_blank" className="text-cyan-400 underline">Firebase Console</a> 建立新專案</li>
            <li>啟用 <strong>Authentication</strong> (匿名登入)</li>
            <li>啟用 <strong>Firestore Database</strong> (測試模式)</li>
            <li>在專案設定中複製 Config 代碼</li>
            <li>貼到 App.jsx 最上方的 firebaseConfig 變數中</li>
          </ol>
          <p className="text-xs text-slate-500">完成後重新整理頁面即可。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-white font-sans selection:bg-cyan-500 selection:text-white">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-500/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-cyan-500/10 rounded-full blur-[120px] animate-pulse delay-1000"></div>
      </div>

      <div className="relative z-10 max-w-md mx-auto min-h-screen flex flex-col bg-white/5 backdrop-blur-sm border-x border-white/10 shadow-2xl">
        
        {/* Header */}
        <header className="sticky top-0 z-20 bg-[#0f172a]/90 backdrop-blur-md border-b border-white/10 p-6 flex justify-between items-center group">
          <div className="flex-1 mr-4">
            <input 
              value={projectTitle}
              onChange={handleTitleChange}
              className="w-full bg-transparent text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400 focus:text-cyan-400 focus:outline-none border-b border-transparent focus:border-cyan-500/50 transition-all placeholder-white/20"
            />
            {/* Sync Status */}
            <div className="flex items-center gap-2 mt-1">
              <div className={`w-2 h-2 rounded-full ${syncStatus === 'synced' ? 'bg-emerald-500' : syncStatus === 'syncing' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-[10px] text-slate-400 uppercase tracking-wide">
                {syncStatus === 'synced' ? 'Live Synced' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline'}
              </span>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24">
          
          {/* Partners */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3 text-sm text-slate-400">
              <Users size={16} /> <span className="font-semibold text-slate-300">旅遊夥伴 (Partners)</span>
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              {partners.map((p, i) => (
                <div key={i} className="flex items-center gap-1 bg-cyan-500/20 text-cyan-300 px-3 py-1 rounded-full text-sm border border-cyan-500/30">
                  {p} <button onClick={() => handleRemovePartner(i)}><XCircle size={14} /></button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={partnerInput} onChange={(e) => setPartnerInput(e.target.value)} onKeyDown={(e) => e.key==='Enter' && handleAddPartner()} placeholder="輸入名字..." className="flex-1 bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-cyan-500/50 outline-none" />
              <button onClick={handleAddPartner} className="p-2 bg-white/10 hover:bg-cyan-500/20 text-cyan-400 rounded-lg"><UserPlus size={18}/></button>
            </div>
          </div>

          {/* Budget */}
          <div className="bg-gradient-to-br from-emerald-900/30 to-cyan-900/30 border border-emerald-500/30 rounded-2xl p-4">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2 text-sm text-emerald-400"><Wallet size={16} /> <span className="font-semibold">旅費分攤</span></div>
              <div className="text-right"><div className="text-xs text-emerald-400/70">公費總支出</div><div className="text-lg font-bold text-emerald-300 font-mono">${totalGroupExpense.toLocaleString()}</div></div>
            </div>

            <div className="space-y-2 mb-4 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
              {expenses.map((item) => {
                const isPersonal = item.payer === item.beneficiary && item.beneficiary !== 'All';
                const isAdvance = item.payer !== item.beneficiary && item.beneficiary !== 'All';
                return (
                  <div key={item.id} className={`flex flex-col p-2 rounded-lg text-sm border mb-1 ${editingId === item.id ? 'bg-emerald-500/20 border-emerald-500/50' : 'bg-black/20 border-transparent hover:border-white/10'}`}>
                    <div className="flex justify-between">
                      <div className="flex flex-col flex-1 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] text-slate-400 bg-white/5 px-1 rounded">{item.date}</span>
                          <span className={`truncate ${isPersonal ? 'text-slate-400 line-through' : 'text-slate-200'}`}>{item.desc}</span>
                          {isPersonal && <span className="px-1.5 py-0.5 rounded bg-slate-700 text-[10px] text-slate-300">自行吸收</span>}
                          {isAdvance && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] flex items-center gap-1">代墊給 <ArrowRight size={8}/> {item.beneficiary}</span>}
                        </div>
                        <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><CreditCard size={10}/> {item.payer} 付</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-mono w-20 text-right ${isPersonal ? 'text-slate-500' : 'text-emerald-400'}`}>${item.amount.toLocaleString()}</span>
                        <div className="flex gap-1">
                          <button onClick={() => handleStartEdit(item)} className="p-1 text-slate-400 hover:text-white"><Edit3 size={12}/></button>
                          <button onClick={() => handleDeleteExpense(item.id)} className="p-1 text-slate-400 hover:text-red-400"><Trash2 size={12}/></button>
                        </div>
                      </div>
                    </div>
                    {item.lastEdited && <div className="text-[9px] text-slate-600 text-right mt-1 flex items-center justify-end gap-1"><Clock size={8}/> {item.lastEdited}</div>}
                  </div>
                );
              })}
            </div>

            {/* Expense Input */}
            <div className={`flex flex-col gap-2 p-2 rounded-xl border ${editingId ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-black/20 border-white/5'}`}>
              {editingId && <div className="flex justify-between text-[10px] text-emerald-400 font-bold uppercase px-1"><span>編輯中...</span><button onClick={() => {setEditingId(null); setNewExpense({date: getTodayString(), desc:'', amount:'', payer:'', beneficiary:'All'})}}><X size={10}/></button></div>}
              <div className="flex gap-2">
                <input type="date" value={newExpense.date} onChange={e => setNewExpense({...newExpense, date: e.target.value})} className="w-28 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50" />
                <input type="text" placeholder="項目" value={newExpense.desc} onChange={e => setNewExpense({...newExpense, desc: e.target.value})} className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50" />
                <input type="number" placeholder="$" value={newExpense.amount} onChange={e => setNewExpense({...newExpense, amount: e.target.value})} className="w-20 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50" />
              </div>
              <div className="flex gap-2">
                <select value={newExpense.payer} onChange={e => setNewExpense({...newExpense, payer: e.target.value})} className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50 cursor-pointer">
                  <option value="" disabled className="text-black">誰付?</option>
                  {partners.length > 0 ? partners.map((p,i)=><option key={i} value={p} className="text-black">{p}</option>) : <option value="Me" className="text-black">Me</option>}
                </select>
                <div className="text-slate-500 flex items-center"><ArrowRightCircle size={14}/></div>
                <select value={newExpense.beneficiary} onChange={e => setNewExpense({...newExpense, beneficiary: e.target.value})} className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500/50 cursor-pointer">
                  <option value="All" className="text-black font-bold">全體分攤</option>
                  <optgroup label="指定對象">
                    {partners.map((p,i)=><option key={i} value={p} className="text-black">{p}</option>)}
                  </optgroup>
                </select>
                <button onClick={handleAddOrUpdateExpense} className={`px-3 py-1.5 rounded text-xs border ${editingId ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'}`}>{editingId ? <RefreshCw size={12}/> : "記帳"}</button>
              </div>
            </div>

            {/* Settlement Table */}
            <div className="mt-4 pt-3 border-t border-emerald-500/20">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-slate-400">平均每人公費</span>
                <span className="font-mono text-emerald-300 font-bold">${averageGroupShare.toLocaleString(undefined, {maximumFractionDigits:0})}</span>
              </div>
              {partners.length > 0 && (
                <div className="bg-black/20 rounded-lg p-2 space-y-1.5">
                  <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">結算 (Settlement)</div>
                  {partners.map((partner, idx) => {
                    const paid = expenses.filter(e => e.payer === partner).reduce((acc, e) => acc + e.amount, 0);
                    const shouldPay = averageGroupShare + expenses.filter(e => e.beneficiary === partner).reduce((acc, e) => acc + e.amount, 0);
                    const balance = paid - shouldPay;
                    return (
                      <div key={idx} className="flex justify-between text-xs">
                        <div className="flex gap-2"><span className="text-slate-300 w-16 truncate">{partner}</span><span className="text-slate-500 text-[10px]">墊付 ${paid.toLocaleString()}</span></div>
                        {balance < 0 ? <span className="text-red-400">應付 ${Math.abs(balance).toLocaleString(undefined, {maximumFractionDigits:0})}</span> : <span className="text-emerald-400">應收 ${Math.abs(balance).toLocaleString(undefined, {maximumFractionDigits:0})}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Itinerary */}
          {itinerary.map((day, dIdx) => (
            <div key={day.id} className={`group relative rounded-2xl border transition-all duration-300 ${expandedDayId === day.id ? 'bg-white/10 border-cyan-500/50 shadow-[0_0_20px_rgba(34,211,238,0.1)]' : 'bg-white/5 border-white/10 hover:border-white/30'}`}>
              <div className="p-4 cursor-pointer flex items-center justify-between" onClick={() => setExpandedDayId(expandedDayId === day.id ? null : day.id)}>
                <div className="flex items-center gap-4 flex-1">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold transition-colors shrink-0 ${expandedDayId === day.id ? 'bg-cyan-500 text-black' : 'bg-white/10 text-cyan-400'}`}>{day.day}</div>
                  <div className="flex-1 min-w-0 pr-2">
                    <input value={day.title} onChange={(e) => handleDayUpdate(dIdx, 'title', e.target.value)} onClick={e=>e.stopPropagation()} className={`font-semibold bg-transparent border-b border-transparent focus:border-cyan-500/50 outline-none w-full truncate ${expandedDayId === day.id ? 'text-white' : 'text-slate-300'}`} />
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                      <span className="flex gap-1"><MapPin size={12}/> {day.location || "地點"}</span>
                      {day.accommodation && <span className="flex gap-1 text-purple-400"><BedDouble size={12}/> {day.accommodation}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex gap-3">
                  {expandedDayId === day.id && <button onClick={(e) => handleRemoveDay(day.id, e)} className="p-2 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-lg"><Trash2 size={16}/></button>}
                  {expandedDayId === day.id ? <ChevronUp size={20} className="text-cyan-400"/> : <ChevronDown size={20} className="text-slate-500"/>}
                </div>
              </div>

              {expandedDayId === day.id && (
                <div className="px-4 pb-4 animate-in fade-in slide-in-from-top-2">
                  <div className="flex gap-2 mb-4">
                    <div className="flex-1 bg-black/20 rounded flex items-center px-3 py-2 border border-white/10 focus-within:border-cyan-500/50"><MapPin size={14} className="text-slate-400 mr-2"/><input value={day.location} onChange={(e) => handleDayUpdate(dIdx, 'location', e.target.value)} placeholder="地點" className="bg-transparent border-none text-xs text-white outline-none w-full"/></div>
                    <div className="flex-1 bg-black/20 rounded flex items-center px-3 py-2 border border-white/10 focus-within:border-purple-500/50"><BedDouble size={14} className="text-purple-400 mr-2"/><input value={day.accommodation} onChange={(e) => handleDayUpdate(dIdx, 'accommodation', e.target.value)} placeholder="住宿" className="bg-transparent border-none text-xs text-white outline-none w-full"/></div>
                  </div>
                  <div className="space-y-2">
                    {day.activities.map((act, aIdx) => {
                      const TIcon = TransportOptions.find(t => t.id === act.transport)?.icon || Car;
                      return (
                        <div key={aIdx} className="flex items-center gap-3 p-2 rounded hover:bg-white/5 transition-colors">
                          <span className="text-xs font-mono text-cyan-400 min-w-[40px] text-center">{act.time}</span>
                          <button onClick={() => handleCycleTransport(dIdx, aIdx)} className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:text-cyan-400"><TIcon size={12}/></button>
                          <div className="w-[1px] bg-white/10 self-stretch mx-1"></div>
                          <span className="text-sm text-slate-300 flex-1">{act.text}</span>
                          <button onClick={() => handleDeleteActivity(dIdx, aIdx)} className="hover:text-red-400"><XCircle size={14}/></button>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-4 flex gap-2 items-center">
                    <input type="time" value={newInputs[dIdx]?.time || ''} onChange={(e) => setNewInputs({...newInputs, [dIdx]: {...(newInputs[dIdx]||{}), time: e.target.value}})} className="bg-black/20 border border-white/10 rounded px-2 py-2 text-sm text-white w-[85px] outline-none focus:border-cyan-500/50" />
                    <div className="relative group/t">
                      <select value={newInputs[dIdx]?.transport || 'Car'} onChange={(e) => setNewInputs({...newInputs, [dIdx]: {...(newInputs[dIdx]||{}), transport: e.target.value}})} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">{TransportOptions.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>
                      <div className="w-9 h-9 bg-black/20 border border-white/10 rounded flex items-center justify-center text-slate-400 group-hover/t:text-cyan-400">
                        {React.createElement(TransportOptions.find(t => t.id === (newInputs[dIdx]?.transport || 'Car'))?.icon || Car, {size:16})}
                      </div>
                    </div>
                    <input type="text" value={newInputs[dIdx]?.text || ''} onChange={(e) => setNewInputs({...newInputs, [dIdx]: {...(newInputs[dIdx]||{}), text: e.target.value}})} onKeyDown={(e) => e.key === 'Enter' && handleAddActivity(dIdx)} placeholder="輸入行程..." className="flex-1 bg-black/20 border border-white/10 rounded px-3 py-2 text-sm text-white outline-none focus:border-cyan-500/50" />
                    <button onClick={() => handleAddActivity(dIdx)} className="p-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded border border-cyan-500/20"><Plus size={18}/></button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <button onClick={handleAddDay} className="w-full py-4 rounded-2xl border border-dashed border-white/20 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/50 hover:bg-white/5 flex justify-center gap-2"><Plus size={20}/> 新增天數</button>
        </div>
        <div className="absolute bottom-0 w-full bg-[#0f172a]/90 backdrop-blur-xl border-t border-white/10 p-4 text-center">
          <a href="https://github.com" target="_blank" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><Github size={16} /> Deploy to GitHub</a>
        </div>
      </div>
    </div>
  );
}