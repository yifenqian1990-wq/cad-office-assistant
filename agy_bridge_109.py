#!/usr/bin/env python3
"""
109 Termux Antigravity OpenAI-Compatible Bridge Server
监听 0.0.0.0:8770，将前端传入的系统提示词、对话上下文与提问转发给本机 ~/.local/bin/agy，
并以标准 OpenAI SSE 流式格式返还给 Web 应用。
"""

import json
import os
import subprocess
import sys
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8770
AGY_BIN = os.path.expanduser("~/.local/bin/agy")
DEFAULT_MODEL = "gemini-3.8-flash-medium"

_models_cache = {"ts": 0.0, "data": []}


def get_env():
    env = os.environ.copy()
    env["HOME"] = os.path.expanduser("~")
    local_bin = os.path.expanduser("~/.local/bin")
    if local_bin not in env.get("PATH", ""):
        env["PATH"] = f"{local_bin}:{env.get('PATH', '')}"
    return env


def fetch_agy_models():
    now = time.time()
    if _models_cache["data"] and now - _models_cache["ts"] < 60:
        return _models_cache["data"]

    models = []
    try:
        out = subprocess.check_output(
            [AGY_BIN, "models"],
            env=get_env(),
            stderr=subprocess.STDOUT,
            text=True,
            timeout=10,
        )
        for line in out.splitlines():
            line = line.strip()
            if not line or line.startswith("ERROR:") or line.startswith("Fetching"):
                continue
            parts = line.split("\t")
            mid = parts[0].strip()
            if mid and " " not in mid:
                models.append({
                    "id": mid,
                    "object": "model",
                    "owned_by": "109-termux-antigravity",
                    "name": parts[1].strip() if len(parts) > 1 else mid,
                })
    except Exception:
        pass

    if not models:
        models = [
            {"id": "gemini-3.8-flash-medium", "object": "model", "owned_by": "109-termux-antigravity"},
            {"id": "gemini-4-hydrogen-high", "object": "model", "owned_by": "109-termux-antigravity"},
            {"id": "claude-sonnet-4-6", "object": "model", "owned_by": "109-termux-antigravity"},
            {"id": "claude-opus-4-6-thinking", "object": "model", "owned_by": "109-termux-antigravity"},
        ]
    _models_cache["ts"] = now
    _models_cache["data"] = models
    return models


def build_prompt(messages):
    system_parts = []
    history_parts = []

    for m in messages:
        role = m.get("role", "user")
        content = m.get("content", "")
        if isinstance(content, list):
            texts = []
            img_count = 0
            for item in content:
                if isinstance(item, dict):
                    if item.get("type") == "text":
                        texts.append(item.get("text", ""))
                    elif item.get("type") == "image_url":
                        img_count += 1
            content = "\n".join(texts)
            if img_count > 0:
                content += f"\n[附带 {img_count} 张图片]"

        if role == "system":
            if content.strip():
                system_parts.append(content.strip())
        elif role == "assistant":
            history_parts.append(f"[Assistant]:\n{content.strip()}")
        else:
            history_parts.append(f"[User]:\n{content.strip()}")

    sections = [
        "【纯推理生成模式说明】\n你正在作为 CAD/Office Web 助手的后端推理引擎响应前端请求。请严格遵循下方的 <SYSTEM_INSTRUCTIONS> 与历史对话上下文直接回答用户问题并输出完整可执行代码，**不要调用任何本地文件读写或终端命令工具**，直接生成最终答复与代码块即可。"
    ]
    if system_parts:
        sections.append("<SYSTEM_INSTRUCTIONS>\n" + "\n\n".join(system_parts) + "\n</SYSTEM_INSTRUCTIONS>")
    if len(history_parts) > 1:
        sections.append("<CONVERSATION_HISTORY>\n" + "\n\n---\n".join(history_parts[:-1]) + "\n</CONVERSATION_HISTORY>")
    if history_parts:
        sections.append("<CURRENT_USER_REQUEST>\n" + history_parts[-1] + "\n</CURRENT_USER_REQUEST>")

    return "\n\n".join(sections)


class BridgeHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format, *args):
        sys.stdout.write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()

    def send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def send_json(self, status_code, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/health":
            exists = os.path.exists(AGY_BIN)
            self.send_json(200, {
                "status": "ok" if exists else "error",
                "connected": exists,
                "provider": "109-termux-antigravity",
                "ls_address": "109 手机 (agy CLI)",
                "error": "" if exists else "未找到 ~/.local/bin/agy",
            })
        elif path == "/v1/models":
            self.send_json(200, {"object": "list", "data": fetch_agy_models()})
        else:
            self.send_json(404, {"error": "Not Found"})

    def do_POST(self):
        path = self.path.split("?")[0]
        if path != "/v1/chat/completions":
            self.send_json(404, {"error": "Not Found"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_json(400, {"error": {"message": "Invalid JSON"}})
            return

        messages = body.get("messages", [])
        model = (body.get("model") or DEFAULT_MODEL).strip()
        if model in ("flash", "pro", "flash_lite"):
            model = {
                "flash": "gemini-3.8-flash-medium",
                "pro": "gemini-4-hydrogen-high",
                "flash_lite": "gemini-3.8-flash-low",
            }[model]
        stream = bool(body.get("stream", False))
        prompt_text = build_prompt(messages)

        cmd = [
            AGY_BIN,
            "-p", prompt_text,
            "--output-format", "stream-json",
            "--disable-slash-commands",
            "--model", model,
        ]

        chat_id = f"chatcmpl-{uuid.uuid4().hex[:16]}"
        created = int(time.time())

        if stream:
            self.send_response(200)
            self.send_cors_headers()
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "close")
            self.end_headers()

            proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                env=get_env(),
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
            )

            sent_any_text = False
            try:
                for line in proc.stdout:
                    line = line.strip()
                    if not line or not line.startswith("{"):
                        continue
                    try:
                        ev = json.loads(line)
                    except Exception:
                        continue

                    etype = ev.get("event")
                    if etype == "step_update":
                        su = ev.get("step_update", {})
                        if su.get("step_type") == "agent_response":
                            delta_t = su.get("thinking_delta") or su.get("thought_delta")
                            if delta_t:
                                chunk = {
                                    "id": chat_id,
                                    "object": "chat.completion.chunk",
                                    "created": created,
                                    "model": model,
                                    "choices": [{"index": 0, "delta": {"reasoning_content": delta_t}, "finish_reason": None}],
                                }
                                self.wfile.write(f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n".encode("utf-8"))
                                self.wfile.flush()

                            delta_c = su.get("text_delta")
                            if delta_c:
                                sent_any_text = True
                                chunk = {
                                    "id": chat_id,
                                    "object": "chat.completion.chunk",
                                    "created": created,
                                    "model": model,
                                    "choices": [{"index": 0, "delta": {"content": delta_c}, "finish_reason": None}],
                                }
                                self.wfile.write(f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n".encode("utf-8"))
                                self.wfile.flush()

                    elif etype == "result":
                        res_obj = ev.get("result", {})
                        if res_obj.get("status") != "SUCCESS" and not sent_any_text:
                            err_msg = res_obj.get("error") or res_obj.get("response") or "Antigravity 执行失败"
                            chunk = {
                                "id": chat_id,
                                "object": "chat.completion.chunk",
                                "created": created,
                                "model": model,
                                "choices": [{"index": 0, "delta": {"content": f"⚠️ {err_msg}"}, "finish_reason": None}],
                            }
                            self.wfile.write(f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n".encode("utf-8"))
                            self.wfile.flush()
                        elif not sent_any_text and res_obj.get("response"):
                            chunk = {
                                "id": chat_id,
                                "object": "chat.completion.chunk",
                                "created": created,
                                "model": model,
                                "choices": [{"index": 0, "delta": {"content": res_obj["response"]}, "finish_reason": None}],
                            }
                            self.wfile.write(f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n".encode("utf-8"))
                            self.wfile.flush()

                end_chunk = {
                    "id": chat_id,
                    "object": "chat.completion.chunk",
                    "created": created,
                    "model": model,
                    "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
                }
                self.wfile.write(f"data: {json.dumps(end_chunk)}\n\n".encode("utf-8"))
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass
            finally:
                try:
                    if proc.poll() is None:
                        proc.terminate()
                        proc.wait(timeout=3)
                except Exception:
                    try:
                        proc.kill()
                    except Exception:
                        pass
        else:
            try:
                out = subprocess.check_output(
                    cmd,
                    env=get_env(),
                    stderr=subprocess.PIPE,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=120,
                )
                final_text = ""
                for line in out.splitlines():
                    line = line.strip()
                    if line.startswith("{"):
                        try:
                            ev = json.loads(line)
                            if ev.get("event") == "result":
                                final_text = ev.get("result", {}).get("response", "")
                        except Exception:
                            pass
                self.send_json(200, {
                    "id": chat_id,
                    "object": "chat.completion",
                    "created": created,
                    "model": model,
                    "choices": [{
                        "index": 0,
                        "message": {"role": "assistant", "content": final_text},
                        "finish_reason": "stop",
                    }],
                })
            except Exception as e:
                self.send_json(500, {"error": {"message": str(e)}})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), BridgeHandler)
    print(f"109 Antigravity Bridge listening on http://0.0.0.0:{PORT}", flush=True)
    server.serve_forever()
