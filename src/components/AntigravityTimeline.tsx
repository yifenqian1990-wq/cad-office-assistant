import React, { useState } from 'react';
import { 
  AntigravityStep 
} from '../services/ai';
import { 
  BrainCircuit, Terminal, Cpu, Search, Link2, 
  ChevronDown, ChevronRight, CheckCircle2, Loader2, 
  AlertCircle, Download, ExternalLink, Box, Sparkles
} from 'lucide-react';

interface AntigravityTimelineProps {
  steps?: AntigravityStep[];
  environmentId?: string;
  isStreaming?: boolean;
}

export function AntigravityTimeline({ steps = [], environmentId, isStreaming = false }: AntigravityTimelineProps) {
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const [isAllOpen, setIsAllOpen] = useState(false);

  if ((!steps || steps.length === 0) && !environmentId) {
    return null;
  }

  const toggleStep = (id: string) => {
    setExpandedStepIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const toggleAll = () => {
    const nextState = !isAllOpen;
    setIsAllOpen(nextState);
    const newExpanded: Record<string, boolean> = {};
    steps.forEach((s, idx) => {
      const stepId = s.id || `step-${idx}`;
      newExpanded[stepId] = nextState;
    });
    setExpandedStepIds(newExpanded);
  };

  const getStepIcon = (type: string, status?: string) => {
    if (status === 'running') {
      return <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />;
    }
    if (type.includes('thought')) {
      return <BrainCircuit className="w-3.5 h-3.5 text-indigo-500" />;
    }
    if (type.includes('code_execution')) {
      return <Terminal className="w-3.5 h-3.5 text-emerald-500" />;
    }
    if (type.includes('mcp')) {
      return <Cpu className="w-3.5 h-3.5 text-purple-500" />;
    }
    if (type.includes('search')) {
      return <Search className="w-3.5 h-3.5 text-amber-500" />;
    }
    if (type.includes('url')) {
      return <Link2 className="w-3.5 h-3.5 text-sky-500" />;
    }
    return <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />;
  };

  const handleDownloadSnapshot = (envId: string) => {
    window.location.href = `/api/antigravity/download?envId=${encodeURIComponent(envId)}`;
  };

  return (
    <div className="my-2.5 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40 bg-gradient-to-b from-indigo-50/40 via-white to-slate-50/50 dark:from-indigo-950/20 dark:via-slate-900/40 dark:to-slate-900/60 overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-indigo-100/50 dark:bg-indigo-950/40 border-b border-indigo-200/50 dark:border-indigo-900/30 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-indigo-900 dark:text-indigo-300">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>Antigravity Agent 执行工作流</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-normal bg-indigo-200/60 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">
            {steps.length} 个子步骤
          </span>
          {isStreaming && (
            <span className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-normal">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
              运行中
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {environmentId && (
            <button
              onClick={() => handleDownloadSnapshot(environmentId)}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
              title="下载 Google Linux 沙箱当前工作区文件"
            >
              <Download className="w-3 h-3 text-indigo-500" />
              <span>沙箱文件包</span>
            </button>
          )}

          <button
            onClick={toggleAll}
            className="text-[11px] text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-indigo-200 underline font-normal cursor-pointer"
          >
            {isAllOpen ? '折叠全部' : '展开全部'}
          </button>
        </div>
      </div>

      {/* Timeline Steps List */}
      <div className="p-2 space-y-1.5 text-xs">
        {steps.map((step, idx) => {
          const stepId = step.id || `step-${idx}`;
          const isExpanded = !!expandedStepIds[stepId];
          const isRunning = step.status === 'running';

          return (
            <div 
              key={stepId}
              className={`rounded-md border transition-all ${
                isRunning 
                  ? 'border-blue-300 bg-blue-50/40 dark:border-blue-800 dark:bg-blue-950/20' 
                  : 'border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/50'
              }`}
            >
              {/* Step Header */}
              <button
                type="button"
                onClick={() => toggleStep(stepId)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-slate-100/60 dark:hover:bg-slate-800/60 rounded-md transition-colors"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
                  <div className="flex-shrink-0">
                    {getStepIcon(step.type, step.status)}
                  </div>
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {step.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0 text-slate-400">
                  {step.status === 'completed' && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1 py-0.2 rounded border border-emerald-200 dark:border-emerald-800">
                      完成
                    </span>
                  )}
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </div>
              </button>

              {/* Step Expanded Content */}
              {isExpanded && (
                <div className="px-2.5 pb-2.5 pt-1 text-slate-700 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800/60 space-y-2">
                  {/* Content / Thoughts */}
                  {step.content && (
                    <div className="text-[11px] font-mono bg-slate-50 dark:bg-slate-950/60 p-2 rounded border border-slate-200 dark:border-slate-800 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed text-slate-700 dark:text-slate-300">
                      {step.content}
                    </div>
                  )}

                  {/* Input / Arguments */}
                  {step.input && (
                    <div>
                      <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        调用参数 (Input / Arguments):
                      </div>
                      <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 dark:bg-black dark:text-emerald-400 p-2 rounded overflow-x-auto max-h-36">
                        {typeof step.input === 'string' ? step.input : JSON.stringify(step.input, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Output / Results */}
                  {step.output && (
                    <div>
                      <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        输出结果 (Execution Result):
                      </div>
                      <pre className="text-[11px] font-mono bg-slate-100 dark:bg-slate-950 p-2 rounded overflow-x-auto text-slate-800 dark:text-slate-200 max-h-48 border border-slate-200 dark:border-slate-800">
                        {typeof step.output === 'string' ? step.output : JSON.stringify(step.output, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Environment ID Tag if available */}
        {environmentId && (
          <div className="flex items-center justify-between pt-1 px-1 text-[11px] text-slate-500 dark:text-slate-400 border-t border-indigo-100 dark:border-indigo-950/60">
            <div className="flex items-center gap-1 truncate">
              <Box className="w-3 h-3 text-indigo-400" />
              <span>沙箱环境: <code className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{environmentId}</code></span>
            </div>
            <button
              onClick={() => handleDownloadSnapshot(environmentId)}
              className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>打包下载</span>
              <Download className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
