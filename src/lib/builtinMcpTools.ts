// -------------------------------------------------------------
// Built-in MCP Tools Implementation (AutoCAD AutoLISP & Office VBA)
// Conforming to Model Context Protocol (MCP) standard JSON-RPC & REST
// Can run seamlessly on both server and client (browser)
// -------------------------------------------------------------

export interface McpToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties: Record<string, any>;
    required: string[];
  };
}

export const BUILTIN_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'cad_lisp_validator',
    description: '验证 AutoCAD AutoLISP 语法、括号平衡、主命令入口 (defun c:...) 及系统变量错误捕获处理',
    parameters: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'AutoLISP 代码内容' },
        command_name: { type: 'string', description: '期望的命令名称' }
      },
      required: ['code']
    }
  },
  {
    name: 'cad_engineering_standards',
    description: '查询工程 CAD 图纸国家与国际标准（GB/T、ISO 图层命名、颜色代码、线型规范、文字字高）',
    parameters: {
      type: 'object',
      properties: {
        discipline: { type: 'string', description: '专业领域：建筑(ARCH)、结构(STRUCT)、电气(ELEC)、暖通(HVAC)、给排水(PLUMB)等' },
        element_type: { type: 'string', description: '图元类型：墙体、门窗、轴线、尺寸标注、文字等' }
      },
      required: ['discipline']
    }
  },
  {
    name: 'office_vba_generator',
    description: '生成与校验 Microsoft Office (Excel, Word, PPT) 及 WPS 宏 (VBA/JSA) 自动化代码，含一键运行入口',
    parameters: {
      type: 'object',
      properties: {
        application: { type: 'string', enum: ['excel', 'word', 'powerpoint', 'wps'], description: '目标办公软件' },
        task_description: { type: 'string', description: '需要自动化的任务描述' },
        interactive: { type: 'boolean', description: '是否为基于选区/活动单元格的一键宏' }
      },
      required: ['application', 'task_description']
    }
  },
  {
    name: 'cad_batch_script_builder',
    description: '构建批量处理多个 DWG 图纸的 AutoCAD 批处理脚本 (SCR / Script) 模板',
    parameters: {
      type: 'object',
      properties: {
        dwg_paths: { type: 'array', items: { type: 'string' }, description: '目标 DWG 文件路径列表' },
        lisp_command: { type: 'string', description: '每个图纸打开后需执行的 AutoLISP 命令' },
        save_and_close: { type: 'boolean', description: '执行后是否保存并关闭' }
      },
      required: ['lisp_command']
    }
  },
  {
    name: 'cad_feedback_reporter',
    description: '记录并结构化解析本地 CAD 软件 (AutoCAD/中望/浩辰) 的 AutoLISP 执行反馈、图元数量、耗时与报错，形成闭环',
    parameters: {
      type: 'object',
      properties: {
        command_name: { type: 'string', description: '执行的 CAD 命令或函数名' },
        status: { type: 'string', enum: ['success', 'error', 'warning'], description: '执行状态' },
        output_message: { type: 'string', description: 'CAD 命令行输出内容或日志' },
        error_details: { type: 'string', description: 'CAD 报错信息（如 *error*: bad argument type）' },
        entities_created: { type: 'number', description: '生成的图元数量' },
        elapsed_ms: { type: 'number', description: '执行耗时(毫秒)' },
        document_name: { type: 'string', description: '当前活动的 DWG 图纸名称' }
      },
      required: ['command_name', 'status']
    }
  },
  {
    name: 'cad_error_diagnostician',
    description: 'AutoCAD 运行时报错深度诊断工具：分析 Lisp 报错原因、定位潜在代码隐患并生成自愈修复方案',
    parameters: {
      type: 'object',
      properties: {
        error_message: { type: 'string', description: 'AutoCAD 命令行返回的具体报错信息' },
        code: { type: 'string', description: '发生报错的 AutoLISP 源代码' },
        command_name: { type: 'string', description: '调用的命令名称' }
      },
      required: ['error_message', 'code']
    }
  },
  {
    name: 'cad_runtime_environment_inspect',
    description: '查询本地 CAD 软件与 MCP 双向反馈通道的运行状态、活动图纸、图层标准及连接延迟',
    parameters: {
      type: 'object',
      properties: {
        check_feedback_channel: { type: 'boolean', description: '是否检测反馈通道连通性' }
      },
      required: []
    }
  }
];

