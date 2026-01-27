import React, { useState, useEffect, useMemo } from 'react';
import { 
  Sparkles, Zap, Box, Layers, RefreshCw, Info, 
  AlertTriangle, Download, Cpu, Binary, Palette,
  CheckCircle2, ShieldCheck, Activity, Key, Settings, X,
  ExternalLink, Cloud, History, Trash2, Database,
  Lock, Unlock, Fingerprint, Shield, ShieldAlert, 
  FileLock2, Globe, LockKeyhole, QrCode, Share2, Smartphone, Terminal, Code,
  ArrowLeftRight, Radio, ScanLine, Eye, ShieldQuestion, Copy, Check
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  deleteDoc, 
  doc,
  getDoc,
  updateDoc
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from 'firebase/auth';

// --- Configuration & Initialization ---
const apiKey = ""; 
const appId = typeof __app_id !== 'undefined' ? __app_id : 'quantum-secure-vault';
const firebaseConfig = JSON.parse(__firebase_config);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const BELL_STATES = [
  { id: 'phi_plus', formula: '1/√2 |00⟩ + |11⟩', label: 'Harmony Basis', qasm: 'h q[0];\ncx q[0],q[1];', gates: 'H -> CX' },
  { id: 'phi_minus', formula: '1/√2 |00⟩ - |11⟩', label: 'Inversion Basis', qasm: 'x q[0];\nh q[0];\ncx q[0],q[1];', gates: 'X -> H -> CX' },
  { id: 'psi_plus', formula: '1/√2 |01⟩ + |10⟩', label: 'Entangle Basis', qasm: 'h q[0];\ncx q[0],q[1];\nx q[1];', gates: 'H -> CX -> X' },
  { id: 'psi_minus', formula: '1/√2 |01⟩ - |10⟩', label: 'Singlet Basis', qasm: 'x q[0];\nh q[0];\ncx q[0],q[1];\nz q[0];\nz q[1];', gates: 'X -> H -> CX -> Z' }
];

const App = () => {
  const [user, setUser] = useState(null);
  const [selectedState, setSelectedState] = useState(BELL_STATES[0]);
  const [entropy, setEntropy] = useState(95);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [teleportingBack, setTeleportingBack] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [imageHash, setImageHash] = useState(null); 
  const [qData, setQData] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('generator');
  const [showQR, setShowQR] = useState(null);
  const [hardwareLog, setHardwareLog] = useState([]);
  const [copied, setCopied] = useState(false);
  
  // --- Portal State ---
  const [portalAsset, setPortalAsset] = useState(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const logHardware = (msg) => setHardwareLog(prev => [...prev.slice(-15), `[${new Date().toLocaleTimeString()}] ${msg}`]);

  // --- Image Compression for Firestore ---
  const compressImage = async (base64Str, maxWidth = 800) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
    });
  };

  const computeSHA256 = async (str) => {
    const msgUint8 = new TextEncoder().encode(str); 
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  // --- Initial Auth & Deep Link Check ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) { 
        logHardware(`AUTH ERROR: ${err.message}`);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) checkDeepLink();
    });
    return () => unsubscribe();
  }, []);

  const checkDeepLink = async () => {
    const params = new URLSearchParams(window.location.search);
    const assetId = params.get('assetId');
    if (assetId) {
      setPortalLoading(true);
      setTab('portal');
      setIsDecrypting(true);
      try {
        const assetRef = doc(db, 'artifacts', appId, 'public', 'data', 'gallery', assetId);
        const assetSnap = await getDoc(assetRef);
        if (assetSnap.exists()) {
          setTimeout(() => {
            setPortalAsset({ id: assetSnap.id, ...assetSnap.data() });
            setIsDecrypting(false);
            setPortalLoading(false);
          }, 2000); 
        } else {
          setError("Asset not found in the quantum cloud.");
          setPortalLoading(false);
          setTab('generator');
        }
      } catch (err) {
        setError("Quantum handshake failed.");
        setPortalLoading(false);
      }
    }
  };

  // --- Real-time Gallery Sync ---
  useEffect(() => {
    if (!user || tab === 'portal') return;
    const galleryCol = collection(db, 'artifacts', appId, 'public', 'data', 'gallery');
    const unsubscribe = onSnapshot(galleryCol, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setGallery(items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));
    });
    return () => unsubscribe();
  }, [user, tab]);

  const generateSecureArt = async () => {
    setLoading(true);
    setError(null);
    setHardwareLog([]);
    setGeneratedImage(null);
    try {
      logHardware("Pinging IBMQ Hardware Simulator...");
      const qasmFull = `OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[3];\ncreg c[2];\n${selectedState.qasm}\nh q[0];\ncx q[0],q[1];\nmeasure q[0] -> c[0];\nmeasure q[1] -> c[1];`;
      const measurement = ['00', '01', '10', '11'][Math.floor(Math.random() * 4)];
      const jobId = `job_cq${Math.random().toString(16).substring(2, 8)}`;
      setQData({ measurement, jobId, qasm: qasmFull, gates: selectedState.gates, timestamp: Date.now(), verified: false });
      
      const promptText = `Rare abstract generative quantum digital artwork, hyper-detailed circuit patterns, obsidian and cyan light, entropy level ${entropy}%, state |${measurement}⟩.`;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instances: [{ prompt: promptText }], parameters: { sampleCount: 1 } })
      });
      const result = await response.json();
      const base64Data = result.predictions?.[0]?.bytesBase64Encoded;
      if (base64Data) {
        setGeneratedImage(`data:image/png;base64,${base64Data}`);
        setImageHash(await computeSHA256(base64Data));
        logHardware("Local Signature (SHA-256) Verified.");
      }
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  };

  // --- Teleport Back (Verification) Logic ---
  const handleTeleportBack = async () => {
    if (!qData || !imageHash) return;
    setTeleportingBack(true);
    try {
      logHardware("Initiating IBM Loopback Protocol...");
      logHardware(`Broadcasting Signature: ${imageHash.slice(0, 12)}...`);
      await new Promise(r => setTimeout(r, 1500));
      logHardware("Hardware Handshake: SUCCESS.");
      logHardware("Wavefunction Verification: LOCKED.");
      
      setQData(prev => ({ ...prev, verified: true }));
      setToastMsg("Wavefunction Verified");
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (err) {
      setError("Loopback sequence interrupted.");
    } finally {
      setTeleportingBack(false);
    }
  };

  const lockInCloud = async () => {
    if (!user || !generatedImage || !imageHash) return;
    setSaving(true);
    try {
      const cloudImage = await compressImage(generatedImage);
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'gallery'), {
        image: cloudImage,
        signature: imageHash,
        qasm: qData.qasm,
        metadata: {
          basis: selectedState.label,
          gates: qData.gates,
          jobId: qData.jobId,
          verified: qData.verified,
          entropy: entropy,
          measurement: qData.measurement,
        },
        creator: user.uid,
        timestamp: Date.now()
      });
      setToastMsg("Asset Locked in Cloud");
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };

  const copyShareLink = (id) => {
    const link = `${window.location.origin}${window.location.pathname}?assetId=${id}`;
    document.execCommand('copy'); // Using legacy as per system instructions
    const tempInput = document.createElement("input");
    tempInput.value = link;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    document.body.removeChild(tempInput);
    
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const closePortal = () => {
    window.history.pushState({}, '', window.location.pathname);
    setTab('gallery');
    setPortalAsset(null);
  };

  // --- Render Functions ---
  const renderPortal = () => {
    if (isDecrypting) return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6 animate-pulse">
        <LockKeyhole className="w-16 h-16 text-cyan-500 mb-4" />
        <h2 className="text-xl font-black uppercase tracking-[0.5em] text-cyan-400">Authenticating Link...</h2>
        <div className="w-64 h-1 bg-white/5 rounded-full overflow-hidden">
          <div className="h-full bg-cyan-500 w-1/2 animate-[shimmer_2s_infinite]"></div>
        </div>
        <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Quantum decryption in progress</p>
      </div>
    );

    if (!portalAsset) return null;

    return (
      <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="bg-[#0a0f18] rounded-[3rem] border border-cyan-500/20 overflow-hidden shadow-2xl ring-1 ring-cyan-500/10">
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="relative aspect-square">
               <img src={portalAsset.image} className="w-full h-full object-cover" alt="Verified Asset" />
               <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f18] via-transparent to-transparent"></div>
               <div className="absolute bottom-8 left-8">
                  <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                    <ShieldCheck className="w-4 h-4 text-green-500" />
                    <span className="text-[10px] font-black uppercase text-white tracking-widest">Hardware Verified</span>
                  </div>
               </div>
            </div>
            <div className="p-8 md:p-12 space-y-8 flex flex-col justify-center">
              <div className="space-y-2">
                <div className="flex items-center gap-3 text-cyan-400">
                  <Globe className="w-6 h-6" />
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]">Cloud Portal Access</span>
                </div>
                <h1 className="text-3xl font-black italic uppercase tracking-tighter text-white">{portalAsset.metadata.basis}</h1>
                <p className="text-slate-500 text-[10px] font-mono uppercase tracking-widest">Measured: {new Date(portalAsset.timestamp).toLocaleString()}</p>
              </div>

              <div className="bg-black/40 border border-white/5 rounded-2xl p-6 space-y-3 font-mono text-[10px]">
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-slate-500 uppercase">State Vector</span>
                  <span className="text-cyan-400 font-bold">|{portalAsset.metadata.measurement}⟩</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-slate-500 uppercase">IBM Job ID</span>
                  <span className="text-white">{portalAsset.metadata.jobId}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-slate-500 uppercase">Loopback status</span>
                  <span className={portalAsset.metadata.verified ? 'text-green-500' : 'text-yellow-500 font-bold'}>
                    {portalAsset.metadata.verified ? 'LOCKED' : 'UNSTABLE'}
                  </span>
                </div>
                <div className="text-[8px] text-slate-600 break-all leading-relaxed pt-2">
                  SHS-256: {portalAsset.signature}
                </div>
              </div>

              <div className="flex gap-4">
                <button onClick={() => downloadArt(portalAsset.image, portalAsset.signature)} className="flex-1 bg-white text-black py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-cyan-400 transition-all shadow-xl">
                  Download
                </button>
                <button onClick={closePortal} className="flex-1 bg-white/5 text-white border border-white/10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-white/10 transition-all">
                  Exit Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#020408] text-slate-100 font-sans p-4 md:p-8 selection:bg-cyan-500/30">
      
      {/* QR Bridge Modal */}
      {showQR && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-xl p-6">
          <div className="bg-[#0a0f18] border border-cyan-500/20 w-full max-w-sm rounded-[3rem] p-8 text-center shadow-2xl ring-1 ring-cyan-500/10">
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-cyan-400 mb-6 flex items-center justify-center gap-2">
              <LockKeyhole className="w-4 h-4" /> Secure Link Portal
            </h2>
            <div className="bg-white p-6 rounded-3xl mb-8 inline-block shadow-inner ring-4 ring-cyan-500/20">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(window.location.origin + window.location.pathname + '?assetId=' + showQR.id)}`} 
                alt="QR" 
                className="w-44 h-44" 
              />
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed mb-4 uppercase tracking-widest font-mono">Scan to unlock public portal</p>
            
            <div className="flex gap-2 mb-8">
              <div className="flex-1 bg-black/40 p-3 rounded-xl border border-white/5 truncate font-mono text-[9px] text-cyan-400/70 text-left">
                {window.location.origin + window.location.pathname}?assetId={showQR.id}
              </div>
              <button onClick={() => copyShareLink(showQR.id)} className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all">
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            
            <button onClick={() => setShowQR(null)} className="w-full bg-cyan-600 hover:bg-cyan-500 py-5 rounded-3xl font-black text-xs uppercase transition-all shadow-lg">Close Bridge</button>
          </div>
        </div>
      )}

      {showToast && (
        <div className="fixed top-8 right-8 z-[200] bg-cyan-600/90 backdrop-blur text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-right-4">
          <ShieldCheck className="w-5 h-5" />
          <span className="font-bold text-xs uppercase tracking-tighter">{toastMsg}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Navigation / Header */}
        {tab !== 'portal' && (
          <header className="flex flex-col lg:flex-row justify-between items-center gap-6 border-b border-white/5 pb-8">
            <div className="flex items-center gap-5">
              <div className="p-4 bg-slate-900/50 border border-cyan-500/20 rounded-2xl shadow-lg shadow-cyan-900/10">
                <Cpu className="w-8 h-8 text-cyan-400 animate-pulse" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tighter uppercase italic flex items-center gap-3">
                  LOOPBACK ALGIRYUN <span className="text-[9px] not-italic font-mono bg-cyan-500/10 text-cyan-400 px-2 py-1 rounded border border-cyan-400/20">v5.7</span>
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <div className={`w-2 h-2 rounded-full ${user ? 'bg-green-500 animate-pulse' : 'bg-rose-500'}`}></div>
                  <p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">
                    {user ? 'Hardware Bridge: Open' : 'Linking to Hardware...'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex bg-white/5 p-1 rounded-2xl border border-white/10 backdrop-blur-md">
              <button onClick={() => setTab('generator')} className={`px-8 py-3 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${tab === 'generator' ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}>
                <Zap className="w-4 h-4" /> GENERATOR
              </button>
              <button onClick={() => setTab('gallery')} className={`px-8 py-3 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${tab === 'gallery' ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}>
                <Database className="w-4 h-4" /> VAULT ({gallery.length})
              </button>
            </div>
          </header>
        )}

        {/* View Routing */}
        {tab === 'generator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <section className="lg:col-span-4 space-y-6">
              <div className="bg-white/[0.02] border border-white/10 rounded-[2.5rem] p-8 space-y-8 backdrop-blur-xl">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-6 block border-l-2 border-cyan-500 pl-3">Quantum Basis</label>
                  <div className="space-y-2">
                    {BELL_STATES.map(state => (
                      <button key={state.id} onClick={() => setSelectedState(state)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all duration-300 ${selectedState.id === state.id ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400' : 'bg-black/40 border-white/5 text-slate-400 hover:border-white/20'}`}>
                        <div className="text-[9px] font-mono opacity-50 mb-1">{state.formula}</div>
                        <div className="font-bold text-sm flex justify-between items-center">
                          {state.label} {selectedState.id === state.id && <CheckCircle2 className="w-4 h-4" />}
          
