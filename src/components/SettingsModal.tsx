import React, { useState, useRef } from 'react';
import { AppSettings, ApiKey, AntigravityNode, DEFAULT_ANTIGRAVITY_NODES } from '../hooks/useSettings';
import { GoogleGenAI } from '@google/genai';
import { 
  X, Plus, Trash2, Edit2, Check, Key, RefreshCw, FolderOpen, 
  Sparkles, CheckCircle2, AlertCircle, Loader2, Bot, Server,
  Download, Upload, FileJson, Unlink, HardDrive
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (newSettings: Partial<AppSettings>) => void;
  chatHistory: any;
}

export function SettingsModal({ isOpen, onClose, settings, onSave, chatHistory }: SettingsModalProps) {
  const [localSettings, setLocalSettings] = useState<AppSettings>(settings);
  const [editingKeyId, setEditingKeyId] = useState<string | null>(null);
  const [showKeyId, setShowKeyId] = useState<string | null>(null);
  const [testingStatus, setTestingStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testingMessage, setTestingMessage] = useState<string>('');

  // Cached and fetched models state
  const [fetchedModels, setFetchedModels] = useState<{
    deepseek: string[];
    gemini: string[];
    openai: string[];
    antigravity: string[];
  }>(() => {
    try {
      const cached = localStorage.getItem('autocad_ai_cached_models');
      if (cached) {
        const parsed = JSON.parse(cached);
        return {
          deepseek: Array.isArray(parsed.deepseek) ? parsed.deepseek : [],
          gemini: Array.isArray(parsed.gemini) ? parsed.gemini : [],
          openai: Array.isArray(parsed.openai) ? parsed.openai : [],
          antigravity: Array.isArray(parsed.antigravity) ? parsed.antigravity : []
        };
      }
    } catch {}
    return { deepseek: [], gemini: [], openai: [], antigravity: [] };
  });

  const [fetchingProvider, setFetchingProvider] = useState<'deepseek' | 'gemini' | 'openai' | 'antigravity' | null>(null);
  const [fetchStatus, setFetchStatus] = useState<{
    provider: 'deepseek' | 'gemini' | 'openai' | 'antigravity' | null;
    type: 'success' | 'error' | null;
    message: string;
  }>({ provider: null, type: null, message: '' });

  // Chat history persistent sync state
  const [syncOperationMsg, setSyncOperationMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [syncLoadingAction, setSyncLoadingAction] = useState<'import' | 'export' | 'manual' | null>(null);
  const fallbackFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExportChat = async () => {
    setSyncLoadingAction('export');
    try {
      const res = typeof chatHistory.exportChatFile === 'function'
        ? await chatHistory.exportChatFile()
        : await chatHistory.setupFileConnection();
      if (res && res.success) {
        setSyncOperationMsg({ type: 'success', text: res.message || '导出成功并已建立持久同步！' });
      } else if (res && res.message && !res.message.includes('取消')) {
        setSyncOperationMsg({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setSyncOperationMsg({ type: 'error', text: err?.message || '导出聊天文件失败' });
    } finally {
      setSyncLoadingAction(null);
    }
  };

  const handleImportChat = async () => {
    setSyncLoadingAction('import');
    try {
      if ('showOpenFilePicker' in window && typeof chatHistory.importChatFile === 'function') {
        const res = await chatHistory.importChatFile();
        if (res && res.success) {
          setSyncOperationMsg({ type: 'success', text: res.message || '导入成功并已建立持久同步！' });
        } else if (res && res.message && !res.message.includes('取消')) {
          setSyncOperationMsg({ type: 'error', text: res.message });
        }
      } else {
        // Fallback to file picker input
        fallbackFileInputRef.current?.click();
      }
    } catch (err: any) {
      setSyncOperationMsg({ type: 'error', text: err?.message || '导入聊天文件失败' });
    } finally {
      setSyncLoadingAction(null);
    }
  };

  const handleFallbackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncLoadingAction('import');
    try {
      if (typeof chatHistory.importChatFile === 'function') {
        const res = await chatHistory.importChatFile(file);
        if (res && res.success) {
          setSyncOperationMsg({ type: 'success', text: res.message || '导入成功！' });
        } else if (res && res.message) {
          setSyncOperationMsg({ type: 'error', text: res.message });
        }
      }
    } catch (err: any) {
      setSyncOperationMsg({ type: 'error', text: err?.message || '导入失败' });
    } finally {
      setSyncLoadingAction(null);
      e.target.value = '';
    }
  };

  const handleDisconnectSync = async () => {
    if (window.confirm('确定要解除与当前本地文件的同步关联吗？\n（解除后历史记录仍保留在当前浏览器中，但不再向该文件自动写入）')) {
      if (typeof chatHistory.disconnectFile === 'function') {
        await chatHistory.disconnectFile();
      }
      setSyncOperationMsg({ type: 'info', text: '已解除文件同步关联，历史记录目前仅保存在当前浏览器存储中。' });
    }
  };

  const handleManualSync = async () => {
    setSyncLoadingAction('manual');
    try {
      if (typeof chatHistory.manualSync === 'function') {
        await chatHistory.manualSync();
      }
    } finally {
      setSyncLoadingAction(null);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setLocalSettings((prev) => ({ ...prev, [name]: value as any }));
  };

  // DeepSeek key management
  const handleAddDeepseekKey = () => {
    const newKey: ApiKey = {
      id: crypto.randomUUID(),
      name: `DeepSeek 密钥 ${(localSettings.deepseekKeys || []).length + 1}`,
      key: ''
    };
    setLocalSettings(prev => ({
      ...prev,
      deepseekKeys: [...(prev.deepseekKeys || []), newKey]
    }));
    setEditingKeyId(newKey.id);
  };

  const handleUpdateDeepseekKey = (id: string, field: 'name' | 'key', value: string) => {
    setLocalSettings(prev => ({
      ...prev,
      deepseekKeys: (prev.deepseekKeys || []).map(k => k.id === id ? { ...k, [field]: value } : k)
    }));
  };

  const handleDeleteDeepseekKey = (id: string) => {
    setLocalSettings(prev => ({
      ...prev,
      deepseekKeys: (prev.deepseekKeys || []).filter(k => k.id !== id)
    }));
  };

  // Gemini key management
  const handleAddGeminiKey = () => {
    const newKey: ApiKey = {
      id: crypto.randomUUID(),
      name: `Gemini 密钥 ${(localSettings.geminiKeys || []).length + 1}`,
      key: ''
    };
    setLocalSettings(prev => ({
      ...prev,
      geminiKeys: [...(prev.geminiKeys || []), newKey]
    }));
    setEditingKeyId(newKey.id);
  };

  const handleUpdateGeminiKey = (id: string, field: 'name' | 'key', value: string) => {
    setLocalSettings(prev => ({
      ...prev,
      geminiKeys: (prev.geminiKeys || []).map(k => k.id === id ? { ...k, [field]: value } : k)
    }));
  };

  const handleDeleteGeminiKey = (id: string) => {
    setLocalSettings(prev => ({
      ...prev,
      geminiKeys: (prev.geminiKeys || []).filter(k => k.id !== id)
    }));
  };

  // Antigravity multi-gateway management
  const getAgNodes = (): AntigravityNode[] => {
    return (localSettings.antigravityNodes && localSettings.antigravityNodes.length > 0)
      ? localSettings.antigravityNodes
      : DEFAULT_ANTIGRAVITY_NODES;
  };

  const handleSelectAgNode = (node: AntigravityNode) => {
    setLocalSettings(prev => ({
      ...prev,
      antigravityNodes: getAgNodes(),
      activeAntigravityNodeId: node.id,
      antigravityBaseUrl: node.baseUrl,
      antigravityModel: node.model,
      antigravityToken: node.token || ''
    }));
    setFetchStatus({ provider: null, type: null, message: '' });
  };

  const handleAddAgNode = () => {
    const nodes = getAgNodes();
    const newNode: AntigravityNode = {
      id: `ag-${crypto.randomUUID().slice(0, 8)}`,
      name: `自定义反重力节点 ${nodes.length + 1}`,
      baseUrl: 'http://192.168.10.109:8770/v1',
      model: 'gemini-3.8-flash-medium',
      token: ''
    };
    setLocalSettings(prev => ({
      ...prev,
      antigravityNodes: [...nodes, newNode],
      activeAntigravityNodeId: newNode.id,
      antigravityBaseUrl: newNode.baseUrl,
      antigravityModel: newNode.model,
      antigravityToken: ''
    }));
    setEditingKeyId(newNode.id);
  };

  const handleUpdateAgNode = (id: string, field: keyof AntigravityNode, value: string) => {
    const nodes = getAgNodes().map(n => n.id === id ? { ...n, [field]: value } : n);
    const activeId = localSettings.activeAntigravityNodeId || nodes[0]?.id;
    const patch: Partial<AppSettings> = { antigravityNodes: nodes };
    if (id === activeId) {
      if (field === 'baseUrl') patch.antigravityBaseUrl = value;
      if (field === 'model') patch.antigravityModel = value;
      if (field === 'token') patch.antigravityToken = value;
    }
    setLocalSettings(prev => ({ ...prev, ...patch }));
  };

  const handleDeleteAgNode = (id: string) => {
    const nodes = getAgNodes().filter(n => n.id !== id);
    if (nodes.length === 0) return;
    const isDeletingActive = (localSettings.activeAntigravityNodeId || '') === id;
    const nextActive = isDeletingActive ? nodes[0] : nodes.find(n => n.id === localSettings.activeAntigravityNodeId) || nodes[0];
    setLocalSettings(prev => ({
      ...prev,
      antigravityNodes: nodes,
      activeAntigravityNodeId: nextActive.id,
      antigravityBaseUrl: nextActive.baseUrl,
      antigravityModel: nextActive.model,
      antigravityToken: nextActive.token || ''
    }));
  };

  // Helper to fetch available models for Gemini with multi-strategy fallback
  const fetchGeminiModels = async (apiKey: string): Promise<{ models: string[]; message?: string }> => {
    const cleanKey = apiKey.trim().replace(/^["']|["']$/g, '');
    if (!cleanKey) {
      throw new Error('请先在上方添加并填写有效的 Gemini API Key 密钥');
    }

    // Strategy 1: Use official @google/genai SDK
    try {
      const ai = new GoogleGenAI({ apiKey: cleanKey });
      const response = await ai.models.list();
      const list: string[] = [];
      for await (const m of response) {
        if (m?.name) {
          const cleanName = m.name.replace(/^models\//, '');
          const genMethods = (m as any).supportedGenerationMethods;
          if (!genMethods || genMethods.includes('generateContent')) {
            list.push(cleanName);
          }
        }
      }
      if (list.length > 0) {
        list.sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));
        return {
          models: Array.from(new Set(list)),
          message: `成功通过 Google API 获取到 ${list.length} 个可用模型！`
        };
      }
    } catch (sdkErr: any) {
      console.warn('GoogleGenAI SDK models.list failed:', sdkErr);
    }

    // Strategy 2: Direct REST requests (DO NOT send Content-Type on GET)
    const restEndpoints = [
      { url: `https://generativelanguage.googleapis.com/v1beta/models`, headers: { 'x-goog-api-key': cleanKey } },
      { url: `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`, headers: {} },
      { url: `https://generativelanguage.googleapis.com/v1/models`, headers: { 'x-goog-api-key': cleanKey } },
      { url: `https://generativelanguage.googleapis.com/v1/models?key=${encodeURIComponent(cleanKey)}`, headers: {} },
    ];

    for (const ep of restEndpoints) {
      try {
        const res = await fetch(ep.url, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            ...ep.headers
          }
        });
        if (res.ok) {
          const data = await res.json();
          const models = (data.models || [])
            .filter((m: any) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
            .map((m: any) => (m.name || '').replace(/^models\//, ''))
            .filter(Boolean);
          if (models.length > 0) {
            models.sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));
            return {
              models: Array.from(new Set(models)),
              message: `成功获取到 ${models.length} 个可用模型！`
            };
          }
        }
      } catch {
        // continue to next endpoint
      }
    }

    // Strategy 3: Probe generateContent (Google Cloud API keys often restrict models.list method but allow generateContent)
    const probeModel = localSettings.geminiModel?.trim() || 'gemini-2.5-flash';
    let keyValid = false;
    try {
      const probeUrl = `https://generativelanguage.googleapis.com/v1beta/models/${probeModel}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const probeRes = await fetch(probeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: '1' }] }]
        })
      });
      // If 200 OK or 429 (rate limit), the API key itself is authenticated and valid!
      if (probeRes.ok || probeRes.status === 429) {
        keyValid = true;
      }
    } catch {
      keyValid = false;
    }

    // If key is valid OR even if list is restricted, provide the complete official verified model catalog
    const officialGeminiModels = [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
      'gemini-2.0-flash-thinking-exp-01-21',
      'gemini-3-flash-preview',
      'gemini-3.1-pro-preview',
      'gemini-1.5-flash',
      'gemini-1.5-pro'
    ];

    if (localSettings.geminiModel && !officialGeminiModels.includes(localSettings.geminiModel)) {
      officialGeminiModels.unshift(localSettings.geminiModel);
    }

    if (keyValid) {
      return {
        models: officialGeminiModels,
        message: `API 密钥验证有效！因 Google 限制了该 Key 的 listModels 目录权限，已自动为您配置官方推荐模型。`
      };
    }

    // Return official list with advisory
    return {
      models: officialGeminiModels,
      message: `已加载官方最新 Gemini 模型列表（若报错请检查 API 密钥是否有效或具有 Google AI 权限）。`
    };
  };

  // Helper to fetch available models for OpenAI compatible endpoints (DeepSeek, SiliconFlow, OpenRouter, Antigravity, etc.)
  const fetchOpenAICompatibleModels = async (baseUrl: string, apiKey: string, providerType: 'deepseek' | 'openai' | 'antigravity'): Promise<{ models: string[]; message?: string }> => {
    const cleanKey = apiKey.trim().replace(/^["']|["']$/g, '');
    let cleanBaseUrl = (baseUrl || '').trim().replace(/\/+$/, '');
    if (!cleanBaseUrl.startsWith('http://') && !cleanBaseUrl.startsWith('https://')) {
      cleanBaseUrl = (providerType === 'antigravity' ? 'http://' : 'https://') + cleanBaseUrl;
    }
    cleanBaseUrl = cleanBaseUrl.replace(/\/chat\/completions$/, '').replace(/\/chat$/, '');

    const urlsToTry: string[] = [];
    if (cleanBaseUrl.endsWith('/v1')) {
      urlsToTry.push(`${cleanBaseUrl}/models`);
      urlsToTry.push(`${cleanBaseUrl.slice(0, -3)}/models`);
    } else {
      urlsToTry.push(`${cleanBaseUrl}/models`);
      urlsToTry.push(`${cleanBaseUrl}/v1/models`);
    }

    let lastError = '';
    for (const url of urlsToTry) {
      try {
        const headers: Record<string, string> = { 'Accept': 'application/json' };
        if (cleanKey) headers['Authorization'] = `Bearer ${cleanKey}`;
        const res = await fetch(url, {
          method: 'GET',
          headers
        });
        if (res.ok) {
          const json = await res.json();
          let list: any[] = [];
          if (Array.isArray(json)) list = json;
          else if (Array.isArray(json.data)) list = json.data;
          else if (Array.isArray(json.models)) list = json.models;

          const ids: string[] = list
            .map((item: any) => (typeof item === 'string' ? item : item?.id || item?.name || ''))
            .filter((id: string) => typeof id === 'string' && id.trim().length > 0);

          if (ids.length > 0) {
            return {
              models: Array.from(new Set(ids)),
              message: `成功从接口获取到 ${ids.length} 个可用模型！`
            };
          }
        } else {
          const errText = await res.text();
          lastError = `HTTP ${res.status}: ${errText.slice(0, 100)}`;
        }
      } catch (e: any) {
        lastError = e.message || '网络请求失败';
      }
    }

    if (providerType === 'antigravity') {
      return {
        models: ['flash', 'pro', 'flash_lite'],
        message: lastError ? `连接网关获取列表失败 (${lastError})，已加载默认反重力模型档位。` : '已加载默认谷歌反重力模型档位。'
      };
    }

    // If /models endpoint is not supported (e.g. DeepSeek official endpoint returns 404 on /models), fallback to standard models
    if (providerType === 'deepseek') {
      const defaultDeepseekModels = [
        'deepseek-chat',
        'deepseek-reasoner',
        'deepseek-coder',
        'deepseek-ai/DeepSeek-V3',
        'deepseek-ai/DeepSeek-R1'
      ];
      return {
        models: defaultDeepseekModels,
        message: `已自动配置 DeepSeek 常用官方模型（官方接口未开放 /models 列表查询，可直接选用）。`
      };
    }

    const defaultOpenaiModels = [
      'gpt-4o',
      'gpt-4o-mini',
      'o1',
      'o1-mini',
      'o3-mini',
      'gpt-4-turbo'
    ];
    return {
      models: defaultOpenaiModels,
      message: `已自动配置标准模型列表（接口未开放 /models 目录或响应超时）。`
    };
  };

  const handleFetchModels = async (provider: 'deepseek' | 'gemini' | 'openai' | 'antigravity') => {
    setFetchingProvider(provider);
    setFetchStatus({ provider, type: null, message: '' });

    try {
      let result: { models: string[]; message?: string } = { models: [] };

      if (provider === 'antigravity') {
        const baseUrl = localSettings.antigravityBaseUrl || 'http://127.0.0.1:8769/v1';
        result = await fetchOpenAICompatibleModels(baseUrl, localSettings.antigravityToken || '', 'antigravity');
      } else if (provider === 'deepseek') {
        const activeKey = (localSettings.deepseekKeys || []).find(k => k.key.trim().length > 0)?.key || (localSettings.openaiKey?.trim() || '');
        if (!activeKey) {
          throw new Error('请先在上方添加并填写有效的 DeepSeek API Key 密钥');
        }
        const baseUrl = localSettings.deepseekBaseUrl || 'https://api.deepseek.com';
        result = await fetchOpenAICompatibleModels(baseUrl, activeKey, 'deepseek');
      } else if (provider === 'gemini') {
        const activeKey = (localSettings.geminiKeys || []).find(k => k.key.trim().length > 0)?.key || (localSettings.geminiKey?.trim() || '');
        if (!activeKey) {
          throw new Error('请先在上方添加并填写有效的 Gemini API Key 密钥');
        }
        result = await fetchGeminiModels(activeKey);
      } else if (provider === 'openai') {
        const activeKey = localSettings.openaiKey?.trim();
        if (!activeKey) {
          throw new Error('请先在上方填写有效的 OpenAI API Key 密钥');
        }
        const baseUrl = localSettings.openaiBaseUrl || 'https://api.openai.com/v1';
        result = await fetchOpenAICompatibleModels(baseUrl, activeKey, 'openai');
      }

      if (!result.models || result.models.length === 0) {
        throw new Error('未获取到可用模型');
      }

      setFetchedModels(prev => {
        const updated = { ...prev, [provider]: result.models };
        try {
          localStorage.setItem('autocad_ai_cached_models', JSON.stringify(updated));
        } catch {}
        return updated;
      });

      setFetchStatus({
        provider,
        type: 'success',
        message: result.message || `已就绪 ${result.models.length} 个可用模型，可在输入框下拉选择或直接输入。`
      });
    } catch (err: any) {
      setFetchStatus({
        provider,
        type: 'error',
        message: err.message || '获取模型列表失败，请检查网络或密钥配置'
      });
    } finally {
      setFetchingProvider(null);
    }
  };

  const handleTestConnection = async () => {
    setTestingStatus('testing');
    setTestingMessage('');
    try {
      if (localSettings.activeProvider === 'deepseek') {
        const activeKey = (localSettings.deepseekKeys || []).find(k => k.key.trim().length > 0)?.key;
        if (!activeKey) {
          throw new Error('请先添加并填写有效的 DeepSeek API Key');
        }
        const baseUrl = (localSettings.deepseekBaseUrl || 'https://api.deepseek.com').replace(/\/+$/, '');
        const url = baseUrl.endsWith('/v1') ? `${baseUrl}/chat/completions` : `${baseUrl}/v1/chat/completions`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${activeKey}`
          },
          body: JSON.stringify({
            model: localSettings.deepseekModel || 'deepseek-chat',
            messages: [{ role: 'user', content: 'Hi, respond with OK.' }],
            max_tokens: 10
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
        }
        setTestingStatus('success');
        setTestingMessage('DeepSeek API 连接测试成功！');
      } else if (localSettings.activeProvider === 'gemini') {
        const activeKey = (localSettings.geminiKeys || []).find(k => k.key.trim().length > 0)?.key;
        if (!activeKey) {
          throw new Error('请先添加并填写有效的 Gemini API Key');
        }
        const model = localSettings.geminiModel || 'gemini-2.5-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${activeKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Hi' }] }]
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
        }
        setTestingStatus('success');
        setTestingMessage('Gemini API 连接测试成功！');
      } else if (localSettings.activeProvider === 'antigravity') {
        let baseUrl = (localSettings.antigravityBaseUrl || 'http://127.0.0.1:8769/v1').trim().replace(/\/+$/, '');
        if (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://')) {
          baseUrl = 'http://' + baseUrl;
        }
        const rootUrl = baseUrl.endsWith('/v1') ? baseUrl.slice(0, -3) : baseUrl;
        const healthRes = await fetch(`${rootUrl}/health`);
        if (!healthRes.ok) {
          throw new Error(`无法连接反重力网关 (${healthRes.status})`);
        }
        const healthJson = await healthRes.json();
        if (!healthJson.connected) {
          throw new Error(healthJson.error || '反重力网关已启动，但尚未连接到本地 Antigravity 客户端');
        }
        setTestingStatus('success');
        setTestingMessage(`谷歌反重力连接测试成功！(${healthJson.ls_address})`);
      } else {
        if (!localSettings.openaiKey) {
          throw new Error('请先填写 OpenAI API Key');
        }
        const baseUrl = (localSettings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const url = `${baseUrl}/chat/completions`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localSettings.openaiKey}`
          },
          body: JSON.stringify({
            model: localSettings.openaiModel || 'gpt-4o',
            messages: [{ role: 'user', content: 'Hi' }],
            max_tokens: 10
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
        }
        setTestingStatus('success');
        setTestingMessage('OpenAI 兼容接口连接测试成功！');
      }
    } catch (err: any) {
      setTestingStatus('error');
      setTestingMessage(err.message || '连接失败，请检查网络或密钥配置');
    }
  };

  const handleSave = () => {
    // Filter out empty keys before saving
    const cleanedSettings = {
      ...localSettings,
      deepseekKeys: (localSettings.deepseekKeys || []).filter(k => k.key.trim() !== ''),
      geminiKeys: (localSettings.geminiKeys || []).filter(k => k.key.trim() !== '')
    };
    onSave(cleanedSettings);
    onClose();
  };

  return (
    <div className="fixed inset-x-0 bottom-0 top-[64px] sm:top-[72px] z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-2">
            <Bot size={20} className="text-blue-600" />
            <h2 className="text-base font-semibold text-gray-900">AI 模型与系统配置</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors p-1 rounded-lg hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Backup & Restore bar */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(localSettings, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `cad_ai_settings_${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
              >
                导出配置
              </button>
              <label className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors cursor-pointer">
                导入配置
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      try {
                        const data = JSON.parse(event.target?.result as string);
                        if (data && typeof data === 'object') {
                          setLocalSettings(prev => ({ ...prev, ...data }));
                          alert('导入成功，请点击底部“保存设置”生效。');
                        }
                      } catch (err) {
                        alert('导入失败，文件格式不正确');
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <span className="text-xs text-gray-400">设置自动保存至浏览器</span>
          </div>

          {/* Provider Tabs */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-700 uppercase tracking-wider">选择 AI 服务商</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setLocalSettings(prev => ({ ...prev, activeProvider: 'deepseek' }))}
                className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  localSettings.activeProvider === 'deepseek'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="font-bold flex items-center gap-1">
                  DeepSeek <Sparkles size={12} className="text-blue-500" />
                </span>
                <span className="text-[10px] text-gray-500 font-normal">深度求索</span>
              </button>

              <button
                type="button"
                onClick={() => setLocalSettings(prev => ({ ...prev, activeProvider: 'gemini' }))}
                className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  localSettings.activeProvider === 'gemini'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="font-bold">Google Gemini</span>
                <span className="text-[10px] text-gray-500 font-normal">官方 API</span>
              </button>

              <button
                type="button"
                onClick={() => setLocalSettings(prev => ({ ...prev, activeProvider: 'openai' }))}
                className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  localSettings.activeProvider === 'openai'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="font-bold">OpenAI 兼容</span>
                <span className="text-[10px] text-gray-500 font-normal">中转/自定义</span>
              </button>

              <button
                type="button"
                onClick={() => setLocalSettings(prev => ({ ...prev, activeProvider: 'antigravity' }))}
                className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                  localSettings.activeProvider === 'antigravity'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm ring-2 ring-indigo-500/20'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="font-bold flex items-center gap-1">
                  谷歌反重力 <Bot size={12} className="text-indigo-500" />
                </span>
                <span className="text-[10px] text-indigo-600/80 font-normal">Antigravity直连</span>
              </button>
            </div>
          </div>

          {/* DeepSeek Panel */}
          {localSettings.activeProvider === 'deepseek' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-top-1">
              {/* DeepSeek Keys */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-800">DeepSeek API Key 密钥管理</label>
                  <button 
                    onClick={handleAddDeepseekKey}
                    className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    <Plus size={14} /> 添加密钥
                  </button>
                </div>
                <p className="text-[11px] text-gray-500">
                  支持多密钥负载均衡与轮询重试。官方 API 申请地址：<a href="https://platform.deepseek.com" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">platform.deepseek.com</a>
                </p>
                <div className="space-y-2">
                  {(localSettings.deepseekKeys || []).map((k) => (
                    <div key={k.id} className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        {editingKeyId === k.id ? (
                          <input 
                            autoFocus
                            className="bg-white border border-gray-300 rounded px-2 py-0.5 text-xs text-gray-800 outline-none focus:border-blue-500 w-1/2"
                            value={k.name}
                            onChange={e => handleUpdateDeepseekKey(k.id, 'name', e.target.value)}
                            onBlur={() => setEditingKeyId(null)}
                            onKeyDown={e => e.key === 'Enter' && setEditingKeyId(null)}
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-gray-800">{k.name}</span>
                            <button onClick={() => setEditingKeyId(k.id)} className="text-gray-400 hover:text-gray-600">
                              <Edit2 size={12} />
                            </button>
                          </div>
                        )}
                        <button onClick={() => handleDeleteDeepseekKey(k.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showKeyId === k.id ? "text" : "password"}
                          value={k.key}
                          onChange={e => handleUpdateDeepseekKey(k.id, 'key', e.target.value)}
                          placeholder="sk-..."
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500 pr-10"
                        />
                        <button 
                          onClick={() => setShowKeyId(showKeyId === k.id ? null : k.id)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          <Key size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {(!localSettings.deepseekKeys || localSettings.deepseekKeys.length === 0) && (
                    <div 
                      onClick={handleAddDeepseekKey}
                      className="text-center py-4 text-xs text-gray-500 border border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-blue-400 hover:text-blue-600 transition-colors"
                    >
                      点击此处添加您的第一个 DeepSeek API Key
                    </div>
                  )}
                </div>
              </div>

              {/* DeepSeek Base URL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700">接口地址 (Base URL)</label>
                  <div className="flex items-center gap-1 text-[10px] text-gray-500">
                    <span>预设:</span>
                    <button
                      type="button"
                      onClick={() => setLocalSettings(prev => ({ ...prev, deepseekBaseUrl: 'https://api.deepseek.com' }))}
                      className="text-blue-600 hover:underline"
                    >
                      官方
                    </button>
                    <span>|</span>
                    <button
                      type="button"
                      onClick={() => setLocalSettings(prev => ({ ...prev, deepseekBaseUrl: 'https://api.siliconflow.cn/v1' }))}
                      className="text-blue-600 hover:underline"
                    >
                      硅基流动
                    </button>
                    <span>|</span>
                    <button
                      type="button"
                      onClick={() => setLocalSettings(prev => ({ ...prev, deepseekBaseUrl: 'https://openrouter.ai/api/v1' }))}
                      className="text-blue-600 hover:underline"
                    >
                      OpenRouter
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  name="deepseekBaseUrl"
                  value={localSettings.deepseekBaseUrl || 'https://api.deepseek.com'}
                  onChange={handleChange}
                  placeholder="https://api.deepseek.com"
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              {/* DeepSeek Model */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700">模型名称 (Model Identifier)</label>
                  {fetchedModels.deepseek.length > 0 && (
                    <span className="text-[10px] text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                      已获取 {fetchedModels.deepseek.length} 个可用模型
                    </span>
                  )}
                </div>

                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    name="deepseekModel"
                    value={localSettings.deepseekModel || 'deepseek-chat'}
                    onChange={handleChange}
                    list="deepseek-models-list"
                    placeholder="deepseek-chat"
                    className="flex-1 min-w-0 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => handleFetchModels('deepseek')}
                    disabled={fetchingProvider === 'deepseek'}
                    title="点击根据已输入的密钥自动获取可用模型"
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed shrink-0 shadow-xs"
                  >
                    <RefreshCw size={13} className={fetchingProvider === 'deepseek' ? 'animate-spin text-blue-600' : 'text-blue-600'} />
                    <span>{fetchingProvider === 'deepseek' ? '获取中...' : '刷新模型'}</span>
                  </button>
                </div>

                {fetchStatus.provider === 'deepseek' && fetchStatus.message && (
                  <div className={`p-2 rounded-lg text-[11px] flex items-center gap-1.5 ${
                    fetchStatus.type === 'success' 
                      ? 'bg-green-50 text-green-700 border border-green-200' 
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {fetchStatus.type === 'success' ? (
                      <CheckCircle2 size={13} className="shrink-0 text-green-600" />
                    ) : (
                      <AlertCircle size={13} className="shrink-0 text-red-600" />
                    )}
                    <span className="break-all">{fetchStatus.message}</span>
                  </div>
                )}

                {fetchedModels.deepseek.length > 0 && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-gray-500 whitespace-nowrap">快捷选用:</span>
                    <select
                      value={fetchedModels.deepseek.includes(localSettings.deepseekModel) ? localSettings.deepseekModel : ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          setLocalSettings(prev => ({ ...prev, deepseekModel: e.target.value }));
                        }
                      }}
                      className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-gray-800 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="">-- 选择已获取的模型 ({fetchedModels.deepseek.length} 个) --</option>
                      {fetchedModels.deepseek.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                )}

                <datalist id="deepseek-models-list">
                  {Array.from(new Set([
                    ...(fetchedModels.deepseek || []),
                    'deepseek-chat',
                    'deepseek-reasoner',
                    'deepseek-coder',
                    'deepseek-ai/DeepSeek-V3',
                    'deepseek-ai/DeepSeek-R1'
                  ])).map(m => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
                <p className="text-[11px] text-gray-500 leading-tight">
                  注：DeepSeek 官方模型标识为 <code>deepseek-chat</code> (V3) 与 <code>deepseek-reasoner</code> (R1)。若使用硅基流动等第三方，可填对应平台模型 ID。
                </p>
              </div>
            </div>
          )}

          {/* Gemini Panel */}
          {localSettings.activeProvider === 'gemini' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-top-1">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-800">Gemini API Key 密钥管理</label>
                  <button 
                    onClick={handleAddGeminiKey}
                    className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    <Plus size={14} /> 添加密钥
                  </button>
                </div>
                <div className="space-y-2">
                  {(localSettings.geminiKeys || []).map((k) => (
                    <div key={k.id} className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        {editingKeyId === k.id ? (
                          <input 
                            autoFocus
                            className="bg-white border border-gray-300 rounded px-2 py-0.5 text-xs text-gray-800 outline-none focus:border-blue-500 w-1/2"
                            value={k.name}
                            onChange={e => handleUpdateGeminiKey(k.id, 'name', e.target.value)}
                            onBlur={() => setEditingKeyId(null)}
                            onKeyDown={e => e.key === 'Enter' && setEditingKeyId(null)}
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-gray-800">{k.name}</span>
                            <button onClick={() => setEditingKeyId(k.id)} className="text-gray-400 hover:text-gray-600">
                              <Edit2 size={12} />
                            </button>
                          </div>
                        )}
                        <button onClick={() => handleDeleteGeminiKey(k.id)} className="text-gray-400 hover:text-red-500">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showKeyId === k.id ? "text" : "password"}
                          value={k.key}
                          onChange={e => handleUpdateGeminiKey(k.id, 'key', e.target.value)}
                          placeholder="AIzaSy..."
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500 pr-10"
                        />
                        <button 
                          onClick={() => setShowKeyId(showKeyId === k.id ? null : k.id)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          <Key size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {(!localSettings.geminiKeys || localSettings.geminiKeys.length === 0) && (
                    <div 
                      onClick={handleAddGeminiKey}
                      className="text-center py-4 text-xs text-gray-500 border border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-blue-400 hover:text-blue-600 transition-colors"
                    >
                      点击添加您的 Google Gemini API Key
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700">模型名称 (Model Identifier)</label>
                  {fetchedModels.gemini.length > 0 && (
                    <span className="text-[10px] text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                      已获取 {fetchedModels.gemini.length} 个可用模型
                    </span>
                  )}
                </div>

                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    name="geminiModel"
                    value={localSettings.geminiModel || 'gemini-2.5-flash'}
                    onChange={handleChange}
                    list="gemini-models-list"
                    placeholder="gemini-2.5-flash"
                    className="flex-1 min-w-0 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => handleFetchModels('gemini')}
                    disabled={fetchingProvider === 'gemini'}
                    title="点击根据已输入的密钥自动获取可用模型"
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed shrink-0 shadow-xs"
                  >
                    <RefreshCw size={13} className={fetchingProvider === 'gemini' ? 'animate-spin text-blue-600' : 'text-blue-600'} />
                    <span>{fetchingProvider === 'gemini' ? '获取中...' : '刷新模型'}</span>
                  </button>
                </div>

                {fetchStatus.provider === 'gemini' && fetchStatus.message && (
                  <div className={`p-2 rounded-lg text-[11px] flex items-center gap-1.5 ${
                    fetchStatus.type === 'success' 
                      ? 'bg-green-50 text-green-700 border border-green-200' 
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {fetchStatus.type === 'success' ? (
                      <CheckCircle2 size={13} className="shrink-0 text-green-600" />
                    ) : (
                      <AlertCircle size={13} className="shrink-0 text-red-600" />
                    )}
                    <span className="break-all">{fetchStatus.message}</span>
                  </div>
                )}

                {fetchedModels.gemini.length > 0 && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-gray-500 whitespace-nowrap">快捷选用:</span>
                    <select
                      value={fetchedModels.gemini.includes(localSettings.geminiModel) ? localSettings.geminiModel : ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          setLocalSettings(prev => ({ ...prev, geminiModel: e.target.value }));
                        }
                      }}
                      className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-gray-800 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="">-- 选择已获取的模型 ({fetchedModels.gemini.length} 个) --</option>
                      {fetchedModels.gemini.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                )}

                <datalist id="gemini-models-list">
                  {Array.from(new Set([
                    ...(fetchedModels.gemini || []),
                    'gemini-2.5-flash',
                    'gemini-2.5-pro',
                    'gemini-2.0-flash',
                    'gemini-3-flash-preview',
                    'gemini-3.1-pro-preview',
                    'gemini-1.5-flash',
                    'gemini-1.5-pro'
                  ])).map(m => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {/* OpenAI Panel */}
          {localSettings.activeProvider === 'openai' && (
            <div className="space-y-4 animate-in fade-in slide-in-from-top-1">
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700">接口地址 (Base URL)</label>
                <input
                  type="text"
                  name="openaiBaseUrl"
                  value={localSettings.openaiBaseUrl}
                  onChange={handleChange}
                  placeholder="https://api.openai.com/v1"
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700">API Key (密钥)</label>
                <input
                  type="password"
                  name="openaiKey"
                  value={localSettings.openaiKey}
                  onChange={handleChange}
                  placeholder="sk-..."
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-700">模型名称 (Model Name)</label>
                  {fetchedModels.openai.length > 0 && (
                    <span className="text-[10px] text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                      已获取 {fetchedModels.openai.length} 个可用模型
                    </span>
                  )}
                </div>

                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    name="openaiModel"
                    value={localSettings.openaiModel}
                    onChange={handleChange}
                    list="openai-models-list"
                    placeholder="gpt-4o"
                    className="flex-1 min-w-0 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => handleFetchModels('openai')}
                    disabled={fetchingProvider === 'openai'}
                    title="点击根据已输入的密钥自动获取可用模型"
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed shrink-0 shadow-xs"
                  >
                    <RefreshCw size={13} className={fetchingProvider === 'openai' ? 'animate-spin text-blue-600' : 'text-blue-600'} />
                    <span>{fetchingProvider === 'openai' ? '获取中...' : '刷新模型'}</span>
                  </button>
                </div>

                {fetchStatus.provider === 'openai' && fetchStatus.message && (
                  <div className={`p-2 rounded-lg text-[11px] flex items-center gap-1.5 ${
                    fetchStatus.type === 'success' 
                      ? 'bg-green-50 text-green-700 border border-green-200' 
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {fetchStatus.type === 'success' ? (
                      <CheckCircle2 size={13} className="shrink-0 text-green-600" />
                    ) : (
                      <AlertCircle size={13} className="shrink-0 text-red-600" />
                    )}
                    <span className="break-all">{fetchStatus.message}</span>
                  </div>
                )}

                {fetchedModels.openai.length > 0 && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-gray-500 whitespace-nowrap">快捷选用:</span>
                    <select
                      value={fetchedModels.openai.includes(localSettings.openaiModel) ? localSettings.openaiModel : ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          setLocalSettings(prev => ({ ...prev, openaiModel: e.target.value }));
                        }
                      }}
                      className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-gray-800 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="">-- 选择已获取的模型 ({fetchedModels.openai.length} 个) --</option>
                      {fetchedModels.openai.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                )}

                <datalist id="openai-models-list">
                  {Array.from(new Set([
                    ...(fetchedModels.openai || []),
                    'gpt-4o',
                    'gpt-4o-mini',
                    'o1',
                    'o1-mini',
                    'o3-mini',
                    'gpt-4-turbo'
                  ])).map(m => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {/* Google Antigravity Panel */}
          {localSettings.activeProvider === 'antigravity' && (() => {
            const agNodes = getAgNodes();
            const activeNodeId = localSettings.activeAntigravityNodeId || agNodes[0]?.id;
            const activeNode = agNodes.find(n => n.id === activeNodeId) || agNodes[0];

            return (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-1">
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-800 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Bot size={14} className="text-indigo-600" />
                    <span>谷歌反重力 (Google Antigravity) 多节点网关</span>
                  </div>
                  <p className="text-[11px] text-indigo-700/90 leading-relaxed">
                    支持在 <strong>109 手机反重力 (24小时在线)</strong> 与 <strong>电脑本地反重力</strong> 等多个网关之间自由切换。提问、系统提示词与 CAD 附件上下文将直接发送给选中节点生成代码并流式返回。
                  </p>
                </div>

                {/* Antigravity Gateway Nodes List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-800">选择反重力网关节点 ({agNodes.length} 个)</label>
                    <button
                      type="button"
                      onClick={handleAddAgNode}
                      className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
                    >
                      <Plus size={14} /> 添加网关节点
                    </button>
                  </div>

                  <div className="space-y-2">
                    {agNodes.map((node) => {
                      const isActive = node.id === activeNode?.id;
                      return (
                        <div
                          key={node.id}
                          onClick={() => handleSelectAgNode(node)}
                          className={`rounded-xl p-3 border transition-all cursor-pointer space-y-2 ${
                            isActive
                              ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/30 shadow-xs'
                              : 'bg-gray-50 border-gray-200 hover:border-indigo-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <input
                                type="radio"
                                name="activeAntigravityNode"
                                checked={isActive}
                                onChange={() => handleSelectAgNode(node)}
                                className="accent-indigo-600 cursor-pointer"
                              />
                              {editingKeyId === node.id ? (
                                <input
                                  autoFocus
                                  onClick={(e) => e.stopPropagation()}
                                  className="bg-white border border-indigo-300 rounded px-2 py-0.5 text-xs text-gray-800 outline-none focus:border-indigo-500 flex-1"
                                  value={node.name}
                                  onChange={(e) => handleUpdateAgNode(node.id, 'name', e.target.value)}
                                  onBlur={() => setEditingKeyId(null)}
                                  onKeyDown={(e) => e.key === 'Enter' && setEditingKeyId(null)}
                                />
                              ) : (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className={`text-xs font-semibold truncate ${isActive ? 'text-indigo-900' : 'text-gray-800'}`}>
                                    {node.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setEditingKeyId(node.id); }}
                                    className="text-gray-400 hover:text-indigo-600 shrink-0"
                                    title="重命名节点"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isActive && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-600 text-white font-medium">
                                  当前使用
                                </span>
                              )}
                              {agNodes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleDeleteAgNode(node.id); }}
                                  className="text-gray-400 hover:text-red-500 transition-colors"
                                  title="删除此节点"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-1.5 pl-5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={node.baseUrl}
                              onChange={(e) => handleUpdateAgNode(node.id, 'baseUrl', e.target.value)}
                              placeholder="http://192.168.10.109:8770/v1"
                              className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-[11px] font-mono text-gray-800 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Node Model Picker */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-gray-700">当前节点模型 (Model Identifier)</label>
                    <button
                      type="button"
                      onClick={() => handleFetchModels('antigravity')}
                      disabled={fetchingProvider === 'antigravity'}
                      className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors"
                    >
                      <RefreshCw size={12} className={fetchingProvider === 'antigravity' ? 'animate-spin' : ''} />
                      <span>{fetchingProvider === 'antigravity' ? '获取中...' : '刷新可用模型'}</span>
                    </button>
                  </div>

                  <input
                    type="text"
                    value={activeNode?.model || localSettings.antigravityModel || 'gemini-3.8-flash-medium'}
                    onChange={(e) => {
                      if (activeNode) handleUpdateAgNode(activeNode.id, 'model', e.target.value);
                      else setLocalSettings(prev => ({ ...prev, antigravityModel: e.target.value }));
                    }}
                    list="antigravity-models-list"
                    placeholder="gemini-3.8-flash-medium / gemini-4-hydrogen-high / claude-sonnet-4-6"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />

                  <datalist id="antigravity-models-list">
                    {Array.from(new Set([
                      ...(fetchedModels.antigravity || []),
                      'gemini-3.8-flash-medium',
                      'gemini-3.8-flash-high',
                      'gemini-4-hydrogen-high',
                      'gemini-4-hydrogen-medium',
                      'claude-sonnet-4-6',
                      'claude-opus-4-6-thinking',
                      'gpt-oss-120b-medium',
                      'flash',
                      'pro',
                      'flash_lite'
                    ])).map(m => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>

                  {fetchedModels.antigravity.length > 0 && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] text-gray-500 whitespace-nowrap">快捷选用:</span>
                      <select
                        value={fetchedModels.antigravity.includes(activeNode?.model || localSettings.antigravityModel) ? (activeNode?.model || localSettings.antigravityModel) : ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            if (activeNode) handleUpdateAgNode(activeNode.id, 'model', e.target.value);
                            else setLocalSettings(prev => ({ ...prev, antigravityModel: e.target.value }));
                          }
                        }}
                        className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-gray-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="">-- 选择已获取的模型 ({fetchedModels.antigravity.length} 个) --</option>
                        {fetchedModels.antigravity.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {fetchStatus.provider === 'antigravity' && fetchStatus.message && (
                    <div className={`p-2 rounded-lg text-[11px] flex items-center gap-1.5 ${
                      fetchStatus.type === 'success' 
                        ? 'bg-green-50 text-green-700 border border-green-200' 
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                      <CheckCircle2 size={13} className="shrink-0" />
                      <span>{fetchStatus.message}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Test Connection Button & Result */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingStatus === 'testing'}
              className="w-full py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              {testingStatus === 'testing' ? (
                <>
                  <Loader2 size={14} className="animate-spin text-blue-600" />
                  <span>正在测试 API 连通性...</span>
                </>
              ) : (
                <>
                  <Server size={14} />
                  <span>测试当前 AI 接口连通性</span>
                </>
              )}
            </button>
            {testingStatus === 'success' && (
              <div className="mt-2 p-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-xs text-green-800">
                <CheckCircle2 size={16} className="text-green-600 flex-shrink-0" />
                <span>{testingMessage}</span>
              </div>
            )}
            {testingStatus === 'error' && (
              <div className="mt-2 p-2.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-800">
                <AlertCircle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
                <span className="break-all">{testingMessage}</span>
              </div>
            )}
          </div>

          {/* AutoCAD Proxy Address */}
          <div className="space-y-4 pt-4 border-t border-gray-100">
            <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">本地代理通信配置</h3>
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700">AutoCAD WebSocket 地址</label>
              <input
                type="text"
                name="agentAddress"
                value={localSettings.agentAddress || 'ws://127.0.0.1:8765'}
                onChange={handleChange}
                placeholder="ws://127.0.0.1:8765"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
              <p className="text-[11px] text-gray-500">本机运行时保持默认 <code>ws://127.0.0.1:8765</code> 即可。</p>
            </div>
          </div>

          {/* Personal Preferences / System Prompt */}
          <div className="space-y-4 pt-4 border-t border-gray-100">
            <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">自定义全局偏好</h3>
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700">AI 补充提示词 (附加至系统指令)</label>
              <textarea
                name="personalPreferences"
                value={localSettings.personalPreferences || ''}
                onChange={handleChange}
                placeholder="例如：'生成 AutoLISP 代码时必须包含中文注释'、'所有线段默认绘制在当前图层'..."
                rows={3}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-gray-400 text-xs resize-y"
              />
            </div>
          </div>

          {/* Local File Storage for Chat History */}
          <div className="space-y-3 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <HardDrive size={14} className="text-blue-600" />
                <h3 className="text-xs font-semibold text-gray-800 uppercase tracking-wider">聊天历史文件导入与导出同步</h3>
              </div>
              {chatHistory.fileHandleName && !chatHistory.handleNeedsPermission ? (
                <span className="text-[10px] text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                  持续热同步中
                </span>
              ) : chatHistory.handleNeedsPermission ? (
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  需恢复授权
                </span>
              ) : (
                <span className="text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full font-medium">
                  浏览器本地存储
                </span>
              )}
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed">
              支持通过<strong>导入</strong>已有历史文件或<strong>导出</strong>当前记录关联本地 JSON 文件。不管是导入还是导出，系统均会持久保持热连接；后续所有对话、修改或删除都会<strong>自动实时双向同步</strong>至该文件。
            </p>

            <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 space-y-3">
              {/* Current file connection status */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-2 rounded-lg flex-shrink-0 ${
                    chatHistory.fileHandleName 
                      ? chatHistory.handleNeedsPermission 
                        ? 'bg-amber-100 text-amber-700' 
                        : 'bg-green-100 text-green-700' 
                      : 'bg-gray-200 text-gray-500'
                  }`}>
                    <FileJson size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-gray-900 truncate max-w-[200px]" title={chatHistory.fileHandleName || '未关联同步文件'}>
                        {chatHistory.fileHandleName || '未关联同步文件'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 flex items-center gap-2">
                      <span>当前会话: {chatHistory.sessions?.length || 0} 个</span>
                      {chatHistory.lastSyncTime && (
                        <>
                          <span>•</span>
                          <span>上次同步: {new Date(chatHistory.lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {chatHistory.fileHandleName && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={handleManualSync}
                      disabled={syncLoadingAction !== null}
                      title="立即将当前数据写入文件"
                      className="p-1.5 text-xs text-gray-600 hover:text-blue-600 hover:bg-white rounded-lg border border-transparent hover:border-gray-200 transition-colors flex items-center gap-1"
                    >
                      <RefreshCw size={13} className={syncLoadingAction === 'manual' ? 'animate-spin text-blue-600' : ''} />
                      <span className="text-[11px]">立即保存</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectSync}
                      title="解除与此本地文件的关联"
                      className="p-1.5 text-xs text-gray-400 hover:text-red-600 hover:bg-white rounded-lg border border-transparent hover:border-gray-200 transition-colors flex items-center gap-1"
                    >
                      <Unlink size={13} />
                      <span className="text-[11px]">解除</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Permission reconnect notice */}
              {chatHistory.handleNeedsPermission && (
                <div className="bg-amber-50 text-amber-800 text-xs p-2.5 rounded-lg border border-amber-200 flex items-center justify-between gap-2">
                  <span className="leading-snug">需要重新授予对该文件的读写权限以恢复同步</span>
                  <button 
                    type="button"
                    onClick={chatHistory.reconnectFile}
                    className="flex items-center gap-1 bg-white border border-amber-300 text-amber-900 px-2.5 py-1 rounded shadow-sm hover:bg-amber-100 transition-colors whitespace-nowrap text-xs font-medium"
                  >
                    <RefreshCw size={12} />
                    <span>恢复连接</span>
                  </button>
                </div>
              )}

              {/* Action buttons: Import & Export both establish and maintain persistent sync */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleImportChat}
                  disabled={syncLoadingAction !== null}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-3 bg-white hover:bg-blue-50/70 border border-gray-200 hover:border-blue-300 text-gray-800 hover:text-blue-700 rounded-xl text-xs font-medium transition-all shadow-sm group"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-blue-600">
                    {syncLoadingAction === 'import' ? (
                      <Loader2 size={14} className="animate-spin text-blue-600" />
                    ) : (
                      <Download size={14} className="group-hover:-translate-y-0.5 transition-transform" />
                    )}
                    <span>导入聊天历史</span>
                  </div>
                  <span className="text-[10px] text-gray-500 text-center font-normal">
                    载入文件并建立持久同步
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportChat}
                  disabled={syncLoadingAction !== null}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-3 bg-white hover:bg-blue-50/70 border border-gray-200 hover:border-blue-300 text-gray-800 hover:text-blue-700 rounded-xl text-xs font-medium transition-all shadow-sm group"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-blue-600">
                    {syncLoadingAction === 'export' ? (
                      <Loader2 size={14} className="animate-spin text-blue-600" />
                    ) : (
                      <Upload size={14} className="group-hover:-translate-y-0.5 transition-transform" />
                    )}
                    <span>导出聊天历史</span>
                  </div>
                  <span className="text-[10px] text-gray-500 text-center font-normal">
                    另存文件并建立持久同步
                  </span>
                </button>
              </div>

              {/* Hidden fallback file input */}
              <input
                type="file"
                ref={fallbackFileInputRef}
                accept=".json"
                className="hidden"
                onChange={handleFallbackFileChange}
              />

              {/* Feedback alert message */}
              {syncOperationMsg && (
                <div className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                  syncOperationMsg.type === 'success' 
                    ? 'bg-green-50 text-green-800 border border-green-200' 
                    : syncOperationMsg.type === 'error'
                    ? 'bg-red-50 text-red-800 border border-red-200'
                    : 'bg-blue-50 text-blue-800 border border-blue-200'
                }`}>
                  {syncOperationMsg.type === 'success' ? (
                    <CheckCircle2 size={15} className="text-green-600 flex-shrink-0 mt-0.5" />
                  ) : syncOperationMsg.type === 'error' ? (
                    <AlertCircle size={15} className="text-red-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles size={15} className="text-blue-600 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 leading-snug">
                    {syncOperationMsg.text}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSyncOperationMsg(null)}
                    className="text-gray-400 hover:text-gray-600 text-[10px] ml-1"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all shadow-sm shadow-blue-900/20"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}
