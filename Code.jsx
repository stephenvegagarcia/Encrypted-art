import React, { useState, useEffect, useMemo } from 'react';
import { 
  Sparkles, Zap, Box, Layers, RefreshCw, Info, 
  AlertTriangle, Download, Cpu, Binary, Palette,
  CheckCircle2, ShieldCheck, Activity, Key, Settings, X,
  ExternalLink, Cloud, History, Trash2, Database,
  Lock, Unlock, Fingerprint, Shield, ShieldAlert, 
  FileLock2, Globe, LockKeyhole, QrCode, Share2, Smartphone
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  deleteDoc, 
  doc 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from 'firebase/auth';

// --- Configuration ---
const apiKey = ""; 
const appId = typeof __app_id !== 'undefined' ? __app_id : 'quantum-secure-vault';
const firebaseConfig = JSON.parse(__firebase_config);

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const BELL_STATES = [
  { id: 'phi_plus', formula: '1/√2 |00⟩ + |11⟩', label: 'Harmony Basis', style: 'symmetrical holographic resonance, fluid light' },
  { id: 'phi_minus', formula: '1/√2 |00⟩ - |11⟩', label: 'Inversion Basis', style: 'phase-shifted dark matter, contrast voids' },
  { id: 'psi_plus', formula: '1/√2 |01⟩ + |10⟩', label: 'Entangle Basis', style: 'complex interwoven neural lattices, hyper-fibers' },
  { id: 'psi_minus', formula: '1/√2 |01⟩ - |10⟩', label: 'Singlet Basis', style: 'explosive rotational torque, crystalline shards' }
];

const App = () => {
  const [user, setUser] = useState(null);
  const [selectedState, setSelectedState] = useState(BELL_STATES[0]);
  const [entropy, setEntropy] = useState(90);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [imageHash, setImageHash] = useState(null); 
  const [qData, setQData] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('generator');
  const [showQR, setShowQR] = useState(null); // Document ID for QR

  // --- Cryptographic SHA-256 Generator ---
  const computeSHA256 = async (str) => {
    const msgUint8 = new TextEncoder().encode(str); 
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
  };

  // --- Auth Protocol ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) { console.error("Security Breach during Auth", err); }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // --- Gallery Sync ---
  useEffect(() => {
    if (!user) return;
    const galleryCol = collection(db, 'artifacts', appId, 'public', 'data', 'gallery');
    const unsubscribe = onSnapshot(galleryCol, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setGallery(items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));
    });
    return () => unsubscribe();
  }, [user]);

  const generateSecureArt = async () => {
    setLoading(true);
    setError(null);
    setImageHash(null);
    try {
      const measurement = ['00', '01', '10', '11'][Math.floor(Math.random() * 4)];
      const hash = Math.random().toString(36).substring(2, 12).toUpperCase();
      const results = { measurement, fidelity: (Math.random() * 0.1 + 0.9).toFixed(5), hash, timestamp: Date.now() };
      setQData(results);

      const promptText = `Rare abstract quantum digital imagery. Basis: ${selectedState.label}. Entropy: ${entropy}%. Stochastic noise, high encryption glitch textures, 8k resolution.`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instances: [{ prompt: promptText }], parameters: { sampleCount: 1 } })
      });

      if (!response.ok) throw new Error("API Connection Insecure");

      const result = await response.json();
      const base64Data = result.predictions?.[0]?.bytesBase64Encoded;

      if (base64Data) {
        const fullImage = `data:image/png;base64,${base64Data}`;
        setGeneratedImage(fullImage);
        const signature = await computeSHA256(base64Data);
        setImageHash(signature);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const lockInCloud = async () => {
    if (!user || !generatedImage || !imageHash) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'gallery'), {
        image: generatedImage,
        signature: imageHash,
        metadata: {
          basis: selectedState.label,
          formula: selectedState.formula,
          hash: qData.hash,
          entropy: entropy,
          secure_protocol: 'HTTPS/TLS 1.3'
        },
        creator: user.uid,
        timestamp: Date.now()
      });
      setToastMsg("Asset Encrypted & Locked");
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (err) {
      setError("Cloud Encryption Error");
    } finally {
      setSaving(false);
    }
  };

  const shareToMobile = async (item) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Quantum Art - ${item.metadata.hash}`,
          text: `Check out this rare quantum art piece encrypted with SHA-256. Hash: ${item.metadata.hash}`,
          url: window.location.href,
        });
      } catch (err) {
        console.log("Share failed or cancelled");
      }
    } else {
      // Fallback: Show QR Modal
      setShowQR(item);
    }
  };

  const downloadArt = (imgUrl, hash) => {
    const link = document.createElement('a');
    link.href = imgUrl;
    link.download = `Secure_Art_${hash}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#010204] text-slate-100 font-sans p-4 md:p-10 selection:bg-green-500/30">
      
      {/* QR Sync Modal */}
      {showQR && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-6">
          <div className="bg-slate-900 border border-white/10 w-full max-w-sm rounded-[2.5rem] p-8 text-center animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-sm font-black uppercase tracking-widest text-green-500 flex items-center gap-2">
                <Smartphone className="w-4 h-4" /> Mobile Sync
              </h2>
              <button onClick={() => setShowQR(null)} className="p-2 hover:bg-white/5 rounded-full"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="bg-white p-4 rounded-3xl mb-6 inline-block shadow-[0_0_30px_rgba(255,255,255,0.1)]">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(window.location.href)}&color=05070a`} 
                alt="QR Link" 
                className="w-40 h-40"
              />
            </div>
            
            <p className="text-[10px] text-slate-400 leading-relaxed mb-6 font-mono uppercase tracking-tight">
              Scan this bridge to open the Secure Algiryun on your phone. From there, you can long-press the art to save it directly to your camera roll.
            </p>
            
            <button 
              onClick={() => setShowQR(null)}
              className="w-full bg-white text-black py-4 rounded-2xl font-black text-xs tracking-widest uppercase"
            >
              Close Portal
            </button>
          </div>
        </div>
      )}

      {showToast && (
        <div className="fixed top-8 right-8 z-50 bg-green-600 text-white px-6 py-4 rounded-2xl shadow-[0_0_50px_rgba(34,197,94,0.3)] flex items-center gap-3 animate-in fade-in slide-in-from-right-4 border border-green-400/20">
          <ShieldCheck className="w-5 h-5" />
          <span className="font-bold text-xs uppercase tracking-tighter">{toastMsg}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-10">
        
        {/* Secure Header */}
        <header className="flex flex-col lg:flex-row justify-between items-center gap-6 border-b border-white/5 pb-10">
          <div className="flex items-center gap-5">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-green-500 to-cyan-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
              <div className="relative p-4 bg-black rounded-2xl border border-white/10">
                <LockKeyhole className="w-8 h-8 text-green-400 animate-pulse" />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tighter uppercase italic flex items-center gap-3">
                SECURE ALGIRYUN <span className="text-[10px] not-italic font-mono bg-green-500/10 text-green-500 px-2 py-1 rounded border border-green-500/20">V5.4</span>
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <Globe className="w-3 h-3 text-slate-600" />
                <p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">Mobile Sync Protocol: Active</p>
              </div>
            </div>
          </div>

          <div className="flex bg-white/5 p-1 rounded-2xl border border-white/10">
            <button onClick={() => setTab('generator')} className={`px-8 py-3 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${tab === 'generator' ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}>
              <Zap className="w-4 h-4" /> GENERATE
            </button>
            <button onClick={() => setTab('gallery')} className={`px-8 py-3 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${tab === 'gallery' ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}>
              <Database className="w-4 h-4" /> SECURE GALLERY
            </button>
          </div>
        </header>

        {tab === 'generator' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            
            {/* Security Controls */}
            <section className="lg:col-span-4 space-y-6">
              <div className="bg-white/[0.02] border border-white/10 rounded-[2.5rem] p-8 space-y-10">
                
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
                    <Shield className="w-3 h-3" /> Basis Security Layer
                  </label>
                  <div className="space-y-2">
                    {BELL_STATES.map(state => (
                      <button key={state.id} onClick={() => setSelectedState(state)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all ${selectedState.id === state.id ? 'bg-green-500/10 border-green-500 text-green-400' : 'bg-black/40 border-white/5 text-slate-500 hover:border-white/20'}`}>
                        <div className="text-[9px] font-mono opacity-50">{state.formula}</div>
                        <div className="font-bold text-sm">{state.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em]">Entropy Encryption</label>
                    <span className="text-xl font-mono text-green-400 font-bold">{entropy}%</span>
                  </div>
                  <input type="range" value={entropy} onChange={e => setEntropy(e.target.value)} className="w-full h-1.5 bg-white/10 rounded-full appearance-none accent-green-500 cursor-pointer" />
                </div>

                <button onClick={generateSecureArt} disabled={loading}
                  className="w-full py-5 bg-white text-black rounded-2xl font-black text-xs tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-3 hover:bg-green-400 shadow-2xl disabled:opacity-30">
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Lock className="w-5 h-5 fill-current" />}
                  {loading ? 'Performing Handshake...' : 'Generate Encrypted Art'}
                </button>
              </div>

              {imageHash && (
                <div className="bg-green-500/5 border border-green-500/10 p-6 rounded-[2rem] space-y-4 animate-in slide-in-from-bottom-4">
                  <div className="flex items-center gap-3">
                    <Fingerprint className="w-5 h-5 text-green-500" />
                    <span className="text-[10px] font-black uppercase text-green-200 tracking-widest">SHA-256 Signature</span>
                  </div>
                  <p className="font-mono text-[9px] text-green-800 break-all leading-relaxed uppercase bg-black/40 p-3 rounded-lg border border-green-500/10">
                    {imageHash}
                  </p>
                </div>
              )}
            </section>

            {/* Encrypted Viewer */}
            <section className="lg:col-span-8">
              <div className="relative aspect-[4/3] bg-black rounded-[3rem] border border-white/5 overflow-hidden shadow-2xl group">
                
                {loading && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl">
                    <div className="relative">
                      <div className="w-32 h-32 border border-green-500/20 border-t-green-500 rounded-full animate-spin"></div>
                      <ShieldAlert className="absolute inset-0 m-auto w-10 h-10 text-green-400 animate-pulse" />
                    </div>
                    <p className="mt-10 font-mono text-[9px] text-green-500 tracking-[0.6em] uppercase animate-pulse">Requesting Secure Token...</p>
                  </div>
                )}

                {!generatedImage && !loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-800 p-20 text-center">
                    <Lock className="w-16 h-16 opacity-5 mb-8" />
                    <h2 className="text-xl font-black uppercase tracking-[0.4em]">Vault Locked</h2>
                    <p className="text-xs max-w-xs mt-2 opacity-40 italic">Run the quantum security protocol to decrypt a new visual asset.</p>
                  </div>
                )}

                {generatedImage && (
                  <div className="absolute inset-0 animate-in fade-in duration-1000">
                    <img src={generatedImage} className="w-full h-full object-cover transition-all duration-700" alt="Encrypted Art" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
                    
                    <div className="absolute bottom-10 left-10 right-10 flex flex-col md:flex-row justify-between items-end gap-6">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-green-500 text-black text-[9px] font-black uppercase rounded">Secure Asset</span>
                          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Hash ID: {qData?.hash}</span>
                        </div>
                        <h3 className="text-4xl font-black italic tracking-tighter uppercase">{selectedState.label}</h3>
                        <p className="text-[10px] text-slate-400 font-mono">Mobile Sync Ready // Quantum Entropy: {entropy}%</p>
                      </div>

                      <div className="flex gap-3 w-full md:w-auto">
                        <button onClick={lockInCloud} disabled={saving} className="flex-1 md:flex-none bg-green-600 hover:bg-green-500 text-white px-8 py-5 rounded-2xl font-black text-xs flex items-center justify-center gap-3 transition-all disabled:opacity-50 shadow-xl">
                          {saving ? <RefreshCw className="animate-spin w-4 h-4" /> : <FileLock2 className="w-4 h-4" />}
                          {saving ? 'ENCRYPTING...' : 'LOCK IN CLOUD'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Secure Gallery */
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8 animate-in fade-in duration-700">
            {gallery.length === 0 ? (
              <div className="col-span-full py-60 text-center text-slate-800 flex flex-col items-center gap-4">
                <Database className="w-12 h-12 opacity-10" />
                <p className="text-xs font-black uppercase tracking-[0.4em]">Gallery Vault Empty</p>
              </div>
            ) : (
              gallery.map(item => (
                <div key={item.id} className="bg-white/[0.02] border border-white/5 rounded-[3rem] overflow-hidden group hover:border-green-500/30 transition-all shadow-xl">
                  <div className="relative aspect-square">
                    <img src={item.image} className="w-full h-full object-cover transition-all duration-700" alt="Rare Asset" />
                    <div className="absolute inset-0 bg-black/95 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-8 text-center gap-4">
                      <div className="w-full">
                        <p className="text-[8px] font-black text-green-500 uppercase tracking-widest mb-2">Security Verification</p>
                        <p className="text-[7px] font-mono text-green-800 break-all bg-black p-3 rounded-xl border border-green-500/10 select-all">
                          {item.signature}
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 w-full">
                        <button 
                          onClick={() => downloadArt(item.image, item.metadata?.hash)}
                          className="py-3 bg-white text-black rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-slate-200"
                        >
                          <Download className="w-4 h-4 mx-auto mb-1" /> Save
                        </button>
                        <button 
                          onClick={() => shareToMobile(item)}
                          className="py-3 bg-green-600 text-white rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-green-500"
                        >
                          <Smartphone className="w-4 h-4 mx-auto mb-1" /> Phone
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="p-8 space-y-4">
                     <div className="flex justify-between items-center">
                        <h4 className="font-black text-white text-lg tracking-tighter uppercase italic truncate">#{item.metadata?.hash}</h4>
                        <div className="flex gap-2">
                           <ShieldCheck className="w-4 h-4 text-green-500" />
                        </div>
                     </div>
                     <p className="text-[9px] font-mono text-slate-500 uppercase leading-relaxed">
                        Entropy: {item.metadata?.entropy}% | Basis: {item.metadata?.basis}
                     </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

      </div>

      <footer className="mt-20 py-10 border-t border-white/5 flex justify-between items-center text-[9px] text-slate-700 font-mono tracking-[0.4em] uppercase">
        <p>Quantum-Algiryun v5.4 // Phone Sync</p>
        <div className="flex gap-10 items-center">
          <span className="flex items-center gap-2 text-green-900"><QrCode className="w-3 h-3" /> QR SYNC ACTIVE</span>
          <span>© 2026 // MOBILE BRIDGE PROTOCOL</span>
        </div>
      </footer>
    </div>
  );
};

export default App;

