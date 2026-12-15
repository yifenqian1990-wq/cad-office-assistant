import React, { useState } from 'react';
import { X, AlertCircle, RefreshCw, Terminal, CheckCircle2, Copy, Sparkles, ArrowRight, Play } from 'lucide-react';

interface CadErrorDiagnoseModalProps {
  isOpen: boolean;
  onClose: () => void;
  isConnected: boolean;
  onFetchCadErrors: () => Promise<{ history: string; hasError: boolean; errorDetails?: string }>;
  onDiagnoseAndRegenerate: (errorText: string) => void;
}

export function CadErrorDiagnoseModal({
  isOpen,
  onClose,
  isConnected,
  onFetchCadErrors,
  onDiagnoseAndRegenerate
}: CadErrorDiagnoseModalProps) {
  const [errorInput, setErrorInput] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<string | null>(null);
  const [historyLog, setHistoryLog] = useState<string>('');

  if (!isOpen) return null;

  const handleFetchFromCad = async () => {
    setIsFetching(true);
    setFetchStatus('正在从运行中的 AutoCAD 读取命令行输出与系统日志...');
    try {
      const res = await onFetchCadErrors();
      setHistoryLog(res.history || '');
      if (res.hasError && res.errorDetails) {
        setErrorInput(res.errorDetails);
        setFetchStatus(`✅ 成功捕获 CAD 命令行报错：${res.errorDetails}`);
      } else if (res.history) {
        // Look for common error patterns in history
        const lines = res.history.split(/\r?\n/);
        const errorLines = lines.filter(l => 
          /发生错误|错误:|error:|no function definition|参数太少|参数过多|参数类型错误|bad argument type|syntax error|语法错误|未知命令/i.test(l)
        );
        if (errorLines.length > 0) {
          const err = errorLines.join('\n');
          setErrorInput(err);
          setFetchStatus(`✅ 发现 ${errorLines.length} 条疑似命令行错误！`);
        } else {
          setErrorInput(res.history.slice(-500));
          setFetchStatus('已读取最新命令行历史（未检测到显式报错，已载入最近日志）');
        }
      } else {
        setFetchStatus('CAD 命令行最近无新增输出。');
      }
    } catch (err: any) {
      setFetchStatus(`读取失败: ${err.message || '请确保本地中转代理脚本已在运行'}`);
    } finally {
      setIsFetching(false);
    }
  };

  const handlePresetClick = (preset: string) => {
    setErrorInput(preset);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!errorInput.trim()) return;
    onDiagnoseAndRegenerate(errorInput.trim());
    onClose();
  };

  const presets = [
    '发生错误: 参数太少no function definition: VLA-GET-UNDORECORDING',
    '发生错误: 参数类型错误: lselsetp nil',
    '发生错误: no function definition: VL-LOAD-COM',
    '发生错误: 参数太少 / too few arguments',
    '未知命令 "CLIPBLOCKS_ARRANGE"。按 F1 查看帮助。',
    '; 错误: 语法错误 / syntax error'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gradient-to-r from-red-50 to-orange-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 text-red-600 rounded-xl">
              <AlertCircle size={22} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                CAD 命令行错误检测与代码重写
                <span className="text-xs px-2 py-0.5 font-normal bg-red-100 text-red-700 rounded-full border border-red-200">
                  自动自愈修复
                </span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                检测 AutoCAD 命令行输出的错误信息，AI 将深入定位故障原因并一键重新生成修复代码
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Real-time fetch action */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
                <Terminal size={16} className="text-blue-500" />
                <span>实时抓取 AutoCAD 命令行最新输出</span>
                {isConnected ? (
                  <span className="text-[11px] px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                    本地代理已连接
                  </span>
                ) : (
                  <span className="text-[11px] px-2 py-0.5 bg-gray-200 text-gray-600 rounded-full font-medium">
                    未连接代理 (可手动粘贴)
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500">
                通过本地中转代理实时提取 AutoCAD 的 LOGFILE 记录及命令行窗口文本
              </p>
            </div>
            <button
              type="button"
              onClick={handleFetchFromCad}
              disabled={isFetching}
              className={`flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all shrink-0 ${
                isFetching 
                  ? 'bg-blue-100 text-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow'
              }`}
            >
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
              {isFetching ? '抓取中...' : '一键从 CAD 读取最新报错'}
            </button>
          </div>

          {fetchStatus && (
            <div className={`p-3 rounded-lg text-xs border ${
              fetchStatus.includes('✅') 
                ? 'bg-green-50 border-green-200 text-green-800'
                : fetchStatus.includes('失败')
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}>
              {fetchStatus}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                  <span>CAD 命令行报错信息或错误日志</span>
                  <span className="text-red-500">*</span>
                </label>
                {errorInput && (
                  <button
                    type="button"
                    onClick={() => setErrorInput('')}
                    className="text-[11px] text-gray-400 hover:text-gray-600"
                  >
                    清空内容
                  </button>
                )}
              </div>
              <textarea
                value={errorInput}
                onChange={(e) => setErrorInput(e.target.value)}
                placeholder="在此粘贴 AutoCAD 命令行中的报错，例如：&#10;命令: CLIPBLOCKS_ARRANGE&#10;发生错误: 参数太少no function definition: VLA-GET-UNDORECORDING"
                rows={5}
                className="w-full text-xs font-mono p-3 bg-stone-900 text-amber-300 rounded-xl border border-stone-700 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-stone-500"
              />
            </div>

            {/* Quick preset error pills */}
            <div>
              <div className="text-[11px] font-medium text-gray-500 mb-2">常见 CAD 报错快捷填入：</div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className="text-[11px] px-2.5 py-1 bg-gray-100 hover:bg-orange-50 hover:text-orange-700 hover:border-orange-200 text-gray-600 border border-gray-200 rounded-lg text-left transition-colors"
                  >
                    {preset.length > 38 ? preset.substring(0, 38) + '...' : preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!errorInput.trim()}
                className={`flex items-center gap-2 px-5 py-2 text-xs font-medium rounded-xl transition-all ${
                  errorInput.trim()
                    ? 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white shadow-md shadow-red-500/20'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                <Sparkles size={14} />
                诊断错误并重新生成代码
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
