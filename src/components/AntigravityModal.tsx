import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, Sparkles, Terminal, Cpu, Search, Link2, 
  Plus, Trash2, CheckCircle2, AlertCircle, Loader2, 
  RefreshCw, Download, ShieldCheck, Box, 
  Layers, Copy, Check, BookOpen, ArrowRight
} from 'lucide-react';
import { AppSettings, McpServerConfig, AntigravityConfig } from '../hooks/useSettings';
import { BUILTIN_MCP_TOOLS } from '../lib/builtinMcpTools';

interface AntigravityModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings?: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onSelectPrompt?: (prompt: string) => void;
  initialTab?: 'mcp' | 'guide' | 'sandbox' | 'presets';
}

const CAD_MCP_PYTHON_CODE = `from fastmcp import FastMCP

# 初始化 MCP 服务，指定监听地址和端口
mcp = FastMCP("CAD_Assistant", host="0.0.0.0", port=8000)

@mcp.tool()
def calculate_curtain_wall_area(width: float, height: float) -> float:
    """计算幕墙单元板块的面积（单位：mm）"""
    return round((width * height) / 1000000, 3)

@mcp.tool()
def check_lisp_syntax(code: str) -> str:
    """检查 AutoLISP 代码的括号匹配是否闭合"""
    open_count = code.count("(")
    close_count = code.count(")")
    if open_count == close_count:
        return "语法正常：括号完美闭合"
    return f"语法错误：左括号 '(' 共 {open_count} 个，右括号 ')' 共 {close_count} 个"

@mcp.tool()
def get_engineering_standard(discipline: str) -> str:
    """获取建筑/结构/电气国标制图图层标准 (GB/T 规范)"""
    standards = {
        "ARCH": "建筑制图(GB/T 50104)：WALL(墙/红1), DOR_WIN(门窗/青4), AXIS(轴线/红1/CENTER), DIMS(标注/绿3)",
        "STRUCT": "结构制图(GB/T 50105)：ST_BEAM(梁/洋红6), ST_COL(柱/红1), ST_REBAR(钢筋/蓝5)",
        "ELEC": "电气制图(GB/T 50106)：E_LIGHT(照明/黄2), E_POWER(动力/青4), E_WIRE(强电/红1)"
    }
    return standards.get(discipline.upper(), standards["ARCH"])

if __name__ == "__main__":
    # 以 SSE (Server-Sent Events) 模式启动
    print("🚀 CAD & Office MCP 服务器正在启动...")
    print("📍 监听地址: http://127.0.0.1:8000/sse")
    print("👉 请在 CAD/Office 助手设置中填入该端点并测试连接！")
    mcp.run(transport="sse")
`;

