import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, Square, Globe, Check, AlertCircle, ArrowLeft, ArrowRight, 
  Copy, Download, RefreshCw, Layers, Shield, Sparkles, Target, 
  Palette, Type, Sliders, Moon, Sun, Volume2, Trash2
} from 'lucide-react';

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || "";

export default function App() {
  // Top-level global state variables
  const [currentStep, setCurrentStep] = useState('landing');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [scrapedContent, setScrapedContent] = useState('');
  const [brandData, setBrandData] = useState(null);

  // Loading Screen states
  const [activeLoadingText, setActiveLoadingText] = useState('Analyzing your voice signature...');
  const [progressBarFill, setProgressBarFill] = useState(0);

  // App Utilities
  const [isRecording, setIsRecording] = useState(false);
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [isScraped, setIsScraped] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [generationError, setGenerationError] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [toasts, setToasts] = useState([]);
  
  // Dashboard Workspace Nav
  const [activeWorkspaceIdx, setActiveWorkspaceIdx] = useState(0);

  // Workspace 3 Mockup Customizations
  const [mockupColors, setMockupColors] = useState({
    primary: '#1A1A1A',
    secondary: '#FFFFFF',
    accent: '#D4AF37',
    background: '#F5F2EB'
  });
  const [mockupDarkTheme, setMockupDarkTheme] = useState(false); // Light theme default for Warm Crafted Paper

  // Workspace 2 campaigns sub-tabs
  const [activeMatrixTab, setActiveMatrixTab] = useState('linkedin'); // 'linkedin', 'instagram', 'website'

  // Workspace 4 refinement
  const [refineRecording, setRefineRecording] = useState(false);
  const [refineTranscript, setRefineTranscript] = useState('');

  // Refs
  const recognitionRef = useRef(null);
  const refineRecognitionRef = useRef(null);
  const transcriptEndRef = useRef(null);

  // Load cache on load
  useEffect(() => {
    const cached = localStorage.getItem('voxbrand_data');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.company) {
          setBrandData(parsed);
          setMockupColors({
            primary: parsed.visual.primaryColor || '#1A1A1A',
            secondary: parsed.visual.secondaryColor || '#FFFFFF',
            accent: parsed.visual.accentColor || '#D4AF37',
            background: parsed.visual.backgroundColor || '#F5F2EB'
          });
          setCurrentStep('dashboard');
          addToast('cached', 'Restored brand deck from local storage.');
        }
      } catch (e) {
        console.error("Localstorage cache parse failed", e);
        localStorage.removeItem('voxbrand_data');
      }
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  // Dynamically load Google Fonts into head when brandData is available
  useEffect(() => {
    if (!brandData) return;
    const fontHeading = brandData.visual?.fontHeading || 'Playfair Display';
    const fontBody = brandData.visual?.fontBody || 'Inter';
    
    const fontLink = document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = `https://fonts.googleapis.com/css2?family=${fontHeading.replace(/\s+/g, '+')}:wght@400..800&family=${fontBody.replace(/\s+/g, '+')}:wght@300..700&display=swap`;
    document.head.appendChild(fontLink);
    
    return () => {
      document.head.removeChild(fontLink);
    };
  }, [brandData]);

  // Loading Screen logic: cycles texts and progress bar
  useEffect(() => {
    if (currentStep !== 'loading') return;

    // Progress bar fill to 85% over 12 seconds
    setProgressBarFill(0);
    const start = Date.now();
    const duration = 12000;
    
    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - start;
      const progress = Math.min((elapsed / duration) * 85, 85);
      setProgressBarFill(progress);
      if (elapsed >= duration) {
        clearInterval(progressInterval);
      }
    }, 100);

    // Dynamic text cycle every 2.5 seconds
    const dynamicTexts = [
      "Analyzing your voice signature...",
      "Mapping brand archetypes...",
      "Synthesizing cross-platform strategy...",
      "Engineering visual identity...",
      "Compiling your brand bible..."
    ];
    let textIndex = 0;
    setActiveLoadingText(dynamicTexts[0]);

    const textInterval = setInterval(() => {
      textIndex++;
      if (textIndex < dynamicTexts.length) {
        setActiveLoadingText(dynamicTexts[textIndex]);
      } else {
        setActiveLoadingText("Finalizing system outputs...");
      }
    }, 2500);

    return () => {
      clearInterval(progressInterval);
      clearInterval(textInterval);
    };
  }, [currentStep]);

  // Toast helper
  const addToast = (type, message) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 5);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500); // 4.5 seconds visibility
  };

  // Safe text copying with Toast trigger
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    addToast('copied', `Copied ${label} to clipboard.`);
  };

  // Safe DOM and regex clean for raw HTML scraped
  const cleanScrapedHtml = (rawHtml) => {
    let textContent = rawHtml.replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, '');
    textContent = textContent.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '');
    textContent = textContent.replace(/<[^>]*>/g, ' '); // Strip remaining tags
    textContent = textContent.replace(/\s+/g, ' ').trim(); // Normalize spaces

    if (textContent.length === 0) {
      throw new Error("No readable text content returned after filtering HTML.");
    }

    setScrapedContent(textContent.substring(0, 5000));
    setIsScraped(true);
    addToast('copied', `Scraped website context successfully (${textContent.substring(0, 5000).length} characters loaded).`);
  };

  // URL Scraper (AllOrigins with CodeTabs fallback chain!)
  const handleUrlFetch = async () => {
    if (!websiteUrl) return;
    setIsFetchingUrl(true);
    setScrapeError('');
    setIsScraped(false);

    let formattedUrl = websiteUrl.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = 'https://' + formattedUrl;
    }

    // Proxy 1: AllOrigins
    try {
      const response = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(formattedUrl)}`);
      if (!response.ok) throw new Error(`AllOrigins failed with status ${response.status}`);
      
      const json = await response.json();
      const rawHtml = json.contents;
      if (!rawHtml) throw new Error("Empty proxy wrapper returned.");
      
      cleanScrapedHtml(rawHtml);
    } catch (err) {
      console.warn("AllOrigins gateway failed. Attempting secondary CodeTabs proxy fallback...", err);
      
      // Proxy 2: CodeTabs CORS Proxy
      try {
        const response = await fetch(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(formattedUrl)}`);
        if (!response.ok) throw new Error(`CodeTabs failed with status ${response.status}`);
        
        const rawHtml = await response.text();
        if (!rawHtml || rawHtml.trim().length === 0) throw new Error("Empty proxy content returned.");
        
        cleanScrapedHtml(rawHtml);
      } catch (fallbackErr) {
        console.error("Proxy Fallback Chain failed completely:", fallbackErr);
        setScrapeError("Failed to crawl website URL. Please proceed manually.");
        addToast('errors', "URL Crawler gateway error.");
      }
    } finally {
      setIsFetchingUrl(false);
    }
  };

  // Speech Recognition (Main Input)
  const handleMainVoiceRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (isRecording) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => setIsRecording(true);
      rec.onend = () => setIsRecording(false);
      rec.onerror = (e) => {
        console.error("Speech Error:", e);
        setIsRecording(false);
        addToast('errors', 'Microphone access interrupted.');
      };
      rec.onresult = (e) => {
        let text = '';
        for (let i = 0; i < e.results.length; i++) {
          text += e.results[i][0].transcript + ' ';
        }
        setVoiceTranscript(text.trim());
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e) {
      console.error(e);
      setIsRecording(false);
    }
  };

  // Refine Voice Recording (Workspace 4)
  const handleRefineVoiceRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (refineRecording) {
      if (refineRecognitionRef.current) refineRecognitionRef.current.stop();
      setRefineRecording(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => setRefineRecording(true);
      rec.onend = () => setRefineRecording(false);
      rec.onerror = () => {
        setRefineRecording(false);
        addToast('errors', 'Refinement recorder failed.');
      };
      rec.onresult = (e) => {
        let text = '';
        for (let i = 0; i < e.results.length; i++) {
          text += e.results[i][0].transcript + ' ';
        }
        setRefineTranscript(text.trim());
      };

      refineRecognitionRef.current = rec;
      rec.start();
    } catch (e) {
      console.error(e);
      setRefineRecording(false);
    }
  };

  // Call OpenRouter API and trigger brand deck generation (SPEC COMPLIANT ERROR FALLBACKS CHAIN!)
  const executeOpenRouterCall = async (transcriptOverride = '') => {
    const activeTranscript = transcriptOverride || voiceTranscript;
    if (!activeTranscript || activeTranscript.trim().length <= 10) return;

    setCurrentStep('loading');
    setGenerationError('');

    const targetPrompt = `
    You are an elite brand design consultant and Chief Branding Officer.
    Analyze this startup raw input material and synthesize a world-class strategic brand identity system in Quiet Luxury, tactile paper design.

    STARTUP VISIONS & INPUTS:
    - Founder's voice transcript details: "${activeTranscript}"
    - Web Scraped context (if any): "${scrapedContent || 'No additional site scraped.'}"

    CRITICAL RULES:
    You MUST respond with a single, perfectly structured JSON object matching the exact structure below. 
    Do NOT wrap in markdown \`\`\`json blocks, do NOT write preambles or chat messages, and do NOT use nulls or empty strings.
    Ensure values like campaign list contain EXACTLY 10 arrays and linkedin contains 150+ words, instagram 100+ words, website 100+ words. Midjourney prompts must be 50+ words each.

    TARGET SCHEMA FORMAT:
    {
      "company": {
        "name": "Catchy startup name inspired by inputs",
        "tagline": "Provocative, memorable corporate tagline",
        "mission": "An inspiring, professional corporate mission statement (40-60 words)",
        "archetype": "Primary brand archetype (e.g. Creator, Outlaw, Sage, Rebel, Magician)",
        "archetypeDescription": "A robust, professional analysis of why this archetype aligns with the brand vision (50-80 words)"
      },
      "visual": {
        "primaryColor": "A premium luxury hex code matching quiet luxury paper feel (e.g. #1A1A1A or charcoal)",
        "secondaryColor": "A beautiful contrasting secondary light accent color hex (e.g. #D4AF37)",
        "accentColor": "A complementary rich accent color hex",
        "backgroundColor": "A soft high-end cream paper background hex (e.g. #F5F2EB)",
        "fontHeading": "A beautiful Google font name for headings (e.g. Playfair Display, Cinzel, Prata, Lora)",
        "fontBody": "A highly readable Google font name for body copy (e.g. Inter, Plus Jakarta Sans, Work Sans, Roboto)",
        "colorRationale": "A professional explanation of the chosen color palette matching the brand archetype (60-80 words)"
      },
      "typography": {
        "headingStyle": "Detailed styling for headings (size, weight, spacing details)",
        "bodyStyle": "Detailed layout structure guidelines for body and labels",
        "fontPairingRationale": "Branding rationale for pairing this heading and body font (40-60 words)"
      },
      "campaign": [
        {
          "phase": "Days 1-3",
          "theme": "A high-impact campaign core concept theme name",
          "linkedin": "A fully polished, professional LinkedIn post copy (MUST be 150+ words) detailing the campaign phase",
          "instagram": "An engaging, visually focused Instagram caption with premium hashtags (MUST be 100+ words)",
          "website": "A compelling landing page block copy or newsletter copy for this phase (MUST be 100+ words)"
        },
        ... MUST contain EXACTLY 10 objects representing phases in order (e.g. Days 1-3, Days 4-7, Weeks 2, etc.)
      ],
      "midjourneyPrompts": [
        "A highly detailed, cinematic, high-end Midjourney v6 prompt to generate the central Hero Website image matching the brand aesthetic. (MUST be 50+ words)",
        "A highly stylized, aesthetic Instagram square visual composition Midjourney prompt. (MUST be 50+ words)",
        "A wide-format LinkedIn banner graphic prompt representing the company archetype and layout. (MUST be 50+ words)",
        "A beautiful, high-contrast organic website background pattern or texture design prompt. (MUST be 50+ words)"
      ],
      "websiteHero": {
        "headline": "A captivating, high-impact landing page headline using Playfair Display style",
        "subheadline": "A supporting, persuasive subheadline outlining the immediate core value prop (20-30 words)",
        "ctaText": "Strong action-oriented CTA text (e.g. Claim Your Domain →)",
        "navItems": ["Features", "Roadmap", "Design Spec", "Utility Suite"]
      }
    }
    `;

    // CURATED SELECTION OF BEST CREATIVE & JSON COMPLIANT MODELS ON OPENROUTER
    const MODELS = [
      "anthropic/claude-3.5-sonnet",
      "google/gemini-2.5-pro",
      "deepseek/deepseek-chat",
      "google/gemini-2.5-flash",
      "meta-llama/llama-3.3-70b-instruct"
    ];

    for (const model of MODELS) {
      try {
        const res = await fetch(
          "https://openrouter.ai/api/v1/chat/completions",
          {
            method: "POST",
            headers: { 
              "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
              "Content-Type": "application/json",
              "HTTP-Referer": "https://voxbrand.com",
              "X-Title": "VoxBrand Suite"
            },
            body: JSON.stringify({
              model: model,
              messages: [{ role: "user", content: targetPrompt }],
              response_format: { type: "json_object" },
              temperature: 0.8,
              max_tokens: 4000
            })
          }
        );

        if (!res.ok) {
          const err = await res.json();
          console.warn(`${model} failed:`, err.error?.message);
          addToast('errors', `${model} failed: ${err.error?.message || "Completions limit."}`);
          continue;
        }

        const data = await res.json();
        let text = data.choices[0].message.content;

        // Bulletproof parsing fallback for wrapped JSON code blocks from any fallback models
        if (text.includes("```json")) {
          text = text.split("```json")[1].split("```")[0].trim();
        } else if (text.includes("```")) {
          text = text.split("```")[1].split("```")[0].trim();
        }

        const parsedBrand = JSON.parse(text);

        // Verify the parsed model satisfies standard arrays
        if (!parsedBrand.campaign || parsedBrand.campaign.length < 10) {
          throw new Error("AI returned less than 10 campaign roadmap phases.");
        }

        setBrandData(parsedBrand);
        setMockupColors({
          primary: parsedBrand.visual.primaryColor || '#1A1A1A',
          secondary: parsedBrand.visual.secondaryColor || '#FFFFFF',
          accent: parsedBrand.visual.accentColor || '#D4AF37',
          background: parsedBrand.visual.backgroundColor || '#F5F2EB'
        });
        setMockupDarkTheme(false); // Reset to Light default
        setActiveWorkspaceIdx(0);
        localStorage.setItem('voxbrand_data', JSON.stringify(parsedBrand));
        
        addToast('cached', "Brand strategy crystallized successfully!");
        setCurrentStep('dashboard');
        return; // Success, exit function!

      } catch (e) {
        console.warn(`${model} threw an error, trying next...`, e);
        addToast('errors', `${model} query failed. Trying fallback...`);
      }
    }

    // If all models failed in the chain
    setGenerationError("All OpenRouter models failed. Check your API key and quota.");
    setCurrentStep('input');
    addToast('errors', "All OpenRouter models failed. Please check key/quota.");
  };

  // Workspace 4: Regenerate brand kit with refined inputs
  const handleRegenerateBrandKit = () => {
    if (!refineTranscript || refineTranscript.trim().length === 0) {
      addToast('errors', "Record a voice refinement note first.");
      return;
    }
    const combinedTranscript = `${voiceTranscript}\n\n[REFINEMENT FEEDBACK]:\n${refineTranscript}`;
    setVoiceTranscript(combinedTranscript);
    setRefineTranscript('');
    executeOpenRouterCall(combinedTranscript);
  };

  // Workspace 4: Export Beautiful self-contained offline Brand Kit HTML file
  const handleDownloadBrandKitHtml = () => {
    if (!brandData) return;

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>VoxBrand Identity Report — ${brandData.company.name}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&family=Playfair+Display:ital,wght@0,700;0,800;1,700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #F5F2EB; color: #1A1A1A; }
    h1, h2, h3, h4 { font-family: 'Playfair Display', serif; }
  </style>
</head>
<body class="p-8 md:p-16 max-w-5xl mx-auto space-y-12">
  <header class="border-b border-[#E6E1D5] pb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
    <div>
      <span class="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Crystallized Startup Identity</span>
      <h1 class="text-5xl font-black text-[#1A1A1A] mt-1">${brandData.company.name}</h1>
      <p class="text-xl italic text-[#D4AF37] mt-2">"${brandData.company.tagline}"</p>
    </div>
    <div class="px-4 py-2 rounded border border-[#E6E1D5] bg-white text-xs text-[#1A1A1A] font-mono">
      Archetype: <span class="text-[#D4AF37] font-semibold">${brandData.company.archetype}</span>
    </div>
  </header>

  <section class="grid grid-cols-1 md:grid-cols-2 gap-8">
    <div class="bg-white border border-[#E6E1D5] rounded-xl p-8 space-y-4 shadow-sm">
      <h2 class="text-2xl font-bold text-[#1A1A1A]">The Strategic Core</h2>
      <p class="text-sm leading-relaxed text-[#6E6E66]"><strong class="text-[#1A1A1A] block mb-1">Mission Statement:</strong> ${brandData.company.mission}</p>
      <p class="text-sm leading-relaxed text-[#6E6E66]"><strong class="text-[#1A1A1A] block mb-1">Archetype Profile:</strong> ${brandData.company.archetypeDescription}</p>
    </div>

    <div class="bg-white border border-[#E6E1D5] rounded-xl p-8 space-y-6 shadow-sm">
      <h2 class="text-2xl font-bold text-[#1A1A1A]">Visual Design Guidelines</h2>
      <div class="grid grid-cols-2 gap-4">
        <div class="p-3 bg-[#FAF9F6] border border-[#E6E1D5] rounded-lg">
          <div class="w-full h-8 rounded mb-2" style="background-color: ${brandData.visual.primaryColor}"></div>
          <span class="text-xs font-semibold block text-[#1A1A1A]">Primary accent</span>
          <span class="text-[10px] text-[#D4AF37] font-mono">${brandData.visual.primaryColor}</span>
        </div>
        <div class="p-3 bg-[#FAF9F6] border border-[#E6E1D5] rounded-lg">
          <div class="w-full h-8 rounded mb-2" style="background-color: ${brandData.visual.secondaryColor}"></div>
          <span class="text-xs font-semibold block text-[#1A1A1A]">Secondary accent</span>
          <span class="text-[10px] text-[#D4AF37] font-mono">${brandData.visual.secondaryColor}</span>
        </div>
        <div class="p-3 bg-[#FAF9F6] border border-[#E6E1D5] rounded-lg">
          <div class="w-full h-8 rounded mb-2" style="background-color: ${brandData.visual.accentColor}"></div>
          <span class="text-xs font-semibold block text-[#1A1A1A]">Highlight accent</span>
          <span class="text-[10px] text-[#D4AF37] font-mono">${brandData.visual.accentColor}</span>
        </div>
        <div class="p-3 bg-[#FAF9F6] border border-[#E6E1D5] rounded-lg">
          <div class="w-full h-8 rounded mb-2" style="background-color: ${brandData.visual.backgroundColor}"></div>
          <span class="text-xs font-semibold block text-[#1A1A1A]">Theme Base Cream</span>
          <span class="text-[10px] text-[#D4AF37] font-mono">${brandData.visual.backgroundColor}</span>
        </div>
      </div>
      <p class="text-xs leading-relaxed text-[#6E6E66]"><strong>Design Rationale:</strong> ${brandData.visual.colorRationale}</p>
    </div>
  </section>

  <section class="bg-white border border-[#E6E1D5] rounded-xl p-8 space-y-6 shadow-sm">
    <h2 class="text-2xl font-bold text-[#1A1A1A]">Cross-Platform Campaign Roadmap (10 Phases)</h2>
    <div class="space-y-6">
      ${brandData.campaign.map((c, i) => `
        <div class="border-l-2 border-[#D4AF37] pl-6 space-y-2">
          <span class="px-2.5 py-0.5 rounded bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-bold uppercase tracking-wider">${c.phase} — ${c.theme}</span>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            <div class="bg-[#FAF9F6] p-4 rounded border border-[#E6E1D5]">
              <strong class="text-xs text-[#1A1A1A] block mb-1">LinkedIn Post</strong>
              <p class="text-xs text-[#6E6E66] leading-relaxed font-light">${c.linkedin}</p>
            </div>
            <div class="bg-[#FAF9F6] p-4 rounded border border-[#E6E1D5]">
              <strong class="text-xs text-[#1A1A1A] block mb-1">Instagram Post</strong>
              <p class="text-xs text-[#6E6E66] leading-relaxed font-light">${c.instagram}</p>
            </div>
            <div class="bg-[#FAF9F6] p-4 rounded border border-[#E6E1D5]">
              <strong class="text-xs text-[#1A1A1A] block mb-1">Website Landing copy</strong>
              <p class="text-xs text-[#6E6E66] leading-relaxed font-light">${c.website}</p>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  </section>

  <section class="grid grid-cols-1 md:grid-cols-2 gap-8">
    <div class="bg-white border border-[#E6E1D5] rounded-xl p-8 space-y-6 shadow-sm">
      <h2 class="text-2xl font-bold text-[#1A1A1A]">Midjourney Prompt Core</h2>
      <div class="space-y-4">
        <div>
          <strong class="text-xs text-[#D4AF37] block uppercase mb-1">Hero Image Prompt</strong>
          <pre class="bg-[#FAF9F6] p-3 rounded border border-[#E6E1D5] text-[10px] font-mono whitespace-pre-wrap leading-relaxed">${brandData.midjourneyPrompts[0]}</pre>
        </div>
        <div>
          <strong class="text-xs text-[#D4AF37] block uppercase mb-1">Instagram Visual Prompt</strong>
          <pre class="bg-[#FAF9F6] p-3 rounded border border-[#E6E1D5] text-[10px] font-mono whitespace-pre-wrap leading-relaxed">${brandData.midjourneyPrompts[1]}</pre>
        </div>
        <div>
          <strong class="text-xs text-[#D4AF37] block uppercase mb-1">LinkedIn Banner Prompt</strong>
          <pre class="bg-[#FAF9F6] p-3 rounded border border-[#E6E1D5] text-[10px] font-mono whitespace-pre-wrap leading-relaxed">${brandData.midjourneyPrompts[2]}</pre>
        </div>
        <div>
          <strong class="text-xs text-[#D4AF37] block uppercase mb-1">Website Texture Prompt</strong>
          <pre class="bg-[#FAF9F6] p-3 rounded border border-[#E6E1D5] text-[10px] font-mono whitespace-pre-wrap leading-relaxed">${brandData.midjourneyPrompts[3]}</pre>
        </div>
      </div>
    </div>

    <div class="bg-white border border-[#E6E1D5] rounded-xl p-8 space-y-4 shadow-sm">
      <h2 class="text-2xl font-bold text-[#1A1A1A]">Mockup Wireframe Structure</h2>
      <div class="p-6 bg-[#FAF9F6] border border-[#E6E1D5] rounded-lg space-y-4">
        <div class="flex justify-between items-center border-b border-[#E6E1D5] pb-3">
          <span class="font-bold text-[#1A1A1A] text-sm">${brandData.company.name}</span>
          <div class="flex gap-2 text-[9px] text-[#6E6E66]">
            ${brandData.websiteHero.navItems.map(item => `<span>${item}</span>`).join('')}
          </div>
        </div>
        <div class="py-6 text-center space-y-2">
          <h4 class="text-lg font-bold text-[#1A1A1A] leading-tight">${brandData.websiteHero.headline}</h4>
          <p class="text-[10px] text-[#6E6E66] max-w-xs mx-auto leading-relaxed">${brandData.websiteHero.subheadline}</p>
          <button class="px-4 py-1.5 rounded bg-[#1A1A1A] text-[#F5F2EB] font-semibold text-xs mt-2">${brandData.websiteHero.ctaText}</button>
        </div>
      </div>
    </div>
  </section>

  <footer class="text-center text-xs text-zinc-400 border-t border-[#E6E1D5] pt-8">
    &copy; ${new Date().getFullYear()} ${brandData.company.name} Offline Brand Kit. Made with VoxBrand.
  </footer>
</body>
</html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${brandData.company.name.toLowerCase().replace(/\s+/g, '_')}_brand_kit.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('cleared', "Downloaded beautiful Brand Kit HTML blob!");
  };

  // Workspace 4: Wipe cache and reset App
  const handleClearCacheAndReset = () => {
    if (confirm("Are you sure you want to clear your cached brand identity and start over?")) {
      localStorage.removeItem('voxbrand_data');
      setVoiceTranscript('');
      setWebsiteUrl('');
      setScrapedContent('');
      setBrandData(null);
      setIsScraped(false);
      setScrapeError('');
      setGenerationError('');
      setActiveWorkspaceIdx(0);
      setCurrentStep('landing');
      addToast('cleared', 'Cache cleared. Application reset.');
    }
  };

  // Workspace 3: Shuffle Colors slightly
  const handleShuffleColors = () => {
    const randomHex = () => {
      const letters = '3456789ABCDEF';
      let color = '#';
      for (let i = 0; i < 6; i++) {
        color += letters[Math.floor(Math.random() * letters.length)];
      }
      return color;
    };
    setMockupColors({
      primary: randomHex(),
      secondary: randomHex(),
      accent: randomHex(),
      background: mockupColors.background
    });
    addToast('copied', "Shuffled website colors.");
  };

  // Workspace 3: Toggle Mockup Theme (Light/Dark)
  const handleToggleMockupTheme = () => {
    setMockupDarkTheme(!mockupDarkTheme);
    setMockupColors(prev => ({
      ...prev,
      background: mockupDarkTheme ? '#FAF9F6' : '#1A1A1A',
      secondary: mockupDarkTheme ? '#FFFFFF' : '#333333'
    }));
    addToast('copied', `Swapped layout theme to ${!mockupDarkTheme ? 'Dark Theme' : 'Light Theme'}.`);
  };

  // Render Functions
  return (
    // COMPLIANT SPECS: Full screen viewport constraints (strict h-screen overflow-hidden)
    <div className="bg-brand-dark text-brand-charcoal font-inter h-screen w-screen overflow-hidden flex flex-col justify-between relative transition-colors duration-300">
      {/* Decorative luxury metallic gold ambient overlays */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-brand-gold/5 blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-brand-gold/5 blur-[120px] pointer-events-none z-0"></div>

      {/* Header Bar */}
      <header className="border-b border-brand-border bg-brand-dark/85 h-16 flex-shrink-0 flex items-center justify-between px-6 sticky top-0 z-50 backdrop-blur-md">
        <div 
          onClick={() => {
            if (brandData) setCurrentStep('dashboard');
            else setCurrentStep('landing');
          }}
          className="flex items-center gap-2.5 cursor-pointer select-none group"
        >
          <div className="w-8 h-8 rounded bg-brand-charcoal flex items-center justify-center font-playfair font-extrabold text-brand-dark shadow group-hover:bg-brand-gold transition-colors duration-300">
            V
          </div>
          <span className="font-playfair font-extrabold text-lg tracking-tight text-brand-charcoal group-hover:text-brand-gold transition-colors">
            Vox<span className="text-brand-gold">Brand</span>
          </span>
        </div>

        {/* Dynamic header items dependent on step */}
        {currentStep === 'dashboard' && brandData && (
          <div className="flex items-center gap-1 bg-[#FAF9F6] border border-[#E6E1D5] p-1 rounded-xl shadow-sm max-w-full overflow-x-auto">
            {['Identity', 'Campaigns', 'Mockups', 'Utilities'].map((label, idx) => (
              <button
                key={idx}
                onClick={() => setActiveWorkspaceIdx(idx)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${
                  activeWorkspaceIdx === idx 
                    ? 'bg-brand-charcoal text-brand-dark font-extrabold shadow-sm' 
                    : 'text-brand-textMuted hover:text-brand-charcoal'
                }`}
              >
                0{idx + 1} {label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-4">
          {brandData && (
            <button
              onClick={handleClearCacheAndReset}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded border border-red-500/20 bg-[#FAF9F6] text-red-500 hover:bg-red-500 hover:text-white transition-all text-[10px] font-bold uppercase tracking-wider"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Kit
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-grow h-[calc(100vh-104px)] overflow-hidden flex flex-col justify-center relative z-10">

        {/* ==========================================
            SCREEN 1: LANDING PAGE
            ========================================== */}
        {currentStep === 'landing' && (
          <div className="max-w-4xl mx-auto text-center px-6 py-8 space-y-6 animate-fade-in overflow-y-auto max-h-full">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded bg-brand-gold/10 border border-brand-gold/30 text-brand-gold text-xs font-semibold tracking-wider uppercase mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-gold animate-pulse"></span>
              Quiet Luxury Branding Strategist
            </div>

            <h1 className="text-5xl md:text-7xl font-extrabold font-playfair leading-none tracking-tight text-brand-charcoal max-w-3xl mx-auto">
              Your Brand Voice.<br />
              <span className="text-brand-gold block mt-2">
                Crystallized.
              </span>
            </h1>

            <p className="text-brand-textMuted text-base md:text-lg max-w-lg mx-auto leading-relaxed font-light">
              Synthesize your full startup brand strategy, dynamic color swatches, 10-campaign visual roadmaps, and Midjourney prompts from a single voice note.
            </p>

            <div className="pt-4">
              <button 
                onClick={() => setCurrentStep('input')}
                className="relative group inline-flex items-center justify-center px-8 py-3.5 rounded bg-brand-charcoal text-brand-dark hover:bg-brand-gold hover:text-brand-charcoal font-bold text-sm tracking-wide uppercase transition-all duration-300 shadow-md border border-brand-border"
              >
                Launch Generator →
              </button>
            </div>

            <div className="pt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto border-t border-brand-border">
              <div className="p-2 space-y-1">
                <div className="text-brand-charcoal font-playfair text-base font-bold">1. Speak thoughts</div>
                <div className="text-xs text-brand-textMuted leading-relaxed">Speak freely about your mission, concepts, and targets.</div>
              </div>
              <div className="p-2 space-y-1">
                <div className="text-brand-charcoal font-playfair text-base font-bold">2. Crawl references</div>
                <div className="text-xs text-brand-textMuted leading-relaxed">Optional website proxy crawler reads raw homepage copy.</div>
              </div>
              <div className="p-2 space-y-1">
                <div className="text-brand-charcoal font-playfair text-base font-bold">3. Review Strategics</div>
                <div className="text-xs text-brand-textMuted leading-relaxed">Unlock complete campaign post matrices and visuals prompts.</div>
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            SCREEN 2: INPUT SCREEN (SCRAPE & RECORD)
            ========================================== */}
        {currentStep === 'input' && (
          <div className="max-w-2xl w-full mx-auto px-6 py-6 animate-slide-up h-full overflow-y-auto flex flex-col justify-start">
            <button 
              onClick={() => setCurrentStep('landing')}
              className="flex items-center gap-1.5 text-brand-textMuted hover:text-brand-charcoal text-sm font-semibold mb-3 transition-colors group font-mono uppercase tracking-wider text-[10px] self-start"
            >
              <ArrowLeft className="w-3 h-3 transform group-hover:-translate-x-0.5 transition-transform" />
              Back
            </button>

            <div className="bg-brand-card border border-brand-border rounded-xl p-6 shadow-sm relative space-y-5">
              <div className="">
                <h2 className="text-xl font-bold font-playfair text-brand-charcoal">Inputs & Voice Configuration</h2>
                <p className="text-[11px] text-brand-textMuted mt-0.5">
                  Optional website crawler to capture background context, paired with our speech note recorder.
                </p>
              </div>

              {/* URL Field input */}
              <div className="space-y-1.5">
                <label className="block text-[9px] font-bold uppercase tracking-wider text-brand-gold">
                  Brand URL (optional)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-grow">
                    <Globe className="absolute left-3.5 top-3 w-4 h-4 text-brand-textMuted pointer-events-none" />
                    <input 
                      type="url" 
                      placeholder="https://yourstartup.com" 
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 rounded bg-brand-cardLight border-b border-brand-border focus:border-brand-charcoal focus:outline-none text-xs text-brand-charcoal placeholder-brand-textMuted/60 transition-colors"
                    />
                  </div>
                  <button 
                    onClick={handleUrlFetch}
                    disabled={isFetchingUrl || !websiteUrl}
                    className="px-4 py-2 rounded border border-brand-border bg-brand-cardLight text-brand-charcoal text-xs font-semibold hover:bg-brand-charcoal hover:text-white disabled:opacity-40 transition-all flex items-center justify-center min-w-[80px]"
                  >
                    {isFetchingUrl ? (
                      <div className="w-3.5 h-3.5 border-2 border-brand-charcoal border-t-transparent rounded-full animate-spin"></div>
                    ) : "Fetch"}
                  </button>
                </div>

                {scrapeError && (
                  <div className="text-[11px] text-red-600 bg-red-50/50 border border-red-200 px-3 py-1.5 rounded flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    {scrapeError}
                  </div>
                )}

                {isScraped && (
                  <div className="text-[11px] text-green-700 bg-green-50/50 border border-green-200 px-3 py-1.5 rounded flex items-center justify-between animate-fade-in">
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Website context scraped successfully!
                    </span>
                    <span className="text-[9px] text-brand-textMuted bg-brand-card px-1.5 py-0.5 rounded border border-brand-border">
                      {scrapedContent.length} chars
                    </span>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="relative my-4 flex items-center justify-center">
                <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-brand-border to-transparent"></div>
                <span className="relative px-3 text-[10px] font-mono uppercase tracking-wider text-brand-gold bg-brand-card">or</span>
              </div>

              {/* Voice transcript block */}
              <div className="space-y-3 flex flex-col items-center">
                <label className="block w-full text-left text-[9px] font-bold uppercase tracking-wider text-brand-gold">
                  Founder Voice Transcript
                </label>

                <div className="relative flex flex-col items-center py-1">
                  {isRecording && (
                    <div className="absolute w-16 h-16 rounded-full bg-brand-gold/10 animate-pulse-gold z-0"></div>
                  )}
                  
                  <button 
                    onClick={handleMainVoiceRecording}
                    disabled={!speechSupported}
                    className={`w-14 h-14 rounded-full flex items-center justify-center z-10 transition-all duration-300 border-2 ${
                      isRecording 
                        ? 'bg-red-500 border-red-600 text-white' 
                        : 'bg-brand-cardLight border-brand-border text-brand-charcoal hover:border-brand-gold hover:text-brand-gold'
                    }`}
                  >
                    {isRecording ? <Square className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
                  </button>
                  <span className="text-[10px] font-bold text-brand-textMuted uppercase mt-2 tracking-wider">
                    {isRecording ? "Recording... speak clearly" : (speechSupported ? "Tap to record voice note" : "Speech unsupported")}
                  </span>
                </div>

                <div className="w-full relative">
                  <span className="absolute bottom-2 right-2 text-[9px] font-mono text-brand-textMuted bg-brand-card/90 px-2 py-0.5 rounded border border-brand-border">
                    {voiceTranscript.length} Chars
                  </span>
                  <textarea
                    value={voiceTranscript}
                    onChange={(e) => setVoiceTranscript(e.target.value)}
                    placeholder="Describe your startup concept, name ideas, and look-and-feel goals..."
                    className="w-full h-28 px-4 py-2.5 rounded bg-brand-cardLight border border-brand-border focus:border-brand-charcoal focus:outline-none text-xs text-brand-charcoal placeholder-brand-textMuted/60 resize-none font-sans leading-relaxed"
                  />
                  <div ref={transcriptEndRef} />
                </div>
              </div>

              {/* Generate button */}
              <div className="pt-2">
                <button 
                  onClick={() => executeOpenRouterCall()}
                  disabled={voiceTranscript.trim().length <= 10}
                  className="w-full py-3.5 rounded bg-brand-charcoal hover:bg-brand-gold text-brand-dark hover:text-brand-charcoal disabled:bg-brand-cardLight disabled:border disabled:border-brand-border disabled:text-brand-textMuted/60 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 border border-brand-border"
                >
                  Generate Brand Identity →
                </button>
                {generationError && (
                  <div className="text-[11px] text-red-600 bg-red-50/50 border border-red-200 px-3 py-2 rounded mt-2 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{generationError}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            SCREEN 3: loading SCREEN (SPEC COMPLIANT)
            ========================================== */}
        {currentStep === 'loading' && (
          <div className="fixed inset-0 bg-brand-dark flex flex-col items-center justify-center z-50 max-w-xl mx-auto px-8 space-y-10 animate-fade-in">
            {/* Center 12 animated gold bars */}
            <div className="flex items-end justify-center gap-[6px] h-20 w-full relative">
              {Array.from({ length: 12 }).map((_, idx) => (
                <div 
                  key={idx}
                  className="w-1 bg-brand-gold rounded-full animate-bounce-bar"
                  style={{ 
                    height: '100%',
                    animationDelay: `${idx * 60}ms` 
                  }}
                ></div>
              ))}
            </div>

            <div className="text-center space-y-6 w-full">
              {/* Status text cycling every 2.5 seconds */}
              <div className="text-brand-charcoal text-lg font-playfair font-bold tracking-wide animate-pulse min-h-[28px]">
                {activeLoadingText}
              </div>

              {/* Thin progress bar filling to 85% over 12 seconds */}
              <div className="w-full bg-brand-cardLight rounded h-1 overflow-hidden max-w-sm mx-auto border border-brand-border">
                <div 
                  className="bg-brand-gold h-full rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progressBarFill}%` }}
                ></div>
              </div>
              <div className="text-[10px] text-brand-textMuted font-mono">
                {Math.round(progressBarFill)}% Synced
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            SCREEN 4: DYNAMIC DASHBOARD SHELL
            ========================================== */}
        {currentStep === 'dashboard' && brandData && (
          <div className="h-full w-full flex flex-col justify-between relative overflow-hidden bg-[#F5F2EB] text-[#1A1A1A]">
            
            {/* Main view container - strictly constrained to 100% width and overflow: hidden */}
            <div className="w-full overflow-hidden flex-grow flex flex-col relative">
              
              {/* Slider Track: shifts 4 absolute workspaces side-by-side using translateX */}
              <div 
                className="flex w-[400%] h-full transition-transform duration-[500ms] ease-in-out"
                style={{ transform: `translateX(-${activeWorkspaceIdx * 25}%)` }}
              >
                
                {/* ----------------------------------------------------
                    WORKSPACE 1: BRAND IDENTITY
                    ---------------------------------------------------- */}
                <div className={`w-1/4 h-full overflow-y-auto px-6 py-8 select-none transition-all duration-500 box-border ${
                  activeWorkspaceIdx === 0 ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  <div className="max-w-3xl mx-auto w-full space-y-6">
                    <div className="border-b border-[#E6E1D5] pb-2">
                      <span className="text-[12px] font-bold uppercase tracking-widest text-brand-gold block">
                        Workspace 01 // Corporate Identity
                      </span>
                      <h2 className="text-xl font-bold font-playfair text-brand-charcoal mt-1">Strategic Brand Core</h2>
                    </div>

                    {/* Card 1: Company Name */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm text-center">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block mb-1">Company Name</span>
                      <h1 
                        className="text-3xl md:text-[32px] font-black font-playfair leading-tight tracking-tight break-words max-w-full"
                        style={{ color: brandData.visual?.primaryColor || '#1A1A1A' }}
                      >
                        {brandData.company?.name}
                      </h1>
                    </div>

                    {/* Card 2: Tagline */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm text-center">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block mb-1">Brand Tagline</span>
                      <p className="text-[16px] italic leading-[1.7] text-brand-charcoal font-light break-words max-w-full">
                        "{brandData.company?.tagline}"
                      </p>
                    </div>

                    {/* Card 3: Archetype */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm text-center flex flex-col items-center">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block mb-2">Brand Archetype</span>
                      <span 
                        className="px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest border"
                        style={{ 
                          borderColor: `${brandData.visual?.primaryColor || '#1A1A1A'}44`,
                          color: brandData.visual?.primaryColor || '#1A1A1A',
                          backgroundColor: `${brandData.visual?.primaryColor || '#1A1A1A'}0D`
                        }}
                      >
                        {brandData.company?.archetype}
                      </span>
                      <p className="text-[14px] text-brand-textMuted leading-[1.7] mt-3 font-light max-w-lg break-words text-center">
                        {brandData.company?.archetypeDescription}
                      </p>
                    </div>

                    {/* Card 4: Mission */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block mb-2">Corporate Mission Statement</span>
                      <p className="text-[15px] md:text-[16px] text-brand-charcoal leading-[1.7] font-light break-words max-w-full">
                        {brandData.company?.mission}
                      </p>
                    </div>

                    {/* Card 5: Color Palette */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm">
                      <div className="mb-3 border-b border-[#E6E1D5] pb-2 flex justify-between items-center">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block">Strategic Color Palette</span>
                        <span className="text-[10px] text-brand-textMuted italic">*Click swatch to copy hex code</span>
                      </div>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-2">
                        {[
                          { label: 'Primary', hex: brandData.visual?.primaryColor, role: 'Primary' },
                          { label: 'Secondary', hex: brandData.visual?.secondaryColor, role: 'Secondary' },
                          { label: 'Accent', hex: brandData.visual?.accentColor, role: 'Accent' },
                          { label: 'Background', hex: brandData.visual?.backgroundColor, role: 'Background' }
                        ].map((col, idx) => (
                          <div 
                            key={idx}
                            onClick={() => copyToClipboard(col.hex, `${col.role} Color`)}
                            className="bg-[#FAF9F6] border border-brand-border p-4 rounded-xl cursor-pointer hover:border-brand-gold transition-all text-center group flex flex-col items-center justify-between shadow-sm"
                          >
                            <div 
                              className="w-full aspect-square rounded-lg mb-2 border border-brand-border transition-transform group-hover:scale-[1.03]"
                              style={{ backgroundColor: col.hex }}
                            ></div>
                            <span className="text-[12px] font-bold text-brand-charcoal block">{col.label}</span>
                            <span className="text-[11px] text-brand-textMuted font-mono block mt-1 uppercase break-all">{col.hex}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Card 6: Typography Preview */}
                    <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold block mb-3 border-b border-[#E6E1D5] pb-2">Dynamic Typography Preview</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="bg-[#FAF9F6] border border-brand-border p-4 rounded-xl space-y-2">
                          <span className="text-[10px] font-mono text-brand-textMuted uppercase font-bold block">Heading Typeface ({brandData.visual?.fontHeading})</span>
                          <h3 
                            className="text-2xl font-bold leading-tight text-brand-charcoal break-words"
                            style={{ fontFamily: brandData.visual?.fontHeading }}
                          >
                            Crystallized Identity
                          </h3>
                          <p className="text-[11px] text-brand-textMuted leading-relaxed break-words">{brandData.typography?.headingStyle}</p>
                        </div>

                        <div className="bg-[#FAF9F6] border border-brand-border p-4 rounded-xl space-y-2">
                          <span className="text-[10px] font-mono text-brand-textMuted uppercase font-bold block">Body Typeface ({brandData.visual?.fontBody})</span>
                          <p 
                            className="text-[15px] leading-relaxed text-brand-charcoal break-words"
                            style={{ fontFamily: brandData.visual?.fontBody }}
                          >
                            Empowering startups with high-impact, quiet luxury designs.
                          </p>
                          <p className="text-[11px] text-brand-textMuted leading-relaxed break-words">{brandData.typography?.bodyStyle}</p>
                        </div>
                      </div>

                      <div className="bg-[#FAF9F6] p-4 rounded-xl border border-brand-border text-xs text-brand-textMuted leading-[1.7] mt-4 break-words">
                        <strong>Pairing Rationale:</strong> {brandData.typography?.fontPairingRationale}
                      </div>
                    </div>

                  </div>
                </div>

                {/* ----------------------------------------------------
                    WORKSPACE 2: 30 DAY CAMPAIGN PLAN
                    ---------------------------------------------------- */}
                <div className={`w-1/4 h-full overflow-y-auto px-6 py-8 select-none transition-all duration-500 box-border ${
                  activeWorkspaceIdx === 1 ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  <div className="max-w-3xl mx-auto w-full space-y-6">
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E1D5] pb-3 sticky top-0 bg-[#F5F2EB]/95 z-20 backdrop-blur-md">
                      <div>
                        <span className="text-[12px] font-bold uppercase tracking-widest text-brand-gold block">
                          Workspace 02 // Cross-Platform Marketing
                        </span>
                        <h2 className="text-xl font-bold font-playfair text-brand-charcoal mt-1">30-Day Platform Strategy Matrix</h2>
                      </div>
                      
                      {/* Platform Switcher Tabs */}
                      <div className="flex bg-[#FAF9F6] border border-brand-border rounded-xl p-1 shadow-sm">
                        {['linkedin', 'instagram', 'website'].map(tab => (
                          <button
                            key={tab}
                            onClick={() => setActiveMatrixTab(tab)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                              activeMatrixTab === tab 
                                ? 'bg-brand-charcoal text-brand-dark font-extrabold shadow-sm' 
                                : 'text-brand-textMuted hover:text-brand-charcoal'
                            }`}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Vertical Campaign Cards List */}
                    <div className="space-y-6">
                      {brandData.campaign?.map((camp, idx) => (
                        <div 
                          key={idx}
                          className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm hover:border-brand-gold transition-all duration-300 relative flex flex-col justify-between"
                        >
                          <div className="flex justify-between items-start gap-4 mb-3 border-b border-[#E6E1D5] pb-2">
                            <span 
                              className="px-3 py-1 rounded-full text-[12px] font-bold uppercase tracking-widest bg-brand-gold/15 text-brand-gold"
                            >
                              {camp.phase}
                            </span>
                            <button 
                              onClick={() => copyToClipboard(camp[activeMatrixTab], `${camp.phase} platform copy`)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-brand-border text-brand-textMuted hover:text-brand-charcoal hover:bg-brand-cardLight transition-all text-xs font-semibold"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </button>
                          </div>

                          <div className="space-y-2">
                            <h4 className="font-playfair font-black text-lg text-brand-charcoal">{camp.theme}</h4>
                            <p className="text-[15px] md:text-[16px] text-brand-charcoal leading-[1.7] font-light break-words whitespace-pre-wrap max-w-full min-h-auto w-full">
                              {camp[activeMatrixTab]}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>
                </div>

                {/* ----------------------------------------------------
                    WORKSPACE 3: VISUAL MOCKUPS
                    ---------------------------------------------------- */}
                <div className={`w-1/4 h-full overflow-y-auto px-6 py-8 select-none transition-all duration-500 box-border ${
                  activeWorkspaceIdx === 2 ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  <div className="max-w-3xl mx-auto w-full space-y-8">
                    
                    {/* Section 1 - Midjourney Prompts */}
                    <div className="space-y-4">
                      <div className="border-b border-[#E6E1D5] pb-2">
                        <span className="text-[12px] font-bold uppercase tracking-widest text-brand-gold block">
                          Section 1 // Midjourney Production Prompts
                        </span>
                        <h3 className="text-xl font-bold font-playfair text-brand-charcoal mt-1">Prompt Engineering Studio</h3>
                      </div>

                      <div className="space-y-4">
                        {[
                          { label: 'Hero Image Prompt', prompt: brandData.midjourneyPrompts?.[0] },
                          { label: 'Instagram Visual Prompt', prompt: brandData.midjourneyPrompts?.[1] },
                          { label: 'LinkedIn Banner Prompt', prompt: brandData.midjourneyPrompts?.[2] },
                          { label: 'Website Texture Prompt', prompt: brandData.midjourneyPrompts?.[3] }
                        ].map((promptObj, idx) => (
                          <div 
                            key={idx}
                            className="bg-white border border-[#E6E1D5] rounded-xl p-5 shadow-sm space-y-3"
                          >
                            <div className="flex justify-between items-center border-b border-[#E6E1D5] pb-2">
                              <span className="text-[12px] font-bold text-brand-gold uppercase tracking-wider">{promptObj.label}</span>
                              <button 
                                onClick={() => copyToClipboard(promptObj.prompt, promptObj.label)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-border text-brand-textMuted hover:text-brand-charcoal text-xs font-semibold"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Copy Prompt
                              </button>
                            </div>
                            <div className="bg-[#FAF9F6] p-4 rounded-lg border border-[#E6E1D5] text-[13px] font-mono text-brand-textMuted break-words leading-[1.7] max-h-32 overflow-y-auto">
                              {promptObj.prompt}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Section 2 - Live Website Preview */}
                    <div className="space-y-4 pt-6 border-t border-[#E6E1D5]">
                      <div className="border-b border-[#E6E1D5] pb-2">
                        <span className="text-[12px] font-bold uppercase tracking-widest text-brand-gold block">
                          Section 2 // Live Interactive Mockup
                        </span>
                        <h3 className="text-xl font-bold font-playfair text-brand-charcoal mt-1">Interactive Branding Preview</h3>
                      </div>

                      {/* Mockup viewport container */}
                      <div 
                        className="border border-[#E6E1D5] rounded-xl p-6 shadow-sm transition-all duration-300 w-full"
                        style={{ backgroundColor: mockupColors.background }}
                      >
                        {/* Mockup Navbar */}
                        <div className="flex flex-wrap justify-between items-center border-b border-brand-border/40 pb-4 gap-3">
                          <span 
                            className="font-bold text-xl tracking-tight"
                            style={{ fontFamily: brandData.visual?.fontHeading, color: mockupColors.primary }}
                          >
                            {brandData.company?.name}
                          </span>
                          <div className="flex gap-4 text-xs font-bold uppercase tracking-wider text-brand-textMuted">
                            {brandData.websiteHero?.navItems?.map((item, i) => <span key={i}>{item}</span>)}
                          </div>
                        </div>

                        {/* Mockup Body Content */}
                        <div className="text-center py-10 space-y-4 max-w-xl mx-auto flex flex-col items-center">
                          <h3 
                            className="text-2xl md:text-3xl font-black leading-tight break-words max-w-full"
                            style={{ fontFamily: brandData.visual?.fontHeading, color: mockupColors.primary }}
                          >
                            {brandData.websiteHero?.headline}
                          </h3>
                          
                          <p 
                            className="text-[15px] leading-[1.7] font-light max-w-lg break-words text-brand-textMuted"
                            style={{ fontFamily: brandData.visual?.fontBody }}
                          >
                            {brandData.websiteHero?.subheadline}
                          </p>

                          <button 
                            className="px-6 py-2.5 rounded-lg text-xs font-extrabold tracking-wider shadow transition-transform hover:scale-105 border border-brand-border uppercase mt-2"
                            style={{ backgroundColor: mockupColors.primary, color: mockupColors.secondary }}
                          >
                            {brandData.websiteHero?.ctaText}
                          </button>
                        </div>
                      </div>

                      {/* Mockup interactivity controls */}
                      <div className="flex justify-center gap-3">
                        <button 
                          onClick={handleShuffleColors}
                          className="px-4 py-2 rounded-lg border border-brand-border bg-white text-xs font-bold text-brand-charcoal hover:bg-brand-cardLight transition-all flex items-center gap-1.5 shadow-sm"
                        >
                          <Sliders className="w-4 h-4 text-brand-gold" />
                          Shuffle Colors
                        </button>
                        <button 
                          onClick={handleToggleMockupTheme}
                          className="px-4 py-2 rounded-lg border border-brand-border bg-white text-xs font-bold text-brand-charcoal hover:bg-brand-cardLight transition-all flex items-center gap-1.5 shadow-sm"
                        >
                          {mockupDarkTheme ? <Sun className="w-4 h-4 text-brand-gold" /> : <Moon className="w-4 h-4 text-brand-gold" />}
                          Toggle {mockupDarkTheme ? 'Light' : 'Dark'} Mode
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* ----------------------------------------------------
                    WORKSPACE 4: UTILITIES
                    ---------------------------------------------------- */}
                <div className={`w-1/4 h-full overflow-y-auto px-6 py-8 select-none transition-all duration-500 box-border ${
                  activeWorkspaceIdx === 3 ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}>
                  <div className="max-w-4xl mx-auto w-full">
                    
                    <div className="border-b border-[#E6E1D5] pb-2 mb-6">
                      <span className="text-[12px] font-bold uppercase tracking-widest text-brand-gold block">
                        Workspace 04 // Strategy Operations
                      </span>
                      <h2 className="text-xl font-bold font-playfair text-brand-charcoal mt-1">Operational Control Center</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Card 1: HTML Download Kit */}
                      <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-brand-gold font-bold">
                            <Download className="w-5 h-5" />
                            <h4 className="font-playfair font-black text-base text-brand-charcoal">Offline Export Kit</h4>
                          </div>
                          <p className="text-[14px] leading-[1.7] text-brand-textMuted font-light break-words">
                            Compile and download your entire startup brand bible as a fully styled, self-contained HTML page for offline presentations and distribution.
                          </p>
                        </div>
                        <button 
                          onClick={handleDownloadBrandKitHtml}
                          className="w-full py-3.5 rounded-lg bg-brand-charcoal hover:bg-brand-gold text-brand-dark hover:text-brand-charcoal font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 border border-brand-border shadow-sm mt-2"
                        >
                          <Download className="w-4 h-4" />
                          Download Brand Kit
                        </button>
                      </div>

                      {/* Card 2: Quick Asset Clipboard Copy */}
                      <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-brand-gold font-bold">
                            <Copy className="w-5 h-5" />
                            <h4 className="font-playfair font-black text-base text-brand-charcoal">Asset Clipboard</h4>
                          </div>
                          <p className="text-[14px] leading-[1.7] text-brand-textMuted font-light break-words">
                            Instantly copy core strategy components to your clipboard for quick marketing distribution:
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                          <button onClick={() => copyToClipboard(brandData.company?.name, "Company Name")} className="p-2 border border-brand-border bg-[#FAF9F6] rounded-lg text-left hover:text-brand-gold truncate shadow-sm">Copy Name</button>
                          <button onClick={() => copyToClipboard(brandData.company?.tagline, "Tagline")} className="p-2 border border-brand-border bg-[#FAF9F6] rounded-lg text-left hover:text-brand-gold truncate shadow-sm">Copy Tagline</button>
                          <button onClick={() => copyToClipboard(brandData.company?.mission, "Mission Statement")} className="p-2 border border-brand-border bg-[#FAF9F6] rounded-lg text-left hover:text-brand-gold truncate col-span-2 shadow-sm">Copy Mission Statement</button>
                          {brandData.midjourneyPrompts?.map((pr, i) => (
                            <button key={i} onClick={() => copyToClipboard(pr, `Prompt ${i+1}`)} className="p-2 border border-brand-border bg-[#FAF9F6] rounded-lg text-left hover:text-brand-gold truncate shadow-sm">Copy Prompt {i+1}</button>
                          ))}
                        </div>
                      </div>

                      {/* Card 3: Cache status & control */}
                      <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-brand-gold font-bold">
                            <Check className="w-5 h-5" />
                            <h4 className="font-playfair font-black text-base text-brand-charcoal">Local Cache Control</h4>
                          </div>
                          <p className="text-[14px] leading-[1.7] text-brand-textMuted font-light break-words">
                            Your crystallized strategic profiles are stored securely in local storage, restoring automatically on load.
                          </p>
                        </div>
                        
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs text-brand-charcoal bg-[#FAF9F6] p-3 rounded-lg border border-brand-border font-bold shadow-sm">
                            <span>Storage Status:</span>
                            <span className="text-green-600 font-extrabold flex items-center gap-1.5">
                              Active Cache ✓
                            </span>
                          </div>

                          <button 
                            onClick={handleClearCacheAndReset}
                            className="w-full py-3 rounded-lg bg-[#FAF9F6] border border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white font-extrabold text-[10px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            Clear Profile Cache
                          </button>
                        </div>
                      </div>

                      {/* Card 4: Voice refine capture & regenerate */}
                      <div className="bg-white border border-[#E6E1D5] rounded-xl p-6 shadow-sm flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-brand-gold font-bold">
                            <Mic className="w-5 h-5" />
                            <h4 className="font-playfair font-black text-base text-brand-charcoal">Refinement Engine</h4>
                          </div>
                          <p className="text-[14px] leading-[1.7] text-brand-textMuted font-light break-words">
                            Provide adjustments or color requests. Our OpenRouter pipeline will refine the brand profile incorporating your notes!
                          </p>
                        </div>

                        <div className="space-y-3">
                          <div className="flex gap-2 items-center">
                            <button 
                              onClick={handleRefineVoiceRecording}
                              className={`p-3 rounded-lg border flex-shrink-0 transition-all duration-300 ${
                                refineRecording 
                                  ? 'bg-red-500 border-red-600 text-white animate-pulse' 
                                  : 'bg-brand-cardLight border-brand-border text-brand-charcoal hover:border-brand-gold hover:text-brand-gold shadow-sm'
                              }`}
                              title="Record Refinement voice note"
                            >
                              {refineRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                            </button>
                            <input 
                              type="text" 
                              placeholder="e.g. Focus primary color on high-end metallic green..."
                              value={refineTranscript}
                              onChange={(e) => setRefineTranscript(e.target.value)}
                              className="flex-grow px-3 py-2.5 text-xs rounded-lg bg-brand-cardLight border border-brand-border focus:border-brand-charcoal focus:outline-none text-brand-charcoal placeholder-brand-textMuted/50 font-bold shadow-sm"
                            />
                          </div>

                          <button 
                            onClick={handleRegenerateBrandKit}
                            disabled={!refineTranscript}
                            className="w-full py-3.5 rounded-lg bg-brand-charcoal hover:bg-brand-gold text-brand-dark hover:text-brand-charcoal disabled:bg-brand-cardLight disabled:border disabled:border-brand-border disabled:text-brand-textMuted/60 font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 border border-brand-border shadow-sm"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Regenerate Strategy Deck
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Slider bottom progress dots indicator */}
            <div className="h-10 flex-shrink-0 flex items-center justify-center gap-2 border-t border-[#E6E1D5] z-40 bg-brand-dark/85 backdrop-blur">
              {[0, 1, 2, 3].map(idx => (
                <button
                  key={idx}
                  onClick={() => setActiveWorkspaceIdx(idx)}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    activeWorkspaceIdx === idx ? 'bg-brand-charcoal w-6 shadow-sm' : 'bg-brand-border hover:bg-brand-charcoal/40'
                  }`}
                ></button>
              ))}
            </div>

          </div>
        )}

      </div>

      {/* Global Toast component fixed bottom-right */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 border animate-bounce bg-white border-brand-border text-brand-charcoal`}
          >
            {toast.type === 'errors' ? <AlertCircle className="w-4 h-4 text-red-500" /> : <Check className="w-4 h-4 text-brand-gold" />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Footer copyright */}
      {currentStep !== 'dashboard' && (
        <footer className="border-t border-brand-border bg-brand-dark/50 py-3 text-center text-[10px] text-brand-textMuted relative z-10 flex-shrink-0">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span>&copy; {new Date().getFullYear()} VoxBrand Strategic Deck.</span>
            <span>Powered by OpenRouter AI Completions</span>
          </div>
        </footer>
      )}
    </div>
  );
}
