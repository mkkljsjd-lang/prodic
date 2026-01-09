import React, { useState, useEffect, useRef } from 'react';
import { analyzeText, synthesizeSpeech } from './geminiService.ts';
import { LoadingStatus, AnalysisResult } from './types.ts';
import LanguageBadge from './LanguageBadge.tsx';

// Helper for base64 decoding
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper for PCM decoding (Gemini TTS returns raw PCM)
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<LoadingStatus>(LoadingStatus.IDLE);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [time, setTime] = useState(new Date());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);

  // Digital Clock Timer
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // API Key Check
  useEffect(() => {
    const checkKey = async () => {
      if (process.env.API_KEY) {
        setHasKey(true);
        return;
      }
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      } else {
        setHasKey(false);
      }
    };
    checkKey();
  }, []);

  // Theme Persistence
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleConnectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      // Assume success after trigger to mitigate race condition
      setHasKey(true);
    }
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || status === LoadingStatus.LOADING) return;

    setStatus(LoadingStatus.LOADING);
    setError(null);

    try {
      const content = await analyzeText(input);
      setResult({
        content,
        timestamp: Date.now(),
        input: input
      });
      setStatus(LoadingStatus.SUCCESS);
    } catch (err: any) {
      console.error("Analysis Error:", err);
      const msg = err.message || '';
      if (msg.includes("Requested entity was not found")) {
        setHasKey(false);
      }
      setError(msg || 'Something went wrong');
      setStatus(LoadingStatus.ERROR);
    }
  };

  const handleSpeak = async () => {
    if (!result || isSpeaking) return;
    setIsSpeaking(true);
    
    try {
      const audioBase64 = await synthesizeSpeech(result.input);
      if (!audioBase64) throw new Error("No audio data received");

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const ctx = audioContextRef.current;
      const audioBytes = decodeBase64(audioBase64);
      const audioBuffer = await decodeAudioData(audioBytes, ctx, 24000, 1);
      
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => setIsSpeaking(false);
      source.start();
    } catch (err) {
      console.error("Speak Error:", err);
      setIsSpeaking(false);
    }
  };

  const clearInput = () => {
    setInput('');
    setResult(null);
    setStatus(LoadingStatus.IDLE);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  };

  // Connection Overlay UI
  if (hasKey === false) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#1e293b]/50 border border-white/10 rounded-[2.5rem] p-10 backdrop-blur-3xl shadow-2xl text-center animate-in zoom-in-95 duration-500">
          <div className="w-20 h-20 bg-blue-600/20 border border-blue-500/30 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-[0_0_30px_rgba(37,99,235,0.2)]">
            <i className="fas fa-shield-halved text-4xl text-blue-400"></i>
          </div>
          <h2 className="text-3xl font-black text-white mb-4 tracking-tight">Secure Connection</h2>
          <p className="text-slate-400 mb-10 text-lg leading-relaxed">
            Linguist Pro requires a Gemini API key to perform advanced linguistic analysis. Connect your key to begin.
          </p>
          
          <button 
            onClick={handleConnectKey}
            className="w-full py-5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-2xl shadow-xl shadow-blue-900/40 transition-all active:scale-[0.98] text-lg flex items-center justify-center gap-3 mb-6"
          >
            <i className="fas fa-key"></i>
            Connect Gemini API
          </button>
          
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-slate-500 text-sm hover:text-blue-400 transition-colors underline decoration-slate-800"
          >
            Learn about API billing & setup
          </a>

          <div className="mt-12 flex items-center justify-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-600">Encrypted Session</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen transition-colors duration-500 bg-[#0f172a] text-white selection:bg-blue-500/30">
      {/* Top Navigation Bar - High-Fidelity HUD Design */}
      <nav className="sticky top-0 z-[100] w-full px-6 py-3 flex items-center justify-between bg-gradient-to-b from-[#0f172a] to-transparent">
        <div className="flex items-center gap-2">
          <button className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(37,99,235,0.4)] active:scale-90 transition-all">
            <i className="fas fa-language text-white text-sm"></i>
          </button>
          <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-pulse shadow-[0_0_8px_#22d3ee]"></div>
        </div>
        
        {/* HUD Clock Pill */}
        <div className="flex flex-col items-center bg-[#050505]/80 px-5 py-1.5 rounded-full border border-white/10 shadow-2xl backdrop-blur-xl min-w-[130px] border-t-white/10">
          <div className="flex items-center gap-1 mb-0.5">
            <span className="text-[7px] font-black uppercase tracking-[0.2em] text-cyan-400/90">Live HUD</span>
            <div className="w-0.5 h-0.5 bg-cyan-400 rounded-full animate-pulse"></div>
          </div>
          <span className="font-mono text-sm font-bold text-white tracking-[0.05em]">
            {formatTime(time)}
          </span>
        </div>
        
        <button 
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="w-8 h-8 flex items-center justify-center text-amber-400 hover:bg-white/5 rounded-full transition-all"
        >
          <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-base`}></i>
        </button>
      </nav>

      <div className="flex flex-col items-center pt-4 pb-16 px-4 max-w-md mx-auto">
        {/* Header - Compact Small Look */}
        <header className="mb-8 w-full flex flex-col items-center animate-in fade-in slide-in-from-top-6 duration-700">
          <div className="flex items-center gap-4 mb-6">
            <div className="bg-blue-600 w-20 h-20 rounded-[1.8rem] shadow-[0_0_30px_rgba(37,99,235,0.3)] flex flex-col items-center justify-center relative transition-all duration-500 hover:scale-105">
              <div className="flex items-baseline gap-0.5 text-white">
                <span className="text-3xl font-black">A</span>
                <span className="text-2xl font-medium opacity-90">文</span>
              </div>
              <div className="mt-1 border border-white/60 rounded px-1.5 py-0.5 backdrop-blur-sm">
                <span className="text-[9px] font-black tracking-[0.1em] leading-none text-white">PRO</span>
              </div>
            </div>
            
            <div className="flex flex-col text-left">
              <h1 className="text-5xl font-black text-white leading-[0.8] tracking-tighter">Linguist</h1>
              <h1 className="text-5xl font-black text-white leading-[0.8] tracking-tighter">Pro</h1>
            </div>
          </div>
          
          <p className="text-slate-400 text-lg max-w-xs text-center leading-tight font-medium tracking-tight">
            Your intelligent companion for grammar analysis and translations in 
            <span className="text-[#10b981] font-bold"> Urdu</span>, 
            <span className="text-[#f59e0b] font-bold"> Arabic</span>, and 
            <span className="text-[#ef4444] font-bold"> Burmese</span>.
          </p>
        </header>

        {/* Search/Input Area - Smaller Compact Card */}
        <div className="w-full bg-[#1e293b]/40 rounded-[2rem] shadow-2xl p-6 mb-10 border border-white/10 backdrop-blur-xl relative overflow-hidden">
          {status === LoadingStatus.LOADING && (
            <div className="absolute inset-0 bg-blue-500/10 animate-scan-line pointer-events-none z-10 h-1 shadow-[0_0_15px_#3b82f6]"></div>
          )}
          <form onSubmit={handleAnalyze} className="relative z-20">
            <div className="bg-[#0f172a]/90 rounded-2xl border border-slate-800/50 p-1.5 flex items-center focus-within:border-blue-500/40 transition-all">
              <input
                type="text"
                className="w-full pl-4 py-3 bg-transparent focus:outline-none text-lg text-white placeholder:text-slate-600 font-medium"
                placeholder="Type a word..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={status === LoadingStatus.LOADING || !input.trim()}
                className="ml-2 px-5 py-3 bg-[#1e293b] hover:bg-[#334155] disabled:opacity-50 text-white font-bold rounded-xl shadow-xl transition-all flex items-center gap-2 active:scale-95 group"
              >
                {status === LoadingStatus.LOADING ? (
                  <i className="fas fa-spinner fa-spin text-blue-400"></i>
                ) : (
                  <i className="fas fa-bolt text-blue-400 group-hover:scale-110 transition-transform"></i>
                )}
                <span className="text-base tracking-tight">Analyze</span>
              </button>
            </div>
          </form>
          
          {/* Staggered Language Layout: 2 top, 1 bottom */}
          <div className="mt-8 flex flex-col items-center gap-3">
            <div className="flex gap-4">
              <LanguageBadge label="URDU" color="bg-[#10b981]" glow="shadow-[#10b981]/60" />
              <LanguageBadge label="ARABIC" color="bg-[#f59e0b]" glow="shadow-[#f59e0b]/60" />
            </div>
            <LanguageBadge label="BURMESE" color="bg-[#ef4444]" glow="shadow-[#ef4444]/60" />
          </div>
        </div>

        <main className="w-full space-y-8 min-h-[300px]">
          {status === LoadingStatus.IDLE && !result && (
            <div className="text-center py-16 bg-[#1e293b]/10 rounded-[2.5rem] border border-white/5 animate-in fade-in zoom-in-95 duration-500">
              <div className="bg-[#1e293b] w-16 h-16 rounded-[1.5rem] flex items-center justify-center mx-auto mb-5 shadow-xl border border-white/10">
                <i className="fas fa-terminal text-3xl text-slate-600"></i>
              </div>
              <h3 className="text-base font-bold text-slate-500 uppercase tracking-widest">Engine Ready</h3>
              <p className="text-slate-600 text-base font-medium">Waiting for input...</p>
            </div>
          )}

          {status === LoadingStatus.LOADING && (
            <div className="text-center py-16 relative">
              <div className="absolute inset-0 bg-blue-500/5 blur-[40px] animate-pulse-glow rounded-full"></div>
              <div className="relative z-10">
                <div className="w-20 h-20 rounded-full border-4 border-slate-800 border-t-cyan-400 animate-spin mx-auto shadow-[0_0_20px_rgba(34,211,238,0.3)]"></div>
                <div className="mt-8">
                  <p className="text-base font-black text-cyan-400 tracking-[0.3em] uppercase animate-pulse">Scanning...</p>
                </div>
              </div>
            </div>
          )}

          {status === LoadingStatus.ERROR && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-[2rem] p-8 text-center animate-in zoom-in-95 duration-300">
              <i className="fas fa-exclamation-triangle text-3xl text-red-500 mb-4"></i>
              <p className="text-red-400 text-base mb-6">{error}</p>
              <div className="flex gap-4 justify-center">
                <button 
                  onClick={() => handleAnalyze()}
                  className="px-8 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all"
                >
                  Retry
                </button>
                <button 
                  onClick={() => setHasKey(false)}
                  className="px-8 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all"
                >
                  Change Key
                </button>
              </div>
            </div>
          )}

          {status === LoadingStatus.SUCCESS && result && (
            <article className="animate-in fade-in slide-in-from-bottom-8 duration-700">
              <div className="bg-[#1e293b]/50 rounded-[2.5rem] p-8 border border-white/10 backdrop-blur-2xl shadow-2xl relative overflow-hidden">
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                      <i className="fas fa-microchip text-white text-xs"></i>
                    </div>
                    <div>
                      <h2 className="text-base font-black text-white uppercase tracking-tight">Report</h2>
                      <p className="text-slate-500 font-mono text-[8px] opacity-70">ID: {result.timestamp}</p>
                    </div>
                  </div>
                  <button onClick={clearInput} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg transition-all border border-white/5">
                    <i className="fas fa-trash-alt text-sm"></i>
                  </button>
                </div>
                
                <div className="bg-[#0f172a]/90 rounded-xl p-5 mb-6 border border-slate-800 border-l-4 border-l-blue-500 flex justify-between items-center group relative overflow-hidden">
                  <div className="relative z-10">
                    <p className="text-slate-500 text-[8px] font-black uppercase tracking-[0.3em] mb-1">Segment</p>
                    <p className="text-lg font-bold text-white italic">"{result.input}"</p>
                  </div>
                  
                  {/* Pronunciation/Mining Button */}
                  <button 
                    onClick={handleSpeak}
                    disabled={isSpeaking}
                    title="Mining Pronunciation"
                    className="relative z-10 w-10 h-10 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 rounded-full flex items-center justify-center transition-all active:scale-90 disabled:opacity-50 border border-blue-500/20"
                  >
                    {isSpeaking ? (
                      <div className="flex gap-0.5 items-center justify-center">
                        <div className="w-0.5 h-3 bg-blue-400 animate-pulse"></div>
                        <div className="w-0.5 h-4 bg-blue-400 animate-pulse" style={{animationDelay: '0.1s'}}></div>
                        <div className="w-0.5 h-2 bg-blue-400 animate-pulse" style={{animationDelay: '0.2s'}}></div>
                      </div>
                    ) : (
                      <i className="fas fa-volume-up text-base"></i>
                    )}
                  </button>
                  
                  {/* Decorative background glow for mining area */}
                  <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-blue-600/5 to-transparent pointer-events-none"></div>
                </div>

                <div className="markdown-content text-slate-300 text-base leading-snug space-y-4">
                   {result.content.split('\n').map((line, i) => {
                    if (line.startsWith('### ')) return <h2 key={i} className="text-lg font-bold text-white mb-4 mt-8 border-l-4 border-blue-600 pl-3 bg-blue-600/10 py-2 rounded-r-lg">{line.replace('### ', '').replace(/\*\*/g, '').trim()}</h2>;
                    if (line.startsWith('* ')) return <div key={i} className="flex gap-3 mb-2 pl-3"><span className="text-blue-500 font-bold">•</span><p className="text-base">{line.replace('* ', '')}</p></div>;
                    if (line.includes('|') && !line.includes('---')) {
                       const cells = line.split('|').filter(c => c.trim().length > 0).map(c => c.trim());
                       return <div key={i} className="grid grid-cols-2 gap-3 bg-white/5 p-3 rounded-lg mb-3 border border-white/10">
                        {cells.map((cell, ci) => (
                          <div key={ci} className="flex flex-col">
                            <span className="text-[7px] font-black uppercase tracking-widest text-slate-500 mb-0.5">{ci === 0 ? "Key" : "Status"}</span>
                            <span className={ci === 0 ? "font-bold text-slate-300 text-sm" : "text-blue-400 font-bold text-sm"}>{cell}</span>
                          </div>
                        ))}
                       </div>;
                    }
                    return line.trim() ? <p key={i} className="mb-3 pl-3 border-l border-slate-800/50 ml-1 text-slate-400 text-sm">{line}</p> : <div key={i} className="h-2" />;
                  })}
                </div>

                <footer className="mt-12 pt-6 border-t border-white/10 flex justify-between items-center text-slate-600 font-mono text-[8px] tracking-widest uppercase opacity-60">
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse shadow-[0_0_5px_#22c55e]"></div>
                    <span>Online</span>
                  </div>
                  <span>L-HUD v4.5</span>
                </footer>
              </div>
            </article>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;