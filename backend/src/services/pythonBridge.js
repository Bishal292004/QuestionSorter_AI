import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pythonWorkerDir = path.resolve(__dirname, '../../python-worker');
const mainScriptPath = path.join(pythonWorkerDir, 'app', 'main.py');

function resolvePythonExecutable() {
  const venvWin = path.join(pythonWorkerDir, 'venv', 'Scripts', 'python.exe');
  const venvUnix = path.join(pythonWorkerDir, 'venv', 'bin', 'python');
  if (fs.existsSync(venvWin)) return venvWin;
  if (fs.existsSync(venvUnix)) return venvUnix;
  return env.pythonPath || 'python';
}

function runPythonCommand(args, stdinPayload = null) {
  return new Promise((resolve, reject) => {
    const pyExe = resolvePythonExecutable();
    const child = spawn(pyExe, [mainScriptPath, ...args], {
      cwd: pythonWorkerDir,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      reject(new Error(`Failed to launch Python worker (${pyExe}): ${err.message}`));
    });

    child.on('close', (code) => {
      try {
        const parsed = JSON.parse(stdout.trim());
        if (!parsed.success) {
          const err = new Error(parsed.message || `Python worker error: ${parsed.error}`);
          err.code = parsed.error || 'PYTHON_WORKER_ERROR';
          return reject(err);
        }
        return resolve(parsed.data);
      } catch {
        if (code !== 0) {
          return reject(
            new Error(`Python worker exited with code ${code}: ${stderr || stdout || 'Unknown error'}`)
          );
        }
        return reject(new Error(`Invalid JSON from Python worker: ${stdout.slice(0, 300)}`));
      }
    });

    if (stdinPayload !== null) {
      child.stdin.write(JSON.stringify(stdinPayload));
    }
    child.stdin.end();
  });
}

export const pythonBridge = {
  extractPdf(pdfPath) {
    return runPythonCommand(['extract', pdfPath]);
  },

  findNearDuplicates(candidates, existing, threshold = 82) {
    return runPythonCommand(['similarity', '--threshold', String(threshold)], {
      candidates,
      existing,
    });
  },
};
