import { useState, useEffect } from 'react';

export interface ApiKey {
  id: string;
  name: string;
  key: string;
}

export interface AntigravityNode {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  token?: string;
}

export const DEFAULT_ANTIGRAVITY_NODES: AntigravityNode[] = [
  {
    id: 'ag-109',
    name: '109 手机反重力网关 (24小时在线)',
    baseUrl: 'http://192.168.10.109:8770/v1',
    model: 'gemini-3.8-flash-medium',
    token: ''
  },
  {
    id: 'ag-103-local',
    name: '电脑本机反重力网关 (127.0.0.1)',
    baseUrl: 'http://127.0.0.1:8769/v1',
    model: 'flash',
    token: ''
  },
  {
    id: 'ag-103-lan',
    name: '电脑局域网反重力网关 (192.168.10.103)',
    baseUrl: 'http://192.168.10.103:8769/v1',
    model: 'flash',
    token: ''
  }
];

export interface AppSettings {
  geminiKey?: string; // deprecated
  geminiKeys: ApiKey[];
  geminiModel: string;
  deepseekKeys: ApiKey[];
  deepseekBaseUrl: string;
  deepseekModel: string;
  openaiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  antigravityBaseUrl: string;
  antigravityModel: string;
  antigravityToken?: string;
  antigravityNodes?: AntigravityNode[];
  activeAntigravityNodeId?: string;
  activeProvider: 'deepseek' | 'gemini' | 'openai' | 'antigravity';
  agentAddress: string;
  interactionMode: 'CODE' | 'SKILL';
  hasSeenOnboarding: boolean;
  libraryPath: string;
  personalPreferences?: string;
}

const defaultSettings: AppSettings = {
  geminiKeys: [],
  geminiModel: 'gemini-3.1-pro-preview',
  deepseekKeys: [],
  deepseekBaseUrl: 'https://api.deepseek.com',
  deepseekModel: 'deepseek-chat',
  openaiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o',
  antigravityBaseUrl: 'http://192.168.10.109:8770/v1',
  antigravityModel: 'gemini-3.8-flash-medium',
  antigravityToken: '',
  antigravityNodes: DEFAULT_ANTIGRAVITY_NODES,
  activeAntigravityNodeId: 'ag-109',
  activeProvider: 'deepseek',
  agentAddress: 'ws://127.0.0.1:8765',
  interactionMode: 'CODE',
  hasSeenOnboarding: false,
  libraryPath: 'D:\\CAD_Library',
  personalPreferences: ''
};

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('autocad_ai_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Migration from geminiKey to geminiKeys
        if (parsed.geminiKey && (!parsed.geminiKeys || parsed.geminiKeys.length === 0)) {
          parsed.geminiKeys = [{ id: 'default', name: '默认密钥', key: parsed.geminiKey }];
          delete parsed.geminiKey;
        }
        // Migration from openai settings to deepseek if openai was pointing to deepseek
        if (parsed.openaiBaseUrl && parsed.openaiBaseUrl.includes('deepseek') && (!parsed.deepseekKeys || parsed.deepseekKeys.length === 0)) {
          if (parsed.openaiKey) {
            parsed.deepseekKeys = [{ id: 'default', name: '默认密钥', key: parsed.openaiKey }];
          }
          parsed.deepseekBaseUrl = parsed.openaiBaseUrl;
          if (parsed.openaiModel) parsed.deepseekModel = parsed.openaiModel;
        }
        return { ...defaultSettings, ...parsed };
      } catch (e) {
        console.error('Failed to parse settings', e);
      }
    }
    return defaultSettings;
  });

  useEffect(() => {
    localStorage.setItem('autocad_ai_settings', JSON.stringify(settings));
  }, [settings]);

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  return { settings, updateSettings };
}
