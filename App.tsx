import React, { useState, useRef, useEffect } from 'react';
import { Step, ProjectState, ReferenceImage, SeedanceShot } from './types';
import { StepIndicator } from './components/StepIndicator';
import { Button } from './components/Button';
import { LoadingOverlay } from './components/LoadingOverlay';
import { generateText, generateSpeech } from './services/geminiService';
import { generateImage } from './services/pollinationsService';
import { 
  LightBulbIcon, 
  DocumentTextIcon, 
  FilmIcon, 
  PhotoIcon, 
  SparklesIcon, 
  MusicalNoteIcon, 
  ArrowPathIcon,
  XMarkIcon,
  UserGroupIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
  QueueListIcon,
  ArrowDownTrayIcon,
  CloudArrowUpIcon,
  TrashIcon,
  ArrowUpTrayIcon,
  FolderOpenIcon,
  PaintBrushIcon,
  ClipboardDocumentIcon,
  ArrowTopRightOnSquareIcon
} from '@heroicons/react/24/outline';

// --- Helper Components ---

const ImageModal: React.FC<{ src: string; onClose: () => void }> = ({ src, onClose }) => {
  if (!src) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm" onClick={onClose}>
      <button onClick={onClose} className="absolute top-6 right-6 text-white hover:text-cinematic-accent transition-colors">
        <XMarkIcon className="w-10 h-10" />
      </button>
      <div className="relative max-w-5xl w-full max-h-[90vh] flex items-center justify-center">
        <img 
          src={src} 
          alt="Full Preview" 
          className="max-w-full max-h-full rounded-lg shadow-2xl ring-1 ring-white/20 object-contain" 
          onClick={(e) => e.stopPropagation()} 
        />
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<Step>(Step.IDEA);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("正在施展生成魔法...");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [synopsisFeedback, setSynopsisFeedback] = useState("");
  
  const [project, setProject] = useState<ProjectState>({
    idea: '',
    synopsis: '',
    characterDescriptions: '',
    shotDescriptions: [],
    sketches: [],
    script: '',
    seedanceScript: [],
    storyboardImages: [],
    referenceImages: [],
    lightingGuide: { image: '', analysis: '' },
    lutStyles: [],
    soundDesign: '',
    voiceOverSample: null,
  });

  const projectImportRef = useRef<HTMLInputElement>(null);

  const steps = [
    { id: Step.IDEA, label: '创意构思', icon: <LightBulbIcon className="w-5 h-5" /> },
    { id: Step.SYNOPSIS, label: '故事梗概', icon: <DocumentTextIcon className="w-5 h-5" /> },
    { id: Step.SCRIPT, label: '标准剧本', icon: <FilmIcon className="w-5 h-5" /> },
    { id: Step.SEEDANCE, label: 'Seedance剧本', icon: <QueueListIcon className="w-5 h-5" /> },
    { id: Step.STORYBOARD, label: '最终分镜', icon: <PhotoIcon className="w-5 h-5" /> },
    { id: Step.LIGHTING, label: '光影设计', icon: <SparklesIcon className="w-5 h-5" /> },
    { id: Step.SOUND, label: '声音设计', icon: <MusicalNoteIcon className="w-5 h-5" /> },
  ];

  const isStepDataPresent = (stepId: Step): boolean => {
    switch (stepId) {
      case Step.IDEA: return !!project.idea;
      case Step.SYNOPSIS: return !!project.synopsis;
      case Step.SCRIPT: return !!project.script;
      case Step.SEEDANCE: return project.seedanceScript.length > 0;
      case Step.STORYBOARD: return true;
      case Step.LIGHTING: return !!project.lightingGuide.analysis;
      case Step.SOUND: return !!project.soundDesign;
      default: return false;
    }
  };

  const downloadText = (content: string, filename: string) => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const formatSeedanceForDownload = (shots: SeedanceShot[]): string => {
    let text = "CineGen Seedance 10秒分镜详细脚本\n=================================\n\n";
    shots.forEach((shot, index) => {
      text += `时间 (Time): ${shot.time}\n`;
      text += `镜头景别 (Shot Type): ${shot.shotType}\n`;
      text += `------------------------------------------------\n`;
      text += `画面描述 (Visual): ${shot.visualDescription}\n`;
      text += `AI Prompt: ${shot.aiPrompt}\n`;
      text += `镜头运动 (Camera): ${shot.cameraMovement}\n`;
      text += `音效备注 (SFX): ${shot.soundEffects}\n`;
      text += `\n================================================\n\n`;
    });
    return text;
  };

  const handleExportProject = () => {
    const dataStr = JSON.stringify({ project, currentStep });
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `CineGen_Project_${new Date().toISOString().slice(0, 10)}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const handleImportProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const result = JSON.parse(event.target?.result as string);
        if (result.project) {
          setProject(result.project);
          if (result.currentStep) setCurrentStep(result.currentStep);
          alert("项目已成功导入！");
        }
      } catch (err) {
        alert("导入失败：文件格式不正确。");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const generateTextSafe = async (prompt: string, model: string = 'gemini-3-flash-preview'): Promise<string> => {
    const maxRetries = 5;
    let baseDelay = 2000;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await generateText(prompt, model);
      } catch (error: any) {
        const errString = JSON.stringify(error);
        const isRateLimit = errString.includes('429') || error?.status === 429;
        if (isRateLimit && attempt < maxRetries) {
          const delay = baseDelay * Math.pow(2, attempt);
          await new Promise(resolve => setTimeout(resolve, delay));
        } else {
          throw error;
        }
      }
    }
    throw new Error("Text generation quota exceeded.");
  };

  const generateSynopsisLogic = async (feedback?: string) => {
    const basePrompt = feedback 
      ? `基于以下原梗概："${project.synopsis}"，按照这个修改要求进行重写："${feedback}"。`
      : `根据这个初步想法："${project.idea}"，扩展成一个引人入胜的电影故事梗概。`;

    const fullPrompt = `${basePrompt}\n请提供两个部分：\n1. [故事梗概]：三幕式结构。\n2. [角色形象设定]：主要角色/生物的详细视觉描述，用于AI绘图。\n使用 Markdown，中文输出。`;

    const response = await generateTextSafe(fullPrompt);
    const parts = response.split(/\[角色形象设定\]|角色形象设定|### 角色形象设定/i);
    const synopsis = parts[0].replace(/\[故事梗概\]|故事梗概|### 故事梗概/i, '').trim();
    const characterDescriptions = parts[1]?.trim() || "未生成角色描述";

    setProject(prev => ({ ...prev, synopsis, characterDescriptions }));
    setSynopsisFeedback("");
  };

  const handleIdeaSubmit = async () => {
    if (!project.idea) return;
    setLoading(true);
    setLoadingMessage("正在构思故事梗概与角色形象...");
    try {
      await generateSynopsisLogic();
      setCurrentStep(Step.SYNOPSIS);
    } catch (e) {
      alert("生成失败，请检查网络。");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSynopsis = async () => {
    setLoading(true);
    setLoadingMessage("正在根据建议重新构思...");
    try {
      await generateSynopsisLogic(synopsisFeedback);
    } catch (e) {
      alert("重生成失败。");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateScript = async () => {
    setLoading(true);
    setLoadingMessage("正在撰写标准剧本...");
    try {
      const scriptPrompt = `根据故事情节：${project.synopsis}，将其转化为标准剧本格式。角色设定参考：${project.characterDescriptions}。中文输出。`;
      const script = await generateTextSafe(scriptPrompt);
      setProject(prev => ({ ...prev, script }));
      setCurrentStep(Step.SCRIPT);
    } catch (e) {
      alert("生成失败。");
    } finally {
      setLoading(false);
    }
  };

  const parseSeedanceResponse = (responseText: string): SeedanceShot[] => {
    try {
      const cleanJson = responseText.replace(/```json|```/g, '').trim();
      const start = cleanJson.indexOf('[');
      const end = cleanJson.lastIndexOf(']');
      if (start !== -1 && end !== -1) {
        return JSON.parse(cleanJson.substring(start, end + 1));
      }
      return [];
    } catch (e) {
      console.error("Failed to parse Seedance JSON", e);
      return [];
    }
  };

  const handleGenerateSeedance = async () => {
    setLoading(true);
    setLoadingMessage("正在生成 Seedance 剧本及镜头列表...");
    try {
      const seedancePrompt = `
        You are a professional storyboard artist. Based on the script: ${project.script}. Create a structured Seedance script.
        Output MUST be a valid JSON array of objects with keys: "time", "shotType", "visualDescription", "aiPrompt", "cameraMovement", "soundEffects".
        Visual description in Chinese. aiPrompt in English.
      `;

      const response = await generateTextSafe(seedancePrompt);
      const seedanceData = parseSeedanceResponse(response);
      
      if (seedanceData.length > 0) {
        setProject(prev => ({ 
          ...prev, 
          seedanceScript: seedanceData,
          shotDescriptions: seedanceData.map(shot => shot.aiPrompt)
        }));
      } else {
        alert("生成格式有误。");
      }
      setCurrentStep(Step.SEEDANCE);
    } catch (e) {
      alert("生成失败。");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateScript = async () => {
    setLoading(true);
    setLoadingMessage("正在重新撰写标准剧本...");
    try {
      const scriptPrompt = `根据故事情节：${project.synopsis}，将其重新转化为标准剧本格式。中文输出。`;
      const script = await generateTextSafe(scriptPrompt);
      setProject(prev => ({ ...prev, script }));
    } catch (e) { alert("重生成失败。"); }
    finally { setLoading(false); }
  };

  const handleRegenerateSeedance = async () => {
    setLoading(true);
    setLoadingMessage("正在重新撰写 Seedance 剧本...");
    try {
      await handleGenerateSeedance();
    } catch (e) { alert("重生成失败。"); }
    finally { setLoading(false); }
  };

  const handleEnterStoryboardGeneration = () => {
    setCurrentStep(Step.STORYBOARD);
  };

  const handleGenerateLighting = async () => {
    setLoading(true);
    setLoadingMessage("正在分析光影艺术风格...");
    try {
      const analysis = await generateTextSafe(`分析此故事的光影氛围与调色：${project.synopsis}。中文输出。`);
      // Lighting analysis fallback image if pollination fails
      const image = await generateImage(`cinematic lighting style ${analysis.substring(0, 50)}`, "1:1");
      setProject(prev => ({ ...prev, lightingGuide: { image, analysis } }));
      setCurrentStep(Step.LIGHTING);
    } catch (e) { alert("光影生成失败。"); }
    finally { setLoading(false); }
  };

  const handleGenerateSound = async () => {
    setLoading(true);
    setLoadingMessage("正在策划声音方案...");
    try {
      const soundDesign = await generateTextSafe(`为此故事提供声音方案：${project.synopsis}。中文输出。`);
      const audioBase64 = await generateSpeech("声音方案已就绪。", 'Fenrir');
      setProject(prev => ({ ...prev, soundDesign, voiceOverSample: audioBase64 }));
      setCurrentStep(Step.SOUND);
    } catch (e) { alert("声音策划失败。"); }
    finally { setLoading(false); }
  };

  const handleCopyPrompt = (promptFragment: string) => {
    const fullPrompt = `Cinematic shot, ${promptFragment}. ${project.characterDescriptions.substring(0, 200)}. 8k, highly detailed.`;
    navigator.clipboard.writeText(fullPrompt).then(() => {
        alert("提示词已复制！请在右侧生图窗口粘贴。");
    });
  };

  const renderContent = () => {
    if (loading) return <LoadingOverlay message={loadingMessage} />;

    switch (currentStep) {
      case Step.IDEA:
        return (
          <div className="flex flex-col h-full justify-center max-w-2xl mx-auto animate-fadeIn">
            <h1 className="text-4xl font-bold text-white mb-6 tracking-tight">CineGen AI 创意引擎</h1>
            <textarea
              className="w-full h-48 bg-cinematic-800 border border-cinematic-600 rounded-2xl p-6 text-lg text-white focus:outline-none focus:border-cinematic-accent transition-colors resize-none mb-6 shadow-2xl"
              placeholder="输入你的故事灵感..."
              value={project.idea}
              onChange={(e) => setProject({ ...project, idea: e.target.value })}
            />
            <div className="grid grid-cols-1 gap-4">
              <Button onClick={handleIdeaSubmit} disabled={!project.idea} className="w-full py-4 text-lg">开始生成故事</Button>
              <div className="flex gap-4">
                <Button onClick={() => projectImportRef.current?.click()} variant="secondary" className="flex-1">
                  <FolderOpenIcon className="w-5 h-5 mr-2" /> 导入本地项目
                </Button>
                <input type="file" ref={projectImportRef} className="hidden" accept=".json" onChange={handleImportProject} />
              </div>
            </div>
          </div>
        );

      case Step.SYNOPSIS:
        return (
          <div className="max-w-6xl mx-auto animate-fadeIn grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-cinematic-accent">故事梗概</h2>
                <Button onClick={() => downloadText(project.synopsis, "故事梗概.txt")} variant="ghost" className="text-xs">
                  <ArrowDownTrayIcon className="w-4 h-4 mr-1" /> 下载文案
                </Button>
              </div>
              <div className="bg-cinematic-800 p-8 rounded-2xl border border-cinematic-700 prose prose-invert max-w-none shadow-xl min-h-[400px]">
                <div className="text-gray-300 leading-relaxed whitespace-pre-wrap">{project.synopsis}</div>
              </div>
              <div className="bg-cinematic-700/50 p-6 rounded-2xl border border-cinematic-600">
                <h3 className="text-white font-semibold mb-3">修改要求</h3>
                <div className="flex gap-3">
                  <input type="text" className="flex-1 bg-cinematic-900 border border-cinematic-600 rounded-lg px-4 py-2 text-sm" placeholder="输入调整内容..." value={synopsisFeedback} onChange={(e) => setSynopsisFeedback(e.target.value)} />
                  <Button onClick={handleRegenerateSynopsis} className="text-sm px-6">重新生成</Button>
                </div>
              </div>
            </div>
            <div className="space-y-6 flex flex-col">
              <h2 className="text-2xl font-bold text-cinematic-accent flex items-center gap-2"><UserGroupIcon className="w-6 h-6" /> 视觉形象</h2>
              <div className="bg-cinematic-800 p-6 rounded-2xl border border-cinematic-700 flex-1 overflow-y-auto max-h-[600px]">
                <div className="text-gray-400 text-sm leading-relaxed whitespace-pre-wrap">{project.characterDescriptions}</div>
              </div>
              <Button onClick={handleGenerateScript} className="w-full py-4 mt-auto">确认并撰写剧本 →</Button>
            </div>
          </div>
        );

      case Step.SCRIPT:
        return (
          <div className="max-w-4xl mx-auto animate-fadeIn">
            <div className="flex justify-between items-center mb-6">
               <h2 className="text-2xl font-bold text-cinematic-accent">标准剧本创作</h2>
               <div className="flex gap-3">
                 <Button onClick={() => downloadText(project.script, "标准剧本.txt")} variant="ghost" className="text-xs">
                   <ArrowDownTrayIcon className="w-4 h-4 mr-1" /> 下载文案
                 </Button>
                 <Button onClick={handleRegenerateScript} variant="ghost" className="text-sm">重新撰写</Button>
                 <Button onClick={handleGenerateSeedance}>生成 Seedance 剧本 →</Button>
               </div>
            </div>
            <div className="bg-[#f0f0f0] text-black p-10 rounded shadow-2xl h-[70vh] overflow-y-auto font-mono text-sm border-l-8 border-gray-400">
              <pre className="whitespace-pre-wrap">{project.script}</pre>
            </div>
          </div>
        );

      case Step.SEEDANCE:
        return (
          <div className="max-w-6xl mx-auto animate-fadeIn space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-cinematic-accent">Seedance 分镜脚本</h2>
              <div className="flex gap-3">
                <Button onClick={() => downloadText(formatSeedanceForDownload(project.seedanceScript), "Seedance剧本.txt")} variant="ghost" className="text-xs">
                  <ArrowDownTrayIcon className="w-4 h-4 mr-1" /> 下载文案
                </Button>
                <Button onClick={handleRegenerateSeedance} variant="ghost" className="text-sm">重新撰写</Button>
              </div>
            </div>
            <div className="bg-cinematic-800 rounded-2xl border border-cinematic-700 h-[65vh] overflow-y-auto shadow-2xl custom-scrollbar">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-cinematic-900 text-cinematic-accent sticky top-0 z-10 shadow-lg">
                  <tr>
                    <th className="p-4 border-b border-cinematic-700 w-24">时间</th>
                    <th className="p-4 border-b border-cinematic-700 w-32">镜头景别</th>
                    <th className="p-4 border-b border-cinematic-700">画面描述 / AI Prompt</th>
                    <th className="p-4 border-b border-cinematic-700 w-48">镜头运动 & 音效</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cinematic-700">
                  {project.seedanceScript.map((shot, idx) => (
                    <tr key={idx} className="hover:bg-cinematic-700/30 transition-colors">
                      <td className="p-4 align-top font-mono text-gray-400">{shot.time}</td>
                      <td className="p-4 align-top font-bold text-gray-200">{shot.shotType}</td>
                      <td className="p-4 align-top space-y-3">
                        <div className="text-gray-300 font-medium">{shot.visualDescription}</div>
                        <div className="text-gray-500 bg-black/30 p-2 rounded border border-white/5 italic text-xs">
                          {shot.aiPrompt}
                        </div>
                      </td>
                      <td className="p-4 align-top space-y-3 text-xs text-gray-400">
                         <div><span className="text-cinematic-accent/70 font-bold block">镜头:</span> {shot.cameraMovement}</div>
                         <div><span className="text-cinematic-accent/70 font-bold block">音效:</span> {shot.soundEffects}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleEnterStoryboardGeneration} className="px-12 py-4 text-lg">
                进入分镜生成 →
              </Button>
            </div>
          </div>
        );

      case Step.STORYBOARD:
        return (
          <div className="h-full flex flex-col animate-fadeIn overflow-hidden">
            <div className="flex justify-between items-center mb-4 px-2 shrink-0">
              <div>
                <h2 className="text-2xl font-bold text-cinematic-accent">最终分镜设计 (交互式创作)</h2>
                <p className="text-xs text-gray-500">在内嵌窗口中通过即梦 AI 完成视觉渲染。点击左侧复制对应镜头的 Prompt。</p>
              </div>
              <div className="flex gap-3">
                <Button onClick={() => window.open("https://jimeng.jianying.com/ai-tool/generate?type=image", "_blank")} variant="ghost" className="text-xs">
                  <ArrowTopRightOnSquareIcon className="w-4 h-4 mr-1" /> 在新窗口打开
                </Button>
                <Button onClick={handleGenerateLighting} variant="primary" className="px-8 py-2">
                  完成生图并进入光影设计 →
                </Button>
              </div>
            </div>
            
            <div className="flex-1 flex gap-4 min-h-0">
              {/* Sidebar with all shots to copy prompts easily */}
              <div className="w-80 bg-cinematic-800 rounded-2xl border border-cinematic-700 flex flex-col min-h-0 overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-cinematic-700 bg-cinematic-900/50 flex items-center justify-between shrink-0">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">分镜 Prompt 库</span>
                  <QueueListIcon className="w-4 h-4 text-cinematic-accent" />
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                  {project.seedanceScript.map((shot, idx) => (
                    <div key={idx} className="bg-cinematic-900/40 p-3 rounded-xl border border-cinematic-700/50 group hover:border-cinematic-accent/40 transition-all">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-mono text-cinematic-accent">镜头 {idx + 1}</span>
                        <button 
                          onClick={() => handleCopyPrompt(shot.aiPrompt)}
                          className="p-1.5 hover:bg-cinematic-700 rounded text-gray-500 hover:text-white transition-colors"
                          title="复制 Prompt"
                        >
                          <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-gray-300 line-clamp-2 mb-2">{shot.visualDescription}</p>
                      <div className="text-[9px] text-gray-500 font-mono truncate bg-black/20 p-1.5 rounded border border-white/5">
                        {shot.aiPrompt}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Iframe with Jimeng AI tool */}
              <div className="flex-1 bg-white rounded-2xl border border-cinematic-700 overflow-hidden shadow-2xl relative">
                <iframe 
                  src="https://jimeng.jianying.com/ai-tool/generate?type=image" 
                  className="w-full h-full border-none"
                  title="Jimeng AI Generator"
                  sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"
                />
              </div>
            </div>
          </div>
        );

      case Step.LIGHTING:
        return (
          <div className="max-w-6xl mx-auto animate-fadeIn grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-cinematic-accent">光影与氛围</h2>
              <div className="bg-cinematic-800 p-8 rounded-3xl border border-cinematic-700 text-gray-300 text-sm shadow-inner min-h-[300px]">
                <div className="prose prose-invert max-w-none">{project.lightingGuide.analysis}</div>
              </div>
              <Button onClick={handleGenerateSound} className="w-full py-4">下一步：声音设计</Button>
            </div>
            <div className="flex justify-center relative">
              <div className="absolute inset-0 bg-cinematic-accent/10 rounded-full blur-[100px] animate-pulse"></div>
              <img src={project.lightingGuide.image} className="relative rounded-full border-8 border-cinematic-800 shadow-2xl w-80 h-80 object-cover" />
            </div>
          </div>
        );

      case Step.SOUND:
        return (
          <div className="max-w-4xl mx-auto text-center animate-fadeIn py-10">
             <h2 className="text-3xl font-bold text-cinematic-accent mb-10">项目资产包已就绪</h2>
             <div className="bg-cinematic-800 p-10 rounded-3xl border border-cinematic-700 shadow-2xl">
                <MusicalNoteIcon className="w-16 h-16 text-cinematic-accent mx-auto mb-6" />
                <h3 className="text-white font-bold text-xl mb-6">声音策划方案</h3>
                <div className="text-gray-400 text-sm whitespace-pre-wrap text-left bg-cinematic-900/50 p-6 rounded-2xl border border-cinematic-700">
                  {project.soundDesign}
                </div>
             </div>
             <div className="mt-12 flex justify-center gap-4">
               <Button onClick={() => window.print()} variant="secondary" className="px-8">导出 PDF</Button>
               <Button onClick={() => setCurrentStep(Step.IDEA)} variant="primary" className="px-12">开始新项目</Button>
             </div>
          </div>
        );

      default: return null;
    }
  };

  return (
    <div className="h-screen bg-cinematic-900 text-gray-100 flex overflow-hidden">
      <ImageModal src={selectedImage || ''} onClose={() => setSelectedImage(null)} />
      <aside className="w-64 bg-cinematic-800 border-r border-cinematic-700 flex flex-col p-4 hidden md:flex shrink-0">
        <div className="mb-10 px-2 pt-4">
          <h1 className="text-3xl font-black text-white tracking-tighter flex items-center gap-2">
            <span className="text-cinematic-accent animate-pulse">✦</span> CineGen
          </h1>
          <p className="text-[9px] text-gray-500 mt-2 uppercase tracking-[0.2em] font-bold">AI FILM PRODUCTION</p>
        </div>
        <nav className="flex-1 space-y-1">
          {steps.map((step, idx) => (
            <StepIndicator
              key={step.id}
              {...step}
              isActive={currentStep === step.id}
              isCompleted={steps.findIndex(s => s.id === currentStep) > idx || (step.id !== Step.STORYBOARD && isStepDataPresent(step.id))}
              onClick={() => project.idea && setCurrentStep(step.id)}
            />
          ))}
        </nav>
        
        <div className="mt-auto pt-6 border-t border-cinematic-700 space-y-2">
          <Button onClick={handleExportProject} variant="ghost" className="w-full text-xs py-2 justify-start">
            <ArrowUpTrayIcon className="w-4 h-4 mr-2" /> 导出当前项目
          </Button>
          <Button onClick={() => projectImportRef.current?.click()} variant="ghost" className="w-full text-xs py-2 justify-start">
            <FolderOpenIcon className="w-4 h-4 mr-2" /> 载入本地项目
          </Button>
          <input type="file" ref={projectImportRef} className="hidden" accept=".json" onChange={handleImportProject} />
        </div>
      </aside>
      <main className="flex-1 overflow-hidden relative bg-[radial-gradient(circle_at_50%_0%,_#1a1a1a_0%,_#0a0a0a_70%)]">
        <div className="p-6 md:p-12 h-full flex flex-col">{renderContent()}</div>
      </main>
    </div>
  );
};

export default App;