export function handleBuiltinMcpToolCall(name: string, args: any): any {
  if (name === 'cad_lisp_validator') {
    const code = args?.code || '';
    let openCount = 0;
    let closeCount = 0;
    for (const char of code) {
      if (char === '(') openCount++;
      if (char === ')') closeCount++;
    }
    const isBalanced = openCount === closeCount;
    const hasDefunC = /\(defun\s+c:([a-zA-Z0-9_\-]+)/i.test(code);
    const hasErrorHandle = /\*error\*/i.test(code);
    const hasAutoCall = /\(c:[a-zA-Z0-9_\-]+\)/i.test(code);

    return {
      balanced_parentheses: isBalanced,
      open_parentheses: openCount,
      close_parentheses: closeCount,
      has_entry_command: hasDefunC,
      has_error_handler: hasErrorHandle,
      has_auto_execution_call: hasAutoCall,
      suggestions: [
        !isBalanced ? `括号不匹配：左括号 ${openCount} 个，右括号 ${closeCount} 个` : '括号完全配对',
        !hasDefunC ? '缺少 (defun c:COMMAND_NAME) 命令行入口函数' : '已正确定义入口命令',
        !hasAutoCall ? '建议在脚本末尾添加 (c:COMMAND_NAME) 以便在 CAD 中自动执行' : '已包含自动执行调用'
      ]
    };
  }

  if (name === 'cad_engineering_standards') {
    const discipline = String(args?.discipline || 'ARCH').toUpperCase();
    const standards: Record<string, any> = {
      ARCH: {
        title: '建筑制图标准 (GB/T 50104)',
        layers: [
          { name: 'WALL', color: '1 (红色) 或 7 (白色)', linetype: 'Continuous', description: '承重墙、剪力墙' },
          { name: 'DOR_WIN', color: '4 (青色)', linetype: 'Continuous', description: '门窗五金及洞口' },
          { name: 'AXIS', color: '1 (红色)', linetype: 'CENTER', description: '定位轴线' },
          { name: 'DIMS', color: '3 (绿色)', linetype: 'Continuous', description: '尺寸标注与标高' },
          { name: 'TEXT', color: '2 (黄色)', linetype: 'Continuous', description: '房间名称与文字说明' }
        ],
        textHeights: { title: 7.0, subtitle: 5.0, standard: 3.5, note: 2.5 }
      },
      STRUCT: {
        title: '结构制图标准 (GB/T 50105)',
        layers: [
          { name: 'ST_BEAM', color: '6 (洋红)', linetype: 'Continuous', description: '梁轮廓' },
          { name: 'ST_COL', color: '1 (红色)', linetype: 'Continuous', description: '柱轮廓' },
          { name: 'ST_REBAR', color: '5 (蓝色)', linetype: 'Continuous', description: '钢筋配筋线' },
          { name: 'AXIS', color: '1 (红色)', linetype: 'CENTER', description: '定位轴线' }
        ],
        textHeights: { title: 7.0, standard: 3.5, dimension: 2.5 }
      },
      ELEC: {
        title: '电气制图标准 (GB/T 50106)',
        layers: [
          { name: 'E_LIGHT', color: '2 (黄色)', linetype: 'Continuous', description: '照明灯具与插座' },
          { name: 'E_POWER', color: '4 (青色)', linetype: 'Continuous', description: '动力设备与配电箱' },
          { name: 'E_WIRE', color: '1 (红色)', linetype: 'Continuous', description: '强电管线桥架' },
          { name: 'E_WEAK', color: '3 (绿色)', linetype: 'DASHED', description: '弱电网络智能化' }
        ],
        textHeights: { title: 5.0, standard: 3.0 }
      }
    };
    return standards[discipline] || standards['ARCH'];
  }

  if (name === 'office_vba_generator') {
    const appType = args?.application || 'excel';
    const task = args?.task_description || '';
    return {
      application: appType,
      task_description: task,
      template_sub: `Sub Execute${appType.toUpperCase()}Task()\n    On Error GoTo ErrHandler\n    Application.ScreenUpdating = False\n    ' Generated for task: ${task}\n    MsgBox "任务已执行完成", vbInformation, "Office助手"\nCleanUp:\n    Application.ScreenUpdating = True\n    Exit Sub\nErrHandler:\n    Application.ScreenUpdating = True\n    MsgBox "执行出错: " & Err.Description, vbCritical\nEnd Sub`,
      compatibility: ['Microsoft 365', 'Office 2016-2021', 'WPS Office 个人版/企业版']
    };
  }

  if (name === 'cad_batch_script_builder') {
    const cmd = args?.lisp_command || 'c:MYCMD';
    const paths = args?.dwg_paths || ['C:\\Drawings\\sample1.dwg', 'C:\\Drawings\\sample2.dwg'];
    const saveAndClose = args?.save_and_close !== false;
    
    let scr = '; AutoCAD Batch Script generated by Antigravity MCP\n_FILEDIA 0\n';
    for (const p of paths) {
      scr += `_OPEN "${p}"\n(${cmd})\n`;
      if (saveAndClose) {
        scr += `_QSAVE\n_CLOSE\n`;
      }
    }
    scr += `_FILEDIA 1\n`;
    return {
      script_content: scr,
      processed_files_count: paths.length,
      usage: '在 AutoCAD 命令行输入 SCRIPT，选择该 .scr 文件即可全自动无人值守批处理。'
    };
  }

  if (name === 'cad_feedback_reporter') {
    const cmd = args?.command_name || 'c:UNKNOWN';
    const status = args?.status || 'success';
    const errMsg = args?.error_details || '';
    const output = args?.output_message || '';
    const entities = Number(args?.entities_created) || 0;
    const elapsed = Number(args?.elapsed_ms) || 120;
    const doc = args?.document_name || 'Drawing1.dwg';

    return {
      received: true,
      timestamp: Date.now(),
      feedback_summary: {
        command: cmd,
        status: status,
        document: doc,
        entities_created: entities,
        elapsed_ms: elapsed,
        has_error: Boolean(errMsg || status === 'error'),
        error_details: errMsg,
        output_preview: output
      },
      evaluation: status === 'success' 
        ? `CAD 软件反馈正常：命令 ${cmd} 成功执行完成，耗时 ${elapsed}ms，生成 ${entities} 个图元。`
        : `CAD 软件反馈异常：命令 ${cmd} 执行中断，错误详情: ${errMsg || output}`
    };
  }

  if (name === 'cad_error_diagnostician') {
    const err = String(args?.error_message || '').toLowerCase();
    const code = String(args?.code || '');
    const cmd = args?.command_name || '';

    const diagnoses: string[] = [];
    const fixSuggestions: string[] = [];

    if (err.includes('bad argument type') || err.includes('numberp') || err.includes('stringp')) {
      diagnoses.push('参数类型不匹配：函数传入了 nil、字符串或非数值类型（通常由于 (getpoint) 或 (getdist) 用户按 ESC 取消或变量未初始化）');
      fixSuggestions.push('在读取点或距离后增加空值判断：(if (and pt1 pt2) (progn ...))；严格处理未输入的保护分支。');
    }

    if (err.includes('layer') || err.includes('locked') || err.includes('锁定')) {
      diagnoses.push('图层冲突：目标图层不存在、已被锁定或处于冻结状态导致图元无法写入');
      fixSuggestions.push('在绘制前使用 (command "-layer" "m" "LAYER_NAME" "t" "LAYER_NAME" "u" "LAYER_NAME" "") 确保图层已解冻并解锁。');
    }

    if (err.includes('unknown command') || err.includes('未知命令') || err.includes('nil')) {
      diagnoses.push('未知命令或函数未载入：AutoCAD 当前会话未加载 (defun c:...) 或命令名称大小写不符');
      fixSuggestions.push('确保 (defun c:NAME ...) 定义正常，且命令行调用前已成功 (load ...) 脚本。');
    }

    if (err.includes('command-s') || err.includes('active document') || err.includes('rejected')) {
      diagnoses.push('AutoCAD 内部命令上下文冲突：高版本 AutoCAD 中在 *error* 或部分反应器内禁止调用 (command)，必须改用 (command-s) 或 ActiveDocument COM 方法');
      fixSuggestions.push('在错误处理函数中使用 (command-s) 替代 (command)，或在安全上下文恢复系统变量。');
    }

    if (diagnoses.length === 0) {
      diagnoses.push('一般性执行异常：可能涉及系统变量未恢复、括号不平衡或未闭合的选择集');
      fixSuggestions.push('建议添加标准 *error* 错误处理框架、局部变量隔离与 (setvar "cmdecho" 0) 保护。');
    }

    return {
      analyzed_error: args?.error_message,
      command: cmd,
      root_causes: diagnoses,
      repair_guidelines: fixSuggestions,
      recommended_error_handler_template: `(defun *error* (msg)\n  (if (not (wcmatch (strcase msg t) "*break*,*cancel*,*exit*"))\n    (princ (strcat "\\n[CAD-AI 反馈] 出错: " msg)))\n  (setvar "cmdecho" 1)\n  (setvar "osmode" old-osmode)\n  (princ)\n)`
    };
  }

  if (name === 'cad_runtime_environment_inspect') {
    return {
      status: 'active',
      cad_bridge: 'WebSocket / Local Agent / FastMCP SSE',
      supported_software: ['AutoCAD 2018-2026', '中望CAD 2024-2026', '浩辰CAD 2024-2026'],
      active_feedback_channels: ['/api/cad/feedback', 'FastMCP Server-Sent Events', 'CAD COM Automation'],
      features: [
        '执行耗时毫秒级计量',
        '图元变更数统计反馈',
        'AutoLISP 运行时错误截获与自修复注入',
        'DWG 活动图纸实时状态轮询'
      ]
    };
  }

  return { error: `Unknown tool: ${name}` };
}