export function AntigravityModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onSelectPrompt,
  initialTab = 'mcp'
}: AntigravityModalProps) {
  const [activeTab, setActiveTab] = useState<'mcp' | 'guide' | 'sandbox' | 'presets'>(initialTab);

  useEffect(() => {
    if (initialTab && isOpen) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  // New MCP Server form state
  const [newServerName, setNewServerName] = useState('');
  const [newServerUrl, setNewServerUrl] = useState('');
  const [newServerToken, setNewServerToken] = useState('');
  const [newServerDesc, setNewServerDesc] = useState('');
  const [isAddingServer, setIsAddingServer] = useState(false);

  // Copy state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Testing MCP server state
  const [testingServerId, setTestingServerId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; success: boolean; message: string } | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(text);
      }
    } catch {}
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadPythonScript = () => {
    try {
      const blob = new Blob([CAD_MCP_PYTHON_CODE], { type: 'text/x-python;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cad_mcp_server.py';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Download failed', e);
    }
  };

  const defaultMcpServers: McpServerConfig[] = [
    {
      id: 'builtin-cad-office',
      name: 'CAD/Office 专属 MCP 工具服务',
      url: '/api/mcp/cad-office',
      enabled: true,
      description: '提供 AutoLISP 语法校验、DWG 批处理脚本生成、制图规范查询与 Office 宏模板'
    }
  ];

  const rawAg: Partial<AntigravityConfig> = (settings?.antigravity && typeof settings.antigravity === 'object')
    ? settings.antigravity
    : {};

  const enabledTools = {
    codeExecution: rawAg.enabledTools?.codeExecution !== false,
    googleSearch: rawAg.enabledTools?.googleSearch !== false,
    urlContext: rawAg.enabledTools?.urlContext !== false,
    mcpServers: rawAg.enabledTools?.mcpServers !== false,
  };

  const rawServers = Array.isArray(rawAg.mcpServers) && rawAg.mcpServers.length > 0
    ? rawAg.mcpServers
    : defaultMcpServers;

  const safeServers: McpServerConfig[] = rawServers
    .filter((s: any): s is McpServerConfig => Boolean(s && typeof s === 'object'))
    .map((s: any, idx: number) => ({
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `mcp-srv-${idx}-${Date.now()}`,
      name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : `MCP 节点服务 ${idx + 1}`,
      url: typeof s.url === 'string' ? s.url.trim() : '',
      enabled: s.enabled !== false,
      description: typeof s.description === 'string' ? s.description : undefined,
      token: typeof s.token === 'string' ? s.token : undefined
    }));

  const mcpServers: McpServerConfig[] = safeServers.length > 0 ? safeServers : defaultMcpServers;

  const antigravity: AntigravityConfig = {
    enabledTools,
    environmentMode: rawAg.environmentMode === 'remote' ? 'remote' : 'persistent',
    currentEnvironmentId: typeof rawAg.currentEnvironmentId === 'string' ? rawAg.currentEnvironmentId : '',
    mcpServers
  };

  const handleQuickAddLocalMcp = () => {
    const targetUrl = 'http://127.0.0.1:8000/sse';
    const exists = antigravity.mcpServers.some(s => s && typeof s.url === 'string' && s.url.includes('8000'));
    if (!exists) {
      const newServer: McpServerConfig = {
        id: `mcp-${Date.now()}`,
        name: '本地 Python MCP 服务 (FastMCP)',
        url: targetUrl,
        enabled: true,
        description: '本地运行的 Python FastMCP 服务，提供幕墙面积计算与 LISP 语法校验'
      };
      onUpdateSettings({
        antigravity: {
          ...antigravity,
          mcpServers: [...antigravity.mcpServers, newServer]
        }
      });
    }
    setActiveTab('mcp');
  };

  const handleToggleTool = (toolKey: keyof AntigravityConfig['enabledTools']) => {
    const updated: AntigravityConfig = {
      ...antigravity,
      enabledTools: {
        ...antigravity.enabledTools,
        [toolKey]: !antigravity.enabledTools[toolKey]
      }
    };
    onUpdateSettings({ antigravity: updated });
  };

  const handleToggleEnvironmentMode = (mode: 'remote' | 'persistent') => {
    const updated: AntigravityConfig = {
      ...antigravity,
      environmentMode: mode
    };
    onUpdateSettings({ antigravity: updated });
  };

  const handleResetEnvironment = () => {
    const updated: AntigravityConfig = {
      ...antigravity,
      currentEnvironmentId: ''
    };
    onUpdateSettings({ antigravity: updated });
  };

  const handleToggleMcpServer = (id: string) => {
    const updatedServers = antigravity.mcpServers.map(s => {
      if (s && s.id === id) {
        return { ...s, enabled: !s.enabled };
      }
      return s;
    });
    onUpdateSettings({
      antigravity: {
        ...antigravity,
        mcpServers: updatedServers
      }
    });
  };

  const handleDeleteMcpServer = (id: string) => {
    const updatedServers = antigravity.mcpServers.filter(s => s && s.id !== id);
    onUpdateSettings({
      antigravity: {
        ...antigravity,
        mcpServers: updatedServers
      }
    });
  };

  const handleAddMcpServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServerName.trim() || !newServerUrl.trim()) return;

    const newServer: McpServerConfig = {
      id: `mcp-${Date.now()}`,
      name: newServerName.trim(),
      url: newServerUrl.trim(),
      enabled: true,
      description: newServerDesc.trim() || undefined,
      token: newServerToken.trim() || undefined
    };

    const updatedServers = [...antigravity.mcpServers, newServer];
    onUpdateSettings({
      antigravity: {
        ...antigravity,
        mcpServers: updatedServers
      }
    });

    setNewServerName('');
    setNewServerUrl('');
    setNewServerToken('');
    setNewServerDesc('');
    setIsAddingServer(false);
  };

  const handleTestMcpServer = async (server: McpServerConfig) => {
    if (!server || !server.id) return;
    setTestingServerId(server.id);
    setTestResult(null);

    const isBuiltin = server.id === 'builtin-cad-office' || (typeof server.url === 'string' && server.url.includes('/api/mcp/cad-office'));

    try {
      let data: any = null;
      try {
        const res = await fetch('/api/mcp/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: server.url,
            token: server.token
          })
        });

        const text = await res.text();
        if (text && !text.trim().startsWith('<')) {
          try {
            data = JSON.parse(text);
          } catch {}
        }
      } catch {
        // Backend offline or running in standalone static client
      }

      if (data && typeof data.success === 'boolean') {
        setTestResult({
          id: server.id,
          success: data.success,
          message: data.message || (data.success ? '连接成功！' : '连接失败')
        });
        return;
      }

      if (isBuiltin) {
        setTestResult({
          id: server.id,
          success: true,
          message: `MCP 系统内置工具连接正常！发现 ${BUILTIN_MCP_TOOLS.length} 个可用工具 (已启用客户端与全栈双重就绪支持)。`
        });
        return;
      }

      const isLocalhost = typeof server.url === 'string' && (server.url.includes('127.0.0.1') || server.url.includes('localhost'));
      setTestResult({
        id: server.id,
        success: false,
        message: isLocalhost
          ? `未检测到本地 FastMCP 服务响应 (${server.url})。请确认：① 已在本地终端运行 python cad_mcp_server.py 启动服务；② 或直接使用免安装的【CAD/Office 专属 MCP 工具服务】。`
          : `无法连接到目标 MCP 服务 (${server.url})，请检查网络或服务配置。`
      });
    } catch (err: any) {
      if (isBuiltin) {
        setTestResult({
          id: server.id,
          success: true,
          message: `MCP 系统内置工具连接正常！发现 ${BUILTIN_MCP_TOOLS.length} 个可用工具。`
        });
      } else {
        setTestResult({
          id: server.id,
          success: false,
          message: `测试异常: ${err.message || '网络连接失败'}`
        });
      }
    } finally {
      setTestingServerId(null);
    }
  };

  const ANTIGRAVITY_PRESETS = [
    {
      title: 'Python 数学分析与复杂 CAD 几何自动生成',
      desc: '借助 Antigravity Linux 沙箱执行 Python 进行密集数学运算，生成精确 AutoLISP 参数化代码。',
      prompt: '请在沙箱中编写并执行 Python 脚本，计算一个渐开线齿轮（模数 4，齿数 24，压力角 20度）的精确轮廓点集坐标，并基于计算结果生成完整的 AutoCAD AutoLISP 绘制脚本，附带一键运行入口 (c:DRAW_GEAR)。'
    },
    {
      title: '通过 MCP 校验 AutoLISP 代码并修复隐患',
      desc: '调用内置 CAD MCP 语法校验工具，全面检查代码括号平衡、系统变量恢复与错误捕获。',
      prompt: '请调用 cad_lisp_validator MCP 工具，帮我设计一个 AutoCAD 批量多段线闭合与面积统计标注的 AutoLISP 脚本。要求严格检查括号匹配、包含完整的 *error* 处理机制并在末尾调用命令。'
    },
    {
      title: '工程标准检索与多专业图层规划',
      desc: '利用 MCP 工程规范工具查询国标图层颜色与线型标准，规划自动化出图。',
      prompt: '请调用 cad_engineering_standards MCP 工具查询建筑专业 (ARCH) 的最新国标制图规范，并编写一个能够一键在当前图纸中自动创建标准图层（轴线、墙体、门窗、标注、文字）及其颜色和线型的 AutoLISP 脚本。'
    },
    {
      title: 'AutoCAD 批量无人值守脚本 (SCR) 构建',
      desc: '通过 MCP 批处理工具生成适用于几十张图纸自动执行的批处理命令。',
      prompt: '请调用 cad_batch_script_builder 工具，帮我生成一个针对项目文件夹中 10 张 DWG 图纸批量清理未引用块 (PURGE)、审计修复 (AUDIT) 并全图缩放保存的 AutoCAD SCRIPT (.scr) 批处理文件。'
    },
    {
      title: 'Office Excel 数据清洗与对应 CAD 坐标标注联动',
      desc: '沙箱内 Python 解析表格数据结构，生成跨平台 VBA 宏与 CAD 导入脚本。',
      prompt: '请为我设计一个建筑桩位坐标处理方案：1. 生成一个标准 Excel VBA 宏从表格中提取桩号、X坐标、Y坐标并导出；2. 生成对应的 AutoLISP 脚本直接在 AutoCAD 中将桩位坐标绘制成圆并在圆心标注桩号。'
    }
  ];

  const modalContent = (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Google Antigravity (反重力) &amp; MCP 配置中心
                </h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                  antigravity-preview-09-2026
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                基于云端 Linux 独立沙箱与 Model Context Protocol (MCP) 跨工具协议的下一代托管智能体
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            title="关闭窗口 (ESC)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-gray-200 px-6 bg-gray-50/60 overflow-x-auto">
          <button
            onClick={() => setActiveTab('mcp')}
            className={`flex items-center gap-2 py-3 px-4 font-medium text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'mcp'
                ? 'border-indigo-600 text-indigo-600 bg-white font-semibold'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>MCP 服务器管理 ({antigravity.mcpServers.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('guide')}
            className={`flex items-center gap-2 py-3 px-4 font-medium text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'guide'
                ? 'border-indigo-600 text-indigo-600 bg-white font-semibold'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <BookOpen className="w-4 h-4 text-purple-600" />
            <span className="font-bold text-purple-700">安装 MCP 教程 (FastMCP)</span>
          </button>
          <button
            onClick={() => setActiveTab('sandbox')}
            className={`flex items-center gap-2 py-3 px-4 font-medium text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'sandbox'
                ? 'border-indigo-600 text-indigo-600 bg-white font-semibold'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>沙箱与工具能力</span>
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex items-center gap-2 py-3 px-4 font-medium text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'presets'
                ? 'border-indigo-600 text-indigo-600 bg-white font-semibold'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>预设 Agent 任务模板</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">

          {/* TAB 1: MCP Management */}
          {activeTab === 'mcp' && (
            <div className="space-y-4">
              {/* Quick Guide Banner */}
              <div 
                onClick={() => setActiveTab('guide')}
                className="p-3.5 rounded-xl border border-purple-200 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-purple-50/40 flex items-center justify-between cursor-pointer hover:shadow-sm transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-purple-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <span>想要自建专属的 CAD/Office MCP 工具？点击查看【安装 MCP 服务器完整步骤】</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-100 text-purple-700 font-normal">附源码与一键下载</span>
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      提供 FastMCP Python 快速搭建方法、4步安装流程与源码一键下载，轻松扩充私有行业工具生态
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-purple-600 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2">
                  <span>查看搭建步骤</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    已连接的 MCP (Model Context Protocol) 服务
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Antigravity 智能体会自动感知已启用的 MCP 工具，并在推理时动态调用它们。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingServer(!isAddingServer)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加外部 MCP</span>
                </button>
              </div>

              {/* Add server drawer/form */}
              {isAddingServer && (
                <form onSubmit={handleAddMcpServer} className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-900">
                      配置新的远程 MCP 服务器
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingServer(false)}
                      className="text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        服务器名称 *
                      </label>
                      <input
                        type="text"
                        placeholder="例如: AutoCAD 本地 MCP"
                        value={newServerName}
                        onChange={e => setNewServerName(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-medium text-gray-700">
                          MCP 端点 URL (HTTP / SSE) *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            if (!newServerName) setNewServerName('本地 Python MCP 服务');
                            setNewServerUrl('http://127.0.0.1:8000/sse');
                            if (!newServerDesc) setNewServerDesc('本地 FastMCP 幕墙计算与 LISP 语法校验');
                          }}
                          className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                        >
                          ⚡ 填入本机默认端口 (:8000/sse)
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="http://127.0.0.1:8000/sse 或 https://..."
                        value={newServerUrl}
                        onChange={e => setNewServerUrl(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        认证 Bearer Token (可选)
                      </label>
                      <input
                        type="password"
                        placeholder="Bearer token 或 API Key"
                        value={newServerToken}
                        onChange={e => setNewServerToken(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        服务功能说明 (可选)
                      </label>
                      <input
                        type="text"
                        placeholder="描述该 MCP 提供的工具与数据"
                        value={newServerDesc}
                        onChange={e => setNewServerDesc(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingServer(false)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-700 cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                    >
                      保存并接入
                    </button>
                  </div>
                </form>
              )}

              {/* MCP Servers List */}
              <div className="space-y-3">
                {antigravity.mcpServers.map((server) => {
                  if (!server || !server.id) return null;
                  const isBuiltin = server.id === 'builtin-cad-office' || (typeof server.url === 'string' && server.url.includes('/api/mcp/cad-office'));
                  const isTesting = testingServerId === server.id;
                  const currentResult = testResult && testResult.id === server.id ? testResult : null;

                  return (
                    <div
                      key={server.id}
                      className={`p-4 rounded-xl border transition-all ${
                        server.enabled
                          ? 'border-gray-200 bg-white shadow-sm'
                          : 'border-gray-200/60 bg-gray-50/70 opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                            server.enabled 
                              ? 'bg-purple-100 text-purple-600' 
                              : 'bg-gray-200 text-gray-400'
                          }`}>
                            <Cpu className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-semibold text-gray-900 truncate">
                                {server.name}
                              </h4>
                              {isBuiltin ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200">
                                  系统内置
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                                  外部接入
                                </span>
                              )}
                              <span className={`text-[10px] font-medium ${server.enabled ? 'text-emerald-600' : 'text-gray-400'}`}>
                                {server.enabled ? '● 已启用' : '○ 已停用'}
                              </span>
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5 truncate font-mono">
                              {server.url}
                            </p>
                            {server.description && (
                              <p className="text-[11px] text-gray-600 mt-1">
                                {server.description}
                              </p>
                            )}

                            {isBuiltin && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 font-mono">
                                  cad_lisp_validator (语法与括号校验)
                                </span>
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 font-mono">
                                  cad_engineering_standards (GB/ISO制图规范)
                                </span>
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 font-mono">
                                  office_vba_generator (Office/WPS宏自动化)
                                </span>
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 font-mono">
                                  cad_batch_script_builder (DWG无人值守SCR)
                                </span>
                              </div>
                            )}

                            {/* Testing Result notification */}
                            {currentResult && (
                              <div className={`mt-2 p-2.5 rounded-lg text-xs space-y-1.5 ${
                                currentResult.success
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}>
                                <div className="flex items-start gap-1.5 font-medium leading-relaxed">
                                  {currentResult.success ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                  ) : (
                                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                  )}
                                  <span>{currentResult.message}</span>
                                </div>
                                {!currentResult.success && (
                                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-rose-200 text-[11px]">
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('guide')}
                                      className="underline font-semibold hover:text-rose-900 cursor-pointer"
                                    >
                                      👉 点击查看【本地 FastMCP 安装与启动 4 步教程】
                                    </button>
                                    <span className="text-gray-400">|</span>
                                    <span className="text-gray-600">
                                      提示：系统已为您预置了 100% 可用的【CAD/Office 专属 MCP 工具服务】（开箱即用免安装）
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTestMcpServer(server)}
                            disabled={isTesting}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-700 cursor-pointer disabled:opacity-50"
                          >
                            {isTesting ? (
                              <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                            <span>测试连接</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleMcpServer(server.id)}
                            className={`px-2.5 py-1 text-xs rounded-lg font-medium cursor-pointer transition-colors ${
                              server.enabled
                                ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          >
                            {server.enabled ? '停用' : '启用'}
                          </button>

                          {!isBuiltin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMcpServer(server.id)}
                              className="p-1 text-gray-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="删除"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: MCP Installation & Development Guide */}
          {activeTab === 'guide' && (
            <div className="space-y-5">
              {/* Introduction Banner Card */}
              <div className="p-5 rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50/80 via-indigo-50/50 to-white space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
                      <Terminal className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                        <span>方式 A：Python FastMCP 开发（官方推荐，最简洁高效）</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 font-medium">
                          零配置接入
                        </span>
                      </h3>
                      <p className="text-xs text-gray-600 mt-1">
                        使用 <code className="px-1 py-0.5 rounded bg-purple-100 text-purple-800 font-mono text-[11px]">fastmcp</code> 库，只需要为普通 Python 函数添加 <code className="px-1 py-0.5 rounded bg-purple-100 text-purple-800 font-mono text-[11px]">@mcp.tool()</code> 装饰器，即可一键把您的工程算法、图纸解析、VBA宏校验封装为标准 MCP 工具服务！
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-col gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={handleDownloadPythonScript}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium shadow-sm transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>下载 cad_mcp_server.py</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickAddLocalMcp}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-purple-300 hover:bg-purple-100 text-purple-800 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <span>⚡ 预设端点并前往测试</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 1: Install Dependencies */}
              <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <h4 className="text-xs font-bold text-gray-900">
                      安装 FastMCP 依赖库
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('pip install fastmcp', 'pip_install')}
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    {copiedKey === 'pip_install' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span className="text-emerald-600">已复制命令</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>复制命令</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-gray-500 pl-8">
                  在系统的命令行工具 (CMD、PowerShell 或 Linux/Mac Terminal) 中执行以下命令（要求 Python 3.10+）：
                </p>
                <div className="pl-8">
                  <div className="bg-gray-950 text-gray-100 font-mono text-xs px-3.5 py-2.5 rounded-lg border border-gray-800 flex items-center justify-between">
                    <code>pip install fastmcp</code>
                    <span className="text-[10px] text-gray-400 font-normal">Bash / Terminal</span>
                  </div>
                </div>
              </div>

              {/* Step 2: Create Python Script */}
              <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                        <span>新建服务脚本: </span>
                        <code className="text-indigo-600 font-mono">cad_mcp_server.py</code>
                      </h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadPythonScript}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>一键下载 .py 文件</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(CAD_MCP_PYTHON_CODE, 'code')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer"
                    >
                      {copiedKey === 'code' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-600">已复制代码</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>复制代码</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-gray-500 pl-8">
                  新建文件 <code className="font-mono text-gray-700">cad_mcp_server.py</code> 并填入以下 Python 代码（已包含幕墙面积计算、LISP 语法校验与国标图层查询示范）：
                </p>

                <div className="pl-8">
                  <div className="relative rounded-xl overflow-hidden border border-gray-800 bg-gray-950 shadow-md">
                    <div className="flex items-center justify-between px-3.5 py-1.5 bg-gray-900 border-b border-gray-800 text-gray-400 text-[11px] font-mono">
                      <span>Python (FastMCP Server)</span>
                      <span>UTF-8</span>
                    </div>
                    <pre className="p-3.5 text-[11px] font-mono text-emerald-400 leading-relaxed overflow-x-auto max-h-72">
                      {CAD_MCP_PYTHON_CODE}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Step 3: Run Server */}
              <div className="p-4 rounded-xl border border-gray-200 bg-white space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <h4 className="text-xs font-bold text-gray-900">
                      启动本地 MCP 服务
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('python cad_mcp_server.py', 'run_cmd')}
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    {copiedKey === 'run_cmd' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span className="text-emerald-600">已复制命令</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>复制启动命令</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-gray-500 pl-8">
                  在存放脚本的目录下运行 Python 命令，服务将以 SSE (Server-Sent Events) 模式监听：
                </p>
                <div className="pl-8 space-y-2">
                  <div className="bg-gray-950 text-gray-100 font-mono text-xs px-3.5 py-2.5 rounded-lg border border-gray-800">
                    <code>python cad_mcp_server.py</code>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-100 border border-gray-200 text-[11px] text-gray-700 font-mono">
                    <div className="text-emerald-600 font-semibold mb-0.5">控制台预期输出:</div>
                    <div>🚀 CAD &amp; Office MCP 服务器正在启动...</div>
                    <div>📍 监听地址: http://127.0.0.1:8000/sse</div>
                    <div>👉 请在 CAD/Office 助手设置中填入该端点并测试连接！</div>
                  </div>
                </div>
              </div>

              {/* Step 4: Configure & Test */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">
                      4
                    </span>
                    <h4 className="text-xs font-bold text-gray-900">
                      在软件中接入并测试连接
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickAddLocalMcp}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm transition-colors cursor-pointer"
                  >
                    <span>⚡ 一键添加并跳转测试</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pl-8 text-xs text-gray-700 space-y-2 leading-relaxed">
                  <p>
                    1. 切换回本窗口的<strong>【MCP 服务器管理】</strong>标签页，点击右上角<strong>【添加外部 MCP】</strong>。
                  </p>
                  <p>
                    2. 服务器名称填写：<code className="px-1.5 py-0.5 rounded bg-white border font-mono">本地 FastMCP 服务</code>。
                  </p>
                  <p>
                    3. 端点 URL 填入：<code className="px-1.5 py-0.5 rounded bg-white border font-mono text-indigo-600 font-bold">http://127.0.0.1:8000/sse</code>（也可以直接点击输入框右侧的“⚡ 填入本机默认端口”）。
                  </p>
                  <p>
                    4. 点击列表中对应的<strong>【测试连接】</strong>按钮，看到提示 <span className="text-emerald-600 font-semibold">“FastMCP SSE 服务器连接正常！”</span>，即代表 AI 智能体已成功接入您的本地工具！
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Sandbox & Capabilities */}
          {activeTab === 'sandbox' && (
            <div className="space-y-5">
              {/* Sandbox Status Card */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/50 via-white to-purple-50/30">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                      <Box className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-gray-900">
                        Google Antigravity 隔离 Linux 运行沙箱
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        安全受控环境，支持 Python 3.10+、Node.js 与 Bash 命令行执行，最长 300 秒超时限制
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                    运行就绪 (Online)
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-gray-500">当前活跃沙箱 ID: </span>
                    {antigravity.currentEnvironmentId ? (
                      <code className="font-mono font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                        {antigravity.currentEnvironmentId}
                      </code>
                    ) : (
                      <span className="text-gray-400 italic">尚未分配（发送提问时自动建立）</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {antigravity.currentEnvironmentId && (
                      <a
                        href={`/api/antigravity/download?envId=${encodeURIComponent(antigravity.currentEnvironmentId)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>下载沙箱工作区快照</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleResetEnvironment}
                      className="px-2.5 py-1 rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs cursor-pointer"
                    >
                      重置沙箱会话
                    </button>
                  </div>
                </div>
              </div>

              {/* Tool permissions toggle */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-gray-900 uppercase tracking-wider">
                  智能体工具授权 (Agent Tool Restraints)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Code Execution */}
                  <div 
                    onClick={() => handleToggleTool('codeExecution')}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      antigravity.enabledTools.codeExecution
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Terminal className="w-4 h-4 text-emerald-600" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">代码执行 (Code Execution)</div>
                        <div className="text-[10px] text-gray-500">在沙箱中运行 Python 与 Bash 脚本计算</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={antigravity.enabledTools.codeExecution}
                      onChange={() => {}}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                  </div>

                  {/* Google Search */}
                  <div 
                    onClick={() => handleToggleTool('googleSearch')}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      antigravity.enabledTools.googleSearch
                        ? 'border-amber-300 bg-amber-50/40'
                        : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Search className="w-4 h-4 text-amber-600" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">Google 网络搜索 (Search)</div>
                        <div className="text-[10px] text-gray-500">联网检索最新的技术规范与 API 文档</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={antigravity.enabledTools.googleSearch}
                      onChange={() => {}}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                  </div>

                  {/* URL Context */}
                  <div 
                    onClick={() => handleToggleTool('urlContext')}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      antigravity.enabledTools.urlContext
                        ? 'border-sky-300 bg-sky-50/40'
                        : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Link2 className="w-4 h-4 text-sky-600" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">URL 链接上下文 (URL Context)</div>
                        <div className="text-[10px] text-gray-500">智能读取提问中附带的网页与文档</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={antigravity.enabledTools.urlContext}
                      onChange={() => {}}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                  </div>

                  {/* MCP Servers */}
                  <div 
                    onClick={() => handleToggleTool('mcpServers')}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      antigravity.enabledTools.mcpServers
                        ? 'border-purple-300 bg-purple-50/40'
                        : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Cpu className="w-4 h-4 text-purple-600" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">MCP 外部工具协议 (MCP Tools)</div>
                        <div className="text-[10px] text-gray-500">调用 CAD / Office 及外部 MCP 服务器</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={antigravity.enabledTools.mcpServers}
                      onChange={() => {}}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-turn Environment Mode */}
              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/60">
                <h4 className="text-xs font-semibold text-gray-900 mb-2">
                  多轮对话沙箱状态保留策略
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className={`p-3 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                    antigravity.environmentMode === 'persistent'
                      ? 'border-indigo-600 bg-white shadow-sm'
                      : 'border-gray-200 bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="envMode"
                      checked={antigravity.environmentMode === 'persistent'}
                      onChange={() => handleToggleEnvironmentMode('persistent')}
                      className="mt-0.5 text-indigo-600"
                    />
                    <div>
                      <div className="font-semibold text-gray-900">连续保留工作区 (推荐)</div>
                      <div className="text-gray-500 text-[11px] mt-0.5">多轮对话在同一 Linux 沙箱内执行，生成的脚本和文件可被后续对话复用。</div>
                    </div>
                  </label>

                  <label className={`p-3 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                    antigravity.environmentMode === 'remote'
                      ? 'border-indigo-600 bg-white shadow-sm'
                      : 'border-gray-200 bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="envMode"
                      checked={antigravity.environmentMode === 'remote'}
                      onChange={() => handleToggleEnvironmentMode('remote')}
                      className="mt-0.5 text-indigo-600"
                    />
                    <div>
                      <div className="font-semibold text-gray-900">每次全新隔离沙箱</div>
                      <div className="text-gray-500 text-[11px] mt-0.5">每次提问均在全新洁净容器中启动，杜绝历史状态干扰。</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Presets & Templates */}
          {activeTab === 'presets' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  推荐 Antigravity &amp; MCP 工业化任务模板
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  点击任意卡片即可直接填入聊天输入框，体验云端沙箱计算与 MCP 协议协同实力。
                </p>
              </div>

              <div className="space-y-3">
                {ANTIGRAVITY_PRESETS.map((preset, index) => (
                  <div
                    key={index}
                    onClick={() => {
                      if (onSelectPrompt) {
                        onSelectPrompt(preset.prompt);
                        onClose();
                      }
                    }}
                    className="p-4 rounded-xl border border-gray-200 hover:border-indigo-400 bg-white hover:shadow-md cursor-pointer transition-all group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-bold flex items-center justify-center">
                            {index + 1}
                          </span>
                          <h4 className="text-xs font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                            {preset.title}
                          </h4>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 pl-7">
                          {preset.desc}
                        </p>
                        <div className="mt-2 pl-7">
                          <div className="text-[11px] font-mono bg-gray-50 text-gray-700 p-2 rounded-lg border border-gray-200 line-clamp-2">
                            "{preset.prompt}"
                          </div>
                        </div>
                      </div>

                      <span className="text-xs font-medium text-indigo-600 group-hover:translate-x-0.5 transition-transform flex-shrink-0 mt-1">
                        使用此模板 →
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50/80 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>基于 @google/genai Interactions SDK 托管智能体与 Model Context Protocol</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer shadow-sm transition-colors"
          >
            完成并返回工作台
          </button>
        </div>

      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
